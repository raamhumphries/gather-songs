/**
 * src/test/mobile-filters-drawer.render.test.tsx  (v0.11.117)
 *
 * The phone "Filter" sheet (first used on /net, whose filters were
 * desktop-only): opens as a dialog with the filters inside, shows how
 * many filters are on, and closes from the close button, "Show results"
 * and Escape.
 */
import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'

vi.mock('@/i18n/I18nProvider', () => ({ useTranslation: () => ({ t: (k: string) => k, locale: 'he' }) }))

import { MobileFiltersDrawer } from '@/c/ui/MobileFiltersDrawer'

const open = () => fireEvent.click(screen.getByRole('button', { name: /common\.filter/ }))

describe('MobileFiltersDrawer', () => {
  it('closed at first: only the button, no filters', () => {
    render(<MobileFiltersDrawer count={3}><p>the filters</p></MobileFiltersDrawer>)
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.queryByText('the filters')).toBeNull()
    expect(screen.getByRole('button', { name: /common\.filter/ }).getAttribute('aria-expanded')).toBe('false')
  })

  it('opens a labelled dialog with the filters and the result count', () => {
    render(<MobileFiltersDrawer count={7}><p>the filters</p></MobileFiltersDrawer>)
    open()
    const dialog = screen.getByRole('dialog', { name: 'songs.mobile_filters_title' })
    expect(dialog.getAttribute('aria-modal')).toBe('true')
    expect(screen.getByText('the filters')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'songs.show_results_count' })).toBeTruthy()
    expect(document.body.style.overflow).toBe('hidden')
  })

  it('shows how many filters are on, and nothing when none', () => {
    const { rerender } = render(<MobileFiltersDrawer count={1} activeCount={2}><p /></MobileFiltersDrawer>)
    expect(screen.getByRole('button', { name: /common\.filter.*2.*common\.filters_active/ })).toBeTruthy()
    rerender(<MobileFiltersDrawer count={1} activeCount={0}><p /></MobileFiltersDrawer>)
    expect(screen.queryByText('common.filters_active', { exact: false })).toBeNull()
  })

  it('closes from the close button and from "show results", and frees the page scroll', () => {
    render(<MobileFiltersDrawer count={2}><p /></MobileFiltersDrawer>)
    open()
    fireEvent.click(screen.getByRole('button', { name: 'common.close' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.body.style.overflow).toBe('')
    open()
    fireEvent.click(screen.getByRole('button', { name: 'songs.show_results_count' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('closes on Escape', async () => {
    render(<MobileFiltersDrawer count={2}><button type="button">chip</button></MobileFiltersDrawer>)
    open()
    await act(async () => { await new Promise((r) => setTimeout(r, 0)) })
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape', code: 'Escape', keyCode: 27 })
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
