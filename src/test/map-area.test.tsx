/**
 * src/test/map-area.test.tsx  (v0.11.129 — M-1, city / local-authority boundaries)
 *
 * Built beside the map (Convention #27). Pins:
 *   - the generated data is well-formed, and real places land in the right
 *     authority (Tel Aviv, Haifa, Jerusalem, Be'er Sheva; the sea → none);
 *   - point-in-polygon honours holes;
 *   - the hook: boundaries load lazily; counts per authority; nothing chosen
 *     → the very same array; a choice filters; clear; stable functions;
 *   - the choice: visible buttons with counts, pressed state, "show all";
 *   - the lines: from zoom 9 only, the chosen one always, removed on unmount,
 *     never clickable, and a broken map never throws.
 */
import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, renderHook, act, waitFor } from '@testing-library/react'

vi.mock('@/i18n/I18nProvider', () => ({ useTranslation: () => ({ t: (k: string) => k, locale: 'he' }) }))

const leaflet = vi.hoisted(() => ({ polygons: [] as { latlngs: unknown; opts: Record<string, unknown>; onMap: boolean }[] }))
vi.mock('leaflet', () => ({
  default: {
    polygon: (latlngs: unknown, opts: Record<string, unknown>) => {
      const layer = { latlngs, opts, onMap: false, addTo(m: { layers: Set<unknown> }) { m.layers.add(layer); layer.onMap = true; return layer } }
      leaflet.polygons.push(layer)
      return layer
    },
  },
}))

import { AUTHORITIES, type AuthorityShape } from '@/c/map/authorityBoundaries'
import { authorityIndexAt, inAuthority } from '@/c/map/authorityGeo'
import { useAreaFilter } from '@/c/map/useAreaFilter'
import { useAuthorityOverlay } from '@/c/map/useAuthorityOverlay'
import { MapAreaFilter } from '@/c/map/MapAreaFilter'
import type { MapCreator } from '@/t/database'

const nameAt = (lat: number, lng: number) => {
  const i = authorityIndexAt(lat, lng, AUTHORITIES)
  return i === null ? null : AUTHORITIES[i].he
}

describe('the boundaries data', () => {
  it('is well-formed', () => {
    expect(AUTHORITIES.length).toBeGreaterThan(200)
    for (const a of AUTHORITIES) {
      expect(['city', 'local', 'regional', 'industrial']).toContain(a.kind)
      expect(a.he.length).toBeGreaterThan(1)
      expect(a.bbox[0]).toBeLessThan(a.bbox[2])
      expect(a.bbox[1]).toBeLessThan(a.bbox[3])
      for (const poly of a.polygons) for (const ring of poly) {
        expect(ring.length % 2).toBe(0)
        expect(ring.length).toBeGreaterThanOrEqual(8)
      }
    }
    expect(new Set(AUTHORITIES.map((a) => a.he)).size).toBe(AUTHORITIES.length)
  })

  it('real places land in the right authority', () => {
    expect(nameAt(32.08, 34.78)).toBe('תל אביב - יפו')
    expect(nameAt(32.79, 34.99)).toBe('חיפה')
    expect(nameAt(31.78, 35.21)).toBe('ירושלים')
    expect(nameAt(31.25, 34.79)).toBe('באר שבע')
    expect(nameAt(32.0, 34.5)).toBeNull() // the sea
    expect(authorityIndexAt(NaN, 34.8, AUTHORITIES)).toBeNull()
  })
})

describe('point in polygon', () => {
  // A 10×10 square (thousandths) with a 2×2 hole in the middle.
  const sq: AuthorityShape = {
    he: 'בדיקה', en: 'Test', kind: 'local', bbox: [0, 0, 10, 10],
    polygons: [[[0, 0, 0, 10, 10, 10, 10, 0], [4, 4, 4, 6, 6, 6, 6, 4]]],
  }
  it('inside, in the hole, outside', () => {
    expect(inAuthority(0.002, 0.002, sq)).toBe(true)
    expect(inAuthority(0.005, 0.005, sq)).toBe(false)
    expect(inAuthority(0.02, 0.002, sq)).toBe(false)
  })
})

const at = (id: string, lat: number, lng: number): MapCreator => ({
  id, username: id, display_name: null, avatar_url: null, bio: null, city: null,
  map_lat: lat, map_lng: lng, map_location_label: null, expertise_tags: [], looking_for_tags: [],
})
const CREATORS = [at('ta1', 32.08, 34.78), at('ta2', 32.07, 34.79), at('hf', 32.79, 34.99), at('sea', 32.0, 34.5)]

describe('useAreaFilter', () => {
  it('loads the boundaries, counts per authority, filters by one', async () => {
    const { result } = renderHook(() => useAreaFilter(CREATORS))
    expect(result.current.shapes).toBeNull()
    expect(result.current.apply(CREATORS)).toBe(CREATORS)
    await waitFor(() => expect(result.current.shapes).not.toBeNull())
    const shapes = result.current.shapes!
    expect(result.current.counts.map((c) => [shapes[c.index].he, c.count])).toEqual([['תל אביב - יפו', 2], ['חיפה', 1]])
    expect(result.current.apply(CREATORS)).toBe(CREATORS)
    const { apply, clear } = result.current
    act(() => result.current.setSelected(result.current.counts[0].index))
    expect(result.current.activeCount).toBe(1)
    expect(result.current.apply(CREATORS).map((c) => c.id)).toEqual(['ta1', 'ta2'])
    expect(result.current.apply).not.toBe(apply)
    act(() => result.current.clear())
    expect(result.current.clear).toBe(clear)
    expect(result.current.apply(CREATORS)).toBe(CREATORS)
  })
})

describe('<MapAreaFilter>', () => {
  const counts = Array.from({ length: 14 }, (_, i) => ({ index: i, count: 20 - i }))
  it('visible choices with counts; the busiest 12 first, then "show all"', () => {
    const onSelect = vi.fn()
    render(<MapAreaFilter shapes={AUTHORITIES} counts={counts} selected={null} onSelect={onSelect} />)
    const buttons = () => screen.getAllByRole('button', { pressed: false }).filter((b) => b.textContent!.includes(' · '))
    expect(buttons()).toHaveLength(12)
    expect(buttons()[0].textContent).toBe(`${AUTHORITIES[0].he} · 20`)
    fireEvent.click(screen.getByRole('button', { name: 'map.area_all' }))
    expect(buttons()).toHaveLength(14)
    fireEvent.click(buttons()[2])
    expect(onSelect).toHaveBeenCalledWith(2)
  })

  it('the chosen one shows pressed (even past the first 12) and clears on a second press', () => {
    const onSelect = vi.fn()
    render(<MapAreaFilter shapes={AUTHORITIES} counts={counts} selected={13} onSelect={onSelect} />)
    const on = screen.getByRole('button', { pressed: true })
    expect(on.textContent).toBe(`${AUTHORITIES[13].he} · 7`)
    fireEvent.click(on)
    expect(onSelect).toHaveBeenCalledWith(null)
  })

  it('while loading, and with no creators in any authority', () => {
    const { rerender } = render(<MapAreaFilter shapes={null} counts={[]} selected={null} onSelect={() => {}} />)
    expect(screen.getByText('map.area_loading')).toBeTruthy()
    rerender(<MapAreaFilter shapes={AUTHORITIES} counts={[]} selected={null} onSelect={() => {}} />)
    expect(screen.getByText('map.area_none')).toBeTruthy()
  })
})

describe('useAuthorityOverlay', () => {
  function fakeMap(zoom: number) {
    const panes = new Map<string, { style: Record<string, string> }>()
    const handlers = new Map<string, () => void>()
    const map = {
      zoom, layers: new Set<unknown>(), attributions: [] as string[],
      getPane: (n: string) => panes.get(n),
      createPane: (n: string) => { const p = { style: {} as Record<string, string> }; panes.set(n, p); return p },
      getZoom: () => map.zoom,
      on: (e: string, h: () => void) => handlers.set(e, h),
      off: (e: string) => handlers.delete(e),
      hasLayer: (l: unknown) => map.layers.has(l),
      removeLayer: (l: unknown) => map.layers.delete(l),
      attributionControl: { addAttribution: (a: string) => map.attributions.push(a), removeAttribution: () => {} },
      fire: (e: string) => handlers.get(e)?.(),
      panes,
    }
    return map
  }
  const shapes = AUTHORITIES.slice(0, 3)

  it('all lines from zoom 9, in a pane that takes no clicks; the chosen one always; gone on unmount', async () => {
    leaflet.polygons = []
    const map = fakeMap(8)
    const ref = { current: map as never }
    const { rerender, unmount } = renderHook(({ selected }) => useAuthorityOverlay({ mapReady: true, mapInstanceRef: ref, shapes, selected }), { initialProps: { selected: null as number | null } })
    await waitFor(() => expect(leaflet.polygons).toHaveLength(1))
    expect(map.panes.get('authorities')!.style.pointerEvents).toBe('none')
    expect(leaflet.polygons[0].opts.interactive).toBe(false)
    expect(map.layers.size).toBe(0) // zoom 8: hidden
    map.zoom = 10
    act(() => map.fire('zoomend'))
    expect(map.layers.size).toBe(1)
    expect(map.attributions).toContain('גבולות שיפוט: משרד הפנים')
    rerender({ selected: 1 })
    await waitFor(() => expect(map.layers.size).toBe(2))
    unmount()
    expect(map.layers.size).toBe(0)
  })

  it('a broken map never throws', async () => {
    const onError = vi.fn()
    process.on('unhandledRejection', onError)
    renderHook(() => useAuthorityOverlay({ mapReady: true, mapInstanceRef: { current: {} as never }, shapes, selected: 0 }))
    await new Promise((r) => setTimeout(r, 20))
    process.off('unhandledRejection', onError)
    expect(onError).not.toHaveBeenCalled()
  })
})
