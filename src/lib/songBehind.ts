/**
 * src/lib/songBehind.ts  (v0.11.141 — BH-1 "Behind the song")
 *
 * The story of a song and explanations of its lines (m033 / OT-22,
 * design: docs/design/song-behind.md).
 *
 * A line note is tied to the TEXT of its lines, not to a line number:
 * `anchor` = the selected lines, normalised and joined with "\n", and
 * `occurrence` = which appearance of that run it is (a repeated chorus).
 * `resolveLineNotes` finds each note in the current lyrics; a note whose
 * lines are gone (the owner edited them) comes back as an orphan — the
 * owner re-attaches or deletes it, listeners don't see it.
 *
 * Everything here works before m033 runs: reads report
 * `supported: false` instead of failing.
 */

// The browser and server Supabase clients share this surface; the query
// builders are loosely typed on purpose (as in lyricsSource.ts).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = { from: (table: string) => any }

/**
 * "That table doesn't exist (yet)" — the same codes as `isMissingTable`
 * in songPageData.ts, repeated here because this module is also used by
 * client components and songPageData pulls in the server client.
 */
const MISSING_TABLE_CODES = new Set(['42P01', 'PGRST205', 'PGRST200'])
const isMissingTable = (error: { code?: string } | null | undefined) => !!error?.code && MISSING_TABLE_CODES.has(error.code)

export const STORY_TEXT_MAX = 4000
export const STORY_IMAGES_MAX = 2000
export const NOTE_TITLE_MAX = 80
export const NOTE_BODY_MAX = 2000
export const NOTES_PER_SONG_MAX = 100

// ─── Story ─────────────────────────────────────────────────────────

export interface SongStory {
  origin: string | null
  meaning: string | null
  images: string | null
}

export interface StoryImage {
  name: string
  meaning: string | null
}

const clean = (value: unknown): string | null => {
  if (typeof value !== 'string') return null
  const v = value.replace(/\r\n?/g, '\n').trim()
  return v ? v : null
}

/** The story on a row, or null when every part is empty. */
export function readStory(row: Partial<Record<keyof SongStory, unknown>> | null | undefined): SongStory | null {
  if (!row) return null
  const story = { origin: clean(row.origin), meaning: clean(row.meaning), images: clean(row.images) }
  return story.origin || story.meaning || story.images ? story : null
}

/**
 * "Images and symbols" is written one per line: "the light — an open
 * question". The first dash (—, –, or " - ") or colon splits the image
 * from what it means; a line without one is just the image.
 */
export function parseStoryImages(text: string | null | undefined): StoryImage[] {
  return (text ?? '')
    .split(/\r?\n/)
    .map((line) => line.trim().replace(/^[•*·-]\s+/, ''))
    .filter(Boolean)
    .map((line) => {
      const m = line.match(/^(.+?)\s*(?:[—–:]|\s-\s)\s*(.+)$/)
      return m ? { name: m[1].trim(), meaning: m[2].trim() } : { name: line, meaning: null }
    })
}

/** The row to save, or null when everything is empty (→ delete the row). */
export function storyRow(draft: SongStory): SongStory | null {
  return readStory(draft)
}

// ─── Lyrics → lines ────────────────────────────────────────────────

export interface LyricsLine {
  /** Index among the non-empty lines of the whole song (0-based). */
  index: number
  /** The line as written (for display). */
  text: string
  /** The line as compared (trimmed, inner spaces collapsed). */
  key: string
}

/** Same comparison form everywhere: trimmed, runs of spaces → one space. */
export function normalizeLine(line: string): string {
  return line.replace(/\s+/g, ' ').trim()
}

/**
 * The lyrics as stanzas of lines — stanzas split on blank lines, like the
 * lyrics tab (SongLyricsView) — numbering the non-empty lines in order.
 */
export function splitLyrics(lyrics: string | null | undefined): LyricsLine[][] {
  const body = (lyrics ?? '').replace(/\r\n?/g, '\n').trim()
  if (!body) return []
  let index = 0
  return body
    .split(/\n[ \t]*\n+/)
    .map((stanza) =>
      stanza
        .split('\n')
        .filter((line) => line.trim())
        .map((line) => ({ index: index++, text: line.trimEnd(), key: normalizeLine(line) })),
    )
    .filter((stanza) => stanza.length > 0)
}

const flat = (stanzas: LyricsLine[][]): LyricsLine[] => stanzas.flat()

/** Where the run `keys` starts in `lines` — every match, in order. */
function findRuns(lines: LyricsLine[], keys: string[]): number[] {
  const starts: number[] = []
  if (keys.length === 0) return starts
  for (let i = 0; i + keys.length <= lines.length; i++) {
    let ok = true
    for (let j = 0; j < keys.length; j++) {
      if (lines[i + j].key !== keys[j]) { ok = false; break }
    }
    if (ok) starts.push(i)
  }
  return starts
}

export interface LineAnchor {
  anchor: string
  occurrence: number
}

/** The anchor of lines `start…end` (inclusive, line indexes). */
export function anchorFor(stanzas: LyricsLine[][], start: number, end: number): LineAnchor | null {
  const lines = flat(stanzas)
  const a = Math.min(start, end)
  const b = Math.max(start, end)
  if (a < 0 || b >= lines.length) return null
  const keys = lines.slice(a, b + 1).map((l) => l.key)
  const occurrence = findRuns(lines, keys).filter((s) => s <= a).length
  return { anchor: keys.join('\n'), occurrence: Math.max(1, occurrence) }
}

// ─── Notes ─────────────────────────────────────────────────────────

export interface LineNote {
  id: string
  anchor: string
  occurrence: number
  title: string | null
  body: string
  position: number
}

export interface PlacedNote extends LineNote {
  /** First and last line index the note covers. */
  start: number
  end: number
}

export interface ResolvedNotes {
  placed: PlacedNote[]
  orphans: LineNote[]
  /** Line index → the id of the note that covers it. */
  byLine: Map<number, string>
}

/**
 * Finds each note in the lyrics, in `position` order. A note whose lines
 * aren't there (or overlap a note placed before it) is an orphan.
 */
export function resolveLineNotes(stanzas: LyricsLine[][], notes: LineNote[]): ResolvedNotes {
  const lines = flat(stanzas)
  const byLine = new Map<number, string>()
  const placed: PlacedNote[] = []
  const orphans: LineNote[] = []
  const ordered = [...notes].sort((x, y) => x.position - y.position)
  for (const note of ordered) {
    const keys = note.anchor.split('\n').map(normalizeLine).filter(Boolean)
    const starts = findRuns(lines, keys)
    const start = starts[Math.max(1, note.occurrence) - 1]
    if (start === undefined) { orphans.push(note); continue }
    const end = start + keys.length - 1
    let free = true
    for (let i = start; i <= end; i++) if (byLine.has(i)) { free = false; break }
    if (!free) { orphans.push(note); continue }
    for (let i = start; i <= end; i++) byLine.set(i, note.id)
    placed.push({ ...note, start, end })
  }
  placed.sort((x, y) => x.start - y.start)
  return { placed, orphans, byLine }
}

const asNote = (row: Record<string, unknown>): LineNote | null => {
  if (typeof row.id !== 'string' || typeof row.anchor !== 'string' || typeof row.body !== 'string') return null
  return {
    id: row.id,
    anchor: row.anchor,
    occurrence: typeof row.occurrence === 'number' ? row.occurrence : 1,
    title: clean(row.title),
    body: row.body.trim(),
    position: typeof row.position === 'number' ? row.position : 0,
  }
}

export type NoteProblem = 'no_lines' | 'body_empty' | 'body_long' | 'title_long' | 'too_many'

export interface NoteDraft {
  title: string
  body: string
}

export function validateNoteDraft(draft: NoteDraft, hasLines: boolean, count: number, isNew: boolean): NoteProblem | null {
  if (!hasLines) return 'no_lines'
  if (isNew && count >= NOTES_PER_SONG_MAX) return 'too_many'
  if (!draft.body.trim()) return 'body_empty'
  if (draft.body.length > NOTE_BODY_MAX) return 'body_long'
  if (draft.title.length > NOTE_TITLE_MAX) return 'title_long'
  return null
}

// ─── Reads ─────────────────────────────────────────────────────────

export interface SongBehindData {
  /** False until the operator runs m033 (OT-22). */
  supported: boolean
  story: SongStory | null
  notes: LineNote[]
}

const NOTE_COLUMNS = 'id, anchor, occurrence, title, body, position'

/**
 * The story of `songId` and the line notes of `notesSongId` — the song
 * whose lyrics are shown: the song itself, or the writer's song when it
 * is a version of someone else's lyrics (m023). Never throws.
 */
export async function getSongBehind(db: Db, songId: string, notesSongId: string = songId): Promise<SongBehindData> {
  try {
    const [storyRes, notesRes] = await Promise.all([
      db.from('song_story').select('origin, meaning, images').eq('song_id', songId).maybeSingle(),
      db.from('song_line_notes').select(NOTE_COLUMNS).eq('song_id', notesSongId)
        .order('position', { ascending: true }).order('created_at', { ascending: true }),
    ])
    if (isMissingTable(storyRes.error) || isMissingTable(notesRes.error)) return { supported: false, story: null, notes: [] }
    const notes = ((notesRes.data ?? []) as Record<string, unknown>[]).map(asNote).filter((n): n is LineNote => !!n)
    return { supported: true, story: storyRes.error ? null : readStory(storyRes.data), notes }
  } catch {
    return { supported: false, story: null, notes: [] }
  }
}

/** Has m033 run? (v0.11.142 — the upload / edit hints.) Any other error hides them too. */
export async function probeBehindSupport(db: Db): Promise<boolean> {
  try {
    const { error } = await db.from('song_story').select('song_id').limit(1)
    return !error
  } catch {
    return false
  }
}

/**
 * What the owner can do with line notes on this song (v0.11.142):
 * explain its own lyrics, add lyrics first, or nothing — a version of
 * someone else's lyrics shows the writer's notes.
 */
export type OwnerLines = 'ok' | 'no_lyrics' | 'writer'

export function ownerLines(lyrics: string | null | undefined, lyricsSourceId: string | null | undefined): OwnerLines {
  if (lyricsSourceId) return 'writer'
  return lyrics?.trim() ? 'ok' : 'no_lyrics'
}

/** Nothing written yet — no story and no notes (placed or waiting). */
export const behindIsEmpty = (data: SongBehindData): boolean => !data.story && data.notes.length === 0

// ─── What the song page shows ──────────────────────────────────────

export interface BehindLineView {
  index: number
  text: string
  noteId: string | null
}

export interface BehindNoteView {
  id: string
  title: string | null
  body: string
}

export interface BehindView {
  story: SongStory | null
  stanzas: BehindLineView[][]
  notes: BehindNoteView[]
}

/** Plain data for the tab: lyrics with their placed notes; orphans left out. */
export function buildBehindView(lyrics: string | null | undefined, data: SongBehindData): BehindView {
  const stanzas = splitLyrics(lyrics)
  const { placed, byLine } = resolveLineNotes(stanzas, data.notes)
  return {
    story: data.story,
    stanzas: placed.length
      ? stanzas.map((s) => s.map((l) => ({ index: l.index, text: l.text, noteId: byLine.get(l.index) ?? null })))
      : [],
    notes: placed.map((n) => ({ id: n.id, title: n.title, body: n.body })),
  }
}
