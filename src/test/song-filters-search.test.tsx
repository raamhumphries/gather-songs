/**
 * src/test/song-filters-search.test.tsx
 *
 * The /songs search box is debounced: typing does not navigate per
 * keystroke; the URL is replaced once typing pauses (or on Enter), and a
 * chip click while a search is pending carries the typed text with it.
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

import { SongFilters, SONGS_SEARCH_DEBOUNCE_MS } from '@/c/sng/SongFilters'

const box = () => screen.getByRole('textbox', { name: 'common.search' }) as HTMLInputElement

describe('SongFilters search debounce', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    mocks.push.mockReset()
    mocks.replace.mockReset()
    mocks.params = new URLSearchParams()
  })
  afterEach(() => { vi.useRealTimers() })

  it('does not navigate per keystroke; replaces the URL once after the pause', () => {
    render(<SongFilters />)
    for (const v of ['r', 'ro', 'roc', 'rock']) fireEvent.change(box(), { target: { value: v } })
    expect(box().value).toBe('rock')
    act(() => { vi.advanceTimersByTime(SONGS_SEARCH_DEBOUNCE_MS - 1) })
    expect(mocks.replace).not.toHaveBeenCalled()
    act(() => { vi.advanceTimersByTime(1) })
    expect(mocks.replace).toHaveBeenCalledTimes(1)
    expect(mocks.replace).toHaveBeenCalledWith('/songs?q=rock', { scroll: false })
    expect(mocks.push).not.toHaveBeenCalled()
  })

  it('keeps other filters, drops ?page, and clearing the box removes ?q', () => {
    mocks.params = new URLSearchParams('genre=pop&page=3&q=old')
    render(<SongFilters />)
    expect(box().value).toBe('old')
    fireEvent.change(box(), { target: { value: 'new' } })
    act(() => { vi.advanceTimersByTime(SONGS_SEARCH_DEBOUNCE_MS) })
    expect(mocks.replace).toHaveBeenLastCalledWith('/songs?genre=pop&q=new', { scroll: false })
    fireEvent.change(box(), { target: { value: '  ' } })
    act(() => { vi.advanceTimersByTime(SONGS_SEARCH_DEBOUNCE_MS) })
    expect(mocks.replace).toHaveBeenLastCalledWith('/songs?genre=pop', { scroll: false })
  })

  it('Enter commits at once and cancels the pending timer', () => {
    render(<SongFilters />)
    fireEvent.change(box(), { target: { value: 'jazz' } })
    fireEvent.keyDown(box(), { key: 'Enter' })
    expect(mocks.replace).toHaveBeenCalledWith('/songs?q=jazz', { scroll: false })
    act(() => { vi.advanceTimersByTime(SONGS_SEARCH_DEBOUNCE_MS * 2) })
    expect(mocks.replace).toHaveBeenCalledTimes(1)
  })

  it('a chip click during a pending search folds the text into that navigation', () => {
    render(<SongFilters />)
    fireEvent.change(box(), { target: { value: 'blues' } })
    fireEvent.click(screen.getAllByRole('button', { name: 'common.all' })[0])
    expect(mocks.push).toHaveBeenCalledWith('/songs?q=blues', { scroll: false })
    act(() => { vi.advanceTimersByTime(SONGS_SEARCH_DEBOUNCE_MS * 2) })
    expect(mocks.replace).not.toHaveBeenCalled()
  })

  it('follows ?q changes from elsewhere (back/forward) when not typing', () => {
    mocks.params = new URLSearchParams('q=a')
    const { rerender } = render(<SongFilters />)
    mocks.params = new URLSearchParams('q=b')
    rerender(<SongFilters />)
    expect(box().value).toBe('b')
  })
})
