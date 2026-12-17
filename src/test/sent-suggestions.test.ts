/**
 * src/test/sent-suggestions.test.ts  (v0.11.145 — §0.11.145-A)
 *
 * "ההצעות ששלחתי" (/sugg): the page behind the dashboard's
 * "הצעות שנשלחו" card. Pins
 *   - the reading + shaping of a page of suggestions;
 *   - server-side paging (`range` + `count: 'exact'`, SRV-1);
 *   - the m031 fallback (cover columns missing → read again without);
 *   - the one-line summary per suggestion type;
 *   - the dashboard card's href, which is the bug this release fixed:
 *     it pointed at `/mine` (the member's own songs), where a
 *     suggestion they sent on someone else's song can never appear.
 */
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import {
  getSentSuggestions,
  sentSuggestionSummary,
  SENT_SUGGESTIONS_PAGE_SIZE,
} from '@/lib/sentSuggestions'
import { pageCount } from '@/lib/listQuery'

type Result = { data: unknown; count: number | null; error: unknown }

/** A Supabase builder that records what it was asked for. */
function fake(...results: Result[]) {
  const selects: string[] = []
  const ranges: Array<[number, number]> = []
  const filters: Array<[string, unknown]> = []
  const orders: string[] = []
  let call = 0
  const b: Record<string, unknown> = {}
  b.select = (c: string, opts?: { count?: string }) => {
    selects.push(c)
    filters.push(['count', opts?.count ?? null])
    return b
  }
  b.eq = (col: string, val: unknown) => { filters.push([col, val]); return b }
  b.order = (col: string) => { orders.push(col); return b }
  b.range = (from: number, to: number) => { ranges.push([from, to]); return b }
  b.then = (resolve: (v: Result) => void) => resolve(results[Math.min(call++, results.length - 1)])
  return { client: { from: () => b } as never, selects, ranges, filters, orders }
}

const songRow = (over: Record<string, unknown> = {}) => ({
  id: 'song-1',
  title: 'שיר ראשון',
  cover_url: null,
  genre: 'pop',
  is_public: true,
  cover_style: 'keys',
  cover_variant: 2,
  profiles: { username: 'noa', display_name: 'נועה' },
  ...over,
})

const row = (over: Record<string, unknown> = {}) => ({
  id: 'sug-1',
  suggestion_type: 'text',
  content: 'רעיון למעבר',
  file_name: null,
  created_at: '2026-12-01T10:00:00.000Z',
  songs: songRow(),
  ...over,
})

describe('getSentSuggestions', () => {
  it('shapes a row into the song + the suggestion', async () => {
    const { client, filters } = fake({ data: [row()], count: 1, error: null })
    const res = await getSentSuggestions(client, 'me')
    expect(res.total).toBe(1)
    expect(res.items).toEqual([{
      id: 'sug-1',
      type: 'text',
      content: 'רעיון למעבר',
      fileName: null,
      createdAt: '2026-12-01T10:00:00.000Z',
      song: {
        id: 'song-1',
        title: 'שיר ראשון',
        coverUrl: null,
        genre: 'pop',
        coverStyle: 'keys',
        coverVariant: 2,
        isPublic: true,
        ownerName: 'נועה',
        ownerUsername: 'noa',
      },
    }])
    // Only MY suggestions, and the total counts all of them, not the page.
    expect(filters).toContainEqual(['author_id', 'me'])
    expect(filters).toContainEqual(['count', 'exact'])
  })

  it('falls back to the @handle, then to nothing, and marks a private song', async () => {
    const { client } = fake({
      data: [
        row({ id: 'a', songs: songRow({ profiles: { username: 'dan', display_name: null } }) }),
        row({ id: 'b', songs: songRow({ is_public: false, profiles: null }) }),
      ],
      count: 2,
      error: null,
    })
    const { items } = await getSentSuggestions(client, 'me')
    expect(items[0].song.ownerName).toBe('dan')
    expect(items[1].song.ownerName).toBe('')
    expect(items[1].song.isPublic).toBe(false)
  })

  it('pages in the database — page 2 asks for the second range', async () => {
    const { client, ranges, orders } = fake({ data: [], count: 40, error: null })
    const res = await getSentSuggestions(client, 'me', 2)
    expect(ranges).toEqual([[SENT_SUGGESTIONS_PAGE_SIZE, SENT_SUGGESTIONS_PAGE_SIZE * 2 - 1]])
    // created_at then id, so a page never repeats or skips a suggestion.
    expect(orders).toEqual(['created_at', 'id'])
    expect(res.total).toBe(40)
    expect(pageCount(res.total, SENT_SUGGESTIONS_PAGE_SIZE)).toBe(2)
  })

  it('before m031: the cover columns are asked for once, then dropped', async () => {
    const { client, selects } = fake(
      { data: null, count: null, error: { code: '42703', message: 'column songs.cover_style does not exist' } },
      { data: [row({ songs: songRow({ cover_style: undefined, cover_variant: undefined }) })], count: 1, error: null },
    )
    const { items } = await getSentSuggestions(client, 'me')
    expect(selects[0]).toContain('cover_style')
    expect(selects[1]).not.toContain('cover_style')
    expect(items[0].song.coverStyle).toBeUndefined()
  })

  it('a failed read is an empty list, never a crash', async () => {
    const { client } = fake({ data: null, count: null, error: { message: 'boom' } })
    expect(await getSentSuggestions(client, 'me')).toEqual({ items: [], total: 0 })
  })

  it('a row whose song did not come back is dropped', async () => {
    const { client } = fake({ data: [row({ songs: null })], count: 1, error: null })
    expect((await getSentSuggestions(client, 'me')).items).toEqual([])
  })
})

describe('sentSuggestionSummary', () => {
  it('text and link show what was written', () => {
    expect(sentSuggestionSummary({ type: 'text', content: ' רעיון ', fileName: null })).toBe('רעיון')
    expect(sentSuggestionSummary({ type: 'link', content: 'https://x.test/a', fileName: 'ignored' })).toBe('https://x.test/a')
  })

  it('a file falls back to its name', () => {
    expect(sentSuggestionSummary({ type: 'audio', content: null, fileName: 'demo.mp3' })).toBe('demo.mp3')
    expect(sentSuggestionSummary({ type: 'file', content: 'הערה', fileName: 'words.pdf' })).toBe('הערה')
    expect(sentSuggestionSummary({ type: 'video', content: null, fileName: null })).toBe('')
  })
})

describe('the dashboard card opens the suggestions page', () => {
  const dash = readFileSync(path.resolve(__dirname, '..', 'app', 'dash', 'page.tsx'), 'utf-8')
  const card = dash.split('\n').find((l) => l.includes("t('dash.stat_suggestions_sent')")) ?? ''

  it('links to /sugg, not to /mine (§0.11.145-A)', () => {
    expect(card).toContain("localePath('/sugg', locale)")
    expect(card).not.toContain("localePath('/mine', locale)")
  })
})
