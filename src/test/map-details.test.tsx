/**
 * src/test/map-details.test.tsx  (v0.11.128 — P-4b, the map's details / services filter)
 *
 * Added beside the map's existing filters without changing them (operator,
 * 2026-11-02). Pins:
 *   - matching one person: a "one" field, a "many" field, a switch, a service;
 *   - the hook: opens only with exactly one role; nothing chosen → the very
 *     same array back (so the map's re-fit rules see no change); choices
 *     belong to their role; clear; the functions stay stable across renders;
 *   - MapFilters: the slot renders under the roles and its choices count in
 *     "active filters"; without it nothing changes.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, renderHook, act, within } from '@testing-library/react'

vi.mock('@/i18n/I18nProvider', () => ({ useTranslation: () => ({ t: (k: string) => k, locale: 'he' }) }))

import { matchesDetails, parseDetailFilters } from '@/lib/detailFilters'
import { useMapDetailFilter } from '@/c/map/useMapDetailFilter'
import { MapFilters } from '@/c/map/MapFilters'
import { MapDetailFilters } from '@/c/map/MapDetailFilters'
import type { MapCreator } from '@/t/database'

const person = (id: string, extra: Partial<MapCreator> = {}): MapCreator => ({
  id, username: id, display_name: null, avatar_url: null, bio: null, city: null,
  map_lat: 32, map_lng: 35, map_location_label: null, expertise_tags: ['זמר/זמרת'], looking_for_tags: [], ...extra,
})

describe('matchesDetails', () => {
  const f = (p: Record<string, string>) => parseDetailFilters({ expertise: 'זמר/זמרת', ...p })
  it('a one-of field, a list field, a switch, a service', () => {
    const d = { voice: 'alto', languages: ['he', 'en'], remote: true as const }
    expect(matchesDetails(d, ['session_vocals'], f({ d_voice: 'alto', d_languages: 'en', d_remote: '1', svc: 'session_vocals' }))).toBe(true)
    expect(matchesDetails(d, [], f({ d_voice: 'tenor' }))).toBe(false)
    expect(matchesDetails(d, [], f({ d_languages: 'ar' }))).toBe(false)
    expect(matchesDetails({}, [], f({ d_remote: '1' }))).toBe(false)
    expect(matchesDetails(d, [], f({ svc: 'topline' }))).toBe(false)
    expect(matchesDetails(undefined, undefined, f({}))).toBe(true)
  })
})

describe('useMapDetailFilter', () => {
  const list = [person('a', { role_details: { voice: 'alto' } }), person('b', { role_details: { voice: 'tenor' } })]

  it('opens only with exactly one role', () => {
    expect(renderHook(() => useMapDetailFilter([])).result.current.role).toBeNull()
    expect(renderHook(() => useMapDetailFilter(['זמר/זמרת', 'DJ'])).result.current.role).toBeNull()
    expect(renderHook(() => useMapDetailFilter(['זמר/זמרת'])).result.current.role).toBe('זמר/זמרת')
  })

  it('nothing chosen → the same array back; a choice filters', () => {
    const { result } = renderHook(() => useMapDetailFilter(['זמר/זמרת']))
    expect(result.current.apply(list)).toBe(list)
    act(() => result.current.update('d_voice', 'alto'))
    expect(result.current.activeCount).toBe(1)
    expect(result.current.apply(list).map((c) => c.id)).toEqual(['a'])
    act(() => result.current.update('d_voice', ''))
    expect(result.current.apply(list)).toBe(list)
  })

  it('choices belong to their role; clear empties them', () => {
    const { result, rerender } = renderHook(({ roles }) => useMapDetailFilter(roles), { initialProps: { roles: ['זמר/זמרת'] } })
    act(() => result.current.update('d_voice', 'alto'))
    rerender({ roles: ['DJ'] })
    expect(result.current.activeCount).toBe(0)
    rerender({ roles: ['זמר/זמרת', 'DJ'] })
    expect(result.current.apply(list)).toBe(list)
    rerender({ roles: ['זמר/זמרת'] })
    act(() => result.current.update('d_remote', '1'))
    act(() => result.current.clear())
    expect(result.current.activeCount).toBe(0)
  })

  it('apply and clear stay the same functions while nothing changes', () => {
    const { result, rerender } = renderHook(() => useMapDetailFilter(['זמר/זמרת']))
    const { apply, clear } = result.current
    rerender()
    expect(result.current.apply).toBe(apply)
    expect(result.current.clear).toBe(clear)
  })
})

describe('MapFilters — the details slot', () => {
  const base = {
    availableExpertiseTags: ['זמר/זמרת'], availableLookingForTags: [], selectedExpertise: ['זמר/זמרת'], selectedLookingFor: [],
    onExpertiseChange: () => {}, onLookingForChange: () => {}, onClearFilters: () => {}, filteredCount: 4, totalCount: 9,
    currentUserMapLocation: null, distance: { source: 'none' as const, center: null, radiusKm: 10 },
    onDistanceSourceChange: () => {}, onDistanceRadiusChange: () => {}, onStartPickingCenter: () => {}, isPickingCenter: false,
  }
  beforeEach(() => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: true, media: q, addEventListener: () => {}, removeEventListener: () => {} }))
  })
  afterEach(() => { vi.unstubAllGlobals() })
  const open = () => fireEvent.click(screen.getByRole('button', { name: /map\.filters_title/ }))

  it('renders the slot under the roles, and its choices count as active filters', () => {
    const update = vi.fn()
    render(
      <MapFilters
        {...base}
        detailSlot={<MapDetailFilters role="זמר/זמרת" params={{ expertise: 'זמר/זמרת', d_voice: 'alto' }} update={update} />}
        detailActiveCount={1}
      />,
    )
    // One role + one detail = 2 active filters, shown on the toggle.
    expect(screen.getByRole('button', { name: /map\.filters_title/ }).textContent).toContain('2')
    open()
    const panel = screen.getByRole('region', { name: 'map.filters_title' })
    const details = within(panel).getByRole('region', { name: /net\.details_for/ })
    fireEvent.click(within(details).getByRole('button', { name: 'details.opt.voice.tenor' }))
    expect(update).toHaveBeenCalledWith('d_voice', 'tenor')
  })

  it('without one role: a hint', () => {
    render(<MapFilters {...base} selectedExpertise={[]} detailSlot={<MapDetailFilters role={null} params={{}} update={() => {}} />} />)
    open()
    expect(screen.getByText('map.details_pick_one_role')).toBeTruthy()
  })
})

import { getMapRoleBits } from '@/lib/mapDetails'

describe('getMapRoleBits (server)', () => {
  const client = (missing: boolean, rows: unknown[]) => ({
    from: () => {
      let cols = ''
      const b: Record<string, unknown> = {}
      b.select = (c: string) => { cols = c; return b }
      b.limit = async () => (missing ? { data: null, error: { code: '42703' } } : { data: [], error: null })
      b.in = async () => ({ data: cols.startsWith('id') ? rows : [], error: null })
      return b
    },
  }) as never

  it('before m028: null (no details filter on the map)', async () => {
    expect(await getMapRoleBits(client(true, []), ['a'])).toBeNull()
  })

  it('after m028: cleaned details and service codes per person', async () => {
    const bits = await getMapRoleBits(client(false, [
      { id: 'a', role_details: { voice: 'alto', junk: 1 }, services: [{ code: 'session_vocals' }, { code: 'nope' }] },
    ]), ['a'])
    expect(bits!.get('a')).toEqual({ role_details: { voice: 'alto' }, services: ['session_vocals'] })
  })
})
