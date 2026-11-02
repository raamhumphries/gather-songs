/**
 * src/test/detail-filters.test.tsx  (v0.11.127 — role-based profiles, stage 3 / P-4)
 *
 * Partner search by the services and professional details (m028):
 *   - only the chosen role's fields and services are read from the URL;
 *     unknown fields / codes are ignored;
 *   - what the database is asked to contain (a "many" field as a list);
 *   - the panel: hidden before m028, a hint before a role is chosen, the
 *     role's choices after; choosing sets `d_<field>` / `svc`, and a new
 *     role clears them;
 *   - the /net page sends the containment filters only after m028.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, within } from '@testing-library/react'

const nav = vi.hoisted(() => ({ push: vi.fn(), params: new URLSearchParams() }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: nav.push }),
  useSearchParams: () => nav.params,
}))
vi.mock('@/i18n/I18nProvider', () => ({ useTranslation: () => ({ t: (k: string) => k, locale: 'he' }) }))

import { activeDetailCount, detailContainment, detailParamKeys, parseDetailFilters } from '@/lib/detailFilters'
import { PartnerFilters } from '@/c/net/PartnerFilters'

beforeEach(() => { nav.push.mockReset(); nav.params = new URLSearchParams() })

describe('detail filters — from the URL', () => {
  it('reads only the chosen role\'s fields and services', () => {
    const f = parseDetailFilters({
      expertise: 'זמר/זמרת', d_voice: 'alto', d_remote: '1', d_venues: 'studio',
      d_studio: '1', d_voice2: 'x', svc: 'session_vocals',
    })
    expect(f).toEqual({ kind: 'singer', details: { voice: 'alto', remote: true, venues: 'studio' }, service: 'session_vocals' })
    expect(activeDetailCount(f)).toBe(4)
  })

  it('ignores unknown codes, a service of another role, and everything without a role', () => {
    expect(parseDetailFilters({ expertise: 'זמר/זמרת', d_voice: 'whistle', d_remote: 'yes', svc: 'mixing' }).details).toEqual({})
    expect(parseDetailFilters({ expertise: 'זמר/זמרת', svc: 'mixing' }).service).toBeNull()
    expect(parseDetailFilters({ d_voice: 'alto', svc: 'mixing' })).toEqual({ kind: null, details: {}, service: null })
  })

  it('old spellings of a role still open its fields', () => {
    expect(parseDetailFilters({ expertise: 'תופף/ת', d_level: 'pro' }).details).toEqual({ level: 'pro' })
  })

  it('what the profiles must contain — a list field as a list', () => {
    const f = parseDetailFilters({ expertise: 'מפיק/ה מוזיקלי/ת', d_studio: '1', d_region: 'north', svc: 'beats' })
    expect(detailContainment(f)).toEqual({ roleDetails: { studio: true, region: 'north' }, services: [{ code: 'beats' }] })
    const g = parseDetailFilters({ expertise: 'מעצב/ת קאבר', d_workTypes: 'cover', d_turnaround: 'week' })
    expect(detailContainment(g)).toEqual({ roleDetails: { workTypes: ['cover'], turnaround: 'week' }, services: null })
    expect(detailContainment(parseDetailFilters({}))).toEqual({ roleDetails: null, services: null })
  })

  it('knows its URL keys', () => {
    expect(detailParamKeys(new URLSearchParams('expertise=DJ&d_gigs=1&svc=remix&open=1'))).toEqual(['d_gigs', 'svc'])
  })
})

describe('PartnerFilters — the details panel', () => {
  it('not shown before m028', () => {
    render(<PartnerFilters />)
    expect(screen.queryByText('net.details_heading')).toBeNull()
  })

  it('before a role: a hint', () => {
    render(<PartnerFilters detailsSupported />)
    expect(screen.getByText('net.details_pick_role')).toBeTruthy()
  })

  it('a singer: services, voice type, remote… — choosing sets the URL', () => {
    nav.params = new URLSearchParams('expertise=זמר/זמרת')
    render(<PartnerFilters detailsSupported />)
    const panel = screen.getByRole('region', { name: /net\.details_for/ })
    expect(within(panel).getByRole('button', { name: 'services.kind.session_vocals' })).toBeTruthy()
    fireEvent.click(within(panel).getByRole('button', { name: 'details.opt.voice.alto' }))
    expect(nav.push).toHaveBeenLastCalledWith(`/net?expertise=${encodeURIComponent('זמר/זמרת')}&d_voice=alto`, { scroll: false })
    fireEvent.click(within(panel).getByRole('button', { name: 'details.fact.remote' }))
    expect(nav.push).toHaveBeenLastCalledWith(`/net?expertise=${encodeURIComponent('זמר/זמרת')}&d_remote=1`, { scroll: false })
  })

  it('a chosen value shows pressed and clears on a second press', () => {
    nav.params = new URLSearchParams('expertise=DJ&svc=remix')
    render(<PartnerFilters detailsSupported />)
    const b = screen.getByRole('button', { name: 'services.kind.remix' })
    expect(b.getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(b)
    expect(nav.push).toHaveBeenLastCalledWith('/net?expertise=DJ', { scroll: false })
  })

  it('a new role clears the details of the old one', () => {
    nav.params = new URLSearchParams('expertise=DJ&svc=remix&d_gigs=1&open=1')
    render(<PartnerFilters detailsSupported openSupported />)
    fireEvent.click(screen.getByRole('button', { name: 'מיקסר/ת' }))
    expect(nav.push).toHaveBeenLastCalledWith(`/net?expertise=${encodeURIComponent('מיקסר/ת')}&open=1`, { scroll: false })
  })
})
