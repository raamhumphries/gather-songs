/**
 * src/test/song-behind.test.tsx  (v0.11.141 — BH-1, m033 / OT-22)
 *
 * "Behind the song": lyrics → lines, anchoring a note to the text of its
 * lines (not a line number), finding notes again after the lyrics change,
 * reading safely before the migration, the tab on the song page and the
 * owner's line editor.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import path from 'node:path'

const mocks = vi.hoisted(() => ({
  insert: vi.fn(),
  update: vi.fn(),
  refresh: vi.fn(),
}))
vi.mock('@/lib/sb/client', () => ({
  createClient: () => ({
    from: (table: string) => ({
      insert: async (row: unknown) => { mocks.insert(table, row); return { error: null } },
      update: (row: unknown) => ({ eq: async (_c: string, id: string) => { mocks.update(table, row, id); return { error: null } } }),
      delete: () => ({ eq: async () => ({ error: null }) }),
    }),
  }),
}))
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: mocks.refresh, push: vi.fn() }) }))
vi.mock('@/i18n/I18nProvider', () => ({ useTranslation: () => ({ t: (k: string) => k, locale: 'he' }) }))

import {
  anchorFor, buildBehindView, getSongBehind, normalizeLine, parseStoryImages, readStory,
  resolveLineNotes, splitLyrics, storyRow, validateNoteDraft, NOTES_PER_SONG_MAX, type LineNote,
  behindIsEmpty, ownerLines, probeBehindSupport,
} from '@/lib/songBehind'
import { BehindPrompt } from '@/c/sng/behind/BehindPrompt'
import { BehindHint } from '@/c/sng/behind/BehindHint'
import { SongBehind } from '@/c/sng/behind/SongBehind'
import { BehindNotesEditor } from '@/c/sng/behind/BehindNotesEditor'

const LYRICS = [
  'אמא השאירה את האור דלוק',
  'כמו שאלה',
  '',
  'חלון מערבי',
  'כל ערב מחדש',
  '',
  'חלון מערבי',
  'כל ערב מחדש',
].join('\n')

const note = (over: Partial<LineNote>): LineNote => ({
  id: 'n1', anchor: 'כמו שאלה', occurrence: 1, title: null, body: 'הסבר', position: 0, ...over,
})

describe('lyrics → lines', () => {
  it('numbers non-empty lines across stanzas split on blank lines', () => {
    const stanzas = splitLyrics('a\n  b  \n\n\n c\r\n')
    expect(stanzas.map((s) => s.map((l) => l.index))).toEqual([[0, 1], [2]])
    expect(stanzas[0][1].key).toBe('b')
    expect(splitLyrics('   ')).toEqual([])
  })
  it('compares lines trimmed with inner spaces collapsed', () => {
    expect(normalizeLine('  חלון   מערבי ')).toBe('חלון מערבי')
  })
})

describe('anchors', () => {
  const stanzas = splitLyrics(LYRICS)
  it('keeps the text of the lines and which appearance it is', () => {
    expect(anchorFor(stanzas, 2, 3)).toEqual({ anchor: 'חלון מערבי\nכל ערב מחדש', occurrence: 1 })
    expect(anchorFor(stanzas, 5, 4)).toEqual({ anchor: 'חלון מערבי\nכל ערב מחדש', occurrence: 2 })
    expect(anchorFor(stanzas, 0, 99)).toBeNull()
  })

  it('finds notes again after lines are added above them', () => {
    const notes = [note({ id: 'a', anchor: 'כמו שאלה' }), note({ id: 'b', anchor: 'חלון מערבי\nכל ערב מחדש', occurrence: 2, position: 1 })]
    const edited = splitLyrics('שורה חדשה בהתחלה\n' + LYRICS)
    const { placed, orphans } = resolveLineNotes(edited, notes)
    expect(orphans).toEqual([])
    expect(placed.map((n) => [n.id, n.start, n.end])).toEqual([['a', 2, 2], ['b', 5, 6]])
  })

  it('turns a note into an orphan when its lines changed, without losing it', () => {
    const changed = splitLyrics(LYRICS.replace('כמו שאלה', 'כמו שאלה פתוחה'))
    const { placed, orphans } = resolveLineNotes(changed, [note({ id: 'a' })])
    expect(placed).toEqual([])
    expect(orphans.map((n) => n.id)).toEqual(['a'])
  })

  it('never lets two notes cover the same line — the later one waits', () => {
    const notes = [note({ id: 'a', anchor: 'חלון מערבי' }), note({ id: 'b', anchor: 'חלון מערבי\nכל ערב מחדש', position: 1 })]
    const { placed, orphans, byLine } = resolveLineNotes(splitLyrics(LYRICS), notes)
    expect(placed.map((n) => n.id)).toEqual(['a'])
    expect(orphans.map((n) => n.id)).toEqual(['b'])
    expect(byLine.get(2)).toBe('a')
  })
})

describe('story', () => {
  it('is null when every part is empty, and trims the parts', () => {
    expect(readStory({ origin: '  ', meaning: null, images: '' })).toBeNull()
    expect(storyRow({ origin: ' x ', meaning: '', images: '' })).toEqual({ origin: 'x', meaning: null, images: null })
  })
  it('reads images one per line, split on a dash or colon', () => {
    expect(parseStoryImages('האור במרפסת — שאלה פתוחה\n- המפתח: דלת פתוחה\nהעציצים\n\n')).toEqual([
      { name: 'האור במרפסת', meaning: 'שאלה פתוחה' },
      { name: 'המפתח', meaning: 'דלת פתוחה' },
      { name: 'העציצים', meaning: null },
    ])
  })
})

describe('validation', () => {
  it('needs lines and a body, within the limits', () => {
    expect(validateNoteDraft({ title: '', body: 'x' }, false, 0, true)).toBe('no_lines')
    expect(validateNoteDraft({ title: '', body: '  ' }, true, 0, true)).toBe('body_empty')
    expect(validateNoteDraft({ title: 'x'.repeat(81), body: 'x' }, true, 0, true)).toBe('title_long')
    expect(validateNoteDraft({ title: '', body: 'x' }, true, NOTES_PER_SONG_MAX, true)).toBe('too_many')
    expect(validateNoteDraft({ title: '', body: 'x' }, true, NOTES_PER_SONG_MAX, false)).toBeNull()
  })
})

describe('reading before and after m033', () => {
  const db = (storyError: unknown, notesData: unknown[] = []) => ({
    from: (table: string) => {
      const q: Record<string, unknown> = {}
      q.select = () => q
      q.eq = () => q
      q.maybeSingle = async () => ({ data: storyError ? null : { origin: 'סיפור', meaning: null, images: null }, error: storyError })
      q.order = () => (table === 'song_line_notes' ? Object.assign(Promise.resolve({ data: notesData, error: storyError }), q) : q)
      return q
    },
  })

  it('reports supported=false while the tables are missing', async () => {
    expect(await getSongBehind(db({ code: '42P01' }), 's1')).toEqual({ supported: false, story: null, notes: [] })
    expect(await getSongBehind(db({ code: 'PGRST205' }), 's1')).toMatchObject({ supported: false })
  })

  it('reads the story and the notes once installed', async () => {
    const res = await getSongBehind(db(null, [{ id: 'n', anchor: 'כמו שאלה', occurrence: 1, title: '', body: ' ב ', position: 0 }]), 's1')
    expect(res.supported).toBe(true)
    expect(res.story?.origin).toBe('סיפור')
    expect(res.notes).toEqual([{ id: 'n', anchor: 'כמו שאלה', occurrence: 1, title: null, body: 'ב', position: 0 }])
  })

  it('the view leaves orphans out and shows no lines when nothing is placed', () => {
    const data = { supported: true, story: null, notes: [note({ anchor: 'לא קיים' })] }
    expect(buildBehindView(LYRICS, data)).toEqual({ story: null, stanzas: [], notes: [] })
  })
})

describe('the tab on the song page', () => {
  const view = buildBehindView(LYRICS, {
    supported: true,
    story: { origin: 'נכתב בערב אחד', meaning: null, images: 'האור — שאלה' },
    notes: [note({ id: 'n1', anchor: 'חלון מערבי\nכל ערב מחדש', title: 'למה מערבי', body: 'השקיעה' })],
  })

  it('opens on the story and switches to line by line', () => {
    render(<SongBehind view={view} authorName="נועה" isOwner={false} manageHref="/x" />)
    expect(screen.getByText('נכתב בערב אחד')).toBeTruthy()
    expect(screen.getByText('האור')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /behind.mode_lines/ }))
    // Two lines, one button, one explanation — closed but in the HTML.
    const lines = screen.getByRole('button', { expanded: false })
    expect(lines.textContent).toBe('חלון מערביכל ערב מחדש')
    const panel = document.getElementById(lines.getAttribute('aria-controls') ?? '')
    expect(panel?.hidden).toBe(true)
    fireEvent.click(lines)
    expect(lines.getAttribute('aria-expanded')).toBe('true')
    expect(panel?.hidden).toBe(false)
    expect(screen.getByText('למה מערבי')).toBeTruthy()
    expect(screen.queryByText('behind.edit')).toBeNull()
  })

  it('is hidden from visitors when empty, and invites the owner', () => {
    const empty = { story: null, stanzas: [], notes: [] }
    const { container } = render(<SongBehind view={empty} authorName="נועה" isOwner={false} manageHref="/x" />)
    expect(container.innerHTML).toBe('')
    render(<SongBehind view={empty} authorName="נועה" isOwner manageHref="/songs/1/behind" />)
    expect(screen.getByRole('link', { name: /behind.empty_owner_cta/ }).getAttribute('href')).toBe('/songs/1/behind')
  })
})

describe("the owner's line editor", () => {
  beforeEach(() => { mocks.insert.mockReset(); mocks.update.mockReset(); mocks.refresh.mockReset() })

  it('picks a run of lines and saves a note anchored to their text', async () => {
    render(<BehindNotesEditor songId="s1" ownerId="u1" lyrics={LYRICS} notes={[]} />)
    const repeats = screen.getAllByRole('button', { name: 'חלון מערבי' })
    fireEvent.click(repeats[1])
    fireEvent.click(screen.getAllByRole('button', { name: 'כל ערב מחדש' })[1])
    expect(screen.getByText(/behind.picked_lines/)).toBeTruthy()
    fireEvent.change(screen.getByLabelText('behind.note_body'), { target: { value: 'הפזמון השני' } })
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'behind.save_note' })) })
    expect(mocks.insert).toHaveBeenCalledWith('song_line_notes', {
      anchor: 'חלון מערבי\nכל ערב מחדש', occurrence: 2, title: null, body: 'הפזמון השני', song_id: 's1', position: 0,
    })
    expect(mocks.refresh).toHaveBeenCalled()
  })

  it('opens an existing note, and lists notes whose lines changed', async () => {
    const notes = [note({ id: 'a', anchor: 'כמו שאלה', body: 'ישן' }), note({ id: 'gone', anchor: 'שורה שנמחקה', title: 'נעלם', position: 1 })]
    render(<BehindNotesEditor songId="s1" ownerId="u1" lyrics={LYRICS} notes={notes} />)
    expect(screen.getByText('behind.orphans_body')).toBeTruthy()
    expect(screen.getByText('נעלם')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /כמו שאלה/ }))
    expect((screen.getByLabelText('behind.note_body') as HTMLTextAreaElement).value).toBe('ישן')
    fireEvent.change(screen.getByLabelText('behind.note_body'), { target: { value: 'חדש' } })
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'behind.save_note' })) })
    expect(mocks.update).toHaveBeenCalledWith('song_line_notes', { anchor: 'כמו שאלה', occurrence: 1, title: null, body: 'חדש' }, 'a')
  })
})

describe('m033', () => {
  const sql = readFileSync(path.resolve(__dirname, '../../db/m033_song_behind.sql'), 'utf8')
  it('lets only the owner write, and readers read with the song', () => {
    for (const table of ['song_story', 'song_line_notes']) {
      expect(sql).toContain(`CREATE POLICY "${table}_select"`)
      for (const op of ['insert', 'update', 'delete']) expect(sql).toContain(`CREATE POLICY "${table}_${op}_own"`)
      expect(sql).toContain(`ALTER TABLE public.${table}`)
    }
    expect(sql).toMatch(/s\.is_public = TRUE OR s\.owner_id = auth\.uid\(\)/)
  })
})

describe('v0.11.142 — finding "Behind the song"', () => {
  it('knows what the owner can do with line notes', () => {
    expect(ownerLines('א\nב', null)).toBe('ok')
    expect(ownerLines('  ', null)).toBe('no_lyrics')
    expect(ownerLines(null, null)).toBe('no_lyrics')
    expect(ownerLines('א', 'src-song')).toBe('writer')
  })

  it('is empty only with no story and no notes — waiting notes count', () => {
    expect(behindIsEmpty({ supported: true, story: null, notes: [] })).toBe(true)
    expect(behindIsEmpty({ supported: true, story: null, notes: [note({ anchor: 'לא קיים' })] })).toBe(false)
  })

  it('probes m033', async () => {
    const db = (error: unknown) => ({ from: () => ({ select: () => ({ limit: async () => ({ error }) }) }) })
    expect(await probeBehindSupport(db(null))).toBe(true)
    expect(await probeBehindSupport(db({ code: '42P01' }))).toBe(false)
    expect(await probeBehindSupport({ from: () => { throw new Error('x') } })).toBe(false)
  })

  it("the owner's empty tab follows the song: no lyrics → the story + a way to add lyrics", () => {
    const empty = { story: null, stanzas: [], notes: [] }
    const { unmount } = render(<SongBehind view={empty} authorName="נ" isOwner manageHref="/b" lines="no_lyrics" editHref="/e" />)
    expect(screen.getByText('behind.empty_owner_body_story')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'behind.add_lyrics' }).getAttribute('href')).toBe('/e')
    unmount()
    render(<SongBehind view={empty} authorName="נ" isOwner manageHref="/b" lines="writer" />)
    expect(screen.getByText('behind.empty_owner_body_story')).toBeTruthy()
    expect(screen.queryByText('behind.empty_owner_no_lyrics')).toBeNull()
  })

  it('the nudge under the player hides for good after "not now"', () => {
    window.localStorage.clear()
    const { unmount } = render(<BehindPrompt songId="s9" href="/songs/s9/behind" lines="ok" />)
    expect(screen.getByRole('link', { name: 'behind.prompt_cta' }).getAttribute('href')).toBe('/songs/s9/behind')
    expect(screen.getByText('behind.prompt_body')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'behind.prompt_dismiss' }))
    expect(screen.queryByText('behind.prompt_title')).toBeNull()
    unmount()
    render(<BehindPrompt songId="s9" href="/x" lines="ok" />)
    expect(screen.queryByText('behind.prompt_title')).toBeNull()
    render(<BehindPrompt songId="other" href="/x" lines="no_lyrics" />)
    expect(screen.getByText('behind.prompt_body_story')).toBeTruthy()
  })

  it('the hint under the lyrics: a link in the edit form; nothing in the upload form before m033', async () => {
    const { unmount } = render(<BehindHint href="/songs/1/behind" />)
    expect(screen.getByRole('link', { name: 'behind.hint_edit_link' }).getAttribute('href')).toBe('/songs/1/behind')
    unmount()
    const { container } = render(<BehindHint />)
    await act(async () => { await Promise.resolve() })
    expect(container.innerHTML).toBe('')
  })
})
