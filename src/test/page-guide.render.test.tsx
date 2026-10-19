/**
 * src/test/page-guide.render.test.tsx  (v0.11.90 — status-board U-6)
 *
 * Behaviour of the first-visit page guide (<PageGuide>) and the
 * Navbar "?" (<PageGuideButton>):
 *   - opens by itself after the delay on a page's first visit, with the
 *     page's title, "what" line and points;
 *   - "Got it" closes and remembers → no auto-open on the next visit;
 *   - another page still gets its own first-visit guide;
 *   - "don't show these" turns auto-open off everywhere;
 *   - "?" opens the current guide even when seen / turned off;
 *   - never opens over the sign-in modal (?auth=…) or on pages without
 *     a guide; Escape closes.
 * FocusTrap is a pass-through (happy-dom has no layout).
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { GUIDE_STORAGE_KEY } from '@/lib/pageGuides'

const nav = vi.hoisted(() => ({ pathname: '/map' }))

vi.mock('next/navigation', () => ({ usePathname: () => nav.pathname }))
vi.mock('focus-trap-react', () => ({
  default: ({ children }: { children: React.ReactNode }) => children,
}))
vi.mock('@/i18n/I18nProvider', () => ({
  useTranslation: () => ({ t: (key: string) => key, locale: 'he' }),
}))

import { PageGuide, GUIDE_OPEN_DELAY_MS } from '@/c/lay/PageGuide'
import { PageGuideButton } from '@/c/lay/PageGuideButton'

function advance() {
  act(() => { vi.advanceTimersByTime(GUIDE_OPEN_DELAY_MS + 10) })
}

function stored() {
  return JSON.parse(window.localStorage.getItem(GUIDE_STORAGE_KEY) ?? 'null')
}

describe('<PageGuide> (v0.11.90)', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    window.localStorage.clear()
    window.history.replaceState(null, '', '/')
    nav.pathname = '/map'
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('opens on the first visit after the delay, with the page copy', () => {
    render(<PageGuide />)
    expect(screen.queryByRole('dialog')).toBeNull()
    advance()
    expect(screen.getByRole('dialog')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'guide.map.title' })).toBeTruthy()
    expect(screen.getByText('guide.map.what')).toBeTruthy()
    expect(screen.getAllByRole('listitem').map(li => li.textContent))
      .toEqual(['guide.map.do1', 'guide.map.do2', 'guide.map.do3'])
  })

  it('"Got it" closes and remembers the page', () => {
    const { unmount } = render(<PageGuide />)
    advance()
    fireEvent.click(screen.getByRole('button', { name: 'guide.got_it' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(stored()).toEqual({ seen: ['map'], off: false })

    unmount()
    render(<PageGuide />)
    advance()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('another page still gets its own first-visit guide', () => {
    window.localStorage.setItem(GUIDE_STORAGE_KEY, JSON.stringify({ seen: ['map'], off: false }))
    nav.pathname = '/en/net'
    render(<PageGuide />)
    advance()
    expect(screen.getByRole('heading', { name: 'guide.net.title' })).toBeTruthy()
  })

  it('"don\'t show these" turns auto-open off everywhere', () => {
    const { unmount } = render(<PageGuide />)
    advance()
    fireEvent.click(screen.getByRole('button', { name: 'guide.turn_off' }))
    expect(stored()).toEqual({ seen: ['map'], off: true })
    unmount()

    nav.pathname = '/songs'
    render(<PageGuide />)
    advance()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('"?" opens the current guide even after it was turned off', () => {
    window.localStorage.setItem(GUIDE_STORAGE_KEY, JSON.stringify({ seen: [], off: true }))
    render(<><PageGuideButton /><PageGuide /></>)
    advance()
    expect(screen.queryByRole('dialog')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'guide.open_aria' }))
    expect(screen.getByRole('heading', { name: 'guide.map.title' })).toBeTruthy()
  })

  it('does not open over the sign-in modal', () => {
    window.history.replaceState(null, '', '/map?auth=login&reason=contact')
    render(<PageGuide />)
    advance()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('has no guide (and no "?") on pages without one', () => {
    nav.pathname = '/tos'
    render(<><PageGuideButton /><PageGuide /></>)
    advance()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.queryByRole('button', { name: 'guide.open_aria' })).toBeNull()
  })

  it('Escape and the close button close it', () => {
    render(<PageGuide />)
    advance()
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()

    act(() => { window.dispatchEvent(new Event('gs:open-page-guide')) })
    fireEvent.click(screen.getByRole('button', { name: 'guide.close' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('a page with no points (about) shows no list', () => {
    nav.pathname = '/about'
    render(<PageGuide />)
    advance()
    expect(screen.getByRole('heading', { name: 'guide.about.title' })).toBeTruthy()
    expect(screen.queryByRole('list')).toBeNull()
  })
})
