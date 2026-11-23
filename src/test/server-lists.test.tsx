/**
 * src/test/server-lists.test.tsx  (v0.11.138)
 *
 * /songs and /net filter and page in the database:
 *   - listQuery helpers (page number, range, pager links);
 *   - /songs: the search term is sanitised, unknown enum values are
 *     ignored (they used to fail the whole query), `?page=` reads that
 *     range and the total comes from `count`;
 *   - /net: role / looking-for are inner joins on hidden embeds and
 *     "open" is a column filter — never an `.in('id', [...])` list;
 *   - the /songs search box waits for typing to stop and replaces the
 *     URL (no history entry per letter);
 *   - the pager.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { firstParam, parsePage, pageRange, pageCount, pageQuery, oneOf, MAX_PAGE } from '@/lib/listQuery'

type Call = [string, ...unknown[]]

const db = vi.hoisted(() => ({
  calls: [] as Call[],
  selects: [] as { table: string; cols: string; opts?: unknown }[],
  rows: [] as unknown[],
  count: 0 as number | null,
  push: vi.fn(),
  replace: vi.fn(),
  redirect: vi.fn((url: string) => { throw new Error(`REDIRECT ${url}`) }),
  params: new URLSearchParams(),
}))

vi.mock('@/lib/sb/server', () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: null } }) },
    from(table: string) {
      let cols = ''
      const b: Record<string, unknown> = {}
      for (const m of ['not', 'order', 'limit', 'in', 'eq', 'ilike', 'range', 'contains']) {
        b[m] = (...args: unknown[]) => { db.calls.push([`${table}.${m}`, ...args]); return b }
      }
      b.select = (c: string, opts?: unknown) => { cols = c; db.selects.push({ table, cols: c, opts }); return b }
      b.then = (resolve: (v: unknown) => void) => {
        // Probes for optional columns: all present.
        if (cols === 'role_details, services' || cols === 'open_call_roles' || cols.startsWith('id, tagline')) return resolve({ data: [], error: null })
        if (cols === 'id, services') return resolve({ data: [], error: null })
        return resolve({ data: db.rows, count: db.count, error: null })
      }
      return b
    },
  }),
}))
vi.mock('@/lib/openCall', async (orig) => ({ ...(await orig<object>()), openCallSupported: async () => true }))
vi.mock('next/navigation', () => ({
  redirect: db.redirect,
  useRouter: () => ({ push: db.push, replace: db.replace }),
  useSearchParams: () => db.params,
}))
vi.mock('@/i18n/serverT', () => ({ getServerT: async () => ({ t: (k: string) => k, locale: 'he' }) }))
vi.mock('@/i18n/I18nProvider', () => ({ useTranslation: () => ({ t: (k: string) => k, locale: 'he', dir: 'rtl' }) }))
vi.mock('@/c/sng/SongsPageClient', () => ({
  SongsPageClient: (p: { songs: unknown[]; total: number; pager: React.ReactNode }) => (
    <div data-testid="songs" data-count={p.songs.length} data-total={p.total}>{p.pager}</div>
  ),
}))
vi.mock('@/c/sng/MixSeedSync', () => ({ MixSeedSync: () => null }))
vi.mock('@/c/net/PartnerFilters', () => ({ PartnerFilters: () => null }))
vi.mock('@/c/ui/MobileFiltersDrawer', () => ({ MobileFiltersDrawer: () => null }))
vi.mock('@/c/ui/ResultsAnnouncer', () => ({ ResultsAnnouncer: () => null }))

import SongsPage from '@/app/songs/page'
import NetworkPage from '@/app/net/page'
import { SongFilters, SONG_SEARCH_DEBOUNCE_MS } from '@/c/sng/SongFilters'
import { Pager } from '@/c/ui/Pager'

const callsOf = (name: string) => db.calls.filter((c) => c[0] === name)

beforeEach(() => {
  db.calls = []; db.selects = []; db.rows = [{ id: 'a' }]; db.count = 1
  db.push.mockReset(); db.replace.mockReset(); db.redirect.mockClear()
  db.params = new URLSearchParams()
})

describe('listQuery', () => {
  it('reads one value of a repeated key', () => {
    expect(firstParam(['a', 'b'])).toBe('a')
    expect(firstParam(undefined)).toBe('')
    expect(firstParam('x')).toBe('x')
  })
  it('page numbers are whole, at least 1, at most MAX_PAGE', () => {
    expect(parsePage(undefined)).toBe(1)
    expect(parsePage('0')).toBe(1)
    expect(parsePage('-3')).toBe(1)
    expect(parsePage('2.5')).toBe(1)
    expect(parsePage('abc')).toBe(1)
    expect(parsePage('3')).toBe(3)
    expect(parsePage('999999')).toBe(MAX_PAGE)
  })
  it('ranges and page counts', () => {
    expect(pageRange(1, 48)).toEqual([0, 47])
    expect(pageRange(3, 60)).toEqual([120, 179])
    expect(pageCount(0, 48)).toBe(1)
    expect(pageCount(48, 48)).toBe(1)
    expect(pageCount(49, 48)).toBe(2)
  })
  it('pager links keep the filters and drop page=1', () => {
    expect(pageQuery({ genre: 'רוק', page: '3' }, 1)).toBe(`?genre=${encodeURIComponent('רוק')}`)
    expect(pageQuery({ q: 'a b' }, 2)).toBe('?q=a+b&page=2')
    expect(pageQuery({}, 1)).toBe('')
  })
  it('oneOf keeps only known values', () => {
    expect(oneOf('demo', ['draft', 'demo'] as const)).toBe('demo')
    expect(oneOf('nope', ['draft', 'demo'] as const)).toBe('')
  })
})

describe('/songs — filtered and paged in the database', () => {
  it('sanitises the search term (no LIKE wildcards, no PostgREST syntax)', async () => {
    render(await SongsPage({ searchParams: Promise.resolve({ q: '%_ab,c' }) }))
    expect(callsOf('songs.ilike')).toEqual([['songs.ilike', 'title', '%ab c%']])
  })

  it('a one-letter or wildcard-only search is not a filter', async () => {
    render(await SongsPage({ searchParams: Promise.resolve({ q: '%', sort: 'new' }) }))
    expect(callsOf('songs.ilike')).toEqual([])
  })

  it('unknown type / readiness / contract / genre are ignored instead of failing the query', async () => {
    render(await SongsPage({ searchParams: Promise.resolve({ type: 'bogus', readiness: 'x', contract: 'Z', genre: 'nope', sort: 'new' }) }))
    expect(callsOf('songs.eq')).toEqual([['songs.eq', 'is_public', true]])
  })

  it('known values filter', async () => {
    render(await SongsPage({ searchParams: Promise.resolve({ type: 'melody_only', readiness: 'demo', contract: 'B', genre: 'רוק' }) }))
    expect(callsOf('songs.eq')).toEqual([
      ['songs.eq', 'is_public', true],
      ['songs.eq', 'genre', 'רוק'],
      ['songs.eq', 'song_type', 'melody_only'],
      ['songs.eq', 'readiness', 'demo'],
      ['songs.eq', 'contract_type', 'B'],
    ])
  })

  it('reads the asked page, asks for the total, and shows the pager', async () => {
    db.count = 100
    render(await SongsPage({ searchParams: Promise.resolve({ page: '2', genre: 'רוק' }) }))
    expect(callsOf('songs.range')).toEqual([['songs.range', 48, 95]])
    expect(db.selects.find((s) => s.table === 'songs' && s.cols.includes('song_files'))?.opts).toEqual({ count: 'exact' })
    expect(screen.getByTestId('songs').getAttribute('data-total')).toBe('100')
    expect(screen.getByText('common.pager_page_of'.replace('{page}', '2'))).toBeTruthy()
  })

  it('a page past the end goes back to page 1, keeping the filters', async () => {
    db.rows = []; db.count = 3
    await expect(SongsPage({ searchParams: Promise.resolve({ page: '9', genre: 'רוק' }) })).rejects.toThrow('REDIRECT')
    expect(db.redirect).toHaveBeenCalledWith(`/songs?genre=${encodeURIComponent('רוק')}`)
  })
})

describe('/net — filtered and paged in the database', () => {
  it('role and looking-for are inner joins filtered in the database — no id lists', async () => {
    render(await NetworkPage({ searchParams: Promise.resolve({ expertise: 'מיקסר/ת', looking: 'זמר/ת', open: '1' }) }))
    const main = db.selects.find((s) => s.table === 'profiles' && s.cols.includes('expertise_match'))
    expect(main?.cols).toContain('expertise_match: profile_expertise_tags!inner (tag)')
    expect(main?.cols).toContain('looking_match: profile_looking_for_tags!inner (tag)')
    expect(main?.opts).toEqual({ count: 'exact' })
    const ins = callsOf('profiles.in').filter((c) => c[1] !== 'id')
    expect(ins.map((c) => c[1])).toEqual(['expertise_match.tag', 'looking_match.tag'])
    expect((ins[0][2] as string[])).toContain('מיקסר/ת')
    expect(callsOf('profile_expertise_tags.in')).toEqual([])
    expect(callsOf('profiles.eq')).toContainEqual(['profiles.eq', 'open_to_collab', true])
  })

  it('no role filter → no hidden embed (an inner join would drop people without tags)', async () => {
    render(await NetworkPage({ searchParams: Promise.resolve({}) }))
    expect(db.selects.some((s) => s.cols.includes('!inner'))).toBe(false)
  })

  it('pages with ?page= and counts all matches', async () => {
    db.count = 130
    render(await NetworkPage({ searchParams: Promise.resolve({ page: '3' }) }))
    expect(callsOf('profiles.range')).toEqual([['profiles.range', 120, 179]])
    expect(screen.getByText('net.results_count')).toBeTruthy()
    expect(screen.getByRole('navigation', { name: 'common.pager_nav' })).toBeTruthy()
  })
})

describe('/songs search box', () => {
  beforeEach(() => { vi.useFakeTimers() })
  afterEach(() => { vi.useRealTimers() })

  it('keeps every letter, waits for typing to stop, then replaces the URL once', () => {
    db.params = new URLSearchParams('genre=רוק&page=3')
    render(<SongFilters />)
    const box = screen.getByRole('searchbox') as HTMLInputElement
    fireEvent.change(box, { target: { value: 'ש' } })
    fireEvent.change(box, { target: { value: 'שי' } })
    fireEvent.change(box, { target: { value: 'שיר' } })
    expect(box.value).toBe('שיר')
    expect(db.replace).not.toHaveBeenCalled()
    act(() => { vi.advanceTimersByTime(SONG_SEARCH_DEBOUNCE_MS) })
    expect(db.replace).toHaveBeenCalledTimes(1)
    expect(db.replace).toHaveBeenCalledWith(`/songs?genre=${encodeURIComponent('רוק')}&q=${encodeURIComponent('שיר')}`, { scroll: false })
    expect(db.push).not.toHaveBeenCalled()
  })

  it('chips say whether they are chosen (aria-pressed)', () => {
    db.params = new URLSearchParams('readiness=demo')
    render(<SongFilters />)
    const demo = screen.getAllByRole('button').find((b) => b.textContent === 'דמו')!
    expect(demo.getAttribute('aria-pressed')).toBe('true')
    // "All" per group: genre, type, readiness, contract — only readiness has a choice.
    const all = screen.getAllByRole('button', { name: 'common.all' }).map((b) => b.getAttribute('aria-pressed'))
    expect(all).toEqual(['true', 'true', 'false', 'true'])
  })

  it('shows "clear filters" while searching', () => {
    db.params = new URLSearchParams('q=abc')
    render(<SongFilters />)
    expect((screen.getByRole('searchbox') as HTMLInputElement).value).toBe('abc')
    expect(screen.getByText('common.clear_filters')).toBeTruthy()
  })
})

describe('Pager', () => {
  const labels = { nav: 'nav', previous: 'prev', next: 'next', pageOf: '{page}/{total}' }
  it('nothing on a single page', () => {
    const { container } = render(<Pager basePath="/songs" params={{}} page={1} totalPages={1} locale="he" labels={labels} />)
    expect(container.innerHTML).toBe('')
  })
  it('links keep the filters and follow the locale', () => {
    render(<Pager basePath="/net" params={{ expertise: 'x', page: '2' }} page={2} totalPages={3} locale="en" labels={labels} />)
    expect(screen.getByRole('link', { name: 'prev' }).getAttribute('href')).toBe('/en/net?expertise=x')
    expect(screen.getByRole('link', { name: 'next' }).getAttribute('href')).toBe('/en/net?expertise=x&page=3')
    expect(screen.getByText('2/3')).toBeTruthy()
  })
  it('no link past the ends', () => {
    render(<Pager basePath="/songs" params={{}} page={3} totalPages={3} locale="he" labels={labels} />)
    expect(screen.queryByRole('link', { name: 'next' })).toBeNull()
    expect(screen.getByRole('link', { name: 'prev' }).getAttribute('href')).toBe('/songs?page=2')
  })
})
