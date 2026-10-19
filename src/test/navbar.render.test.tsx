/**
 * src/test/navbar.render.test.tsx  (v0.11.88)
 *
 * Behaviour lock for `<Navbar>`, written BEFORE the C-3 split (user
 * menu + mobile tray extracted into their own components) and run
 * unchanged after it — the split must not change what users see or
 * can do. Pins:
 *
 *   - guest: sign-in / join links, no user menu
 *   - signed-in: user-menu button with unread dot + aria label,
 *     dropdown items with badges, profile link, logout
 *   - Escape closes the open menu
 *   - mobile tray: open/close via hamburger, nav + auth links, logout,
 *     guest variant
 *   - locale-aware hrefs (`/en` prefix) through LLink
 *
 * Supabase realtime, router, LanguageSelector and NavSearch are
 * mocked — they have their own tests or are out of scope here.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { User } from '@supabase/supabase-js'

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  refresh: vi.fn(),
  signOut: vi.fn(async () => ({ error: null })),
  pathname: { current: '/' },
  locale: { current: 'he' as 'he' | 'en' },
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mocks.push, refresh: mocks.refresh }),
  usePathname: () => mocks.pathname.current,
}))
vi.mock('@/lib/sb/client', () => {
  const channel = { on: () => channel, subscribe: () => channel }
  return {
    createClient: () => ({
      channel: () => channel,
      removeChannel: () => {},
      auth: { signOut: mocks.signOut },
    }),
  }
})
vi.mock('@/i18n/I18nProvider', () => ({
  useTranslation: () => ({ t: (key: string) => key, locale: mocks.locale.current }),
}))
vi.mock('@/i18n/LanguageSelector', () => ({ LanguageSelector: () => <span data-testid="lang" /> }))
vi.mock('@/c/search/NavSearch', () => ({ NavSearch: () => <span data-testid="search" /> }))

import { Navbar } from '@/c/lay/Navbar'

const USER = { id: 'u1' } as User
const PROFILE = { id: 'u1', username: 'noa', display_name: 'נועה', avatar_url: null }

function hrefs(root: HTMLElement) {
  return within(root).getAllByRole('link').map(a => a.getAttribute('href'))
}

describe('<Navbar> behaviour lock (C-3)', () => {
  beforeEach(() => {
    mocks.locale.current = 'he'
    mocks.pathname.current = '/'
  })

  it('guest: shows sign-in and join links, no user menu', () => {
    render(<Navbar user={null} profile={null} />)
    expect(screen.getAllByRole('link', { name: 'nav.login' })[0].getAttribute('href')).toBe('/?auth=login')
    expect(screen.getAllByRole('link', { name: 'nav.register_free' })[0].getAttribute('href')).toBe('/?auth=register')
    expect(screen.queryByRole('button', { name: 'nav.user_menu' })).toBeNull()
  })

  it('renders the four primary nav links', () => {
    render(<Navbar user={null} profile={null} />)
    for (const [label, href] of [
      ['nav.discover_songs', '/songs'],
      ['nav.find_partners', '/net'],
      ['nav.creator_map', '/map'],
      ['nav.contracts_guide', '/deals'],
    ]) {
      expect(screen.getByRole('link', { name: label }).getAttribute('href')).toBe(href)
    }
  })

  it('mounts search and the language selector on desktop and mobile', () => {
    render(<Navbar user={null} profile={null} />)
    expect(screen.getAllByTestId('search')).toHaveLength(2)
    expect(screen.getAllByTestId('lang')).toHaveLength(1)
    // v0.11.90 — the page-guide "?" sits next to search, desktop + mobile.
    expect(screen.getAllByRole('button', { name: 'guide.open_aria' })).toHaveLength(2)
  })

  it('signed-in: user-menu button labels unread updates and opens the dropdown', async () => {
    render(<Navbar user={USER} profile={PROFILE} unreadMessageCount={2} unreadNotificationCount={1} />)
    const button = screen.getByRole('button', { name: 'a11y.user_menu_with_updates' })
    expect(button.getAttribute('aria-expanded')).toBe('false')
    expect(button.textContent).toContain('נועה')

    await userEvent.click(button)
    expect(button.getAttribute('aria-expanded')).toBe('true')
    const menu = screen.getByRole('menu', { name: 'nav.user_menu' })
    expect(hrefs(menu)).toEqual(['/dash', '/mine', '/write', '/favs', '/inbox', '/pro/noa'])
    // Badges: notifications on /dash, messages on /inbox.
    expect(within(menu).getByLabelText('1 a11y.new_items_suffix')).toBeTruthy()
    expect(within(menu).getByLabelText('2 a11y.new_items_suffix')).toBeTruthy()
    expect(within(menu).getByRole('button', { name: 'nav.logout' })).toBeTruthy()
  })

  it('signed-in with nothing unread: plain user-menu label', () => {
    render(<Navbar user={USER} profile={PROFILE} />)
    expect(screen.getByRole('button', { name: 'nav.user_menu' })).toBeTruthy()
  })

  it('Escape closes the user menu', async () => {
    render(<Navbar user={USER} profile={PROFILE} />)
    await userEvent.click(screen.getByRole('button', { name: 'nav.user_menu' }))
    expect(screen.getByRole('menu')).toBeTruthy()
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('menu')).toBeNull()
  })

  it('clicking a dropdown link closes the menu', async () => {
    render(<Navbar user={USER} profile={PROFILE} />)
    await userEvent.click(screen.getByRole('button', { name: 'nav.user_menu' }))
    await userEvent.click(within(screen.getByRole('menu')).getByRole('link', { name: 'nav.my_songs' }))
    expect(screen.queryByRole('menu')).toBeNull()
  })

  it('logout signs out, navigates home and closes the menu', async () => {
    render(<Navbar user={USER} profile={PROFILE} />)
    await userEvent.click(screen.getByRole('button', { name: 'nav.user_menu' }))
    await userEvent.click(within(screen.getByRole('menu')).getByRole('button', { name: 'nav.logout' }))
    expect(mocks.signOut).toHaveBeenCalledTimes(1)
    expect(mocks.push).toHaveBeenCalledWith('/')
    expect(mocks.refresh).toHaveBeenCalled()
    expect(screen.queryByRole('menu')).toBeNull()
  })

  it('mobile tray: hamburger toggles it; signed-in links + upload + logout', async () => {
    const { container } = render(<Navbar user={USER} profile={PROFILE} unreadMessageCount={3} />)
    const hamburger = screen.getByRole('button', { name: 'nav.open_menu' })
    expect(container.querySelector('#mobile-nav-menu')).toBeNull()

    await userEvent.click(hamburger)
    expect(hamburger.getAttribute('aria-expanded')).toBe('true')
    expect(hamburger.getAttribute('aria-label')).toBe('nav.close_menu')
    const tray = container.querySelector('#mobile-nav-menu') as HTMLElement
    expect(hrefs(tray)).toEqual([
      '/songs', '/net', '/map', '/deals',
      '/dash', '/mine', '/write', '/favs', '/inbox',
      '/songs/new',
    ])
    expect(within(tray).getByLabelText('3 a11y.new_items_suffix')).toBeTruthy()
    expect(within(tray).getByTestId('lang')).toBeTruthy()
    expect(within(tray).getByRole('button', { name: 'nav.logout' })).toBeTruthy()

    await userEvent.click(within(tray).getByRole('link', { name: 'nav.creator_map' }))
    expect(container.querySelector('#mobile-nav-menu')).toBeNull()
  })

  it('mobile tray: guest variant shows sign-in and join', async () => {
    const { container } = render(<Navbar user={null} profile={null} />)
    await userEvent.click(screen.getByRole('button', { name: 'nav.open_menu' }))
    const tray = container.querySelector('#mobile-nav-menu') as HTMLElement
    expect(hrefs(tray)).toEqual(['/songs', '/net', '/map', '/deals', '/?auth=login', '/?auth=register'])
  })

  it('Escape closes the mobile tray', async () => {
    const { container } = render(<Navbar user={null} profile={null} />)
    await userEvent.click(screen.getByRole('button', { name: 'nav.open_menu' }))
    await userEvent.keyboard('{Escape}')
    expect(container.querySelector('#mobile-nav-menu')).toBeNull()
  })

  it('prefixes in-app links with /en for English', async () => {
    mocks.locale.current = 'en'
    render(<Navbar user={USER} profile={PROFILE} />)
    expect(screen.getByRole('link', { name: 'nav.discover_songs' }).getAttribute('href')).toBe('/en/songs')
    await userEvent.click(screen.getByRole('button', { name: 'nav.user_menu' }))
    expect(hrefs(screen.getByRole('menu'))).toContain('/en/pro/noa')
  })
})
