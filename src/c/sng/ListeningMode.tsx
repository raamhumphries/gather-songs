'use client'

// ============================================================
// ListeningMode (0.11.46 → 0.11.48 hotfix → 0.11.49 multi-driver)
//
// A sticky bottom "radio"-style player surfaced from /songs.
//
// History of this file:
//
//   0.11.46 — initial implementation. Native HTMLAudioElement
//             only; the queue was filtered to songs with a
//             primary `audio/*` file. YouTube/Spotify/Suno-only
//             songs were intentionally dropped.
//
//   0.11.48 — CRITICAL hotfix: the 0.11.46 `<audio>` element
//             was rendered with NO `src` attribute, and no
//             effect ever assigned `audioRef.current.src`. The
//             `currentSrc` state was computed and signed
//             correctly, but never reached the DOM element, so
//             `el.load()` and `el.play()` operated on a
//             source-less audio element and silently failed
//             with "no supported source". Even file-uploaded
//             songs that made it into the queue could not play.
//             Fix: bind `src` via JSX (same pattern as
//             SongPlayer.tsx). Documented in the Root-Cause Log.
//
//   0.11.49 — Multi-driver refactor. The queue now accepts
//             ALL four song formats — uploaded audio file,
//             Suno URL, YouTube URL, Spotify track URL — each
//             played through the most appropriate driver:
//             native <audio> for uploaded / Suno, YouTube
//             IFrame Player API for YouTube, Spotify IFrame
//             API for Spotify. The driver logic lives in
//             `useMediaController`; this component is just
//             the UI shell + queue management.
//
// Source pools (unchanged from 0.11.46):
//
//   1. current     — songs already loaded by the page's filters
//                    (server prop). Available to guests.
//   2. saves       — songs the user has saved (auth only).
//   3. creators    — songs by creators the user has saved at
//                    least one song from (auth only).
//   4. recommended — songs matching the genres OR creators of
//                    the user's saves, minus already-saved songs
//                    (auth only).
//
// Two layered micro-filters narrow whatever pool is active:
//   • genre        (any value from GENRES[] or '')
//   • readiness    (ReadinessType or '')
//
// Audio source restriction: REMOVED in 0.11.49. The queue
// includes songs as long as `resolveSource(song)` returns
// non-null — i.e. as long as ANY of the four candidates is
// present and parseable. Lyrics-only songs with no external
// URL are still excluded.
//
// Signed URLs: uploaded audio files live in the PRIVATE
// `song-files` bucket; the m002 storage policy allows anon
// SELECT for files attached to public songs, so
// `createSignedUrl` works for guests on the `current` pool too.
//
// Hook order: strictly top-of-function before any conditional
// return (project rule).
// ============================================================

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { LLink as Link } from '@/c/ui/LLink'
import {
  Play, Pause, SkipBack, SkipForward, Shuffle,
  Volume2, VolumeX, X, ChevronDown, ChevronUp,
  Loader2, Radio, Heart, Users, Sparkles, Music2,
  ExternalLink, Info, ListFilter, AlertTriangle,
  Eye, EyeOff, ScrollText,
} from 'lucide-react'
import { createClient } from '@/lib/sb/client'
import { GuestPrompt } from '@/c/ui/GuestPrompt'
import { ResultsAnnouncer } from '@/c/ui/ResultsAnnouncer'
import { SongLyricsView } from '@/c/sng/SongLyricsView'
import {
  GENRES,
  READINESS_LABELS,
  LISTENING_SOURCE_LABELS,
  LISTENING_SOURCE_SHORT_LABELS,
  LISTENING_SOURCE_DESCRIPTIONS,
  LISTENING_SOURCE_EMPTY_MESSAGES,
  MEDIA_SOURCE_TOOLTIPS,
  SPOTIFY_PREVIEW_NOTICE,
  localizeGenre,
  localizeReadiness,
  localizeListeningSourceLabel,
  localizeListeningSourceShortLabel,
  localizeListeningSourceDescription,
  localizeListeningSourceEmpty,
  localizeListeningGuestBlock,
  localizeMediaSourceTooltip,
  localizeSpotifyPreviewNotice,
  type ListeningSource,
} from '@/lib/constants'
import { cn, formatDuration, shuffle } from '@/lib/utils'
import { resolveSource, isPlayable, type ResolvedSource } from '@/lib/media/resolveSource'
import { useMediaController } from '@/lib/media/useMediaController'
import { derivePlayButtonState } from '@/lib/media/playerButtonState'
import { useTranslation } from '@/i18n/I18nProvider'
import type { SongWithProfile, ReadinessType } from '@/t/database'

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

const SOURCE_ICONS: Record<ListeningSource, React.ComponentType<{ className?: string }>> = {
  current:     ListFilter,
  saves:       Heart,
  creators:    Users,
  recommended: Sparkles,
}

export function ListeningMode({
  initialSongs,
  currentUserId,
  onClose,
}: ListeningModeProps) {
  // v0.11.58 — every visible label + every aria-label + status copy
  // routed through the dictionary. The source-picker labels + tooltips
  // + empty messages + the Spotify-preview banner + the
  // media-source-unavailable tooltip all derive from the
  // `localizeListening*` / `localizeMediaSourceTooltip` /
  // `localizeSpotifyPreviewNotice` helpers in `lib/constants.ts` so the
  // text flips per locale even though the underlying enum/source value
  // is the canonical English code.
  const { t, locale } = useTranslation()

  // ── State ──────────────────────────────────────────────
  const [source, setSource] = useState<ListeningSource>('current')
  const [genreFilter, setGenreFilter] = useState<string>('')
  const [readinessFilter, setReadinessFilter] = useState<ReadinessType | ''>('')

  // Cached pools per source. `current` is seeded from props; the
  // other three are lazy-fetched on first selection and stay cached
  // until the player is closed.
  const [poolBySource, setPoolBySource] = useState<Record<ListeningSource, SongWithProfile[] | null>>({
    current: initialSongs.filter(isPlayable),
    saves: null,
    creators: null,
    recommended: null,
  })
  const [loadingSource, setLoadingSource] = useState(false)
  const [sourceError, setSourceError] = useState<string | null>(null)

  const [queue, setQueue] = useState<SongWithProfile[]>([])
  const [currentIndex, setCurrentIndex] = useState(0)
  // ResolvedSource for the currently-playing track. Includes any
  // already-signed storage URL for native sources. Null until the
  // resolution effect produces it.
  const [resolvedSource, setResolvedSource] = useState<ResolvedSource | null>(null)
  const [resolving, setResolving] = useState(false)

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
  const currentPool = poolBySource[source] ?? []

  const filteredPool = useMemo(() => {
    return currentPool.filter((s) => {
      if (genreFilter     && s.genre     !== genreFilter)     return false
      if (readinessFilter && s.readiness !== readinessFilter) return false
      return true
    })
  }, [currentPool, genreFilter, readinessFilter])

  const currentSong: SongWithProfile | null = queue[currentIndex] ?? null
  const personalSourceBlocked = isGuest && source !== 'current'

  // ── Sync `current` pool when initialSongs prop changes ─
  // The page filters live in URL params and re-render the parent
  // server component; the new song list arrives as a new prop.
  useEffect(() => {
    setPoolBySource((prev) => ({
      ...prev,
      current: initialSongs.filter(isPlayable),
    }))
  }, [initialSongs])

  // ── Fetch pool lazily on source change ─────────────────
  useEffect(() => {
    if (source === 'current') return
    if (!currentUserId) return
    if (poolBySource[source] !== null) return

    let cancelled = false
    setLoadingSource(true)
    setSourceError(null)

    void (async () => {
      try {
        let pool: SongWithProfile[] = []

        if (source === 'saves') {
          const { data, error } = await supabase
            .from('song_saves')
            .select(
              `songs (
                 *,
                 profiles:owner_id (id, username, display_name, avatar_url),
                 song_tags (id, tag),
                 song_files (id, song_id, owner_id, file_path, file_name, file_type, file_size_bytes, is_primary, created_at)
               )`,
            )
            .eq('user_id', currentUserId)
            .order('created_at', { ascending: false })
          if (error) throw error
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          pool = ((data as any[] | null) ?? [])
            .map((row) => row.songs as SongWithProfile)
            .filter(Boolean)
        } else if (source === 'creators') {
          const { data: savesData, error: savesErr } = await supabase
            .from('song_saves')
            .select('songs (owner_id)')
            .eq('user_id', currentUserId)
          if (savesErr) throw savesErr
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const ownerIds = Array.from(
            new Set(
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              ((savesData as any[] | null) ?? [])
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                .map((row: any) => row.songs?.owner_id)
                .filter(Boolean) as string[],
            ),
          )
          if (ownerIds.length === 0) {
            pool = []
          } else {
            const { data, error } = await supabase
              .from('songs')
              .select(
                `*,
                 profiles:owner_id (id, username, display_name, avatar_url),
                 song_tags (id, tag),
                 song_files (id, song_id, owner_id, file_path, file_name, file_type, file_size_bytes, is_primary, created_at)`,
              )
              .in('owner_id', ownerIds)
              .eq('is_public', true)
              .order('created_at', { ascending: false })
              .limit(200)
            if (error) throw error
            pool = (data as SongWithProfile[] | null) ?? []
          }
        } else if (source === 'recommended') {
          const { data: savesData, error: savesErr } = await supabase
            .from('song_saves')
            .select('songs (id, owner_id, genre)')
            .eq('user_id', currentUserId)
          if (savesErr) throw savesErr
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const saved = ((savesData as any[] | null) ?? [])
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            .map((row: any) => row.songs)
            .filter(Boolean) as Array<{ id: string; owner_id: string; genre: string | null }>
          const savedIds = saved.map((s) => s.id)
          const ownerIds = Array.from(new Set(saved.map((s) => s.owner_id)))
          const genres = Array.from(
            new Set(saved.map((s) => s.genre).filter((g): g is string => !!g)),
          )

          if (ownerIds.length === 0 && genres.length === 0) {
            pool = []
          } else {
            const orParts: string[] = []
            if (genres.length > 0) {
              const csv = genres
                .map((g) => `"${g.replace(/"/g, '\\"')}"`)
                .join(',')
              orParts.push(`genre.in.(${csv})`)
            }
            if (ownerIds.length > 0) {
              orParts.push(`owner_id.in.(${ownerIds.join(',')})`)
            }

            let q = supabase
              .from('songs')
              .select(
                `*,
                 profiles:owner_id (id, username, display_name, avatar_url),
                 song_tags (id, tag),
                 song_files (id, song_id, owner_id, file_path, file_name, file_type, file_size_bytes, is_primary, created_at)`,
              )
              .eq('is_public', true)
              .or(orParts.join(','))
              .order('created_at', { ascending: false })
              .limit(200)
            if (savedIds.length > 0) {
              q = q.not('id', 'in', `(${savedIds.join(',')})`)
            }
            const { data, error } = await q
            if (error) throw error
            pool = (data as SongWithProfile[] | null) ?? []
          }
        }

        if (cancelled) return
        // 0.11.49 — filter via isPlayable (any of 4 sources)
        // instead of the old hasPlayableAudio (file-only).
        const playable = pool.filter(isPlayable)
        setPoolBySource((prev) => ({ ...prev, [source]: playable }))
      } catch (e) {
        if (cancelled) return
        const msg =
          e instanceof Error ? e.message : t('listening.err_load')
        setSourceError(msg)
        setPoolBySource((prev) => ({ ...prev, [source]: [] }))
      } finally {
        if (!cancelled) setLoadingSource(false)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [source, currentUserId, supabase, poolBySource])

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
  // For native songs, this also signs the storage URL.
  // Re-runs only on currentSong identity change.
  //
  // v0.11.78 — resolving leak fix. The previous version of this
  // effect only called `setResolving(false)` inside the success/error
  // branches of the async signing IIFE. Every OTHER exit path —
  // `!currentSong`, `!initial`, non-native source, `!audioFilePath`,
  // AND the `cancelled` early-return inside the async IIFE — left
  // `resolving` at whatever its previous value was. If the user
  // started on a native (signing-pending) track and then rapidly
  // advanced to a non-native track BEFORE signing completed, the
  // sequence was:
  //   1. Native effect: `setResolving(true)`. Signing in flight.
  //   2. User clicks next → non-native track.
  //   3. Cleanup fires: `cancelled = true`. New effect body runs.
  //   4. Non-native branch: `setResolvedSource(initial); return`.
  //      `setResolving(false)` was never called.
  //   5. Old signing eventually resolves → `if (cancelled) return`
  //      early-return WITHOUT clearing resolving.
  // Result: `resolving` stuck true forever. Combined with the play
  // button's old disable/icon logic, that locked the user out of
  // pausing. The button fix above is the visible UX fix; this is
  // the underlying state-leak fix.
  //
  // Pattern adopted: `setResolving(false)` at the TOP of every
  // non-signing branch (idempotent, safe to call when already false)
  // PLUS the existing reset inside the async IIFE. The combination
  // guarantees `resolving` is correctly cleared regardless of which
  // path the effect takes.
  useEffect(() => {
    let cancelled = false
    if (!currentSong) {
      setResolvedSource(null)
      setResolving(false)
      return
    }
    const initial = resolveSource(currentSong)
    if (!initial) {
      // Shouldn't happen — pool filtering already removed these,
      // but be safe.
      setResolvedSource(null)
      setResolving(false)
      setCurrentIndex((idx) =>
        queue.length === 0 ? 0 : (idx + 1) % queue.length,
      )
      return
    }

    // Non-native sources (or Suno with directAudioUrl) are
    // immediately ready.
    if (initial.driver !== 'native' || initial.directAudioUrl) {
      setResolvedSource(initial)
      setResolving(false)
      return
    }

    // Native source from an uploaded file — sign the storage URL.
    if (!initial.audioFilePath) {
      // Shouldn't happen given the resolver, but defensive.
      setResolvedSource(null)
      setResolving(false)
      setCurrentIndex((idx) =>
        queue.length === 0 ? 0 : (idx + 1) % queue.length,
      )
      return
    }
    setResolving(true)
    void (async () => {
      const { data, error } = await supabase
        .storage
        .from('song-files')
        .createSignedUrl(initial.audioFilePath!, 3600)
      if (cancelled) {
        // v0.11.78 — clear resolving even on cancel so the next
        // non-native track doesn't inherit a stuck spinner. The
        // new effect body (if it ran) will have its own correct
        // value via the branches above; this is the failsafe.
        setResolving(false)
        return
      }
      if (error || !data?.signedUrl) {
        // The storage-policy guard rejected this file (e.g. the
        // song was just made private), or the path is stale.
        // Advance so playback doesn't dead-end.
        setResolvedSource(null)
        setCurrentIndex((idx) =>
          queue.length === 0 ? 0 : (idx + 1) % queue.length,
        )
      } else {
        setResolvedSource({
          driver: 'native',
          song: initial.song,
          sourceLabel: initial.sourceLabel,
          directAudioUrl: data.signedUrl,
        })
      }
      setResolving(false)
    })()
    return () => { cancelled = true }
  }, [currentSong, supabase, queue.length])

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

  // ── Auto-dismiss toast after 3s ────────────────────────
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 3000)
    return () => clearTimeout(t)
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

  // ── Helpers for the render ─────────────────────────────
  const guestPersonalLink = (s: ListeningSource) =>
    `/?auth=login&reason=listen_personal&listen=${s}`

  const SourceChip = ({ s }: { s: ListeningSource }) => {
    const Icon = SOURCE_ICONS[s]
    const blocked = isGuest && s !== 'current'
    const active = source === s
    if (blocked) {
      return (
        <Link
          href={guestPersonalLink(s)}
          className={cn(
            'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-all',
            'border-cyan-400/30 bg-cyan-400/5 text-white/55 hover:text-cyan-300 hover:border-cyan-400/60',
          )}
          title={localizeListeningSourceDescription(s, locale) + t('listening.source_signin_suffix')}
        >
          <Icon className="w-3.5 h-3.5" />
          {localizeListeningSourceShortLabel(s, locale)}
          <span className="text-[10px] text-cyan-300/70">{t('listening.signin_marker')}</span>
        </Link>
      )
    }
    return (
      <button
        type="button"
        onClick={() => setSource(s)}
        className={cn(
          'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-all',
          active
            ? 'bg-cyan-400/20 border-cyan-400/60 text-cyan-300 shadow-[0_0_18px_rgba(0,229,255,0.25)]'
            : 'bg-white/5 border-white/10 text-white/60 hover:text-white hover:border-white/30',
        )}
        aria-pressed={active}
        title={localizeListeningSourceDescription(s, locale)}
      >
        <Icon className="w-3.5 h-3.5" />
        {localizeListeningSourceShortLabel(s, locale)}
      </button>
    )
  }

  const GenreChip = ({ g }: { g: string }) => (
    <button
      type="button"
      onClick={() => setGenreFilter((cur) => (cur === g ? '' : g))}
      className={cn(
        'px-2.5 py-1 rounded-full text-xs font-medium border transition-all',
        genreFilter === g
          ? 'bg-violet-500/20 border-violet-400/60 text-violet-200'
          : 'bg-white/5 border-white/10 text-white/55 hover:text-white hover:border-white/30',
      )}
    >
      {g}
    </button>
  )

  const ReadinessChip = ({ k }: { k: ReadinessType }) => (
    <button
      type="button"
      onClick={() =>
        setReadinessFilter((cur) => (cur === k ? '' : (k as ReadinessType)))
      }
      className={cn(
        'px-2.5 py-1 rounded-full text-xs font-medium border transition-all',
        readinessFilter === k
          ? 'bg-lime-400/20 border-lime-400/60 text-lime-200'
          : 'bg-white/5 border-white/10 text-white/55 hover:text-white hover:border-white/30',
      )}
    >
      {localizeReadiness(k, locale)}
    </button>
  )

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
              Previously, the disabled condition was
                `!hasPlayableNow || resolving || isLoading`
              and the icon was
                `(resolving || isLoading) ? Loader : isPlaying ? Pause : Play`.
              That meant a stuck `isLoading=true` (e.g. from a YouTube onError
              firing before onReady, or a `resolving` state that wasn't reset
              when the user advanced to a non-native track while signing was
              in flight) left the user with NO WAY to pause an audibly-playing
              song. The button correctly showed a spinner, but the song kept
              playing — the user reported the only escape was closing the
              player entirely.

              Fix: when `isPlaying` is true, the button ALWAYS shows the Pause
              icon and is ALWAYS enabled. The user's expectation is "I hear
              audio → the button stops it". Honour that expectation
              unconditionally. The spinner state is still surfaced when we're
              truly waiting (resolving or loading AND nothing is playing yet).

              The button-state contract is encoded in `derivePlayButtonState`
              (src/lib/media/playerButtonState.ts) and pinned by tests in
              `src/test/player-button-state.test.ts`. See Root-Cause Log
              §0.11.78-A for the underlying state leaks that motivated this
              defensive change; those are also fixed in this release but this
              UI guard is the last line of defence.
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
              itself shows a polite "no lyrics available" empty state
              — the user knows they asked to see lyrics and the
              answer is "none for this one"; the next track may have
              them.

              Disabling/hiding the toggle when the current track has
              no lyrics would create awkward UX: the icon would flicker
              on/off as the queue auto-advanced, and a user who'd
              opened the panel for a track with lyrics would lose the
              panel state the moment the queue rolled over to a
              lyrics-less track. Keeping the toggle always present
              gives stable controls and consistent muscle memory.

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
          <div
            className="px-3 sm:px-4 pb-3 pt-2 space-y-3"
            style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}
          >
            {/* Sources */}
            <div>
              <p className="text-[11px] text-white/65 mb-1.5 font-medium">
                {t('listening.queue_source_heading')}
              </p>
              <div className="flex flex-wrap gap-1.5">
                <SourceChip s="current" />
                <SourceChip s="saves" />
                <SourceChip s="creators" />
                <SourceChip s="recommended" />
              </div>
              <p className="text-[11px] text-white/60 mt-1.5 leading-relaxed">
                {localizeListeningSourceDescription(source, locale)}
              </p>
            </div>

            {/* Personal source blocked → GuestPrompt */}
            {personalSourceBlocked && (
              <GuestPrompt
                action={t('listening.guest_action')}
                variant="banner"
                reason="listen_personal"
              />
            )}

            {/* Source error */}
            {sourceError && !personalSourceBlocked && (
              <div
                className="rounded-xl px-3 py-2 text-xs text-amber-200"
                style={{
                  background: 'rgba(255,184,0,0.10)',
                  border: '1px solid rgba(255,184,0,0.30)',
                }}
              >
                {sourceError}
              </div>
            )}

            {/* Filters toggle */}
            {!personalSourceBlocked && (
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setFiltersOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs text-white/60 hover:text-white transition-colors"
                  aria-expanded={filtersOpen}
                >
                  <ListFilter className="w-3.5 h-3.5" />
                  {t('listening.filter_more')}
                  {(genreFilter || readinessFilter) && (
                    <span className="text-[10px] bg-cyan-400/20 text-cyan-300 border border-cyan-400/40 rounded-full px-2 py-0.5">
                      {[genreFilter, readinessFilter && localizeReadiness(readinessFilter, locale)]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  )}
                </button>

                {/* Volume — desktop only (mobile uses device buttons) */}
                <div className="hidden sm:flex items-center gap-1.5" dir="ltr">
                  <button
                    type="button"
                    onClick={() => setMuted((m) => !m)}
                    className="text-white/55 hover:text-white transition-colors p-1"
                    aria-label={muted ? t('listening.unmute_aria') : t('listening.mute_aria')}
                  >
                    {muted ? (
                      <VolumeX className="w-3.5 h-3.5" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5" />
                    )}
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={volume}
                    onChange={(e) => setVolume(Number(e.target.value))}
                    aria-label={t('listening.volume_aria')}
                    className="w-20 h-1 appearance-none bg-white/10 rounded-full cursor-pointer
                      [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-2.5
                      [&::-webkit-slider-thumb]:h-2.5 [&::-webkit-slider-thumb]:bg-white
                      [&::-webkit-slider-thumb]:rounded-full"
                  />
                </div>
              </div>
            )}

            {/* Genre + Readiness chips */}
            {filtersOpen && !personalSourceBlocked && (
              <div className="space-y-2.5 pt-1">
                <div>
                  <p className="text-[11px] text-white/65 mb-1.5">{t('listening.genre_label')}</p>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setGenreFilter('')}
                      className={cn(
                        'px-2.5 py-1 rounded-full text-xs font-medium border transition-all',
                        !genreFilter
                          ? 'bg-violet-500/20 border-violet-400/60 text-violet-200'
                          : 'bg-white/5 border-white/10 text-white/55 hover:text-white hover:border-white/30',
                      )}
                    >
                      {t('listening.all')}
                    </button>
                    {GENRES.map((g) => (
                      <GenreChip key={g} g={g} />
                    ))}
                  </div>
                </div>
                <div>
                  <p className="text-[11px] text-white/65 mb-1.5">{t('listening.readiness_label')}</p>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setReadinessFilter('')}
                      className={cn(
                        'px-2.5 py-1 rounded-full text-xs font-medium border transition-all',
                        !readinessFilter
                          ? 'bg-lime-400/20 border-lime-400/60 text-lime-200'
                          : 'bg-white/5 border-white/10 text-white/55 hover:text-white hover:border-white/30',
                      )}
                    >
                      {t('listening.all')}
                    </button>
                    {(Object.keys(READINESS_LABELS) as ReadinessType[]).map((k) => (
                      <ReadinessChip key={k} k={k} />
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Queue info / empty state / loading */}
            {loadingSource ? (
              <div className="text-xs text-white/50 inline-flex items-center gap-1.5">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                {t('listening.loading_library_short')}
              </div>
            ) : emptyMessage ? (
              <div
                className="rounded-xl px-3 py-2.5 text-xs text-white/65 leading-relaxed"
                style={{
                  background: 'rgba(255,255,255,0.03)',
                  border: '1px solid rgba(255,255,255,0.08)',
                }}
              >
                {emptyMessage}
              </div>
            ) : !personalSourceBlocked ? (
              <div className="flex items-center justify-between text-[11px] text-white/65 flex-wrap gap-2">
                <div className="inline-flex items-center gap-1.5">
                  <Music2 className="w-3.5 h-3.5" />
                  {/* v0.11.74 — dangerouslySetInnerHTML removed.
                      The translation used to embed `<strong>{count}</strong>`
                      as inline HTML; now it's three plain JSX nodes,
                      with the count wrapped in a real <strong> element.
                      Split keys: listening.queue_prefix / suffix. */}
                  <span>
                    {t('listening.queue_prefix')}
                    <strong>{songCount}</strong>
                    {t('listening.queue_suffix')}
                  </span>
                  {currentSong && (
                    <>
                      <span className="text-white/55 mx-1">·</span>
                      <span>
                        {t('listening.now_playing_label')}{' '}
                        <span className="text-cyan-300 font-semibold">
                          {currentIndex + 1}/{songCount}
                        </span>
                      </span>
                    </>
                  )}
                </div>
                <div className="inline-flex items-start gap-1.5 text-white/55">
                  <Info className="w-3 h-3 mt-0.5 flex-shrink-0" />
                  <span className="text-[10px] leading-snug">
                    {t('listening.help_blurb')}
                  </span>
                </div>
              </div>
            ) : null}
          </div>
        )}
      </div>
    </div>
  )
}
