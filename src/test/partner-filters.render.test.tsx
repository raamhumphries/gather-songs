/**
 * src/test/partner-filters.render.test.tsx  (v0.11.116)
 *
 * "Only people open to collaborate" in partner search: offered only once
 * m024 has run, and it toggles `?open=1` (keeping the other filters).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'

const nav = vi.hoisted(() => ({ push: vi.fn(), params: new URLSearchParams() }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: nav.push }),
  useSearchParams: () => nav.params,
}))
vi.mock('@/i18n/I18nProvider', () => ({ useTranslation: () => ({ t: (k: string) => k, locale: 'he' }) }))

import { PartnerFilters } from '@/c/net/PartnerFilters'

beforeEach(() => { nav.push.mockReset(); nav.params = new URLSearchParams() })

describe('PartnerFilters — open to collaborate', () => {
  it('not offered before m024', () => {
    render(<PartnerFilters />)
    expect(screen.queryByRole('button', { name: 'net.only_open' })).toBeNull()
  })

  it('turns ?open=1 on, keeping the other filters', () => {
    nav.params = new URLSearchParams('expertise=DJ')
    render(<PartnerFilters openSupported />)
    const b = screen.getByRole('button', { name: 'net.only_open' })
    expect(b.getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(b)
    expect(nav.push).toHaveBeenCalledWith('/net?expertise=DJ&open=1', { scroll: false })
  })

  it('and off again', () => {
    nav.params = new URLSearchParams('open=1')
    render(<PartnerFilters openSupported />)
    const b = screen.getByRole('button', { name: 'net.only_open' })
    expect(b.getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(b)
    expect(nav.push).toHaveBeenCalledWith('/net?', { scroll: false })
  })
})
