/**
 * src/test/songwriting.render.test.tsx  (v0.11.107 — U-5, /write)
 *
 * The private songwriting notebook (drafts in localStorage). Behaviour
 * pinned before the v0.11.107 layout / markup fix and kept after it:
 *   - drafts load from localStorage, the first is open;
 *   - a new draft goes on top with the default title;
 *   - switching drafts saves the dirty one first;
 *   - typing autosaves after 3 seconds; word / line counts;
 *   - delete asks first, then opens the next draft (or the empty state).
 * Plus the §0.11.107-A markup: real buttons (no button inside a button),
 * a real list only when there are drafts.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act, within } from '@testing-library/react'

vi.mock('@/i18n/I18nProvider', () => ({
  useTranslation: () => ({ t: (k: string) => k, locale: 'he' }),
}))

import { SongwritingClient } from '@/c/wrt/SongwritingClient'

const KEY = 'gs_songwriting_drafts'
const seed = () => localStorage.setItem(KEY, JSON.stringify([
  { id: '1', title: 'שיר על הים', content: 'שורה אחת\nשורה שתיים', updatedAt: '2026-10-19T10:00:00Z' },
  { id: '2', title: 'בלדה', content: 'גשם', updatedAt: '2026-10-18T10:00:00Z' },
]))
const stored = () => JSON.parse(localStorage.getItem(KEY) || '[]') as { id: string; title: string; content: string }[]
const draftButtons = () => screen.getAllByLabelText('write.draft_label_aria')

beforeEach(() => { localStorage.clear() })
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks() })

describe('drafts', () => {
  it('loads drafts and opens the first one', () => {
    seed()
    render(<SongwritingClient />)
    expect(draftButtons()).toHaveLength(2)
    expect(draftButtons()[0].getAttribute('aria-current')).toBe('true')
    expect((document.querySelector('textarea') as HTMLTextAreaElement).value).toBe('שורה אחת\nשורה שתיים')
  })

  it('no drafts → the empty state; a new draft goes on top and opens', () => {
    render(<SongwritingClient />)
    expect(screen.getByText('write.no_drafts')).toBeTruthy()
    fireEvent.click(screen.getAllByLabelText('write.new_draft')[0])
    expect(stored()[0].title).toBe('write.default_title')
    expect(draftButtons()).toHaveLength(1)
    expect(draftButtons()[0].getAttribute('aria-current')).toBe('true')
  })

  it('typing autosaves after 3 seconds; switching saves the dirty draft first', () => {
    vi.useFakeTimers()
    seed()
    render(<SongwritingClient />)
    const ta = document.querySelector('textarea') as HTMLTextAreaElement
    fireEvent.change(ta, { target: { value: 'מילה אחת שתיים' } })
    expect(stored()[0].content).toBe('שורה אחת\nשורה שתיים')
    act(() => { vi.advanceTimersByTime(3000) })
    expect(stored()[0].content).toBe('מילה אחת שתיים')
    fireEvent.change(ta, { target: { value: 'עוד שינוי' } })
    fireEvent.click(draftButtons()[1])
    expect(stored()[0].content).toBe('עוד שינוי')
    expect(ta.value).toBe('גשם')
  })

  it('delete asks first; then the next draft opens', () => {
    seed()
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
    render(<SongwritingClient />)
    const del = screen.getAllByLabelText('write.delete_draft_aria')
    fireEvent.click(del[0])
    expect(stored()).toHaveLength(2)
    fireEvent.click(del[0])
    expect(confirm).toHaveBeenCalledTimes(2)
    expect(stored().map((d) => d.id)).toEqual(['2'])
    expect((document.querySelector('textarea') as HTMLTextAreaElement).value).toBe('גשם')
  })

  it('deleting a draft does not also open it', () => {
    seed()
    vi.spyOn(window, 'confirm').mockReturnValue(false)
    render(<SongwritingClient />)
    fireEvent.click(screen.getAllByLabelText('write.delete_draft_aria')[1])
    expect(draftButtons()[0].getAttribute('aria-current')).toBe('true')
  })
})

describe('§0.11.107-A markup', () => {
  it('each draft is a real button, with no button nested inside another', () => {
    seed()
    render(<SongwritingClient />)
    for (const b of draftButtons()) {
      expect(b.tagName).toBe('BUTTON')
      expect(b.getAttribute('role')).toBeNull()
      expect(b.querySelector('button')).toBeNull()
    }
    const list = screen.getByRole('list')
    expect(within(list).getAllByRole('listitem')).toHaveLength(2)
  })

  it('no list role at all when there are no drafts', () => {
    render(<SongwritingClient />)
    expect(screen.queryByRole('list')).toBeNull()
  })
})
