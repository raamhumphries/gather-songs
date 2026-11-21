// ============================================================
// src/lib/search.ts (v0.11.87, phase 2 in v0.11.88)
//
// Site-wide search: songs by title or tag, creators by display name,
// username, city or expertise tag. Shared by the `/search` results page (server client) and
// the Navbar search dialog (browser client) — both pass in their own
// Supabase client, so this file has no environment of its own.
//
// Why no migration (status-board item C-1, Convention #24 🤖):
//   two parallel PostgREST queries against columns that are already
//   public-by-design — `songs` filtered to `is_public = true` (the
//   same filter /songs uses) and `profiles` with an explicit column
//   list (never `SELECT *` on a guest-reachable query). RLS already
//   permits both reads for guests. A unified RPC/view could replace
//   this later as an optimisation; that step would need the operator
//   to run a migration (🔗).
//
// Phase 2 (v0.11.88, status-board C-4) — two rounds of parallel queries:
//   round 1: tag lookups — `song_tags` (RLS: readable when the song is
//            public, or to its owner) and `profile_expertise_tags`
//            (RLS: `USING (true)`), each → matching ids + the tag text;
//   round 2: the v0.11.87 queries, with `id.in.(…)` added to their
//            `.or()` so tag matches join the title / name matches.
//   Songs still carry `.eq('is_public', true)`, so an owner's private
//   song can never surface through its tags. A failed tag lookup only
//   drops the tag matches — round 2 still runs.
//
// Why the term is sanitised:
//   the creators query uses `.or('display_name.ilike.…,username.ilike.…')`.
//   `.or()` takes RAW PostgREST filter syntax, so a `,` or `(` `)` in
//   the user's text would be parsed as filter structure — it could
//   break the query or add conditions of the user's choosing.
//   `sanitizeSearchTerm()` removes every character with meaning in
//   that syntax (and the LIKE wildcards `%` `_` `*`, so a lone `%`
//   can't turn the search into "match everything"). Unit-pinned in
//   `src/test/search.test.ts`.
// ============================================================

import type { createClient } from '@/lib/sb/client'
import { withCoverColumns } from '@/lib/covers/choice'

/** The project's Supabase client type (browser and server factories in
 *  `src/lib/sb/` both build it via `@supabase/ssr` with `Database`). */
type ProjectSupabaseClient = ReturnType<typeof createClient>

/** Shorter terms return nothing — one letter matches half the catalogue. */
export const SEARCH_MIN_LENGTH = 2
/** Longer input is cut, not rejected — keeps URLs and queries bounded. */
export const SEARCH_MAX_LENGTH = 64
/** Results per section in the Navbar dialog. */
export const SEARCH_PREVIEW_LIMIT = 5
/** Results per section on the `/search` page. */
export const SEARCH_PAGE_LIMIT = 24
/** Max tag rows read per lookup in round 1 (bounds the `id.in.(…)` list). */
export const SEARCH_TAG_LOOKUP_LIMIT = 50

// Ids from round 1 are embedded in `.or()` too — accept only real UUIDs.
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// PostgREST filter syntax ( , ( ) " ' \ : ) + LIKE wildcards ( % _ * ).
const UNSAFE_CHARS = /[%_*,()"'\\:]/g

/**
 * Normalise raw user input into a term that is safe to embed in a
 * PostgREST `ilike` filter. Returns `''` when nothing searchable is
 * left (callers treat `''` as "no search").
 */
export function sanitizeSearchTerm(raw: unknown): string {
  if (typeof raw !== 'string') return ''
  const cleaned = raw
    .replace(UNSAFE_CHARS, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, SEARCH_MAX_LENGTH)
    .trim()
  return cleaned.length >= SEARCH_MIN_LENGTH ? cleaned : ''
}

export interface SongHit {
  id: string
  title: string
  genre: string | null
  cover_url: string | null
  /** v0.11.133 — the owner's cover choice (m031); absent before it. */
  cover_style?: string | null
  cover_variant?: number | null
  owner: { username: string; display_name: string | null } | null
  /** v0.11.88 — the song tag that matched, when the hit came via a tag. */
  matched_tag?: string | null
}

export interface CreatorHit {
  id: string
  username: string
  display_name: string | null
  avatar_url: string | null
  city: string | null
  /** v0.11.88 — the expertise tag that matched, when the hit came via one. */
  matched_tag?: string | null
}

export interface SearchResults {
  term: string
  songs: SongHit[]
  creators: CreatorHit[]
  /** True when at least one of the two queries failed. The other
   *  section is still returned — a partial result beats an error page. */
  failed: boolean
}

export const EMPTY_SEARCH: SearchResults = { term: '', songs: [], creators: [], failed: false }

/** First tag per id, keeping only rows whose id is a real UUID. */
function tagsById<K extends string>(
  rows: ({ tag: string } & Record<K, string>)[] | null,
  idKey: K,
): Map<string, string> {
  const map = new Map<string, string>()
  for (const row of rows ?? []) {
    const id = row[idKey]
    if (typeof id === 'string' && UUID_RE.test(id) && !map.has(id)) map.set(id, row.tag)
  }
  return map
}

/** `a.ilike.p,b.ilike.p[,id.in.(…)]` — the `.or()` body. */
function orFilter(columns: string[], pattern: string, ids: Map<string, string>): string {
  const parts = columns.map(c => `${c}.ilike.${pattern}`)
  if (ids.size > 0) parts.push(`id.in.(${[...ids.keys()].join(',')})`)
  return parts.join(',')
}

/**
 * Two rounds of parallel queries (Convention #4) — see the header.
 * `rawTerm` is sanitised here, so callers can pass user input straight
 * through.
 */
export async function searchSite(
  supabase: ProjectSupabaseClient,
  rawTerm: string,
  limit: number = SEARCH_PREVIEW_LIMIT,
): Promise<SearchResults> {
  const term = sanitizeSearchTerm(rawTerm)
  if (!term) return EMPTY_SEARCH
  const pattern = `%${term}%`

  // Round 1 — which songs / creators have a matching tag.
  const [songTagsRes, expertiseRes] = await Promise.all([
    supabase
      .from('song_tags')
      .select('song_id, tag')
      .ilike('tag', pattern)
      .limit(SEARCH_TAG_LOOKUP_LIMIT),
    supabase
      .from('profile_expertise_tags')
      .select('profile_id, tag')
      .ilike('tag', pattern)
      .limit(SEARCH_TAG_LOOKUP_LIMIT),
  ])
  const songTags = tagsById(songTagsRes.data as { song_id: string; tag: string }[] | null, 'song_id')
  const expertise = tagsById(expertiseRes.data as { profile_id: string; tag: string }[] | null, 'profile_id')

  // Round 2 — the hits themselves.
  const [songsRes, creatorsRes] = await Promise.all([
    // v0.11.133 — with the cover choice when m031 is there (else retried without).
    withCoverColumns((extra) => supabase
      .from('songs')
      .select(`id, title, genre, cover_url${extra}, owner:owner_id (username, display_name)`)
      .eq('is_public', true)
      .or(orFilter(['title'], pattern, songTags))
      .order('created_at', { ascending: false })
      .limit(limit)),
    supabase
      .from('profiles')
      .select('id, username, display_name, avatar_url, city')
      .not('username', 'is', null)
      .or(orFilter(['display_name', 'username', 'city'], pattern, expertise))
      .order('created_at', { ascending: false })
      .limit(limit),
  ])

  const songs = ((songsRes.data as SongHit[] | null) ?? [])
    .map(song => ({ ...song, matched_tag: songTags.get(song.id) ?? null }))
  const creators = ((creatorsRes.data as CreatorHit[] | null) ?? [])
    .map(creator => ({ ...creator, matched_tag: expertise.get(creator.id) ?? null }))

  return {
    term,
    songs,
    creators,
    failed: Boolean(songTagsRes.error || expertiseRes.error || songsRes.error || creatorsRes.error),
  }
}
