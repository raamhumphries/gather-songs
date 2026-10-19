'use client'

import { useState, useRef, useEffect, useMemo } from 'react'
import { Play, Pause, Volume2, VolumeX, SkipBack, SkipForward, ExternalLink } from 'lucide-react'
import {
  formatDuration,
  getYouTubeEmbedUrl,
  getSpotifyEmbedUrl,
  getSunoAudioUrl,
  getSunoEmbedSrc,
  getSunoPageUrl,
} from '@/lib/utils'
import { useTranslation } from '@/i18n/I18nProvider'
import { createClient } from '@/lib/sb/client'
import { recordSongPlay, sessionStorageOrNull } from '@/lib/playCount'
import { MiniPlayerDock } from '@/c/sng/page/MiniPlayerDock'

interface SongPlayerProps {
  audioUrl?: string | null
  youtubeUrl?: string | null
  spotifyUrl?: string | null
  sunoUrl?: string | null
  sunoEmbedUrl?: string | null
  title: string
  /** v0.11.91 — when set, the first native-audio play is counted (m020). */
  songId?: string
  /** v0.11.95 (S-5) — dock a mini player on phones once the native
   *  player is scrolled away while playing. Song page only. */
  dock?: boolean
}

// ──────────────────────────────────────────────────────────────
// Suno integration history (current: 0.11.50)
//
// 0.11.45 — first cut: embed Suno via <iframe src="https://suno.com/embed/{id}">.
//           Failed silently because Suno's /embed page refuses third-party framing
//           in modern browsers when called with just a UUID; users saw an empty box.
//
// 0.11.47 — switched to Suno's public CDN audio (https://cdn1.suno.ai/{id}.mp3)
//           streamed through our native <audio>. Worked, but had two problems:
//             (a) the CDN URL pattern depends on extracting a clean UUID via regex
//                 from the song-page URL, which broke when Suno added slug suffixes;
//             (b) some users got 403/forbidden on the CDN file from certain regions.
//           Reported as "if I paste the page URL the link works but the player
//           doesn't; if I paste an embed URL the player works but the link doesn't".
//
// 0.11.50 — Suno is now stored as TWO separate URLs:
//             • `sunoUrl`       — the song-page URL (used for the external link)
//             • `sunoEmbedUrl`  — Suno's official Embed src from the Share dialog,
//                                 which contains a signed token and is allowed to be
//                                 iframed cross-origin.
//           When `sunoEmbedUrl` is present, this player renders Suno's own iframe
//           player (most reliable). When only the legacy single-URL form is present,
//           we fall back to the 0.11.47 CDN approach so older songs keep working.
//           The "open in Suno" link uses getSunoPageUrl(), which prefers the
//           explicit page URL and otherwise derives one from the embed.
//
// Why an iframe and not always CDN audio? The Embed src is the only API Suno
// publicly supports for third-party playback. CDN URLs are an unsupported
// implementation detail; relying on them broke twice already. Iframes Just Work.
//
// Why we still keep the CDN path: ListeningMode (the auto-advance carousel on
// /songs) needs a real `ended` event to move to the next song, which cross-origin
// iframes cannot give us. ListeningMode therefore continues to use getSunoAudioUrl().
// ──────────────────────────────────────────────────────────────
export function SongPlayer({ audioUrl, youtubeUrl, spotifyUrl, sunoUrl, sunoEmbedUrl, title, songId, dock = false }: SongPlayerProps) {
  // v0.11.58 — all visible labels + aria-labels routed through the
  // dictionary. The aria-valuetext for the seek slider now uses
  // `{current}`/`{total}` interpolation so it reads as "1:23 of 3:45"
  // in English and "1:23 מתוך 3:45" in Hebrew, matching the announce
  // pattern AT users expect in each language.
  const { t } = useTranslation()
  const [playing, setPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [muted, setMuted] = useState(false)
  const [volume, setVolume] = useState(0.8)
  // React-19 / @types/react-19 — useRef must have an explicit initial value.
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const regionRef = useRef<HTMLDivElement | null>(null)
  // S-5 — the dock appears only after the first play.
  const [started, setStarted] = useState(false)
  const supabase = useMemo(() => createClient(), [])

  const youtubeEmbed = youtubeUrl ? getYouTubeEmbedUrl(youtubeUrl) : null
  const spotifyEmbed = spotifyUrl ? getSpotifyEmbedUrl(spotifyUrl) : null

  // Suno: prefer the iframe embed when we have it; otherwise fall back to CDN audio.
  const sunoEmbedSrc = getSunoEmbedSrc({ suno_url: sunoUrl ?? null, suno_embed_url: sunoEmbedUrl ?? null })
  const sunoPageUrl = getSunoPageUrl({ suno_url: sunoUrl ?? null, suno_embed_url: sunoEmbedUrl ?? null })
  // CDN fallback is used ONLY when no explicit embed URL was provided. If the user
  // gave us an embed URL we trust it; the iframe player is the source of truth.
  const sunoCdnAudioUrl = !sunoEmbedUrl && sunoUrl ? getSunoAudioUrl(sunoUrl) : null

  // Effective <audio> source: uploaded MP3 wins. Suno CDN is only a fallback
  // for legacy single-URL Suno songs (no `suno_embed_url`).
  const effectiveAudioUrl: string | null = audioUrl ?? sunoCdnAudioUrl

  // The native player slot is shown when there is some non-iframe audio to play
  // AND YouTube isn't already taking the whole slot.
  const showNativePlayer = !!effectiveAudioUrl && !youtubeEmbed

  // The native <audio>'s src can change between (a) uploaded MP3 and (b) Suno
  // CDN MP3 fallback. When the source changes we re-bind listeners and reset
  // transient UI state so the previous track's currentTime / duration don't
  // bleed through.
  useEffect(() => {
    const el = audioRef.current
    if (!el) return
    setCurrentTime(0)
    setDuration(0)
    setPlaying(false)
    setStarted(false)
    const onTime = () => setCurrentTime(el.currentTime)
    const onLoaded = () => setDuration(el.duration)
    const onEnded = () => setPlaying(false)
    // v0.11.91 — count the play (once per song per session; inert until
    // m020 runs). Iframe players (YouTube / Spotify / Suno embed) can't be
    // observed from here, so only this native player counts.
    // v0.11.95 — `playing` also follows play / pause from outside our
    // buttons (phone lock-screen controls, another tab's media keys).
    const onPlay = () => {
      setPlaying(true)
      setStarted(true)
      if (songId) void recordSongPlay(supabase, sessionStorageOrNull(), songId)
    }
    const onPause = () => setPlaying(false)
    el.addEventListener('timeupdate', onTime)
    el.addEventListener('loadedmetadata', onLoaded)
    el.addEventListener('durationchange', onLoaded)
    // v0.11.95 — the <audio> is in the server HTML, so its metadata can
    // load before hydration attaches `loadedmetadata`; read it now.
    if (el.readyState >= 1) onLoaded()
    el.addEventListener('ended', onEnded)
    el.addEventListener('play', onPlay)
    el.addEventListener('pause', onPause)
    return () => {
      el.removeEventListener('timeupdate', onTime)
      el.removeEventListener('loadedmetadata', onLoaded)
      el.removeEventListener('durationchange', onLoaded)
      el.removeEventListener('ended', onEnded)
      el.removeEventListener('play', onPlay)
      el.removeEventListener('pause', onPause)
    }
  }, [effectiveAudioUrl, songId, supabase])

  const toggle = () => {
    const el = audioRef.current
    if (!el) return
    if (playing) el.pause()
    // play() rejects when the browser blocks it — don't show "playing".
    else void el.play()?.catch(() => setPlaying(false))
    setPlaying(!playing)
  }

  const seek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const el = audioRef.current
    if (!el) return
    el.currentTime = Number(e.target.value)
    setCurrentTime(Number(e.target.value))
  }

  const changeVolume = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = Number(e.target.value)
    setVolume(v)
    if (audioRef.current) audioRef.current.volume = v
  }

  // Has SOMETHING playable at all? Used for the empty-state.
  const hasAnything = !!effectiveAudioUrl || !!youtubeEmbed || !!spotifyEmbed || !!sunoEmbedSrc

  return (
    <div className="space-y-4">
      {/* YouTube embed */}
      {youtubeEmbed && (
        <div className="rounded-xl overflow-hidden aspect-video">
          <iframe
            src={youtubeEmbed}
            title={title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="w-full h-full"
          />
        </div>
      )}

      {/* Spotify embed */}
      {spotifyEmbed && (
        <iframe
          src={spotifyEmbed}
          title={title}
          allow="encrypted-media"
          className="w-full rounded-xl"
          height="152"
        />
      )}

      {/* Suno iframe embed — used when the user gave us a real Suno Embed URL.
          This is the most reliable way to play Suno tracks; CDN URLs come and go.
          Below the iframe we render an explicit, prominent CTA to the song page
          on Suno. NOTE on UX (added in 0.11.51): users were reporting that the
          SUNO wordmark *inside* the iframe was leading them to Suno's homepage
          instead of the song page. That's Suno's own iframe-internal navigation —
          their HTML, their links, we can't override it. So we make OUR external
          link unmissable: a real bordered button (not a faint gray text link)
          with explicit Hebrew wording "פתח את עמוד השיר ב-Suno" so it's clear
          where to click to land on the specific song page the owner pasted. */}
      {sunoEmbedSrc && sunoEmbedUrl && (
        <div className="space-y-2">
          <iframe
            src={sunoEmbedSrc}
            title={`${title} — Suno`}
            allow="encrypted-media; autoplay; clipboard-write"
            className="w-full rounded-xl border border-white/5"
            height={160}
            loading="lazy"
          />
          {sunoPageUrl && (
            <a
              href={sunoPageUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-violet-400/35 bg-violet-500/10 text-violet-100 hover:bg-violet-500/20 hover:text-white hover:border-violet-300/60 transition-colors text-sm font-medium"
              title={t('player.open_suno_title')}
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>{t('player.open_suno')}</span>
            </a>
          )}
        </div>
      )}

      {/* Native audio player — streams either our uploaded MP3 or (legacy fallback,
          when no suno_embed_url is set) Suno's CDN MP3. */}
      {showNativePlayer && (
        <div
          ref={regionRef}
          tabIndex={-1}
          className="glass rounded-2xl p-4 space-y-3 focus:outline-none"
          role="region"
          aria-label={t('player.audio_aria').replace('{title}', title)}
        >
          <audio ref={audioRef} src={effectiveAudioUrl ?? undefined} preload="metadata" />

          {/* Progress slider — thumb is 24px hit-area (transparent ring
              around a 12px visible dot) so it meets WCAG 2.5.8 without
              the dot itself becoming oversized. aria-valuetext is in
              mm:ss so SR users hear "0:23 of 3:45" instead of raw
              seconds. The aria-label provides the slider's role. */}
          <div className="space-y-1">
            <input
              type="range"
              min={0}
              max={duration || 100}
              value={currentTime}
              onChange={seek}
              aria-label={t('player.position_aria')}
              aria-valuetext={t('player.time_aria').replace('{current}', formatDuration(currentTime)).replace('{total}', formatDuration(duration))}
              className="w-full h-1 appearance-none bg-white/15 rounded-full cursor-pointer
                [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-6 [&::-webkit-slider-thumb]:h-6
                [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-cyan-400
                [&::-webkit-slider-thumb]:shadow-[0_0_0_8px_rgba(6,6,10,0.001),0_0_12px_rgba(0,229,255,0.55)]
                [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-cyan-300
                [&::-moz-range-thumb]:w-6 [&::-moz-range-thumb]:h-6 [&::-moz-range-thumb]:bg-cyan-400
                [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-cyan-300 [&::-moz-range-thumb]:rounded-full"
            />
            <div className="flex justify-between text-xs text-white/65" dir="ltr">
              <span>{formatDuration(currentTime)}</span>
              <span>{formatDuration(duration)}</span>
            </div>
          </div>

          {/* Controls — every icon button now has padding (p-2) so the
              hit area is ≥32px regardless of the icon's visual size,
              plus an explicit aria-label so screen reader users hear
              what each control does. */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => { if (audioRef.current) audioRef.current.currentTime -= 10 }}
                aria-label={t('player.seek_back_aria')}
                className="p-2 rounded-lg text-white/65 hover:text-white hover:bg-white/5 transition-colors"
              >
                <SkipBack className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={toggle}
                aria-label={playing ? t('player.pause_aria') : t('player.play_aria')}
                aria-pressed={playing}
                className="btn-cyan w-10 h-10 flex items-center justify-center rounded-full p-0"
              >
                {playing
                  ? <Pause className="w-4 h-4" aria-hidden="true" />
                  : <Play className="w-4 h-4 mr-[-2px]" aria-hidden="true" />}
              </button>
              <button
                type="button"
                onClick={() => { if (audioRef.current) audioRef.current.currentTime += 10 }}
                aria-label={t('player.seek_fwd_aria')}
                className="p-2 rounded-lg text-white/65 hover:text-white hover:bg-white/5 transition-colors"
              >
                <SkipForward className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex items-center gap-2" dir="ltr">
              <button
                type="button"
                onClick={() => { setMuted(!muted); if (audioRef.current) audioRef.current.muted = !muted }}
                aria-label={muted ? t('player.unmuted_aria') : t('player.muted_aria')}
                aria-pressed={muted}
                className="p-2 rounded-lg text-white/65 hover:text-white hover:bg-white/5 transition-colors"
              >
                {muted
                  ? <VolumeX className="w-4 h-4" aria-hidden="true" />
                  : <Volume2 className="w-4 h-4" aria-hidden="true" />}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={volume}
                onChange={changeVolume}
                aria-label={t('player.volume_aria')}
                aria-valuetext={t('player.volume_valuetext').replace('{percent}', String(Math.round(volume * 100)))}
                className="w-20 h-1 appearance-none bg-white/15 rounded-full cursor-pointer
                  [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-6 [&::-webkit-slider-thumb]:h-6
                  [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white
                  [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-white/80
                  [&::-moz-range-thumb]:w-6 [&::-moz-range-thumb]:h-6 [&::-moz-range-thumb]:bg-white
                  [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-white/80 [&::-moz-range-thumb]:rounded-full"
              />
            </div>
          </div>

          {/* Provenance link — shown when the native player is streaming Suno's CDN
              as a fallback (legacy single-URL songs only). Promoted to a real button
              in 0.11.51 to match the iframe-mode button styling — the legacy CDN
              path is still a Suno song, the user should have the same one-click
              path to the actual song page. */}
          {sunoCdnAudioUrl && sunoPageUrl && (
            <div className="pt-2 border-t border-white/5">
              <a
                href={sunoPageUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-violet-400/35 bg-violet-500/10 text-violet-100 hover:bg-violet-500/20 hover:text-white hover:border-violet-300/60 transition-colors text-sm font-medium"
                title="פתח את עמוד השיר באתר Suno"
              >
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{audioUrl ? t('player.open_suno') : t('player.open_suno_source')}</span>
              </a>
            </div>
          )}
        </div>
      )}

      {showNativePlayer && dock && (
        <MiniPlayerDock
          targetRef={regionRef}
          title={title}
          started={started}
          playing={playing}
          currentTime={currentTime}
          duration={duration}
          onToggle={toggle}
        />
      )}

      {/* Empty state — fires only when there is genuinely no playable source. */}
      {!hasAnything && (
        <div className="glass rounded-2xl p-8 text-center text-white/60">
          <p>{t('player.no_audio')}</p>
        </div>
      )}
    </div>
  )
}
