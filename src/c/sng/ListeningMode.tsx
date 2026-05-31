'use client'

// ============================================================
// ListeningMode (0.11.46)
//
// A sticky bottom "radio"-style player surfaced from /songs.
//
// Builds a randomised audio queue from one of four pools:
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
// Audio source restriction: v1 plays ONLY songs with a primary
// audio/* file in `song_files`. YouTube / Spotify / Suno-only
// songs are excluded because their iframes don't expose a
// reliable "ended" event for auto-advance. An info hint inside
// the player explains this.
//
// Signed URLs: songs live in the PRIVATE `song-files` bucket;
// the m002 storage policy allows anon SELECT for files attached
// to public songs, so `createSignedUrl` works for guests on the
// `current` pool too.
//
// Hook order: strictly top-of-function before any conditional
// return (project rule).
// ============================================================

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import {
  Play, Pause, SkipBack, SkipForward, Shuffle,
  Volume2, VolumeX, X, ChevronDown, ChevronUp,
  Loader2, Radio, Heart, Users, Sparkles, Music2,
  ExternalLink, Info, ListFilter,
} from 'lucide-react'
import { createClient } from '@/lib/sb/client'
import { GuestPrompt } from '@/c/ui/GuestPrompt'
import {
  GENRES,
  READINESS_LABELS,
  LISTENING_SOURCE_LABELS,
  LISTENING_SOURCE_SHORT_LABELS,
  LISTENING_SOURCE_DESCRIPTIONS,
  LISTENING_SOURCE_EMPTY_MESSAGES,
  type ListeningSource,
} from '@/lib/constants'
import { cn, formatDuration, shuffle } from '@/lib/utils'
import type { SongWithProfile, ReadinessType } from '@/t/database'

// ─── Helpers ───────────────────────────────────────────────

/**
 * Returns true when the song has a *primary* file whose MIME type
 * starts with "audio/" — i.e. a track the native HTML audio
 * element can play (and we can auto-advance via the `ended` event).
 *
 * Songs that only carry a YouTube / Spotify / Suno URL get filtered
 * out by this predicate. They remain playable from the song page
 * via the iframe-based <SongPlayer />, just not in Listening Mode.
 */
function hasPlayableAudio(song: SongWithProfile): boolean {
  return (
    song.song_files?.some(
      (f) =>
        f.is_primary &&
        (f.file_type ?? '').toLowerCase().startsWith('audio/'),
    ) ?? false
  )
}

function findPrimaryAudioPath(song: SongWithProfile): string | null {
  const primary = song.song_files?.find(
    (f) =>
      f.is_primary &&
      (f.file_type ?? '').toLowerCase().startsWith('audio/'),
  )
  return primary?.file_path ?? null
}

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
  // ── State ──────────────────────────────────────────────
  const [source, setSource] = useState<ListeningSource>('current')
  const [genreFilter, setGenreFilter] = useState<string>('')
  const [readinessFilter, setReadinessFilter] = useState<ReadinessType | ''>('')

  // Cached pools per source. `current` is seeded from props; the
  // other three are lazy-fetched on first selection and stay cached
  // until the player is closed.
  const [poolBySource, setPoolBySource] = useState<Record<ListeningSource, SongWithProfile[] | null>>({
    current: initialSongs.filter(hasPlayableAudio),
    saves: null,
    creators: null,
    recommended: null,
  })
  const [loadingSource, setLoadingSource] = useState(false)
  const [sourceError, setSourceError] = useState<string | null>(null)

  const [queue, setQueue] = useState<SongWithProfile[]>([])
  const [currentIndex, setCurrentIndex] = useState(0)
  const [currentSrc, setCurrentSrc] = useState<string | null>(null)
  const [signing, setSigning] = useState(false)

  const [playing, setPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [volume, setVolume] = useState(0.8)
  const [muted, setMuted] = useState(false)
  // Once the user has clicked play at least once in this session
  // we treat track-advance as "should auto-play the next one". Until
  // that point we never call .play() automatically — that avoids the
  // browser's autoplay block from firing on the very first track.
  const [hasUserPlayed, setHasUserPlayed] = useState(false)

  const [expanded, setExpanded] = useState(true)
  const [filtersOpen, setFiltersOpen] = useState(false)

  const audioRef = useRef<HTMLAudioElement | null>(null)
  const supabase = useMemo(() => createClient(), [])

  // ── Derived values ─────────────────────────────────────
  const isGuest = !currentUserId
  const currentPool = poolBySource[source] ?? []

  const filteredPool = useMemo(() => {
    return currentPool.filter((s) => {
      if (genreFilter && s.genre !== genreFilter) return false
      if (readinessFilter && s.readiness !== readinessFilter) return false
      return true
    })
  }, [currentPool, genreFilter, readinessFilter])

  const currentSong: SongWithProfile | null = queue[currentIndex] ?? null
  const personalSourceBlocked = isGuest && source !== 'current'

  // ── Sync `current` pool when initialSongs prop changes ─
  // The page filters live in URL params and re-render the parent
  // server component; the new song list arrives as a new prop.
  // Mirror it into our cache so the user immediately gets the new
  // pool without leaving the listening mode.
  useEffect(() => {
    setPoolBySource((prev) => ({
      ...prev,
      current: initialSongs.filter(hasPlayableAudio),
    }))
  }, [initialSongs])

  // ── Fetch pool lazily on source change ─────────────────
  // Personal sources are fetched on demand. Once cached, they
  // stay cached until the player is closed (parent unmounts us).
  // Guests are short-circuited by the personalSourceBlocked guard
  // in render — no fetch attempt is made for them.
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
          // song_saves → songs (with nested join). RLS limits
          // song_saves rows to the current user automatically.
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
          // Step 1 — owner_ids of songs the user has saved.
          const { data: savesData, error: savesErr } = await supabase
            .from('song_saves')
            .select('songs (owner_id)')
            .eq('user_id', currentUserId)
          if (savesErr) throw savesErr
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const ownerIds = Array.from(
            new Set(
              ((savesData as any[] | null) ?? [])
                .map((row) => row.songs?.owner_id)
                .filter(Boolean) as string[],
            ),
          )
          if (ownerIds.length === 0) {
            pool = []
          } else {
            // Step 2 — public songs by those creators.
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
          // Pull the saved songs' (id, owner_id, genre); we'll
          // build an OR of genre.in.(…) OR owner_id.in.(…) and
          // exclude already-saved ids.
          const { data: savesData, error: savesErr } = await supabase
            .from('song_saves')
            .select('songs (id, owner_id, genre)')
            .eq('user_id', currentUserId)
          if (savesErr) throw savesErr
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const saved = ((savesData as any[] | null) ?? [])
            .map((row) => row.songs)
            .filter(Boolean) as Array<{ id: string; owner_id: string; genre: string | null }>
          const savedIds = saved.map((s) => s.id)
          const ownerIds = Array.from(new Set(saved.map((s) => s.owner_id)))
          const genres = Array.from(
            new Set(saved.map((s) => s.genre).filter((g): g is string => !!g)),
          )

          if (ownerIds.length === 0 && genres.length === 0) {
            pool = []
          } else {
            // PostgREST .or() syntax: comma-separated parts.
            // For .in.(…) the values are bare CSV; quoting a value
            // protects commas inside (Hebrew genre labels are safe
            // because they contain none, but the quote is defensive).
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
              // Exclude songs the user has already saved — listening
              // mode is for *discovery*, not re-playing favourites.
              q = q.not('id', 'in', `(${savedIds.join(',')})`)
            }
            const { data, error } = await q
            if (error) throw error
            pool = (data as SongWithProfile[] | null) ?? []
          }
        }

        if (cancelled) return
        const playable = pool.filter(hasPlayableAudio)
        setPoolBySource((prev) => ({ ...prev, [source]: playable }))
      } catch (e) {
        if (cancelled) return
        const msg =
          e instanceof Error ? e.message : 'שגיאה בטעינת השירים'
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
  // Re-shuffle the queue but keep the currently-playing track at
  // index 0 so playback isn't interrupted by every filter touch.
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
    // the "stable random order" expectation. We read `currentSong`
    // at re-execution time only, which is exactly what we want.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filteredPool])

  // ── Sign a fresh storage URL whenever the current track changes ─
  useEffect(() => {
    let cancelled = false
    if (!currentSong) {
      setCurrentSrc(null)
      return
    }
    const path = findPrimaryAudioPath(currentSong)
    if (!path) {
      setCurrentSrc(null)
      return
    }
    setSigning(true)
    void (async () => {
      const { data, error } = await supabase
        .storage
        .from('song-files')
        .createSignedUrl(path, 3600)
      if (cancelled) return
      if (error || !data?.signedUrl) {
        // Skip ahead: the storage-policy guard rejected this file
        // (e.g. the song was just made private), or the path is
        // stale. Either way, advance so playback doesn't dead-end.
        setCurrentSrc(null)
        setCurrentIndex((idx) =>
          queue.length === 0 ? 0 : (idx + 1) % queue.length,
        )
      } else {
        setCurrentSrc(data.signedUrl)
      }
      setSigning(false)
    })()
    return () => {
      cancelled = true
    }
  }, [currentSong, supabase, queue.length])

  // ── Auto-load + (conditionally) auto-play when src changes ─
  useEffect(() => {
    const el = audioRef.current
    if (!el) return
    if (!currentSrc) {
      el.pause()
      return
    }
    el.load()
    if (hasUserPlayed) {
      el.play()
        .then(() => setPlaying(true))
        .catch(() => setPlaying(false))
    }
  }, [currentSrc, hasUserPlayed])

  // ── Volume / mute side-effects ─────────────────────────
  useEffect(() => {
    const el = audioRef.current
    if (!el) return
    el.volume = volume
    el.muted = muted
  }, [volume, muted])

  // ── Audio-element event wiring ────────────────────────
  // We re-wire on queue-length change so the `ended` handler
  // closes over the latest length when it computes the next idx.
  useEffect(() => {
    const el = audioRef.current
    if (!el) return
    const onTime = () => setCurrentTime(el.currentTime)
    const onLoaded = () => setDuration(el.duration || 0)
    const onEndedHandler = () => {
      setCurrentIndex((idx) =>
        queue.length === 0 ? 0 : (idx + 1) % queue.length,
      )
    }
    const onErrorHandler = () => {
      // Codec issue or expired URL — advance to next.
      setCurrentIndex((idx) =>
        queue.length === 0 ? 0 : (idx + 1) % queue.length,
      )
    }
    el.addEventListener('timeupdate', onTime)
    el.addEventListener('loadedmetadata', onLoaded)
    el.addEventListener('ended', onEndedHandler)
    el.addEventListener('error', onErrorHandler)
    return () => {
      el.removeEventListener('timeupdate', onTime)
      el.removeEventListener('loadedmetadata', onLoaded)
      el.removeEventListener('ended', onEndedHandler)
      el.removeEventListener('error', onErrorHandler)
    }
  }, [queue.length])

  // ── Actions ────────────────────────────────────────────
  const togglePlay = useCallback(() => {
    const el = audioRef.current
    if (!el || !currentSrc) return
    if (el.paused) {
      el.play()
        .then(() => {
          setPlaying(true)
          setHasUserPlayed(true)
        })
        .catch(() => setPlaying(false))
    } else {
      el.pause()
      setPlaying(false)
    }
  }, [currentSrc])

  const next = useCallback(() => {
    setCurrentIndex((idx) =>
      queue.length === 0 ? 0 : (idx + 1) % queue.length,
    )
  }, [queue.length])

  const prev = useCallback(() => {
    const el = audioRef.current
    if (el && el.currentTime > 3) {
      // Within the first 3 seconds, "previous" jumps to the prev
      // track; later in the song, it restarts the current track.
      // Same convention every consumer media player uses.
      el.currentTime = 0
      setCurrentTime(0)
      return
    }
    setCurrentIndex((idx) =>
      queue.length === 0 ? 0 : (idx - 1 + queue.length) % queue.length,
    )
  }, [queue.length])

  const reshuffle = useCallback(() => {
    setQueue((q) => {
      if (q.length <= 1) return q
      const [head, ...tail] = q
      const shuffledTail = shuffle(tail)
      return [head, ...shuffledTail]
    })
  }, [])

  const seek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const el = audioRef.current
    if (!el) return
    const v = Number(e.target.value)
    el.currentTime = v
    setCurrentTime(v)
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
          title={LISTENING_SOURCE_DESCRIPTIONS[s] + ' — דורש התחברות.'}
        >
          <Icon className="w-3.5 h-3.5" />
          {LISTENING_SOURCE_SHORT_LABELS[s]}
          <span className="text-[10px] text-cyan-300/70">(התחברות)</span>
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
        title={LISTENING_SOURCE_DESCRIPTIONS[s]}
      >
        <Icon className="w-3.5 h-3.5" />
        {LISTENING_SOURCE_SHORT_LABELS[s]}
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
      {READINESS_LABELS[k]}
    </button>
  )

  // ── Render ─────────────────────────────────────────────
  // The player is fixed at the bottom of the viewport. The parent
  // (SongsPageClient) is responsible for adding bottom padding to
  // the page so the footer isn't covered while the player is open.

  const songCount = queue.length
  const emptyMessage =
    personalSourceBlocked
      ? null
      : songCount === 0
        ? LISTENING_SOURCE_EMPTY_MESSAGES[source]
        : null

  return (
    <div
      className="fixed bottom-0 left-0 right-0 z-40 px-2 sm:px-4 pb-2 sm:pb-4 pointer-events-none"
      role="region"
      aria-label="מצב האזנה"
    >
      <audio ref={audioRef} preload="metadata" />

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
                    className="hidden sm:inline-flex text-white/40 hover:text-cyan-300 transition-colors"
                    title="פתח את דף השיר"
                    aria-label="פתח את דף השיר"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </Link>
                </div>
                <div className="flex items-center gap-1.5 text-[11px] sm:text-xs text-white/55 truncate">
                  <span className="truncate">
                    {currentSong.profiles?.display_name ||
                      currentSong.profiles?.username ||
                      'יוצר/ת'}
                  </span>
                  {currentSong.genre && (
                    <>
                      <span className="text-white/30">·</span>
                      <span className="truncate">{currentSong.genre}</span>
                    </>
                  )}
                  {currentSong.readiness && (
                    <>
                      <span className="text-white/30 hidden sm:inline">·</span>
                      <span className="hidden sm:inline truncate">
                        {READINESS_LABELS[currentSong.readiness]}
                      </span>
                    </>
                  )}
                </div>
              </>
            ) : (
              <div className="text-sm text-white/55 truncate">
                {loadingSource
                  ? 'טוען מאגר שירים…'
                  : signing
                    ? 'מכין את השיר…'
                    : sourceError
                      ? sourceError
                      : 'אין שיר בתור — בחר/י מקור או בטל סינון.'}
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
              aria-label="שיר קודם"
              title="שיר קודם"
            >
              <SkipBack className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={togglePlay}
              disabled={!currentSrc || signing}
              className={cn(
                'w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center transition-all',
                currentSrc
                  ? 'bg-cyan-400 text-black shadow-[0_0_22px_rgba(0,229,255,0.45)] hover:brightness-110'
                  : 'bg-white/10 text-white/30',
              )}
              aria-label={playing ? 'השהה' : 'נגן'}
              title={playing ? 'השהה' : 'נגן'}
            >
              {signing ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : playing ? (
                <Pause className="w-4 h-4" />
              ) : (
                <Play className="w-4 h-4 mr-[-2px]" />
              )}
            </button>
            <button
              type="button"
              onClick={next}
              disabled={songCount === 0}
              className="text-white/55 hover:text-white disabled:opacity-30 disabled:hover:text-white/55 transition-colors p-1.5"
              aria-label="שיר הבא"
              title="שיר הבא"
            >
              <SkipForward className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={reshuffle}
              disabled={songCount <= 1}
              className="hidden sm:inline-flex text-white/55 hover:text-violet-300 disabled:opacity-30 disabled:hover:text-white/55 transition-colors p-1.5"
              aria-label="ערבל מחדש"
              title="ערבל מחדש את התור"
            >
              <Shuffle className="w-4 h-4" />
            </button>

            <div
              className="hidden sm:inline-flex items-center w-px h-6 mx-1"
              style={{ background: 'rgba(255,255,255,0.10)' }}
              aria-hidden="true"
            />

            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="text-white/55 hover:text-white transition-colors p-1.5"
              aria-label={expanded ? 'מזער נגן' : 'הרחב נגן'}
              aria-expanded={expanded}
              title={expanded ? 'מזער את הנגן' : 'הרחב את הנגן'}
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
              aria-label="סגור מצב האזנה"
              title="סגור מצב האזנה"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* ── Progress bar (always visible when src loaded) ─ */}
        {currentSrc && (
          <div className="px-3 sm:px-4 pb-1">
            <div className="flex items-center gap-2 text-[10px] text-white/40" dir="ltr">
              <span className="font-mono w-10 text-right">
                {formatDuration(Math.floor(currentTime))}
              </span>
              <input
                type="range"
                min={0}
                max={duration || 100}
                step={0.1}
                value={currentTime}
                onChange={seek}
                aria-label="מיקום בשיר"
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

        {/* ── Expanded panel (sources + filters + queue info) ─ */}
        {expanded && (
          <div
            className="px-3 sm:px-4 pb-3 pt-2 space-y-3"
            style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}
          >
            {/* Sources */}
            <div>
              <p className="text-[11px] text-white/45 mb-1.5 font-medium">
                מקור התור
              </p>
              <div className="flex flex-wrap gap-1.5">
                <SourceChip s="current" />
                <SourceChip s="saves" />
                <SourceChip s="creators" />
                <SourceChip s="recommended" />
              </div>
              <p className="text-[11px] text-white/40 mt-1.5 leading-relaxed">
                {LISTENING_SOURCE_DESCRIPTIONS[source]}
              </p>
            </div>

            {/* Personal source blocked → GuestPrompt */}
            {personalSourceBlocked && (
              <GuestPrompt
                action='להאזין למקור אישי כמו "השמורים שלי" או "מומלץ עבורי"'
                variant="banner"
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
                  סינון נוסף
                  {(genreFilter || readinessFilter) && (
                    <span className="text-[10px] bg-cyan-400/20 text-cyan-300 border border-cyan-400/40 rounded-full px-2 py-0.5">
                      {[genreFilter, readinessFilter && READINESS_LABELS[readinessFilter]]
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
                    aria-label={muted ? 'בטל השתקה' : 'השתק'}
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
                    aria-label="עוצמת קול"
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
                  <p className="text-[11px] text-white/45 mb-1.5">ז'אנר</p>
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
                      הכל
                    </button>
                    {GENRES.map((g) => (
                      <GenreChip key={g} g={g} />
                    ))}
                  </div>
                </div>
                <div>
                  <p className="text-[11px] text-white/45 mb-1.5">שלב הפקה</p>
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
                      הכל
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
                טוען מאגר שירים…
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
              <div className="flex items-center justify-between text-[11px] text-white/45 flex-wrap gap-2">
                <div className="inline-flex items-center gap-1.5">
                  <Music2 className="w-3.5 h-3.5" />
                  <span>
                    בתור: <span className="text-white/80 font-semibold">{songCount}</span> שירים
                  </span>
                  {currentSong && (
                    <>
                      <span className="text-white/25 mx-1">·</span>
                      <span>
                        כעת מתנגן{' '}
                        <span className="text-cyan-300 font-semibold">
                          {currentIndex + 1}/{songCount}
                        </span>
                      </span>
                    </>
                  )}
                </div>
                <div className="inline-flex items-start gap-1.5 text-white/35">
                  <Info className="w-3 h-3 mt-0.5 flex-shrink-0" />
                  <span className="text-[10px] leading-snug">
                    מצב האזנה מנגן רק שירים עם קובץ אודיו מצורף. שירי
                    YouTube / Spotify / Suno בלבד זמינים מתוך כרטיס השיר.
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
