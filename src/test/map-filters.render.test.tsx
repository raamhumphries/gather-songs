/**
 * src/test/map-filters.render.test.tsx  (v0.11.122 — §0.11.122-B)
 *
 * The map's filters: on phones a bottom sheet (a real dialog, outside the
 * map), from `lg` a panel inside the map. Both close with Escape and give
 * focus back to the toggle; the sheet's "show N creators" closes it; the
 * open state can be owned by the map.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'

vi.mock('@/i18n/I18nProvider', () => ({ useTranslation: () => ({ t: (k: string) => k, locale: 'he' }) }))

import { MapFilters } from '@/c/map/MapFilters'

const base = {
  availableExpertiseTags: ['גיטריסט/ית'], availableLookingForTags: [], selectedExpertise: [], selectedLookingFor: [],
  onExpertiseChange: () => {}, onLookingForChange: () => {}, onClearFilters: () => {}, filteredCount: 4, totalCount: 9,
  currentUserMapLocation: null, distance: { source: 'none' as const, center: null, radiusKm: 10 },
  onDistanceSourceChange: () => {}, onDistanceRadiusChange: () => {}, onStartPickingCenter: () => {}, isPickingCenter: false,
}

function screenWidth(desktop: boolean) {
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: desktop, media: q, addEventListener: () => {}, removeEventListener: () => {} }))
}
const toggle = () => screen.getByRole('button', { name: /map\.filters_title/ })

beforeEach(() => { screenWidth(false) })
afterEach(() => { vi.unstubAllGlobals() })

describe('MapFilters', () => {
  it('phone: a bottom-sheet dialog outside the map; "show N creators" closes it', async () => {
    render(<MapFilters {...base} />)
    expect(toggle().getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(toggle())
    const dialog = screen.getByRole('dialog', { name: 'map.filters_title' })
    expect(dialog.getAttribute('aria-modal')).toBe('true')
    expect(screen.getByTestId('map-filters').contains(dialog)).toBe(false)
    expect(screen.getByText('map.filters_subtitle')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'map.filters_show_results' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('phone: Escape closes the sheet', async () => {
    render(<MapFilters {...base} />)
    fireEvent.click(toggle())
    await act(async () => { await new Promise((r) => setTimeout(r, 0)) })
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape', code: 'Escape', keyCode: 27 })
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('desktop: a panel inside the map (not a modal); Escape closes it and focus returns', () => {
    screenWidth(true)
    render(<MapFilters {...base} />)
    fireEvent.click(toggle())
    expect(screen.queryByRole('dialog')).toBeNull()
    const panel = screen.getByRole('region', { name: 'map.filters_title' })
    expect(screen.getByTestId('map-filters').contains(panel)).toBe(true)
    expect(panel.className).toContain('map-overlay')
    expect(panel.className).toContain('overflow-y-auto')
    fireEvent.keyDown(panel, { key: 'Escape' })
    expect(screen.queryByRole('region', { name: 'map.filters_title' })).toBeNull()
    expect(document.activeElement).toBe(toggle())
  })

  it('the map can own the open state', () => {
    screenWidth(true)
    const onOpenChange = vi.fn()
    const { rerender } = render(<MapFilters {...base} isOpen={false} onOpenChange={onOpenChange} />)
    fireEvent.click(toggle())
    expect(onOpenChange).toHaveBeenCalledWith(true)
    expect(screen.queryByRole('region')).toBeNull()
    rerender(<MapFilters {...base} isOpen onOpenChange={onOpenChange} />)
    expect(screen.getByRole('region', { name: 'map.filters_title' })).toBeTruthy()
    expect(screen.getByTestId('map-filters').className).toContain('z-[1020]')
  })

  it('the wrapper spans the map height, so the panel scrolls inside it', () => {
    render(<MapFilters {...base} />)
    const w = screen.getByTestId('map-filters').className
    expect(w).toContain('top-20')
    expect(w).toContain('bottom-4')
  })
})
