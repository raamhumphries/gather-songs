/**
 * src/lib/follow.ts  (v0.11.148 — CRS-1, m036 / OT-27)
 *
 * A member follows another member (design: docs/design/follow.md).
 *
 * The operator's decisions (§2 there): the NUMBERS are public, the LISTS
 * are private (RLS on `user_follows` returns only rows I am in), and there
 * is no notification to followers when someone publishes.
 *
 * Works before m036 runs: everything here asks `follow_stats` (or the
 * table) first and answers `supported: false` on any error, so the pages
 * render exactly as before.
 *
 * Lists are read in the database, a page at a time (SRV-1): `range` +
 * `count: 'exact'`, and the person arrives as an `!inner` embed. "Songs
 * from people I follow" is ONE query with an `!inner` embed through the
 * owner to `user_follows` — never "read the ids, then `.in('owner_id',
 * ids)`" (§0.11.138-A).
 */
import type { createClient } from '@/lib/sb/server'
import { withCoverColumns, readCoverChoice } from '@/lib/covers/choice'
import { pageRange } from '@/lib/listQuery'
import type { SongListItem } from '@/lib/songPage'

type Client = Pick<Awaited<ReturnType<typeof createClient>>, 'from' | 'rpc'>

export interface FollowStats {
  supported: boolean
  followers: number
  following: number
  /** Does the signed-in reader follow this profile? false for guests. */
  iFollow: boolean
}

export const NO_FOLLOW: FollowStats = { supported: false, followers: 0, following: 0, iFollow: false }

/** Rows per page on /following. */
export const FOLLOW_PAGE_SIZE = 30

/** Songs in the dashboard card. */
export const FOLLOWING_SONGS_LIMIT = 6

export type FollowTab = 'following' | 'followers'

export function parseFollowTab(value: string | string[] | undefined): FollowTab {
  const v = Array.isArray(value) ? value[0] : value
  return v === 'followers' ? 'followers' : 'following'
}

interface StatsRow { followers_count: number | null; following_count: number | null; i_follow: boolean | null }

/** Turns `follow_stats`'s answer into FollowStats; anything unexpected → not supported. */
export function readFollowStats(data: unknown, error: unknown): FollowStats {
  if (error) return NO_FOLLOW
  const row = (Array.isArray(data) ? data[0] : data) as StatsRow | null | undefined
  if (!row || typeof row !== 'object') return NO_FOLLOW
  const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0)
  return { supported: true, followers: n(row.followers_count), following: n(row.following_count), iFollow: row.i_follow === true }
}

/** The numbers for a profile + whether the reader follows it (m036). */
export async function getFollowStats(supabase: Pick<Client, 'rpc'>, profileId: string): Promise<FollowStats> {
  try {
    const { data, error } = await supabase.rpc('follow_stats', { p_profile: profileId } as never)
    return readFollowStats(data, error)
  } catch {
    return NO_FOLLOW
  }
}

/**
 * The hidden embed that keeps only songs whose owner I follow. Added to a
 * `songs` select; filter with `.eq(FOLLOWING_FILTER_PATH, myId)`.
 * `songs` has two links to `profiles` (owner, agreement partner), and
 * `user_follows` has two (follower, followee), so both hops name the column.
 */
export const FOLLOWING_EMBED = 'follow_gate:profiles!owner_id!inner(followers:user_follows!followee_id!inner(follower_id))'
export const FOLLOWING_FILTER_PATH = 'follow_gate.followers.follower_id'

interface FollowingSongRow {
  id: string
  title: string
  cover_url: string | null
  genre: string | null
  cover_style?: string | null
  cover_variant?: number | null
  profiles: { username: string | null; display_name: string | null } | null
}

/** The newest public songs of the people I follow — for the dashboard card. */
export async function getFollowingSongs(supabase: Client, userId: string, limit = FOLLOWING_SONGS_LIMIT): Promise<SongListItem[]> {
  try {
    const { data, error } = await withCoverColumns((extra) => supabase
      .from('songs')
      .select(`id, title, cover_url, genre, created_at${extra}, profiles:owner_id (username, display_name), ${FOLLOWING_EMBED}`)
      .eq('is_public', true)
      .eq(FOLLOWING_FILTER_PATH, userId)
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .limit(limit))
    if (error || !data) return []
    return (data as unknown as FollowingSongRow[]).map((r) => {
      const choice = readCoverChoice(r)
      return {
        id: r.id,
        title: r.title,
        coverUrl: r.cover_url,
        byline: r.profiles?.display_name || r.profiles?.username || null,
        genre: r.genre,
        coverStyle: choice.style,
        coverVariant: choice.variant,
      }
    })
  } catch {
    return []
  }
}

export interface FollowPerson {
  id: string
  username: string
  displayName: string
  avatarUrl: string | null
  /** When the follow started. */
  since: string
  /** Followers tab: do I follow them back? Following tab: always true. */
  iFollow: boolean
}

interface FollowRow {
  created_at: string
  person: { id: string; username: string; display_name: string | null; avatar_url: string | null } | null
}

/** One page of "who I follow" or "who follows me", newest first. */
export async function getFollowList(
  supabase: Client,
  userId: string,
  tab: FollowTab,
  page: number,
): Promise<{ people: FollowPerson[]; total: number }> {
  const [from, to] = pageRange(page, FOLLOW_PAGE_SIZE)
  const mine = tab === 'following' ? 'follower_id' : 'followee_id'
  const theirs = tab === 'following' ? 'followee_id' : 'follower_id'
  try {
    const { data, count, error } = await supabase
      .from('user_follows')
      .select(`created_at, person:profiles!${theirs}!inner (id, username, display_name, avatar_url)`, { count: 'exact' })
      .eq(mine, userId)
      .order('created_at', { ascending: false })
      .order(theirs, { ascending: true })
      .range(from, to)
    if (error || !data) return { people: [], total: 0 }
    const rows = (data as unknown as FollowRow[]).filter((r) => r.person)
    let followBack = new Set<string>()
    if (tab === 'followers' && rows.length > 0) {
      // At most one page of ids (FOLLOW_PAGE_SIZE) — bounded, not a whole list.
      const { data: back } = await supabase
        .from('user_follows')
        .select('followee_id')
        .eq('follower_id', userId)
        .in('followee_id', rows.map((r) => r.person!.id))
      followBack = new Set(((back ?? []) as { followee_id: string }[]).map((b) => b.followee_id))
    }
    return {
      people: rows.map((r) => ({
        id: r.person!.id,
        username: r.person!.username,
        displayName: r.person!.display_name || r.person!.username,
        avatarUrl: r.person!.avatar_url,
        since: r.created_at,
        iFollow: tab === 'following' ? true : followBack.has(r.person!.id),
      })),
      total: count ?? rows.length,
    }
  } catch {
    return { people: [], total: 0 }
  }
}

/** "{n} עוקבים" / "עוקב/ת אחרי {n}" — the one / many forms. */
export function followCountLabel(kind: 'followers' | 'following', n: number, t: (key: string) => string): string {
  const key = kind === 'followers'
    ? (n === 1 ? 'follow.followers_one' : 'follow.followers_many')
    : (n === 1 ? 'follow.following_one' : 'follow.following_many')
  return t(key).replace('{n}', String(n))
}
