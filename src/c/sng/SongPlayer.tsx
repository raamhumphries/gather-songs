'use client'

import { useState, useRef, useEffect } from 'react'
import { Play, Pause, Volume2, VolumeX, SkipBack, SkipForward, ExternalLink } from 'lucide-react'
import { formatDuration, getYouTubeEmbedUrl, getSpotifyEmbedUrl, getSunoAudioUrl } from '@/lib/utils'

interface SongPlayerProps {
  audioUrl?: string | null
  youtubeUrl?: string | null
  spotifyUrl?: string | null
  sunoUrl?: string | null
  title: string
}

// ──────────────────────────────────────────────────────────────
// Suno integration (0.11.47, was 0.11.45):
//
// 0.11.45 attempted to embed Suno via an <iframe src="https://suno.com/
// embed/{id}">. In practice Suno's embed page refuses third-party
// framing in modern browsers, so the slot rendered EMPTY and the user
// had no way to listen to the song. Reported as the 0.11.46 → 0.11.47
// hotfix.
//
// 0.11.47 switches to Suno's documented CDN audio URL
// (https://cdn1.suno.ai/{id}.mp3 — same URL Suno itself uses in the
// `og:audio` meta tag of every song page). The native <audio> element
// streams that file directly through OUR glassmorphic player chrome —
// no iframe, no third-party cookies, no CSP/X-Frame issues. Visually
// SUNO songs now play with the exact same UI as uploaded MP3s.
//
// Resolution priority for the native player's `src`:
//   1. `audioUrl`     (signed URL on our own storage — first-class)
//   2. `sunoAudioUrl` (derived from sunoUrl via getSunoAudioUrl)
//
// YouTube still wins over both (it's a video embed and there's no
// sensible way to also play a separate audio file at the same time).
// Spotify still coexists alongside the native player — same additive
// pattern as before.
//
// Edge case: the song-owner pasted only a `suno_url` (no MP3). Before
// 0.11.47 the player was blank. Now it streams from cdn1.suno.ai.
//
// Edge case: the song-owner pasted BOTH an MP3 and a Suno URL. The
// uploaded MP3 wins (it's their first-class source); the Suno page
// is still reachable via the "האזנה ב-Suno" link rendered below the
// player so they don't lose access to the alternative version.
// ──────────────────────────────────────────────────────────────
export function SongPlayer({ audioUrl, youtubeUrl, spotifyUrl, sunoUrl, title }: SongPlayerProps) {
  const [playing, setPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [muted, setMuted] = useState(false)
  const [volume, setVolume] = useState(0.8)
  // React-19 / @types/react-19 — useRef must have an explicit initial value.
  // The element ref is null until React attaches it. Project rule.
  const audioRef = useRef<HTMLAudioElement | null>(null)

  const youtubeEmbed = youtubeUrl ? getYouTubeEmbedUrl(youtubeUrl) : null
  const spotifyEmbed = spotifyUrl ? getSpotifyEmbedUrl(spotifyUrl) : null
  const sunoAudioUrl = sunoUrl ? getSunoAudioUrl(sunoUrl) : null

  // Effective <audio> source: uploaded MP3 takes precedence over Suno CDN.
  // Both null if no playable audio source is configured.
  const effectiveAudioUrl: string | null = audioUrl ?? sunoAudioUrl

  // Show the native player only when YouTube isn't already taking the slot.
  // (YouTube has its own player chrome and would conflict with our native one.)
  const showNativePlayer = !!effectiveAudioUrl && !youtubeEmbed

  // The native <audio>'s src can change between (a) uploaded MP3, (b) Suno
  // CDN MP3, and (in theory) (c) nothing — when the source changes we
  // re-bind listeners and reset transient UI state so the previous
  // track's currentTime / duration don't bleed through.
  useEffect(() => {
    const el = audioRef.current
    if (!el) return
    // Reset visible state for the new source.
    setCurrentTime(0)
    setDuration(0)
    setPlaying(false)
    const onTime = () => setCurrentTime(el.currentTime)
    const onLoaded = () => setDuration(el.duration)
    const onEnded = () => setPlaying(false)
    el.addEventListener('timeupdate', onTime)
    el.addEventListener('loadedmetadata', onLoaded)
    el.addEventListener('ended', onEnded)
    return () => {
      el.removeEventListener('timeupdate', onTime)
      el.removeEventListener('loadedmetadata', onLoaded)
      el.removeEventListener('ended', onEnded)
    }
  }, [effectiveAudioUrl])

  const toggle = () => {
    const el = audioRef.current
    if (!el) return
    if (playing) el.pause()
    else el.play()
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

      {/* Native audio player — streams either our uploaded MP3 or
          (NEW in 0.11.47) Suno's public CDN MP3 derived from the
          song's Suno URL. Visually identical for both sources. */}
      {showNativePlayer && (
        <div className="glass rounded-2xl p-4 space-y-3">
          <audio ref={audioRef} src={effectiveAudioUrl ?? undefined} preload="metadata" />

          {/* Progress */}
          <div className="space-y-1">
            <input
              type="range"
              min={0}
              max={duration || 100}
              value={currentTime}
              onChange={seek}
              className="w-full h-1 appearance-none bg-white/10 rounded-full cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:bg-cyan-400 [&::-webkit-slider-thumb]:rounded-full"
            />
            <div className="flex justify-between text-xs text-white/40" dir="ltr">
              <span>{formatDuration(currentTime)}</span>
              <span>{formatDuration(duration)}</span>
            </div>
          </div>

          {/* Controls */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <button
                onClick={() => { if (audioRef.current) audioRef.current.currentTime -= 10 }}
                className="text-white/40 hover:text-white transition-colors"
              >
                <SkipBack className="w-4 h-4" />
              </button>
              <button onClick={toggle} className="btn-cyan w-10 h-10 flex items-center justify-center rounded-full p-0">
                {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 mr-[-2px]" />}
              </button>
              <button
                onClick={() => { if (audioRef.current) audioRef.current.currentTime += 10 }}
                className="text-white/40 hover:text-white transition-colors"
              >
                <SkipForward className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-2" dir="ltr">
              <button
                onClick={() => { setMuted(!muted); if (audioRef.current) audioRef.current.muted = !muted }}
                className="text-white/40 hover:text-white transition-colors"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={volume}
                onChange={changeVolume}
                className="w-20 h-1 appearance-none bg-white/10 rounded-full cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-2 [&::-webkit-slider-thumb]:h-2 [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:rounded-full"
              />
            </div>
          </div>

          {/* Provenance line — shown when the player is streaming Suno's
              CDN (whether the song has no uploaded MP3, or whether it
              has both and the MP3 won). Tiny, non-intrusive. Always
              opens Suno in a new tab. */}
          {sunoUrl && (
            <div className="pt-1 border-t border-white/5">
              <a
                href={sunoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs text-white/40 hover:text-cyan-300 transition-colors"
              >
                <ExternalLink className="w-3 h-3" />
                <span>
                  {audioUrl ? 'גם זמין ב-Suno' : 'מקור: Suno'}
                </span>
              </a>
            </div>
          )}
        </div>
      )}

      {/* Empty state — fires only when there is genuinely no playable
          source at all (no uploaded audio, no derivable Suno CDN URL,
          no YouTube embed, no Spotify embed). */}
      {!effectiveAudioUrl && !youtubeEmbed && !spotifyEmbed && (
        <div className="glass rounded-2xl p-8 text-center text-white/40">
          <p>אין קובץ אודיו זמין להאזנה</p>
        </div>
      )}
    </div>
  )
}
