'use client'

// ============================================================
// ListeningMode — the sticky bottom "radio"-style player
// surfaced from /songs.
//
// v0.11.79 refactor: this component was 1,381 lines pre-split.
// The implementation has been decomposed into:
//
//   • src/c/sng/useListeningPool.ts       — lazy-fetch hook for
//                                            saves / creators /
//                                            recommended pools.
//   • src/c/sng/useResolvedSource.ts      — URL signing hook +
//                                            the v0.11.78
//                                            resolving-leak fix.
//   • src/c/sng/ListeningModePanel.tsx    — the expanded panel
//                                            (source picker +
//                                            filters + queue info).
//
// What stays here:
//   • the queue state + the shuffle-and-build effect;
//   • the transport handlers (togglePlay/next/prev/reshuffle);
//   • the media-controller hook wiring + the localized error map;
//   • the toast auto-dismiss effect;
//   • the JSX layout — toast, compact strip, progress bar,
//     Spotify + YouTube mounts, lyrics panel, and the
//     <ListeningModePanel /> handoff.
//
// Behavioural promise: zero semantic change vs v0.11.78. Every
// effect dep, every aria-label, every conditional render, every
// debugged-into-place layout trick (Spotify mount staying in the
// DOM, the YouTube 240×135 sizing, the offscreen 1×1 fallback)
// is preserved. The 10 player-button-state tests are the canary
// for the v0.11.78 fix.
//
// History (pre-refactor):
//
//   0.11.46 — initial implementation. Native HTMLAudioElement
//             only.
//
//   0.11.48 — CRITICAL hotfix: the audio element was rendered
//             with no `src`, no effect ever assigned it. Bound
//             via JSX.
//
//   0.11.49 — Multi-driver: native / YouTube / Spotify / Suno
//             all in one queue, dispatched by useMediaController.
//
//   0.11.50 — Spotify + YouTube mounts kept in the DOM with
//             offscreen 1×1 fallback so the IFrame controllers
//             can hold stable references.
//
//   0.11.58 — every visible label routed through the dictionary;
//             error map memoised.
//
//   0.11.65 — read-along lyrics panel toggle.
//
//   0.11.74 — security: dangerouslySetInnerHTML removed
//             (queue_prefix/suffix split).
//
//   0.11.78 — play/pause button hardened against stuck-spinner
//             bug (derivePlayButtonState helper). Resolving-leak
//             fix in the signing effect.
//
//   0.11.79 — file-splitting refactor (this header).
// ============================================================

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { LLink as Link } from '@/c/ui/LLink'
import {
  Play, Pause, SkipBack, SkipForward, Shuffle,
  X, ChevronDown, ChevronUp,
  Loader2, Radio,
  ExternalLink, Info, AlertTriangle,
  Eye, EyeOff, ScrollText,
} from 'lucide-react'
import { createClient } from '@/lib/sb/client'
import { recordSongPlay, sessionStorageOrNull } from '@/lib/playCount'
import { ResultsAnnouncer } from '@/c/ui/ResultsAnnouncer'
import { SongLyricsView } from '@/c/sng/SongLyricsView'
import {
  localizeListeningSourceEmpty,
  localizeMediaSourceTooltip,
  localizeSpotifyPreviewNotice,
  localizeReadiness,
  type ListeningSource,
} from '@/lib/constants'
import { cn, formatDuration, shuffle } from '@/lib/utils'
import { useMediaController } from '@/lib/media/useMediaController'
import { derivePlayButtonState } from '@/lib/media/playerButtonState'
import { useTranslation } from '@/i18n/I18nProvider'
import type { SongWithProfile, ReadinessType } from '@/t/database'

import { useListeningPool } from './useListeningPool'
import { useResolvedSource } from './useResolvedSource'
import { ListeningModePanel } from './ListeningModePanel'

// ─── Component ─────────────────────────────────────────────

interface ListeningModeProps {
  /** Songs currently rendered by the page (server-loaded; already
   *  respecting the URL filters). The `current` source draws from
   *  this prop directly — no extra round-trip. */
  initialSongs: SongWithProfile[]
  /** Auth user id, or undefined for guests. Personal sources are
   *  blocked for guests with an inline GuestPrompt. */
  currentUserId: string | undefined
  /** Called when the user dismisses the player. Parent should
   *  unmount us so audio fully stops. */
  onClose: () => void
}

export function ListeningMode({
  initialSongs,
  currentUserId,
  onClose,
}: ListeningModeProps) {
  // v0.11.58 — every visible label + every aria-label + status copy
  // routed through the dictionary.
  const { t, locale } = useTranslation()

  // ── State ──────────────────────────────────────────────
  const [source, setSource] = useState<ListeningSource>('current')
  const [genreFilter, setGenreFilter] = useState<string>('')
  const [readinessFilter, setReadinessFilter] = useState<ReadinessType | ''>('')

  // Pool state lives in the useListeningPool hook (v0.11.79).
  const { currentPool, loadingSource, sourceError } = useListeningPool({
    initialSongs,
    currentUserId,
    source,
    fallbackErrorMessage: t('listening.err_load'),
  })

  const [queue, setQueue] = useState<SongWithProfile[]>([])
  const [currentIndex, setCurrentIndex] = useState(0)

  const [volume, setVolume] = useState(0.8)
  const [muted, setMuted] = useState(false)
  // Once the user has clicked play at least once in this session
  // we treat track-advance as "should auto-play the next one". Until
  // that point we never call .play() automatically — that avoids the
  // browser's autoplay block from firing on the very first track.
  const [hasUserInteracted, setHasUserInteracted] = useState(false)

  const [expanded, setExpanded] = useState(true)
  const [filtersOpen, setFiltersOpen] = useState(false)
  // 0.11.49 — user toggle for the YouTube video panel. Default
  // hidden = "audio-only radio" feel; clicking the eye icon shows
  // a small 140×79 preview while the YouTube track is playing.
  const [showVideo, setShowVideo] = useState(false)
  // 0.11.65 — user toggle for the read-along lyrics panel. Default
  // hidden = listening experience unchanged for users who don't
  // want lyrics; clicking the ScrollText icon opens a scrollable
  // panel above the compact strip showing the currently-playing
  // song's lyrics (or a polite "no lyrics available" empty state).
  // Persists across track changes within the session — if a user
  // turned lyrics on, they probably want them on for the next song
  // too. NOT persisted to localStorage; resets per session.
  const [showLyrics, setShowLyrics] = useState(false)
  // Auto-dismissing error toast (string + timestamp for keyed
  // re-render so repeated identical errors still re-trigger).
  const [toast, setToast] = useState<{ msg: string; ts: number } | null>(null)

  // Refs for the three media-driver mount points.
  const audioRef        = useRef<HTMLAudioElement | null>(null)
  const youtubeMountRef = useRef<HTMLDivElement   | null>(null)
  const spotifyMountRef = useRef<HTMLDivElement   | null>(null)

  const supabase = useMemo(() => createClient(), [])

  // ── Derived values ─────────────────────────────────────
  const isGuest = !currentUserId

  const filteredPool = useMemo(() => {
    return currentPool.filter((s) => {
      if (genreFilter     && s.genre     !== genreFilter)     return false
      if (readinessFilter && s.readiness !== readinessFilter) return false
      return true
    })
  }, [currentPool, genreFilter, readinessFilter])

  const currentSong: SongWithProfile | null = queue[currentIndex] ?? null
  const personalSourceBlocked = isGuest && source !== 'current'

  // ── Build/refresh the queue when the filtered pool changes ─
  useEffect(() => {
    const playingId = currentSong?.id
    const shuffled = shuffle(filteredPool)
    if (playingId) {
      const idx = shuffled.findIndex((s) => s.id === playingId)
      if (idx > 0) {
        const [moved] = shuffled.splice(idx, 1)
        shuffled.unshift(moved)
      }
    }
    setQueue(shuffled)
    setCurrentIndex(0)
    // We intentionally omit `currentSong` from deps — including it
    // would re-shuffle the queue on every track advance, defeating
    // the "stable random order" expectation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filteredPool])

  // ── Resolve the current track into a ResolvedSource ────────
  // For native songs this also signs the storage URL. The hook
  // owns the resolving leak fix from v0.11.78 — see useResolvedSource.ts.
  //
  // The advance-on-error callback re-creates each time queue.length
  // changes, which intentionally re-runs the resolve effect on
  // queue size changes (matching the pre-refactor deps).
  const advanceOnError = useCallback(() => {
    setCurrentIndex((idx) =>
      queue.length === 0 ? 0 : (idx + 1) % queue.length,
    )
  }, [queue.length])

  const { resolvedSource, resolving } = useResolvedSource({
    currentSong,
    supabase,
    advanceOnError,
  })

  // ── Wire up the media controller hook ──────────────────
  // The hook owns the three players; we pass the source and
  // callbacks. The hook auto-plays the next track once
  // hasUserInteracted is true.
  const handleEnded = useCallback(() => {
    setCurrentIndex((idx) =>
      queue.length === 0 ? 0 : (idx + 1) % queue.length,
    )
  }, [queue.length])

  const handleError = useCallback((msg: string) => {
    setToast({ msg, ts: Date.now() })
  }, [])

  // v0.11.58 — localized error sentences threaded into the media
  // controller. `useMemo` so the object identity is stable per locale,
  // matching the hook's `useEffect(..., [opts.errorMessages])` dep.
  const mediaErrorMessages = useMemo(() => ({
    notReady:           t('media.err_not_ready'),
    noAudioUrl:         t('media.err_no_audio_url'),
    youtubeUnavailable: t('media.err_youtube_unavail'),
    youtubeLoadFailed:  t('media.err_youtube_load'),
    spotifyUnavailable: t('media.err_spotify_unavail'),
    spotifyLoadFailed:  t('media.err_spotify_load'),
    audioFileFailed:    t('media.err_audio_file'),
  }), [t])

  const { play, pause, seek, isPlaying, currentTime, duration, isLoading } =
    useMediaController(resolvedSource, {
      audioRef,
      youtubeMountRef,
      spotifyMountRef,
      onEnded:           handleEnded,
      onError:           handleError,
      errorMessages:     mediaErrorMessages,
      volume,
      muted,
      hasUserInteracted,
    })

  // ── Count a play (v0.11.91) ────────────────────────────
  // Once per song per browser session, when a track actually starts —
  // isPlaying covers the native, YouTube and Spotify players alike.
  // Inert until m020 runs (OT-7); see src/lib/playCount.ts.
  useEffect(() => {
    if (isPlaying && currentSong) void recordSongPlay(supabase, sessionStorageOrNull(), currentSong.id)
  }, [isPlaying, currentSong, supabase])

  // ── Auto-dismiss toast after 3s ────────────────────────
  useEffect(() => {
    if (!toast) return
    const tm = setTimeout(() => setToast(null), 3000)
    return () => clearTimeout(tm)
  }, [toast])

  // ── Imperative actions ─────────────────────────────────
  const togglePlay = useCallback(() => {
    if (isPlaying) {
      pause()
    } else {
      void play().then((started) => {
        if (started) setHasUserInteracted(true)
      })
    }
  }, [isPlaying, play, pause])

  const next = useCallback(() => {
    setCurrentIndex((idx) =>
      queue.length === 0 ? 0 : (idx + 1) % queue.length,
    )
  }, [queue.length])

  const prev = useCallback(() => {
    if (currentTime > 3) {
      // Within the first 3 seconds, "previous" jumps to the prev
      // track; later in the song, it restarts the current track.
      seek(0)
      return
    }
    setCurrentIndex((idx) =>
      queue.length === 0 ? 0 : (idx - 1 + queue.length) % queue.length,
    )
  }, [currentTime, queue.length, seek])

  const reshuffle = useCallback(() => {
    setQueue((q) => {
      if (q.length <= 1) return q
      const [head, ...tail] = q
      const shuffledTail = shuffle(tail)
      return [head, ...shuffledTail]
    })
  }, [])

  const onSeekRange = (e: React.ChangeEvent<HTMLInputElement>) => {
    seek(Number(e.target.value))
  }

  // ── Render ─────────────────────────────────────────────

  const songCount = queue.length
  const emptyMessage =
    personalSourceBlocked
      ? null
      : songCount === 0
        ? localizeListeningSourceEmpty(source, locale)
        : null

  // For the source badge and conditional UI bits.
  const activeDriver = resolvedSource?.driver ?? null
  const sourceLabel  = resolvedSource?.sourceLabel ?? null

  // Track-loaded indicator for the central button. Both real
  // playback readiness (hook reports duration > 0 OR isPlaying)
  // and "resolved enough" (we have a ResolvedSource at all) count.
  const hasPlayableNow = !!resolvedSource

  return (
    <div
      className="fixed bottom-0 left-0 right-0 z-40 px-2 sm:px-4 pb-2 sm:pb-4 pointer-events-none"
      role="region"
      aria-label={t('listening.mode_aria')}
    >
      {/* Native audio element. Hidden — its UI is rendered by our chrome below.
          The `src` attribute is bound through the controller via audioRef. */}
      <audio ref={audioRef} preload="metadata" />

      {/*
        Polite live-region for the listening-mode queue (v0.11.61).
        Tracks `filteredPool.length` rather than `queue.length` —
        the two have identical length but `filteredPool` is the
        single source of truth (queue is a shuffled mirror updated
        in a separate effect, so there can be a one-frame gap where
        they disagree). The same neutral message is used for any
        count including 0 — switching sources to one that's still
        lazy-fetching briefly produces 0 before the data arrives,
        and we don't want the SR to hear the misleading "no songs
        match the filter" message in that loading window. The 400 ms
        debounce usually swallows that 0 → N transition into a
        single final announcement.
      */}
      <ResultsAnnouncer
        count={filteredPool.length}
        messageKey="a11y.results.listening_queue_count"
      />

      {/* Auto-dismissing error toast — anchored just above the player. */}
      {toast && (
        <div
          className="mx-auto max-w-5xl mb-2 pointer-events-auto"
          role="status"
          aria-live="polite"
        >
          <div
            className="inline-flex items-center gap-2 px-3 py-2 rounded-xl text-xs"
            style={{
              background: 'rgba(255,184,0,0.12)',
              border: '1px solid rgba(255,184,0,0.40)',
              color: '#FFE9A3',
              boxShadow: '0 4px 22px rgba(0,0,0,0.45)',
            }}
          >
            <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" />
            <span>{toast.msg}</span>
          </div>
        </div>
      )}

      <div
        className="mx-auto max-w-5xl rounded-2xl overflow-hidden pointer-events-auto"
        style={{
          background: 'rgba(10,10,16,0.85)',
          backdropFilter: 'blur(24px)',
          WebkitBackdropFilter: 'blur(24px)',
          border: '1px solid rgba(255,255,255,0.10)',
          boxShadow:
            '0 -8px 48px rgba(0,0,0,0.55), 0 0 0 1px rgba(0,229,255,0.06) inset',
        }}
      >
        {/* ── Read-along lyrics panel (v0.11.65) ───────────────
              Renders at the TOP of the player wrapper so it "grows
              upward" from the compact strip when toggled — similar
              to Spotify's "Now Playing → Lyrics" view. The panel
              is not part of the expanded sources/filters area
              below; it's a parallel disclosure that the user can
              open without expanding the source picker.

              When there is no `currentSong` (queue not yet
              resolved), the panel renders nothing — opening lyrics
              before a song is queued shouldn't flash an empty
              card.

              When there IS a currentSong but `lyrics` is empty,
              we render a small empty-state row instead of the full
              SongLyricsView (SongLyricsView returns null for empty
              lyrics, so without the explicit empty-state the panel
              would just disappear — confusing when the user just
              clicked the toggle expecting SOMETHING to appear).

              `key={currentSong.id}` on SongLyricsView forces a
              remount when the queue auto-advances to the next
              song. Effect: the scroll position inside the panel
              resets to top — so a user who scrolled to verse 3 of
              song A doesn't land at verse 3 of song B (which would
              be confusing and probably show the wrong stanza or
              the empty area past the end). React's reconciler does
              this for us; no useEffect needed in the shared view.
        */}
        {showLyrics && currentSong && (
          <div
            className="px-3 sm:px-4 pt-3 pb-1"
            style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}
          >
            {currentSong.lyrics?.trim() ? (
              <SongLyricsView
                key={currentSong.id}
                lyrics={currentSong.lyrics}
                lang={currentSong.lyrics_lang}
                headingLabel={t('songs.lyrics_section')}
                stanzaRoleLabel={t('lyrics.stanza_role')}
                idPrefix="listening-lyrics"
                scrollable
              />
            ) : (
              <div
                role="status"
                className="glass rounded-2xl p-4 text-sm text-white/65 text-center"
              >
                {t('listening.lyrics_empty')}
              </div>
            )}
          </div>
        )}

        {/* ── Compact strip (always visible) ──────────────── */}
        <div className="flex items-center gap-3 sm:gap-4 px-3 sm:px-4 py-2.5">
          {/* Cover / placeholder */}
          <div
            className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl overflow-hidden flex-shrink-0 flex items-center justify-center"
            style={{
              background:
                'linear-gradient(135deg, rgba(0,229,255,0.18), rgba(168,85,247,0.18))',
              border: '1px solid rgba(255,255,255,0.08)',
            }}
          >
            {currentSong?.cover_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={currentSong.cover_url}
                alt=""
                className="w-full h-full object-cover"
              />
            ) : (
              <Radio className="w-5 h-5 text-cyan-300/80" aria-hidden="true" />
            )}
          </div>

          {/* Track info */}
          <div className="flex-1 min-w-0">
            {currentSong ? (
              <>
                <div className="flex items-center gap-2 min-w-0">
                  <Link
                    href={`/songs/${currentSong.id}`}
                    className="text-sm sm:text-base font-bold text-white truncate hover:text-cyan-300 transition-colors"
                    title={currentSong.title}
                  >
                    {currentSong.title}
                  </Link>
                  <Link
                    href={`/songs/${currentSong.id}`}
                    className="hidden sm:inline-flex text-white/60 hover:text-cyan-300 transition-colors"
                    title={t('listening.open_song_title')}
                    aria-label={t('listening.open_song_title')}
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </Link>
                  {/* Source label badge — 0.11.49 */}
                  {sourceLabel && (
                    <span
                      className={cn(
                        'hidden md:inline-flex items-center text-[10px] font-semibold px-1.5 py-0.5 rounded-md border',
                        sourceLabel === 'MP3'     && 'bg-cyan-400/10 border-cyan-400/40 text-cyan-200',
                        sourceLabel === 'Suno'    && 'bg-violet-400/10 border-violet-400/40 text-violet-200',
                        sourceLabel === 'YouTube' && 'bg-red-400/10 border-red-400/40 text-red-200',
                        sourceLabel === 'Spotify' && 'bg-lime-400/10 border-lime-400/40 text-lime-200',
                      )}
                      title={localizeMediaSourceTooltip(sourceLabel, locale)}
                    >
                      {sourceLabel}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5 text-[11px] sm:text-xs text-white/55 truncate">
                  <span className="truncate">
                    {currentSong.profiles?.display_name ||
                      currentSong.profiles?.username ||
                      t('listening.creator_fallback')}
                  </span>
                  {currentSong.genre && (
                    <>
                      <span className="text-white/55">·</span>
                      <span className="truncate">{currentSong.genre}</span>
                    </>
                  )}
                  {currentSong.readiness && (
                    <>
                      <span className="text-white/55 hidden sm:inline">·</span>
                      <span className="hidden sm:inline truncate">
                        {localizeReadiness(currentSong.readiness, locale)}
                      </span>
                    </>
                  )}
                </div>
              </>
            ) : (
              <div className="text-sm text-white/55 truncate">
                {loadingSource
                  ? t('listening.loading_library')
                  : resolving
                    ? t('listening.preparing_song')
                    : sourceError
                      ? sourceError
                      : t('listening.no_song')}
              </div>
            )}
          </div>

          {/* Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
            <button
              type="button"
              onClick={prev}
              disabled={songCount === 0}
              className="text-white/55 hover:text-white disabled:opacity-30 disabled:hover:text-white/55 transition-colors p-1.5"
              aria-label={t('listening.prev_aria')}
              title={t('listening.prev_aria')}
            >
              <SkipBack className="w-4 h-4" />
            </button>
            {/*
              v0.11.78 — play/pause button hardened against stuck-spinner bug.
              The contract is encoded in `derivePlayButtonState`
              (src/lib/media/playerButtonState.ts) and pinned by tests in
              `src/test/player-button-state.test.ts`. See Root-Cause Log
              §0.11.78-A for the underlying state leaks that motivated this
              defensive change.

              Rule: when `isPlaying` is true, the button ALWAYS shows the Pause
              icon and is ALWAYS enabled. Otherwise the spinner state shows
              only when truly waiting (resolving or loading AND nothing is
              playing yet).
            */}
            {(() => {
              const btn = derivePlayButtonState({
                isPlaying,
                resolving,
                isLoading,
                hasPlayableNow,
              })
              return (
                <button
                  type="button"
                  onClick={togglePlay}
                  disabled={btn.disabled}
                  className={cn(
                    'w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center transition-all',
                    hasPlayableNow
                      ? 'bg-cyan-400 text-black shadow-[0_0_22px_rgba(0,229,255,0.45)] hover:brightness-110'
                      : 'bg-white/10 text-white/55',
                  )}
                  aria-label={isPlaying ? t('listening.pause_aria') : t('listening.play_aria')}
                  title={isPlaying ? t('listening.pause_aria') : t('listening.play_aria')}
                >
                  {btn.icon === 'pause' ? (
                    <Pause className="w-4 h-4" />
                  ) : btn.icon === 'loader' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Play className="w-4 h-4 mr-[-2px]" />
                  )}
                </button>
              )
            })()}
            <button
              type="button"
              onClick={next}
              disabled={songCount === 0}
              className="text-white/55 hover:text-white disabled:opacity-30 disabled:hover:text-white/55 transition-colors p-1.5"
              aria-label={t('listening.next_aria')}
              title={t('listening.next_aria')}
            >
              <SkipForward className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={reshuffle}
              disabled={songCount <= 1}
              className="hidden sm:inline-flex text-white/55 hover:text-violet-300 disabled:opacity-30 disabled:hover:text-white/55 transition-colors p-1.5"
              aria-label={t('listening.shuffle_aria')}
              title={t('listening.shuffle_title')}
            >
              <Shuffle className="w-4 h-4" />
            </button>

            <div
              className="hidden sm:inline-flex items-center w-px h-6 mx-1"
              style={{ background: 'rgba(255,255,255,0.10)' }}
              aria-hidden="true"
            />

            {/*
              Lyrics-panel toggle — v0.11.65.

              Renders for every track (whether or not the track has
              lyrics text). Reasoning: the toggle controls the panel's
              VISIBILITY, not the lyric's availability. When the panel
              is open and the current track has no lyrics, the panel
              itself shows a polite "no lyrics available" empty state.

              `aria-pressed` is the correct ARIA pattern for a toggle
              button (vs `aria-expanded`, which is for disclosure
              widgets whose related content is conceptually NESTED
              inside the trigger — our panel is a sibling, not a child).
            */}
            <button
              type="button"
              onClick={() => setShowLyrics((v) => !v)}
              className={cn(
                'transition-colors p-1.5',
                showLyrics
                  ? 'text-cyan-300 hover:text-cyan-200'
                  : 'text-white/55 hover:text-white',
              )}
              aria-pressed={showLyrics}
              aria-label={
                showLyrics
                  ? t('listening.lyrics_hide_aria')
                  : t('listening.lyrics_show_aria')
              }
              title={
                showLyrics
                  ? t('listening.lyrics_hide_title')
                  : t('listening.lyrics_show_title')
              }
            >
              <ScrollText className="w-4 h-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="text-white/55 hover:text-white transition-colors p-1.5"
              aria-label={expanded ? t('listening.minimize_aria') : t('listening.expand_aria')}
              aria-expanded={expanded}
              title={expanded ? t('listening.minimize_title') : t('listening.expand_title')}
            >
              {expanded ? (
                <ChevronDown className="w-4 h-4" />
              ) : (
                <ChevronUp className="w-4 h-4" />
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="text-white/55 hover:text-red-400 transition-colors p-1.5"
              aria-label={t('listening.close_aria')}
              title={t('listening.close_title')}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* ── Progress bar — shown when we have a track ─────── */}
        {hasPlayableNow && activeDriver !== 'spotify' && (
          <div className="px-3 sm:px-4 pb-1">
            <div className="flex items-center gap-2 text-[10px] text-white/60" dir="ltr">
              <span className="font-mono w-10 text-right">
                {formatDuration(Math.floor(currentTime))}
              </span>
              <input
                type="range"
                min={0}
                max={duration || 100}
                step={0.1}
                value={currentTime}
                onChange={onSeekRange}
                aria-label={t('listening.position_aria')}
                className="flex-1 h-1 appearance-none bg-white/10 rounded-full cursor-pointer
                  [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3
                  [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:bg-cyan-400
                  [&::-webkit-slider-thumb]:rounded-full
                  [&::-webkit-slider-thumb]:shadow-[0_0_12px_rgba(0,229,255,0.55)]"
              />
              <span className="font-mono w-10">
                {formatDuration(Math.floor(duration))}
              </span>
            </div>
          </div>
        )}

        {/* ── Spotify mount — STABLE across songs (v0.11.50).
              Until 0.11.50 this block was inside `{activeDriver === 'spotify' && ...}`,
              which meant the mount div entered/left the DOM each time the driver
              changed. React would unmount the wrapper, taking the Spotify iframe
              that the Spotify IFrame Controller had injected into it with it, but
              the controller singleton kept holding the (now orphaned) iframe
              reference. Subsequent Spotify songs would try to drive a dead iframe.

              0.11.50 keeps the wrapper rendered the whole time ListeningMode is
              open and only switches its visibility. When Spotify isn't the active
              driver, the wrapper sits offscreen (the standard `left:-9999`/`top:-9999`
              trick, not `display:none`, because some browsers pause audio in
              display:none subtrees). ─────────────────────────────────────────── */}
        <div
          className={activeDriver === 'spotify' ? 'px-3 sm:px-4 pb-2' : ''}
          style={
            activeDriver === 'spotify'
              ? undefined
              : { position: 'fixed', left: -9999, top: -9999, width: 1, height: 1, pointerEvents: 'none' }
          }
          aria-hidden={activeDriver !== 'spotify'}
        >
          <div
            ref={spotifyMountRef}
            className={activeDriver === 'spotify' ? 'rounded-xl overflow-hidden' : ''}
            style={
              activeDriver === 'spotify'
                ? { background: 'rgba(0,0,0,0.40)' }
                : { width: 1, height: 1 }
            }
            aria-label={t('listening.spotify_player_aria')}
          />
          {activeDriver === 'spotify' && (
            <div
              className="mt-1.5 inline-flex items-start gap-1.5 text-[10px] text-amber-200/85 leading-snug"
              role="note"
            >
              <Info className="w-3 h-3 mt-0.5 flex-shrink-0" />
              <span>{localizeSpotifyPreviewNotice(locale)}</span>
            </div>
          )}
        </div>

        {/* ── YouTube mount — STABLE across songs (v0.11.50).
              Same problem as Spotify above and slightly worse: YT.Player replaces
              its mount node with an <iframe>, so once unmounted by React the
              ytPlayerRef.current handle still exists but points at a dead iframe.
              The user-reported symptoms were:
                (1) song doesn't play and toggling video shows a black frame
                    → controller raced the JSX, mountEl was null, error path taken;
                (2) song plays fine but video can't load
                    → iframe rendered at the constructor's 640×360, wrapper was
                      240×135 with no overflow, so the visible area was a black
                      slice of the iframe before video framed up.
              Both fixed here: mount always present; iframe constructed at 240×135
              to match the visible state (see useMediaController.ts).

              Three visibility states (CSS only, no DOM change):
                • not YT driver               → wrapper offscreen (1×1 fixed)
                • YT driver, video hidden     → wrapper offscreen but audio plays
                • YT driver, video showing    → inline 240×135 ─────────────────── */}
        {(() => {
          const ytVisible = activeDriver === 'youtube' && showVideo
          return (
            <div
              className={ytVisible ? 'px-3 sm:px-4 pb-2 transition-all' : ''}
              style={
                ytVisible
                  ? undefined
                  : { position: 'fixed', left: -9999, top: -9999, width: 1, height: 1, pointerEvents: 'none' }
              }
              aria-hidden={!ytVisible}
            >
              <div
                ref={youtubeMountRef}
                className={ytVisible ? 'rounded-xl overflow-hidden mx-auto' : ''}
                style={
                  ytVisible
                    ? { width: 240, height: 135, background: '#000' }
                    : { width: 1, height: 1 }
                }
                aria-label={t('listening.youtube_player_aria')}
              />
            </div>
          )
        })()}

        {/* Video toggle pill — only when YouTube driver is active. */}
        {activeDriver === 'youtube' && (
          <div className="px-3 sm:px-4 pb-2 flex justify-end">
            <button
              type="button"
              onClick={() => setShowVideo((v) => !v)}
              className="inline-flex items-center gap-1.5 text-[11px] text-white/55 hover:text-white transition-colors px-2 py-1 rounded-md border border-white/10 hover:border-white/30"
              aria-pressed={showVideo}
              title={showVideo ? t('listening.video_hide_title') : t('listening.video_show_title')}
            >
              {showVideo ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
              {showVideo ? t('listening.video_hide_btn') : t('listening.video_show_btn')}
            </button>
          </div>
        )}

        {/* ── Expanded panel (sources + filters + queue info) ─ */}
        {expanded && (
          <ListeningModePanel
            source={source}
            onSourceChange={setSource}
            genreFilter={genreFilter}
            onGenreFilterChange={setGenreFilter}
            readinessFilter={readinessFilter}
            onReadinessFilterChange={setReadinessFilter}
            isGuest={isGuest}
            personalSourceBlocked={personalSourceBlocked}
            sourceError={sourceError}
            songCount={songCount}
            currentIndex={currentIndex}
            currentSong={currentSong}
            loadingSource={loadingSource}
            emptyMessage={emptyMessage}
            filtersOpen={filtersOpen}
            onFiltersOpenChange={setFiltersOpen}
            volume={volume}
            onVolumeChange={setVolume}
            muted={muted}
            onMutedToggle={() => setMuted((m) => !m)}
          />
        )}
      </div>
    </div>
  )
}
