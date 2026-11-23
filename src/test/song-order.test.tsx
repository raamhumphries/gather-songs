/**
 * src/test/song-order.test.tsx  (v0.11.140 — MIX-1)
 *
 * /songs shows a different order on every visit, the same order while the
 * visit lasts:
 *   - the pure helpers (seed, pivot, direction, page plan over the wrap);
 *   - the page: no search / filter → this visit's mix (two head counts, then
 *     plain id ranges), the seed reaches the pager links and the URL;
 *     `?mix=` is reused; `?sort=new`, a search or a filter → newest first;
 *   - walking every page of a mix visits every song exactly once;
 *   - the toggle, the URL sync and "clear filters" keeping the seed.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import {
  newMixSeed, parseMixSeed, mixPivot, mixDescending, planMixPage, songListOrder,
} from '@/lib/songOrder'

type Op = [string, ...unknown[]]
interface Q { table: string; cols: string; opts?: { count?: string; head?: boolean }; ops: Op[] }

const db = vi.hoisted(() => ({
  queries: [] as Q[],
  /** The public song ids in the fake table. */
  ids: [] as string[],
  push: vi.fn(),
  params: new URLSearchParams(),
}))

/** Apply the recorded id filters / order / range to the fake ids. */
function run(q: Q) {
  let ids = [...db.ids]
  let range: [number, number] | null = null
  let asc = true
  for (const [op, a, b] of q.ops) {
    if (op === 'gte') ids = ids.filter((id) => id >= (b as string))
    if (op === 'gt') ids = ids.filter((id) => id > (b as string))
    if (op === 'lte') ids = ids.filter((id) => id <= (b as string))
    if (op === 'lt') ids = ids.filter((id) => id < (b as string))
    if (op === 'order' && a === 'id') asc = (b as { ascending: boolean }).ascending
    if (op === 'range') range = [a as number, b as number]
  }
  ids.sort()
  if (!asc) ids.reverse()
  const count = ids.length
  if (range) ids = ids.slice(range[0], range[1] + 1)
  return { data: q.opts?.head ? null : ids.map((id) => ({ id })), count, error: null }
}

vi.mock('@/lib/sb/server', () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: null } }) },
    from(table: string) {
      const q: Q = { table, cols: '', ops: [] }
      db.queries.push(q)
      const b: Record<string, unknown> = {}
      for (const m of ['not', 'order', 'limit', 'in', 'eq', 'ilike', 'range', 'gte', 'gt', 'lte', 'lt']) {
        b[m] = (...args: unknown[]) => { q.ops.push([m, ...args]); return b }
      }
      b.select = (c: string, opts?: Q['opts']) => { q.cols = c; q.opts = opts; return b }
      b.then = (resolve: (v: unknown) => void) => resolve(run(q))
      return b
    },
  }),
}))
vi.mock('@/lib/openCall', async (orig) => ({ ...(await orig<object>()), openCallSupported: async () => true }))
vi.mock('next/navigation', () => ({
  redirect: (url: string) => { throw new Error(`REDIRECT ${url}`) },
  useRouter: () => ({ push: db.push, replace: vi.fn() }),
  useSearchParams: () => db.params,
}))
vi.mock('@/i18n/serverT', () => ({ getServerT: async () => ({ t: (k: string) => k, locale: 'he' }) }))
vi.mock('@/i18n/I18nProvider', () => ({ useTranslation: () => ({ t: (k: string) => k, locale: 'he', dir: 'rtl' }) }))
vi.mock('@/c/sng/SongsPageClient', () => ({
  SongsPageClient: (p: { songs: { id: string }[]; total: number; pager: React.ReactNode; orderToggle: React.ReactNode }) => (
    <div data-testid="songs" data-ids={p.songs.map((s) => s.id).join(',')} data-total={p.total}>
      <div data-testid="toggle">{p.orderToggle}</div>
      {p.pager}
    </div>
  ),
}))
vi.mock('@/c/sng/MixSeedSync', () => ({ MixSeedSync: ({ seed }: { seed: string }) => <i data-testid="seed" data-seed={seed} /> }))
vi.mock('@/c/sng/SongOrderToggle', () => ({ SongOrderToggle: ({ order }: { order: string }) => <i data-testid="order" data-order={order} /> }))

import SongsPage from '@/app/songs/page'

/** 130 sorted fake UUIDs, spread over the whole id space. */
function fakeIds(n: number): string[] {
  return Array.from({ length: n }, (_, i) => {
    const h = Math.floor(((i + 0.5) / n) * 0xffffffff).toString(16).padStart(8, '0')
    return `${h}-0000-4000-8000-000000000000`
  })
}

const songQueries = () => db.queries.filter((q) => q.table === 'songs')
const idsShown = () => (screen.getByTestId('songs').getAttribute('data-ids') ?? '').split(',').filter(Boolean)

beforeEach(() => {
  db.queries = []; db.ids = fakeIds(130); db.push.mockReset(); db.params = new URLSearchParams()
})

describe('songOrder helpers', () => {
  it('seeds are 12 hex characters; bad ones are refused', () => {
    expect(newMixSeed()).toMatch(/^[0-9a-f]{12}$/)
    expect(newMixSeed()).not.toBe(newMixSeed())
    expect(parseMixSeed('0123456789AB')).toBe('0123456789ab')
    expect(parseMixSeed('xyz')).toBeNull()
    expect(parseMixSeed("0123456789ab'")).toBeNull()
  })
  it('pivot and direction come from the seed', () => {
    expect(mixPivot('0123456789ab')).toBe('01234567-89ab-0000-0000-000000000000')
    expect(mixDescending('00000000000b')).toBe(true)
    expect(mixDescending('00000000000a')).toBe(false)
  })
  it('plans a page across the wrap', () => {
    expect(planMixPage(0, 47, 100, 130)).toEqual([{ segment: 'first', from: 0, to: 47 }])
    expect(planMixPage(96, 143, 100, 130)).toEqual([{ segment: 'first', from: 96, to: 99 }, { segment: 'second', from: 0, to: 29 }])
    expect(planMixPage(48, 95, 10, 130)).toEqual([{ segment: 'second', from: 38, to: 85 }])
    expect(planMixPage(144, 191, 100, 130)).toEqual([])
    expect(planMixPage(0, 47, 0, 0)).toEqual([])
  })
  it('search and filters keep newest first', () => {
    expect(songListOrder({ searching: false, filtered: false, sort: '' })).toBe('mix')
    expect(songListOrder({ searching: false, filtered: false, sort: 'new' })).toBe('new')
    expect(songListOrder({ searching: true, filtered: false, sort: '' })).toBe('new')
    expect(songListOrder({ searching: false, filtered: true, sort: '' })).toBe('new')
  })
})

describe('/songs — the mixed order', () => {
  it('a plain visit gets a new seed, counted with head queries and read by id', async () => {
    render(await SongsPage({ searchParams: Promise.resolve({}) }))
    const seed = screen.getByTestId('seed').getAttribute('data-seed')!
    expect(seed).toMatch(/^[0-9a-f]{12}$/)
    expect(songQueries().filter((q) => q.opts?.head)).toHaveLength(2)
    const rows = songQueries().filter((q) => q.cols.includes('song_files'))
    expect(rows.length).toBeGreaterThan(0)
    for (const q of rows) {
      expect(q.ops.some(([op, col]) => op === 'order' && col === 'created_at')).toBe(false)
      expect(q.ops).toContainEqual(['eq', 'is_public', true])
    }
    expect(screen.getByTestId('songs').getAttribute('data-total')).toBe('130')
    expect(idsShown()).toHaveLength(48)
    expect(screen.getByTestId('order').getAttribute('data-order')).toBe('mix')
    // The pager carries the seed, so page 2 continues the same order.
    expect(screen.getByRole('link', { name: 'common.next' }).getAttribute('href')).toBe(`/songs?mix=${seed}&page=2`)
  })

  it('the same seed gives the same page; walking every page shows every song once', async () => {
    const seen: string[] = []
    for (const page of ['1', '2', '3']) {
      db.queries = []
      const { unmount } = render(await SongsPage({ searchParams: Promise.resolve({ mix: '7f00000000a2', page }) }))
      seen.push(...idsShown())
      unmount()
    }
    expect(seen).toHaveLength(130)
    expect(new Set(seen).size).toBe(130)
    expect([...seen].sort()).toEqual([...db.ids].sort())
    // It starts at the pivot, not at the first id.
    expect(seen[0] >= mixPivot('7f00000000a2')).toBe(true)
  })

  it('a backwards seed also shows every song exactly once', async () => {
    const seen: string[] = []
    for (const page of ['1', '2', '3']) {
      const { unmount } = render(await SongsPage({ searchParams: Promise.resolve({ mix: '7f00000000a3', page }) }))
      seen.push(...idsShown())
      unmount()
    }
    expect(seen).toHaveLength(130)
    expect(new Set(seen).size).toBe(130)
  })

  it('two seeds start in different places', async () => {
    render(await SongsPage({ searchParams: Promise.resolve({ mix: '100000000000' }) }))
    const a = idsShown()[0]
    document.body.innerHTML = ''
    render(await SongsPage({ searchParams: Promise.resolve({ mix: 'c00000000000' }) }))
    expect(idsShown()[0]).not.toBe(a)
  })

  it('a descending seed reads the order backwards', async () => {
    render(await SongsPage({ searchParams: Promise.resolve({ mix: '80000000000b' }) }))
    const ids = idsShown()
    expect(ids[0] <= mixPivot('80000000000b')).toBe(true)
    expect(ids[0] > ids[1]).toBe(true)
  })

  it('a malformed seed is replaced, never sent to the database', async () => {
    render(await SongsPage({ searchParams: Promise.resolve({ mix: "x'),or(1" }) }))
    const seed = screen.getByTestId('seed').getAttribute('data-seed')!
    expect(seed).toMatch(/^[0-9a-f]{12}$/)
    expect(JSON.stringify(db.queries)).not.toContain("x'")
  })

  it('?sort=new, a search or a filter → newest first, no seed', async () => {
    for (const params of [{ sort: 'new' }, { q: 'שיר', mix: '100000000000' }, { genre: 'רוק', mix: '100000000000' }]) {
      db.queries = []
      document.body.innerHTML = ''
      render(await SongsPage({ searchParams: Promise.resolve(params) }))
      expect(screen.queryByTestId('seed')).toBeNull()
      expect(songQueries()[songQueries().length - 1].ops.some(([op, col]) => op === 'order' && col === 'created_at')).toBe(true)
    }
  })

  it('the toggle shows only without search / filter', async () => {
    render(await SongsPage({ searchParams: Promise.resolve({ sort: 'new' }) }))
    expect(screen.getByTestId('order').getAttribute('data-order')).toBe('new')
    document.body.innerHTML = ''
    render(await SongsPage({ searchParams: Promise.resolve({ genre: 'רוק' }) }))
    expect(screen.queryByTestId('order')).toBeNull()
  })
})

describe('client pieces', () => {
  it('MixSeedSync writes the seed into the URL without a navigation', async () => {
    const { MixSeedSync } = await vi.importActual<typeof import('@/c/sng/MixSeedSync')>('@/c/sng/MixSeedSync')
    window.history.replaceState(null, '', '/songs?listen=1')
    const spy = vi.spyOn(window.history, 'replaceState')
    render(<MixSeedSync seed="0123456789ab" />)
    expect(spy).toHaveBeenCalledTimes(1)
    expect(window.location.search).toBe('?listen=1&mix=0123456789ab')
    spy.mockRestore()
  })

  it('the toggle switches to newest and back, keeping the seed', async () => {
    const { SongOrderToggle } = await vi.importActual<typeof import('@/c/sng/SongOrderToggle')>('@/c/sng/SongOrderToggle')
    db.params = new URLSearchParams('mix=0123456789ab&page=3')
    const { rerender } = render(<SongOrderToggle order="mix" />)
    expect(screen.getByRole('button', { name: 'songs.order_mix' }).getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(screen.getByRole('button', { name: 'songs.order_new' }))
    expect(db.push).toHaveBeenLastCalledWith('/songs?mix=0123456789ab&sort=new', { scroll: false })
    db.params = new URLSearchParams('mix=0123456789ab&sort=new')
    rerender(<SongOrderToggle order="new" />)
    fireEvent.click(screen.getByRole('button', { name: 'songs.order_mix' }))
    expect(db.push).toHaveBeenLastCalledWith('/songs?mix=0123456789ab', { scroll: false })
  })

  it('"clear filters" keeps the seed', async () => {
    const { SongFilters } = await import('@/c/sng/SongFilters')
    db.params = new URLSearchParams('genre=רוק&mix=0123456789ab')
    render(<SongFilters />)
    fireEvent.click(screen.getByText('common.clear_filters'))
    expect(db.push).toHaveBeenLastCalledWith('/songs?mix=0123456789ab', { scroll: false })
  })
})
