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
//
//   0.11.97 — second split (status-board C-7, 856 → ~300 lines),
//             behaviour lock written first
//             (src/test/listening-mode.render.test.tsx). Moved
//             verbatim into src/c/sng/listening/:
//               • useListeningQueue.ts   — queue + shuffle effect +
//                                          advance / previous / reshuffle
//               • ListeningLyricsPanel   — read-along lyrics
//               • ListeningTrackInfo     — cover + title / creator /
//                                          badge / empty message
//               • ListeningControls      — transport + toggles
//               • ListeningProgress      — time + seek slider
//               • ListeningEmbeds        — Spotify / YouTube mounts +
//                                          video toggle
//             What stays here: state, the pool / resolver / media
//             controller wiring, the play counter, the toast, and
//             the layout.
// ============================================================

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AlertTriangle } from 'lucide-react'
import { createClient } from '@/lib/sb/client'
import { recordSongPlay, sessionStorageOrNull } from '@/lib/playCount'
import { ResultsAnnouncer } from '@/c/ui/ResultsAnnouncer'
import { localizeListeningSourceEmpty, type ListeningSource } from '@/lib/constants'
import { useMediaController } from '@/lib/media/useMediaController'
import { useTranslation } from '@/i18n/I18nProvider'
import type { SongWithProfile, ReadinessType } from '@/t/database'

import { useListeningPool } from './useListeningPool'
import { useResolvedSource } from './useResolvedSource'
import { ListeningModePanel } from './ListeningModePanel'
import { useListeningQueue } from './listening/useListeningQueue'
import { ListeningLyricsPanel } from './listening/ListeningLyricsPanel'
import { ListeningTrackInfo } from './listening/ListeningTrackInfo'
import { ListeningControls } from './listening/ListeningControls'
import { ListeningProgress } from './listening/ListeningProgress'
import { ListeningEmbeds } from './listening/ListeningEmbeds'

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
  /** v0.11.108 (§0.11.108-B) — set on a creator's profile: the queue is
   *  only that creator's songs (`initialSongs`), and the saves /
   *  creators / recommended sources are not offered. */
  creatorName?: string
}

export function ListeningMode({
  initialSongs,
  currentUserId,
  onClose,
  creatorName,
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

  const [volume, setVolume] = useState(0.8)
  const [muted, setMuted] = useState(false)
  // Once the user has clicked play at least once in this session
  // we treat track-advance as "should auto-play the next one". Until
  // that point we never call .play() automatically — that avoids the
  // browser's autoplay block from firing on the very first track.
  const [hasUserInteracted, setHasUserInteracted] = useState(false)

  const [expanded, setExpanded] = useState(true)
  const [filtersOpen, setFiltersOpen] = useState(false)
  // 0.11.49 — YouTube video panel; hidden by default ("radio" feel).
  const [showVideo, setShowVideo] = useState(false)
  // 0.11.65 — read-along lyrics panel; persists across tracks within
  // the session, not across sessions.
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

  // The queue (shuffled filtered pool, playing song kept first) and
  // its moves live in useListeningQueue (v0.11.97).
  const { queue, currentIndex, currentSong, advance, previous, reshuffle } = useListeningQueue(filteredPool)
  const personalSourceBlocked = isGuest && source !== 'current'

  // ── Stop after a full lap of failures (v0.11.109, §0.11.109-A) ──
  // A track that fails (YouTube blocked, offline, a missing file) moves
  // on by itself. When EVERY song fails, that used to go round the queue
  // forever. Automatic moves past songs that never played are counted;
  // once they cover the whole queue we stop and say so. A song that
  // plays, any transport button, or a new queue starts again from zero.
  const autoSkipsRef = useRef(0)
  const playedRef = useRef(false)
  const [allFailed, setAllFailed] = useState(false)
  const resetSkips = useCallback(() => {
    autoSkipsRef.current = 0
    setAllFailed(false)
  }, [])
  const autoAdvance = useCallback(() => {
    if (playedRef.current) {
      autoSkipsRef.current = 0
      advance()
      return
    }
    autoSkipsRef.current += 1
    if (autoSkipsRef.current >= queue.length) {
      setAllFailed(true)
      return
    }
    advance()
  }, [advance, queue.length])
  useEffect(() => { playedRef.current = false }, [currentSong])
  useEffect(() => { resetSkips() }, [filteredPool, resetSkips])

  // ── Resolve the current track into a ResolvedSource ────────
  // For native songs this also signs the storage URL. The hook
  // owns the resolving leak fix from v0.11.78 — see useResolvedSource.ts.
  // `advance` re-creates when queue.length changes, which
  // intentionally re-runs the resolve effect on queue size changes.
  const { resolvedSource, resolving } = useResolvedSource({
    currentSong,
    supabase,
    advanceOnError: autoAdvance,
  })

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

  // The hook owns the three players and auto-plays the next track
  // once hasUserInteracted is true.
  const { play, pause, seek, isPlaying, currentTime, duration, isLoading } =
    useMediaController(resolvedSource, {
      audioRef,
      youtubeMountRef,
      spotifyMountRef,
      onEnded:           autoAdvance,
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

  // A song that actually plays clears the failure count.
  useEffect(() => {
    if (!isPlaying) return
    playedRef.current = true
    resetSkips()
  }, [isPlaying, resetSkips])

  // ── Auto-dismiss toast after 3s ────────────────────────
  useEffect(() => {
    if (!toast) return
    const tm = setTimeout(() => setToast(null), 3000)
    return () => clearTimeout(tm)
  }, [toast])

  // ── Imperative actions ─────────────────────────────────
  const togglePlay = useCallback(() => {
    resetSkips()
    if (isPlaying) {
      pause()
    } else {
      void play().then((started) => {
        if (started) setHasUserInteracted(true)
      })
    }
  }, [isPlaying, play, pause, resetSkips])

  // The buttons are the visitor's choice: they also start a fresh count.
  const next = useCallback(() => { resetSkips(); advance() }, [resetSkips, advance])

  // Within the first 3 seconds "previous" goes to the previous track;
  // later in the song it restarts the current one.
  const prev = useCallback(() => { resetSkips(); previous(currentTime, seek) }, [resetSkips, previous, currentTime, seek])

  // ── Render ─────────────────────────────────────────────

  const songCount = queue.length
  const emptyMessage =
    personalSourceBlocked
      ? null
      : songCount === 0
        ? creatorName
          ? t('listening.creator_empty').replace('{name}', creatorName)
          : localizeListeningSourceEmpty(source, locale)
        : null

  // For the source badge and conditional UI bits.
  const activeDriver = resolvedSource?.driver ?? null
  const sourceLabel  = resolvedSource?.sourceLabel ?? null

  // Track-loaded indicator for the central button: we have a
  // ResolvedSource at all.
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

      {/* Polite live-region for the queue (v0.11.61). Tracks
          `filteredPool.length` — the single source of truth (the
          queue is a shuffled mirror set one effect later). The 400 ms
          debounce swallows the 0 → N transition while a source loads. */}
      <ResultsAnnouncer
        count={filteredPool.length}
        messageKey="a11y.results.listening_queue_count"
      />

      {/* Every song in the queue failed — stays until something plays or
          the visitor presses a button (v0.11.109). */}
      {allFailed && (
        <div className="mx-auto max-w-5xl mb-2 pointer-events-auto" role="alert">
          <div
            className="inline-flex items-center gap-2 px-3 py-2 rounded-xl text-xs"
            style={{
              background: 'rgba(255,184,0,0.12)',
              border: '1px solid rgba(255,184,0,0.40)',
              color: '#FFE9A3',
              boxShadow: '0 4px 22px rgba(0,0,0,0.45)',
            }}
          >
            <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" aria-hidden="true" />
            <span>{t('listening.all_failed')}</span>
          </div>
        </div>
      )}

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
        {/* Read-along lyrics (v0.11.65) — grows upward from the strip;
            nothing until a song is queued. */}
        {showLyrics && currentSong && <ListeningLyricsPanel song={currentSong} />}

        {/* ── Compact strip (always visible) ──────────────── */}
        <div className="flex items-center gap-3 sm:gap-4 px-3 sm:px-4 py-2.5">
          <ListeningTrackInfo
            song={currentSong}
            sourceLabel={sourceLabel}
            loadingSource={loadingSource}
            resolving={resolving}
            sourceError={sourceError}
          />
          <ListeningControls
            songCount={songCount}
            isPlaying={isPlaying}
            resolving={resolving}
            isLoading={isLoading}
            hasPlayableNow={hasPlayableNow}
            showLyrics={showLyrics}
            expanded={expanded}
            onPrev={prev}
            onTogglePlay={togglePlay}
            onNext={next}
            onReshuffle={reshuffle}
            onToggleLyrics={() => setShowLyrics((v) => !v)}
            onToggleExpanded={() => setExpanded((v) => !v)}
            onClose={onClose}
          />
        </div>

        {/* ── Progress bar — shown when we have a track ─────── */}
        {hasPlayableNow && activeDriver !== 'spotify' && (
          <ListeningProgress currentTime={currentTime} duration={duration} onSeek={seek} />
        )}

        {/* ── Spotify / YouTube mounts — STABLE across songs (v0.11.50) */}
        <ListeningEmbeds
          activeDriver={activeDriver}
          showVideo={showVideo}
          onToggleVideo={() => setShowVideo((v) => !v)}
          spotifyMountRef={spotifyMountRef}
          youtubeMountRef={youtubeMountRef}
        />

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
            creatorName={creatorName}
          />
        )}
      </div>
    </div>
  )
}
