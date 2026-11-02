/**
 * src/test/rights-stamp-route.test.ts  (v0.11.130 — the rights record, R-2)
 *
 * POST /api/rights/stamp: only for a signed-in person, only their own
 * newest row (the route takes no input), never cached.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'

const mocks = vi.hoisted(() => ({ user: null as { id: string } | null, stamp: vi.fn() }))
vi.mock('@/lib/sb/server', () => ({
  createClient: async () => ({ auth: { getUser: async () => ({ data: { user: mocks.user } }) } }),
}))
vi.mock('@/lib/rightsStamp', () => ({ stampNewestRow: mocks.stamp }))

import { POST } from '@/app/api/rights/stamp/route'

beforeEach(() => {
  mocks.user = null
  mocks.stamp.mockReset()
})

describe('POST /api/rights/stamp', () => {
  it('signed out → 401, nothing stamped', async () => {
    const res = await POST()
    expect(res.status).toBe(401)
    expect(mocks.stamp).not.toHaveBeenCalled()
  })

  it('signed in → stamps only the caller, never cached', async () => {
    mocks.user = { id: 'u7' }
    mocks.stamp.mockResolvedValueOnce({ status: 'stamped', provider: 'FreeTSA', at: '2026-11-02T10:00:00.000Z' })
    const res = await POST()
    expect(res.status).toBe(200)
    expect(res.headers.get('Cache-Control')).toBe('no-store')
    expect(await res.json()).toMatchObject({ status: 'stamped', provider: 'FreeTSA' })
    expect(mocks.stamp).toHaveBeenCalledTimes(1)
    expect(mocks.stamp.mock.calls[0][1]).toBe('u7')
  })
})
