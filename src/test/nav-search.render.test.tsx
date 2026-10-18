/**
 * src/test/nav-search.render.test.tsx  (v0.11.87)
 *
 * Behaviour pins for the Navbar search dialog (`<NavSearch>`):
 *
 *   - closed by default; the trigger opens a labelled dialog
 *   - one character → "min length" hint, no query
 *   - typing → debounced `searchSite()` → locale-aware result links
 *   - a slow, older response never overwrites a newer one
 *   - Enter → `/search?q=…` (with `/en` prefix in English)
 *   - Escape and following a result both close the dialog
 *
 * `searchSite` is mocked (its query shape is pinned in
 * search.test.ts); `sanitizeSearchTerm` stays real. FocusTrap is
 * replaced by a pass-through — happy-dom has no layout, so focus-trap's
 * tabbable detection can't run here.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { SearchResults } from '@/lib/search'

const mocks = vi.hoisted(() => ({
  searchSite: vi.fn(),
  push: vi.fn(),
  locale: { current: 'he' as 'he' | 'en' },
}))

vi.mock('@/lib/search', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/search')>()),
  searchSite: mocks.searchSite,
}))
vi.mock('@/lib/sb/client', () => ({ createClient: () => ({}) }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: mocks.push }) }))
vi.mock('focus-trap-react', () => ({
  default: ({ children }: { children: React.ReactNode }) => children,
}))
vi.mock('@/i18n/I18nProvider', () => ({
  useTranslation: () => ({ t: (key: string) => key, locale: mocks.locale.current }),
}))

import { NavSearch } from '@/c/search/NavSearch'

function hits(term: string, songTitle: string): SearchResults {
  return {
    term,
    songs: [{ id: 's1', title: songTitle, genre: 'פופ', cover_url: null, owner: { username: 'noa', display_name: 'נועה' } }],
    creators: [{ id: 'p1', username: 'noa', display_name: 'נועה', avatar_url: null, city: 'חיפה' }],
    failed: false,
  }
}

async function openDialog() {
  const user = userEvent.setup()
  render(<NavSearch />)
  await user.click(screen.getByRole('button', { name: 'nav.search_open' }))
  return { user, input: screen.getByRole('searchbox') }
}

describe('<NavSearch> (v0.11.87)', () => {
  beforeEach(() => {
    mocks.locale.current = 'he'
  })

  it('is closed by default and opens a labelled dialog', async () => {
    render(<NavSearch />)
    expect(screen.queryByRole('dialog')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'nav.search_open' }))
    const dialog = screen.getByRole('dialog')
    expect(dialog.getAttribute('aria-modal')).toBe('true')
    expect(screen.getByRole('heading', { name: 'search.dialog_label' })).toBeTruthy()
  })

  it('shows the min-length hint for one character and does not query', async () => {
    const { user, input } = await openDialog()
    await user.type(input, 'a')
    expect(screen.getByRole('status').textContent).toBe('search.min_length')
    await new Promise(r => setTimeout(r, 300))
    expect(mocks.searchSite).not.toHaveBeenCalled()
  })

  it('debounces, then renders locale-aware result links', async () => {
    mocks.searchSite.mockResolvedValue(hits('אה', 'אהבה'))
    const { user, input } = await openDialog()
    await user.type(input, 'אה')

    const songLink = await screen.findByRole('link', { name: /אהבה/ })
    expect(songLink.getAttribute('href')).toBe('/songs/s1')
    const creatorLinks = screen.getAllByRole('link', { name: /נועה/ })
    expect(creatorLinks.map(a => a.getAttribute('href'))).toContain('/pro/noa')
    expect(screen.getByRole('link', { name: 'search.see_all' }).getAttribute('href'))
      .toBe(`/search?q=${encodeURIComponent('אה')}`)
    // Typing two characters fired ONE query (the first keystroke was
    // below min length; the debounce collapses the rest).
    expect(mocks.searchSite).toHaveBeenCalledTimes(1)
    expect(mocks.searchSite.mock.calls[0][1]).toBe('אה')
  })

  it('never lets a slow older response overwrite a newer one', async () => {
    let resolveOld: (v: SearchResults) => void = () => {}
    mocks.searchSite
      .mockImplementationOnce(() => new Promise<SearchResults>(r => { resolveOld = r }))
      .mockResolvedValueOnce(hits('abc', 'NEW RESULT'))
    const { user, input } = await openDialog()

    await user.type(input, 'ab')
    await waitFor(() => expect(mocks.searchSite).toHaveBeenCalledTimes(1))
    await user.type(input, 'c')
    await screen.findByRole('link', { name: /NEW RESULT/ })

    resolveOld(hits('ab', 'OLD RESULT'))
    await new Promise(r => setTimeout(r, 20))
    expect(screen.queryByRole('link', { name: /OLD RESULT/ })).toBeNull()
    expect(screen.getByRole('link', { name: /NEW RESULT/ })).toBeTruthy()
  })

  it('submits to /search?q=… and closes', async () => {
    mocks.searchSite.mockResolvedValue(hits('noa', 'x'))
    const { user, input } = await openDialog()
    await user.type(input, 'noa{Enter}')
    expect(mocks.push).toHaveBeenCalledWith('/search?q=noa')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('uses the /en prefix for English', async () => {
    mocks.locale.current = 'en'
    mocks.searchSite.mockResolvedValue(hits('noa', 'Love'))
    const { user, input } = await openDialog()
    await user.type(input, 'noa')
    expect((await screen.findByRole('link', { name: /Love/ })).getAttribute('href')).toBe('/en/songs/s1')
    await user.type(input, '{Enter}')
    expect(mocks.push).toHaveBeenCalledWith('/en/search?q=noa')
  })

  it('closes on Escape and when a result is followed', async () => {
    mocks.searchSite.mockResolvedValue(hits('noa', 'Song'))
    const { user } = await openDialog()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()

    await user.click(screen.getByRole('button', { name: 'nav.search_open' }))
    await user.type(screen.getByRole('searchbox'), 'noa')
    await user.click(await screen.findByRole('link', { name: /Song/ }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('shows the error state when the search throws', async () => {
    mocks.searchSite.mockRejectedValue(new Error('network'))
    const { user, input } = await openDialog()
    await user.type(input, 'noa')
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('search.error'))
  })
})
