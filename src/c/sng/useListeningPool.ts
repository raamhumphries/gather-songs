'use client'

// ============================================================
// useListeningPool (v0.11.79)
//
// Hook that owns the lazy-fetched song pools for Listening
// Mode's source picker: `saves` / `creators` / `recommended`.
// Each pool is fetched on first selection and cached for the
// rest of the session.
//
// The `current` pool is seeded synchronously from
// `initialSongs` (so the player can start immediately, no
// network round-trip on open) and re-synced whenever the
// parent's `initialSongs` prop changes (e.g. URL filters
// updated → new server render).
//
// Extracted out of ListeningMode.tsx during the v0.11.79
// file-splitting refactor. Behaviour preserved exactly.
//
// What this hook owns:
//   • `poolBySource` state — Record<ListeningSource, SongWithProfile[] | null>;
//   • `loadingSource` boolean (true while fetching the active pool);
//   • `sourceError` (string | null, last error message).
//
// What this hook does NOT own:
//   • the active `source` itself — owned by the parent component
//     because the source picker UI flips it;
//   • the queue / currentIndex — those are derived state of the
//     filtered pool, in the parent;
//   • the URL signing for native uploaded songs — see
//     useResolvedSource.
// ============================================================

import { useEffect, useMemo, useState } from 'react'
import { createClient } from '@/lib/sb/client'
import { isPlayable } from '@/lib/media/resolveSource'
import type { ListeningSource } from '@/lib/constants'
import type { SongWithProfile } from '@/t/database'

export interface UseListeningPoolInput {
  initialSongs: SongWithProfile[]
  currentUserId: string | undefined
  source: ListeningSource
  /** Error fallback string when the network call's error has no message.
   *  Provided by the parent so it can come from the i18n dictionary. */
  fallbackErrorMessage: string
}

export interface UseListeningPoolOutput {
  currentPool: SongWithProfile[]
  loadingSource: boolean
  sourceError: string | null
}

export function useListeningPool(input: UseListeningPoolInput): UseListeningPoolOutput {
  const { initialSongs, currentUserId, source, fallbackErrorMessage } = input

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

  const supabase = useMemo(() => createClient(), [])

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
        const msg = e instanceof Error ? e.message : fallbackErrorMessage
        setSourceError(msg)
        setPoolBySource((prev) => ({ ...prev, [source]: [] }))
      } finally {
        if (!cancelled) setLoadingSource(false)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [source, currentUserId, supabase, poolBySource, fallbackErrorMessage])

  const currentPool = poolBySource[source] ?? []
  return { currentPool, loadingSource, sourceError }
}
