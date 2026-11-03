import { describe, it, expect, vi } from 'vitest'
import { fetchAllRows, inChunks } from '@/lib/fetchAllRows'

// SC-1 — the map must show every creator, not only the first 1,000
// (Supabase's default row cap), and must behave exactly as before while
// there are fewer than that.

const rows = (n: number, start = 0) => Array.from({ length: n }, (_, i) => ({ id: start + i }))

/** A fake table of `total` rows that, like PostgREST, caps every answer at `cap`. */
function fakeTable(total: number, cap = 1000) {
  const all = rows(total)
  return {
    firstTry: vi.fn(async () => ({ data: all.slice(0, cap), error: null })),
    page: vi.fn(async (from: number, to: number) => ({
      data: all.slice(from, Math.min(to + 1, from + cap)),
      error: null,
    })),
  }
}

describe('fetchAllRows (SC-1)', () => {
  it('under the cap: one request, the same query as before, no paging', async () => {
    const t = fakeTable(37)
    const res = await fetchAllRows(t.firstTry, t.page)
    expect(res.data).toHaveLength(37)
    expect(t.firstTry).toHaveBeenCalledTimes(1)
    expect(t.page).not.toHaveBeenCalled()
  })

  it('an empty table: one request', async () => {
    const t = fakeTable(0)
    const res = await fetchAllRows(t.firstTry, t.page)
    expect(res.data).toEqual([])
    expect(t.page).not.toHaveBeenCalled()
  })

  it('past the cap: reads every row, none lost and none twice', async () => {
    const t = fakeTable(2500)
    const res = await fetchAllRows(t.firstTry, t.page)
    expect(res.data).toHaveLength(2500)
    expect(new Set(res.data!.map((r) => r.id)).size).toBe(2500)
    expect(t.page.mock.calls).toEqual([[0, 999], [1000, 1999], [2000, 2999]])
  })

  it('exactly the cap: one extra (empty) page, then stops', async () => {
    const t = fakeTable(1000)
    const res = await fetchAllRows(t.firstTry, t.page)
    expect(res.data).toHaveLength(1000)
    expect(t.page).toHaveBeenCalledTimes(2)
  })

  it('an error in the first request → returned as before (the map shows no creators, as today)', async () => {
    const err = { message: 'boom' }
    const res = await fetchAllRows(async () => ({ data: null, error: err }), vi.fn())
    expect(res).toEqual({ data: null, error: err })
  })

  it('an error on a later page → keeps the rows already read', async () => {
    const t = fakeTable(3000)
    t.page.mockImplementation(async (from: number) =>
      from >= 2000 ? { data: null, error: { message: 'boom' } } as never : { data: rows(1000, from), error: null })
    const res = await fetchAllRows(t.firstTry, t.page)
    expect(res.data).toHaveLength(2000)
    expect(res.error).toBeNull()
  })

  it('an error on the first ordered page → falls back to the first page', async () => {
    const t = fakeTable(1500)
    t.page.mockImplementation(async () => ({ data: null, error: { message: 'boom' } }) as never)
    const res = await fetchAllRows(t.firstTry, t.page)
    expect(res.data).toHaveLength(1000)
  })
})

describe('inChunks (SC-1 — details filter for many people)', () => {
  const ids = (n: number) => Array.from({ length: n }, (_, i) => `id-${i}`)

  it('a short list: one request with all the ids', async () => {
    const q = vi.fn(async (c: string[]) => ({ data: c.map((id) => ({ id })), error: null }))
    const out = await inChunks(ids(50), q)
    expect(q).toHaveBeenCalledTimes(1)
    expect(q.mock.calls[0][0]).toHaveLength(50)
    expect(out).toHaveLength(50)
  })

  it('a long list: chunks of at most 200, every id once', async () => {
    const q = vi.fn(async (c: string[]) => ({ data: c.map((id) => ({ id })), error: null }))
    const out = await inChunks(ids(1234), q)
    expect(q).toHaveBeenCalledTimes(7)
    for (const [c] of q.mock.calls) expect(c.length).toBeLessThanOrEqual(200)
    expect(new Set(out!.map((r) => r.id)).size).toBe(1234)
  })

  it('a failed chunk → null (the map then offers no details filter, as before m028)', async () => {
    let n = 0
    const q = vi.fn(async (c: string[]) => (++n === 3 ? { data: null, error: { message: 'x' } } : { data: c.map((id) => ({ id })), error: null }))
    expect(await inChunks(ids(1000), q)).toBeNull()
  })
})
