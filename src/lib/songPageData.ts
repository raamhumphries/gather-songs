// ============================================================
// src/lib/songPageData.ts (v0.11.92 — song page redesign)
//
// Server-side reads for /songs/[id]. Moved out of the page (getSong,
// the signed file URL) and extended with what the combined layout
// shows: the viewer's saved / rated state, the checklist team, and two
// "keep listening" lists — more by the same creator, and similar songs
// (same genre first, then shared tags), other creators only.
//
// Guest-reachable: every `profiles` join names its columns (no `*`).
// Every extra read fails soft — a missing list just hides its card.
// ============================================================

import { createClient } from '@/lib/sb/server'
import type { SongWithDetails } from '@/t/database'
import {
  teamFromChecklist,
  uniqueSongs,
  type ChecklistPersonRow,
  type CreditRow,
  type SongListItem,
  type TeamMember,
  type VersionRow,
} from '@/lib/songPage'
import { withCoverColumns } from '@/lib/covers/choice'

type ServerClient = Awaited<ReturnType<typeof createClient>>

const LIST_LIMIT = 4

export async function getSong(supabase: ServerClient, id: string): Promise<SongWithDetails | null> {
  const { data, error } = await supabase
    .from('songs')
    .select('*')
    .eq('id', id)
    .maybeSingle()

  if (error || !data) return null

  // Type assertion to access properties (Supabase strict typing)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const songData = data as any

  const [profileRes, tagsRes, filesRes] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, username, display_name, avatar_url, bio')
      .eq('id', songData.owner_id)
      .single(),
    supabase.from('song_tags').select('id, tag').eq('song_id', id),
    supabase
      .from('song_files')
      .select('*')
      .eq('song_id', id),
  ])

  return {
    ...songData,
    profiles: profileRes.data,
    song_tags: tagsRes.data || [],
    song_files: filesRes.data || [],
    song_suggestions: [],
  } as SongWithDetails
}

export async function getPrimaryFileUrl(supabase: ServerClient, storagePath: string): Promise<string | null> {
  const { data, error } = await supabase.storage
    .from('song-files')
    .createSignedUrl(storagePath, 3600) // valid for 1 hour

  // Don't leak the storage error to the client; the player shows its
  // empty state instead.
  if (error) return null
  return data?.signedUrl ?? null
}

/** The signed-in viewer's rating and saved flag for this song. */
export async function getViewerState(supabase: ServerClient, songId: string, userId: string | undefined) {
  if (!userId) return { userRating: null as number | null, saved: false }
  const [ratingRes, saveRes] = await Promise.all([
    supabase.from('song_ratings').select('rating').eq('song_id', songId).eq('rater_id', userId).maybeSingle(),
    supabase.from('song_saves').select('id').eq('song_id', songId).eq('user_id', userId).maybeSingle(),
  ])
  return {
    userRating: (ratingRes.data as { rating: number } | null)?.rating ?? null,
    saved: !!saveRes.data,
  }
}

/** People named in the production checklist, merged per person. */
export async function getChecklistTeam(supabase: ServerClient, songId: string): Promise<TeamMember[]> {
  const { data, error } = await supabase
    .from('song_production_checklist')
    .select('role, assignee_name, assignee:profiles!assignee_profile_id(id, username, display_name, avatar_url)')
    .eq('song_id', songId)
    .order('position', { ascending: true })
  if (error || !data) return []
  return teamFromChecklist(data as unknown as ChecklistPersonRow[])
}

interface SongRow {
  id: string
  title: string
  cover_url: string | null
  genre: string | null
  cover_style?: string | null
  cover_variant?: number | null
  profiles: { username: string; display_name: string | null } | null
}

// v0.11.133 — `extra` adds the owner's cover choice (m031) when it exists;
// the queries run through `withCoverColumns`, which retries without it.
const listColumns = (extra: string) => `id, title, cover_url, genre${extra}, profiles:owner_id (username, display_name)`

function toItems(rows: unknown, withByline: boolean): SongListItem[] {
  return ((rows as SongRow[] | null) ?? []).map((r) => ({
    id: r.id,
    title: r.title,
    coverUrl: r.cover_url,
    genre: r.genre,
    coverStyle: r.cover_style ?? null,
    coverVariant: r.cover_variant ?? 0,
    byline: withByline ? r.profiles?.display_name?.trim() || r.profiles?.username || null : null,
  }))
}

/** Other public songs by the same creator, newest first. */
export async function getMoreFromCreator(supabase: ServerClient, songId: string, ownerId: string): Promise<SongListItem[]> {
  const { data, error } = await withCoverColumns((extra) => supabase
    .from('songs')
    .select(listColumns(extra))
    .eq('owner_id', ownerId)
    .eq('is_public', true)
    .neq('id', songId)
    .order('created_at', { ascending: false })
    .limit(LIST_LIMIT))
  if (error) return []
  return toItems(data, false)
}

/** Public songs by OTHER creators: same genre first, then shared tags. */
export async function getSimilarSongs(
  supabase: ServerClient,
  song: { id: string; owner_id: string; genre: string | null; tags: string[] },
): Promise<SongListItem[]> {
  const lists: SongListItem[][] = []

  if (song.genre) {
    const { data } = await withCoverColumns((extra) => supabase
      .from('songs')
      .select(listColumns(extra))
      .eq('genre', song.genre as string)
      .eq('is_public', true)
      .neq('owner_id', song.owner_id)
      .order('average_rating', { ascending: false, nullsFirst: false })
      .limit(LIST_LIMIT + 1))
    lists.push(toItems(data, true))
  }

  const have = lists.flat().length
  if (have < LIST_LIMIT && song.tags.length > 0) {
    const { data: tagRows } = await supabase
      .from('song_tags')
      .select('song_id')
      .in('tag', song.tags.slice(0, 10))
      .neq('song_id', song.id)
      .limit(40)
    const ids = [...new Set(((tagRows as { song_id: string }[] | null) ?? []).map((r) => r.song_id))]
    if (ids.length > 0) {
      const { data } = await withCoverColumns((extra) => supabase
        .from('songs')
        .select(listColumns(extra))
        .in('id', ids)
        .eq('is_public', true)
        .neq('owner_id', song.owner_id)
        .limit(LIST_LIMIT + 1))
      lists.push(toItems(data, true))
    }
  }

  return uniqueSongs(lists, song.id, LIST_LIMIT)
}

/** How many checklist rows the song has (decides whether its tab shows). */
export async function getChecklistCount(supabase: ServerClient, songId: string): Promise<number> {
  const { count } = await supabase
    .from('song_production_checklist')
    .select('id', { count: 'exact', head: true })
    .eq('song_id', songId)
  return count ?? 0
}

// ─── Versions (v0.11.93, m021) ─────────────────────────────

/** PostgREST / Postgres codes for "that table doesn't exist (yet)". */
const MISSING_TABLE_CODES = new Set(['42P01', 'PGRST205', 'PGRST200'])

export function isMissingTable(error: { code?: string } | null | undefined): boolean {
  return !!error?.code && MISSING_TABLE_CODES.has(error.code)
}

export interface SongVersionsResult {
  /** False until the operator runs m021 (OT-8). */
  installed: boolean
  versions: VersionRow[]
  credits: CreditRow[]
}

/** The song's versions and their credits, ordered. Never throws. */
export async function getSongVersions(supabase: ServerClient, songId: string): Promise<SongVersionsResult> {
  const { data, error } = await supabase
    .from('song_versions')
    .select('id, title, kind, recorded_on, about, file_id, youtube_url, spotify_url, suno_url, suno_embed_url')
    .eq('song_id', songId)
    .order('position', { ascending: true })
    .order('created_at', { ascending: true })
  if (error) return { installed: !isMissingTable(error), versions: [], credits: [] }
  const versions = (data ?? []) as VersionRow[]
  if (versions.length === 0) return { installed: true, versions, credits: [] }

  const { data: creditRows } = await supabase
    .from('song_version_credits')
    .select('version_id, name, role, profile:profiles!profile_id(id, username, display_name, avatar_url)')
    .eq('song_id', songId)
    .order('position', { ascending: true })
  return { installed: true, versions, credits: (creditRows ?? []) as unknown as CreditRow[] }
}
