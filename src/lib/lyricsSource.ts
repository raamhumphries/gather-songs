/**
 * src/lib/lyricsSource.ts  (v0.11.95)
 *
 * "A version to someone else's lyrics": a song may point at another
 * song whose lyrics it uses (`songs.lyrics_source_song_id`, m023 —
 * operator task OT-10). Used by the upload form (probe + picker), the
 * song page (show the writer's lyrics + credit) and the lyrics song's
 * page (the versions made from it).
 *
 * Everything here works before m023 runs: the probe says "not
 * installed", reads return null / [], and the form hides the option.
 * Guest-reachable reads name their `profiles` columns (no `*`).
 */

// The browser and server Supabase clients share this surface; the
// query builders are loosely typed on purpose (as elsewhere).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = { from: (table: string) => any }

/** Postgres / PostgREST codes for "this column doesn't exist (yet)". */
const MISSING_COLUMN_CODES = new Set(['42703', 'PGRST204'])

export function isMissingColumn(error: { code?: string } | null | undefined): boolean {
  return !!error?.code && MISSING_COLUMN_CODES.has(error.code)
}

export interface LyricsSourceSong {
  id: string
  title: string
  lyrics: string
  lyrics_lang: string | null
  writer: { username: string | null; display_name: string | null } | null
}

export interface LyricsVersionItem {
  id: string
  title: string
  maker: { username: string | null; display_name: string | null } | null
}

const SOURCE_COLUMNS = 'id, title, lyrics, lyrics_lang, writer:owner_id (username, display_name)'
const UUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i

/** Has m023 run? Any error other than "missing column" also hides the option. */
export async function probeLyricsSourceSupport(db: Db): Promise<boolean> {
  try {
    const { error } = await db.from('songs').select('lyrics_source_song_id').limit(1)
    return !error
  } catch {
    return false
  }
}

/** A song id pasted as a link (…/songs/<uuid>) or bare, or null. */
export function songIdFromInput(input: string): string | null {
  const m = input.trim().match(UUID_RE)
  return m ? m[0].toLowerCase() : null
}

/** Strip characters that mean something to PostgREST filters / LIKE. */
export function cleanLyricsQuery(raw: string): string {
  return raw.replace(/[%_,()*\\:."'`]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60)
}

const asSource = (row: Record<string, unknown> | null): LyricsSourceSong | null => {
  if (!row || typeof row.lyrics !== 'string' || !row.lyrics.trim()) return null
  return row as unknown as LyricsSourceSong
}

/**
 * Public songs with lyrics matching `raw` by title — or the one song a
 * pasted link points to. Versions of other lyrics are left out, so the
 * reference always goes to the original writer.
 */
export async function searchLyricsSources(db: Db, raw: string, limit = 8): Promise<LyricsSourceSong[]> {
  const id = songIdFromInput(raw)
  if (id) {
    const one = await getLyricsSource(db, id)
    return one ? [one] : []
  }
  const term = cleanLyricsQuery(raw)
  if (term.length < 2) return []
  const { data, error } = await db
    .from('songs')
    .select(SOURCE_COLUMNS)
    .eq('is_public', true)
    .is('lyrics_source_song_id', null)
    .not('lyrics', 'is', null)
    .ilike('title', `%${term}%`)
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error || !Array.isArray(data)) return []
  return data.map((r: Record<string, unknown>) => asSource(r)).filter(Boolean) as LyricsSourceSong[]
}

/** The lyrics song by id, when the viewer may see it and it has lyrics. */
export async function getLyricsSource(db: Db, id: string): Promise<LyricsSourceSong | null> {
  try {
    const { data, error } = await db.from('songs').select(SOURCE_COLUMNS).eq('id', id).maybeSingle()
    if (error) return null
    return asSource(data)
  } catch {
    return null
  }
}

/** Public songs made from these lyrics (newest first); [] before m023. */
export async function getLyricsVersions(db: Db, songId: string, limit = 12): Promise<LyricsVersionItem[]> {
  try {
    const { data, error } = await db
      .from('songs')
      .select('id, title, maker:owner_id (username, display_name)')
      .eq('lyrics_source_song_id', songId)
      .eq('is_public', true)
      .order('created_at', { ascending: false })
      .limit(limit)
    if (error || !Array.isArray(data)) return []
    return data as LyricsVersionItem[]
  } catch {
    return []
  }
}

/** First non-empty lines of the lyrics, for a picker preview. */
export function lyricsPreview(lyrics: string, lines = 2): string {
  return lyrics.split('\n').map((l) => l.trim()).filter(Boolean).slice(0, lines).join(' / ')
}

/** "display name" → "@username" → fallback. */
export function personName(p: { username: string | null; display_name: string | null } | null, fallback: string): string {
  return p?.display_name?.trim() || p?.username || fallback
}
