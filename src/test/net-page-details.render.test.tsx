/**
 * src/test/net-page-details.render.test.tsx  (v0.11.127 — P-4)
 *
 * The /net page asks the database for the details / services only after
 * m028 (its columns answer a probe), and shows each creator's services on
 * the card.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'

const db = vi.hoisted(() => ({
  detailsColumns: false,
  contains: [] as [string, unknown][],
  services: [] as { id: string; services: unknown }[],
}))

vi.mock('@/lib/sb/server', () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: null } }) },
    from(table: string) {
      let cols = ''
      const b: Record<string, unknown> = {}
      for (const m of ['not', 'order', 'limit', 'in', 'eq', 'range']) b[m] = () => b
      b.select = (c: string) => { cols = c; return b }
      b.contains = (col: string, v: unknown) => { db.contains.push([col, v]); return b }
      b.then = (resolve: (v: unknown) => void) => {
        if (table === 'profiles' && cols === 'role_details, services') {
          return resolve(db.detailsColumns ? { data: [], error: null } : { data: null, error: { code: '42703' } })
        }
        if (table === 'profiles' && cols === 'id, services') return resolve({ data: db.services, error: null })
        if (table === 'profiles' && cols.includes('tagline')) return resolve({ data: null, error: { code: '42703' } })
        if (table === 'profiles') {
          return resolve({ data: [{ id: 'p1', username: 'omer', display_name: 'עומר', avatar_url: null, bio: null, city: null, expertise: [{ tag: 'מיקסר/ת' }], looking: [] }], error: null })
        }
        return resolve({ data: [], error: null })
      }
      return b
    },
  }),
}))
vi.mock('@/i18n/serverT', () => ({ getServerT: async () => ({ t: (k: string) => k, locale: 'he' }) }))
vi.mock('@/c/net/PartnerFilters', () => ({ PartnerFilters: (p: { detailsSupported?: boolean }) => <div data-testid="filters" data-details={String(!!p.detailsSupported)} /> }))
vi.mock('@/c/ui/MobileFiltersDrawer', () => ({ MobileFiltersDrawer: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }))
vi.mock('@/c/ui/ResultsAnnouncer', () => ({ ResultsAnnouncer: () => null }))

import NetworkPage from '@/app/net/page'

const PARAMS = { expertise: 'מיקסר/ת', d_remote: '1', d_turnaround: 'week', svc: 'mixing' }

beforeEach(() => { db.detailsColumns = false; db.contains = []; db.services = [] })

describe('/net — details and services (m028)', () => {
  it('before m028: no containment filters, the panel is off', async () => {
    render(await NetworkPage({ searchParams: Promise.resolve(PARAMS) }))
    expect(db.contains).toEqual([])
    expect(screen.getAllByTestId('filters')[0].getAttribute('data-details')).toBe('false')
  })

  it('after m028: asks for the details and the service, and shows services on the card', async () => {
    db.detailsColumns = true
    db.services = [{ id: 'p1', services: [{ code: 'mixing' }, { code: 'mastering' }, { code: 'junk' }] }]
    render(await NetworkPage({ searchParams: Promise.resolve(PARAMS) }))
    expect(db.contains).toEqual([
      ['role_details', { remote: true, turnaround: 'week' }],
      ['services', JSON.stringify([{ code: 'mixing' }])],
    ])
    expect(screen.getAllByTestId('filters')[0].getAttribute('data-details')).toBe('true')
    expect(screen.getByText('services.kind.mixing · services.kind.mastering')).toBeTruthy()
  })
})
