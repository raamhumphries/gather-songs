/**
 * src/test/rights-stamp.render.test.tsx  (v0.11.130 — the rights record, R-2)
 *
 * What a person sees of the external timestamps:
 *   - a stamped row says when and by whom; an unstamped one says nothing;
 *   - "download the record" is offered only to the owner, and builds a
 *     JSON file of their rows (or says there is nothing yet);
 *   - saving a change asks the server to stamp it — and a failed request
 *     never breaks the save.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'

const mocks = vi.hoisted(() => ({
  rows: [] as Record<string, unknown>[],
  queries: [] as { table: string; filter: string }[],
}))

vi.mock('@/lib/sb/client', () => ({
  createClient: () => ({
    from: (table: string) => ({
      select: () => {
        const q = {
          eq: (col: string, v: string) => { mocks.queries.push({ table, filter: `${col}=${v}` }); return q },
          or: (f: string) => { mocks.queries.push({ table, filter: f }); return q },
          order: () => q,
          limit: async () => ({ data: mocks.rows, error: null }),
        }
        return q
      },
    }),
  }),
}))
vi.mock('@/i18n/I18nProvider', () => ({
  useTranslation: () => ({ t: (key: string) => key, locale: 'he' }),
}))

import { ContractHistory } from '@/c/deals/ContractHistory'
import { RecordDownload } from '@/c/deals/RecordDownload'
import { ProfileContractDefault } from '@/c/pro/ProfileContractDefault'
import { saveDefaultContract, toChange } from '@/lib/rightsRecord'

const t = (key: string) => key
const row = (over: Record<string, unknown> = {}) =>
  toChange({ id: 2, created_at: '2026-11-02T10:00:00Z', from_type: 'A', to_type: 'B', reason: 'direction', row_hash: 'd'.repeat(64), ...over })

beforeEach(() => {
  mocks.rows = []
  mocks.queries = []
})
afterEach(() => {
  vi.unstubAllGlobals()
})

describe('stamps in the history', () => {
  it('a stamped row shows when and by whom', () => {
    render(<ContractHistory entries={[row({ tsa_at: '2026-11-02T10:00:03Z', tsa_provider: 'FreeTSA' })]} locale="he" t={(k) => (k === 'rights.stamped' ? 'stamp {time} ({by})' : k)} />)
    expect(screen.getByText(/^stamp .*\(FreeTSA\)$/)).toBeTruthy()
  })

  it('an unstamped row shows no stamp line', () => {
    render(<ContractHistory entries={[row()]} locale="he" t={t} />)
    expect(screen.queryByText(/rights\.stamped/)).toBeNull()
  })
})

describe('download the record', () => {
  const props = { username: 'noa', profileId: 'p1', value: 'B' as const, history: [row()], locale: 'he' as const, t }

  it('only the owner gets the button', () => {
    const { unmount } = render(<ProfileContractDefault {...props} isOwnProfile={false} />)
    expect(screen.queryByRole('button', { name: /rights\.download/ })).toBeNull()
    unmount()
    render(<ProfileContractDefault {...props} isOwnProfile />)
    expect(screen.getByRole('button', { name: /rights\.download/ })).toBeTruthy()
  })

  it('builds a JSON file of the owner\'s rows', async () => {
    mocks.rows = [{ id: 1, row_hash: 'a'.repeat(64), tsa_token: null }]
    const blobs: Blob[] = []
    vi.stubGlobal('URL', Object.assign(URL, {
      createObjectURL: (b: Blob) => { blobs.push(b); return 'blob:x' },
      revokeObjectURL: () => {},
    }))
    const names: string[] = []
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { names.push(this.download) })

    render(<RecordDownload scope={{ songId: 's1234567-x' }} />)
    fireEvent.click(screen.getByRole('button', { name: 'rights.download' }))
    await waitFor(() => expect(blobs).toHaveLength(1))

    expect(mocks.queries).toEqual([{ table: 'rights_log', filter: 'song_id=s1234567-x' }])
    expect(names[0]).toMatch(/^gather-songs-record-song-s1234567-\d{4}-\d\d-\d\d\.json$/)
    const file = JSON.parse(await blobs[0].text())
    expect(file.format).toBe('gather-songs-rights-record-v1')
    expect(file.rows).toEqual(mocks.rows)
    click.mockRestore()
  })

  it('a person\'s record reads their rows and actions', async () => {
    render(<RecordDownload scope={{ profileId: 'p1' }} />)
    fireEvent.click(screen.getByRole('button', { name: 'rights.download' }))
    await screen.findByText('rights.download_empty')
    expect(mocks.queries).toEqual([{ table: 'rights_log', filter: 'profile_id.eq.p1,actor_id.eq.p1' }])
  })
})

describe('a saved change asks for a stamp', () => {
  it('posts to /api/rights/stamp after the change is saved', async () => {
    const fetchMock = vi.fn(async () => new Response('{}'))
    vi.stubGlobal('fetch', fetchMock)
    await saveDefaultContract({ from: vi.fn(), rpc: async () => ({ error: null }) } as never, 'B', { reason: 'direction', note: '' })
    expect(fetchMock).toHaveBeenCalledWith('/api/rights/stamp', { method: 'POST', keepalive: true })
  })

  it('a failed stamp request never fails the save', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline') }))
    await expect(saveDefaultContract({ from: vi.fn(), rpc: async () => ({ error: null }) } as never, 'B', { reason: null, note: '' })).resolves.toBeUndefined()
  })

  it('a failed save asks for nothing', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    await expect(saveDefaultContract({ from: vi.fn(), rpc: async () => ({ error: { message: 'no' } }) } as never, 'B', { reason: null, note: '' })).rejects.toBeTruthy()
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
