// ============================================================
// src/lib/search.ts (v0.11.87)
//
// Site-wide search: songs by title, creators by display name or
// username. Shared by the `/search` results page (server client) and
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
  owner: { username: string; display_name: string | null } | null
}

export interface CreatorHit {
  id: string
  username: string
  display_name: string | null
  avatar_url: string | null
  city: string | null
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

/**
 * Run both queries in parallel (Convention #4). `rawTerm` is sanitised
 * here, so callers can pass user input straight through.
 */
export async function searchSite(
  supabase: ProjectSupabaseClient,
  rawTerm: string,
  limit: number = SEARCH_PREVIEW_LIMIT,
): Promise<SearchResults> {
  const term = sanitizeSearchTerm(rawTerm)
  if (!term) return EMPTY_SEARCH
  const pattern = `%${term}%`

  const [songsRes, creatorsRes] = await Promise.all([
    supabase
      .from('songs')
      .select('id, title, genre, cover_url, owner:owner_id (username, display_name)')
      .eq('is_public', true)
      .ilike('title', pattern)
      .order('created_at', { ascending: false })
      .limit(limit),
    supabase
      .from('profiles')
      .select('id, username, display_name, avatar_url, city')
      .not('username', 'is', null)
      .or(`display_name.ilike.${pattern},username.ilike.${pattern}`)
      .order('created_at', { ascending: false })
      .limit(limit),
  ])

  return {
    term,
    songs: (songsRes.data as SongHit[] | null) ?? [],
    creators: (creatorsRes.data as CreatorHit[] | null) ?? [],
    failed: Boolean(songsRes.error || creatorsRes.error),
  }
}
