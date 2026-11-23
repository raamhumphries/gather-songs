/**
 * src/test/song-filters-search.test.tsx
 *
 * The /songs search box is debounced: typing does not navigate per
 * keystroke; the URL updates once typing pauses (or on Enter), and a
 * chip click while a search is pending carries the typed text with it.
 * History gets one entry per search: push first, replace after.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  replace: vi.fn(),
  params: new URLSearchParams(),
}))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mocks.push, replace: mocks.replace }),
  useSearchParams: () => mocks.params,
}))
vi.mock('@/i18n/I18nProvider', () => ({ useTranslation: () => ({ t: (k: string) => k, locale: 'he' }) }))

import { SongFilters, SONGS_SEARCH_DEBOUNCE_MS, SONGS_SEARCH_HISTORY_GAP_MS } from '@/c/sng/SongFilters'

// A router that really moves the URL: push/replace update the params the
// component reads and re-render it, as a soft navigation would.
let rerenderView: (() => void) | null = null
const navigateTo = (href: string) => {
  mocks.params = new URLSearchParams(href.split('?')[1] ?? '')
  act(() => { rerenderView?.() })
}
const view = () => {
  const r = render(<SongFilters />)
  rerenderView = () => r.rerender(<SongFilters />)
  return r
}
/** Back/Forward: the URL changes without this component asking. */
const browserGoesTo = (query: string) => navigateTo(`/songs?${query}`)

const box = () => screen.getByRole('textbox', { name: 'common.search' }) as HTMLInputElement
const type = (v: string) => {
  fireEvent.change(box(), { target: { value: v } })
  act(() => { vi.advanceTimersByTime(SONGS_SEARCH_DEBOUNCE_MS) })
}
/** Every navigation, in order, as [method, href]. */
const navs = () =>
  [...mocks.push.mock.calls.map((c, i) => ['push', c[0], mocks.push.mock.invocationCallOrder[i]] as const),
   ...mocks.replace.mock.calls.map((c, i) => ['replace', c[0], mocks.replace.mock.invocationCallOrder[i]] as const)]
    .sort((a, b) => a[2] - b[2]).map(([m, h]) => [m, h])

describe('SongFilters search debounce', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    mocks.push.mockReset().mockImplementation((href: string) => navigateTo(href))
    mocks.replace.mockReset().mockImplementation((href: string) => navigateTo(href))
    mocks.params = new URLSearchParams()
    rerenderView = null
  })
  afterEach(() => { vi.useRealTimers() })

  it('does not navigate per keystroke; navigates once after the pause', () => {
    view()
    for (const v of ['r', 'ro', 'roc', 'rock']) fireEvent.change(box(), { target: { value: v } })
    expect(box().value).toBe('rock')
    act(() => { vi.advanceTimersByTime(SONGS_SEARCH_DEBOUNCE_MS - 1) })
    expect(navs()).toEqual([])
    act(() => { vi.advanceTimersByTime(1) })
    expect(navs()).toEqual([['push', '/songs?q=rock']])
    expect(mocks.push).toHaveBeenCalledWith('/songs?q=rock', { scroll: false })
  })

  it('one history entry per search: pauses mid-typing replace the first push', () => {
    view()
    type('ro')
    type('rock')
    type('rock ba')
    expect(navs()).toEqual([
      ['push', '/songs?q=ro'],
      ['replace', '/songs?q=rock'],
      ['replace', '/songs?q=rock+ba'],
    ])
  })

  it('Enter, blur or a long look at the results starts a new entry for the next search', () => {
    view()
    type('rock')
    fireEvent.keyDown(box(), { key: 'Enter' })
    type('jazz')
    fireEvent.blur(box())
    type('blues')
    act(() => { vi.advanceTimersByTime(SONGS_SEARCH_HISTORY_GAP_MS + 1) })
    type('soul')
    expect(navs()).toEqual([
      ['push', '/songs?q=rock'],
      ['push', '/songs?q=jazz'],
      ['push', '/songs?q=blues'],
      ['push', '/songs?q=soul'],
    ])
  })

  it('Back/Forward (a ?q this box did not set) ends the session', () => {
    view()
    type('rock')
    browserGoesTo('')
    expect(box().value).toBe('')
    type('jazz')
    expect(navs()).toEqual([['push', '/songs?q=rock'], ['push', '/songs?q=jazz']])
  })

  it('keeps other filters, drops ?page, and clearing the box removes ?q', () => {
    mocks.params = new URLSearchParams('genre=pop&page=3&q=old')
    view()
    expect(box().value).toBe('old')
    type('new')
    type('  ')
    expect(navs()).toEqual([['push', '/songs?genre=pop&q=new'], ['replace', '/songs?genre=pop']])
  })

  it('Enter commits at once and cancels the pending timer', () => {
    view()
    fireEvent.change(box(), { target: { value: 'jazz' } })
    fireEvent.keyDown(box(), { key: 'Enter' })
    expect(navs()).toEqual([['push', '/songs?q=jazz']])
    act(() => { vi.advanceTimersByTime(SONGS_SEARCH_DEBOUNCE_MS * 2) })
    expect(navs()).toHaveLength(1)
  })

  it('a chip click during a pending search folds the text into that navigation', () => {
    view()
    fireEvent.change(box(), { target: { value: 'blues' } })
    fireEvent.click(screen.getAllByRole('button', { name: 'common.all' })[0])
    expect(mocks.push).toHaveBeenCalledWith('/songs?q=blues', { scroll: false })
    act(() => { vi.advanceTimersByTime(SONGS_SEARCH_DEBOUNCE_MS * 2) })
    expect(navs()).toEqual([['push', '/songs?q=blues']])
  })

  it('follows ?q changes from elsewhere (back/forward) when not typing', () => {
    mocks.params = new URLSearchParams('q=a')
    view()
    browserGoesTo('q=b')
    expect(box().value).toBe('b')
  })
})
