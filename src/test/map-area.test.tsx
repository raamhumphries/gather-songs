/**
 * src/test/map-area.test.tsx  (v0.11.129 — M-1, city / council / settlement boundaries)
 *
 * Built beside the map (Convention #27), with the operator's answers of
 * 2026-11-02: settlements inside the regional councils, every name at every
 * zoom without overlaps, lines at every zoom (settlements when zoomed in).
 * Pins:
 *   - the generated data is well-formed; real places land in the right
 *     authority / settlement (Tel Aviv, Haifa, Jerusalem, Be'er Sheva, a
 *     kibbutz in a regional council; the sea → none);
 *   - decoding and point-in-polygon (holes);
 *   - label placement: priority order, no overlaps, inside the view, the
 *     map's own city names count as taken; names compared loosely;
 *   - the hook: authorities load; counts; same array when nothing is chosen;
 *     a council opens its settlements; a settlement narrows further; clear;
 *   - the panel: buttons with counts, "show all", the council's settlements;
 *   - the lines on a fake map: authorities at every zoom, settlements from
 *     zoom 10, the chosen one, an unclickable pane, removed on unmount, and a
 *     broken map never throws.
 */
import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, renderHook, act, waitFor } from '@testing-library/react'

vi.mock('@/i18n/I18nProvider', () => ({ useTranslation: () => ({ t: (k: string) => k, locale: 'he' }) }))

const leaflet = vi.hoisted(() => ({ polygons: [] as { opts: Record<string, unknown> }[] }))
vi.mock('leaflet', () => {
  const layer = (opts: Record<string, unknown> = {}) => {
    const l = { opts, addTo(m: { layers: Set<unknown> }) { m.layers.add(l); return l }, clearLayers() {} }
    return l
  }
  return {
    default: {
      polygon: (_latlngs: unknown, opts: Record<string, unknown>) => { const l = layer(opts); leaflet.polygons.push(l); return l },
      layerGroup: () => layer(),
      marker: () => layer(),
      divIcon: (o: unknown) => o,
    },
  }
})

import { AUTHORITIES } from '@/c/map/authorityBoundaries'
import { SETTLEMENTS } from '@/c/map/settlementBoundaries'
import { decodeRing, decodeShapes, type Shape } from '@/c/map/boundaryData'
import { inShape, shapeIndexAt } from '@/c/map/authorityGeo'
import { labelBox, placeLabels, sameName } from '@/c/map/labelPlacement'
import { useAreaFilter } from '@/c/map/useAreaFilter'
import { useAuthorityOverlay } from '@/c/map/useAuthorityOverlay'
import { MapAreaFilter } from '@/c/map/MapAreaFilter'
import type { MapCreator } from '@/t/database'

const AUTH = decodeShapes(AUTHORITIES)
const SETT = decodeShapes(SETTLEMENTS)
const nameAt = (lat: number, lng: number) => {
  const i = shapeIndexAt(lat, lng, AUTH)
  return i === null ? null : AUTH[i].he
}

describe('the boundaries data', () => {
  it('is well-formed: authorities and the settlements of regional councils', () => {
    expect(AUTH.length).toBeGreaterThan(200)
    expect(SETT.length).toBeGreaterThan(800)
    for (const a of [...AUTH, ...SETT]) {
      expect(a.bbox[0]).toBeLessThan(a.bbox[2])
      for (const poly of a.polygons) for (const ring of poly) {
        expect(ring.length % 2).toBe(0)
        expect(ring.length).toBeGreaterThanOrEqual(8)
      }
      // The label point sits inside the shape.
      expect(inShape(a.label[0], a.label[1], a)).toBe(true)
    }
    for (const s of SETT) expect(AUTH[s.parent!].kind).toBe('regional')
    expect(new Set(AUTH.map((a) => a.he)).size).toBe(AUTH.length)
  })

  it('real places land in the right authority', () => {
    expect(nameAt(32.08, 34.78)).toBe('תל אביב - יפו')
    expect(nameAt(32.79, 34.99)).toBe('חיפה')
    expect(nameAt(31.78, 35.21)).toBe('ירושלים')
    expect(nameAt(31.25, 34.79)).toBe('באר שבע')
    expect(nameAt(32.0, 34.5)).toBeNull() // the sea
  })

  it('a settlement label point lands in its own settlement, inside its council', () => {
    const s = SETT[0]
    expect(shapeIndexAt(s.label[0], s.label[1], AUTH)).toBe(s.parent)
    expect(SETT[shapeIndexAt(s.label[0], s.label[1], SETT, (x) => x.parent === s.parent)!].he).toBe(s.he)
  })
})

describe('decoding and point in polygon', () => {
  it('a ring is its first point, then steps', () => {
    expect(decodeRing([100, 200, 5, -3, 0, 7])).toEqual([100, 200, 105, 197, 105, 204])
  })

  it('inside, in a hole, outside', () => {
    // A 10×10 square (SCALE units) with a 2×2 hole in the middle.
    const sq: Shape = { he: 'בדיקה', en: 'Test', bbox: [0, 0, 10, 10], label: [0.0002, 0.0002], polygons: [[[0, 0, 0, 10, 10, 10, 10, 0], [4, 4, 4, 6, 6, 6, 6, 4]]] }
    expect(inShape(0.0002, 0.0002, sq)).toBe(true)
    expect(inShape(0.0005, 0.0005, sq)).toBe(false)
    expect(inShape(0.002, 0.0002, sq)).toBe(false)
    expect(shapeIndexAt(NaN, 1, [sq])).toBeNull()
  })
})

describe('label placement', () => {
  const c = (key: string, x: number, y = 50, text = 'שם') => ({ key, text, x, y, size: 11 })

  it('first come, first placed; an overlapping one is left out; nothing outside the view', () => {
    const placed = placeLabels([c('a', 50), c('b', 55), c('c', 150), c('out', 5)], [], { w: 300, h: 100 })
    expect(placed.map((p) => p.key)).toEqual(['a', 'c'])
  })

  it("the map's own city names count as taken", () => {
    const obstacle = labelBox(c('x', 50))
    expect(placeLabels([c('a', 50), c('b', 150)], [obstacle], { w: 300, h: 100 }).map((p) => p.key)).toEqual(['b'])
  })

  it('names compared loosely', () => {
    expect(sameName('תל אביב - יפו', 'תל אביב–יפו')).toBe(true)
    expect(sameName("ג'ת", 'גת')).toBe(true)
    expect(sameName('חיפה', 'חדרה')).toBe(false)
  })
})

const at = (id: string, lat: number, lng: number): MapCreator => ({
  id, username: id, display_name: null, avatar_url: null, bio: null, city: null,
  map_lat: lat, map_lng: lng, map_location_label: null, expertise_tags: [], looking_for_tags: [],
})

describe('useAreaFilter', () => {
  it('authorities: counts, the same array when nothing is chosen, a choice filters', async () => {
    const list = [at('ta1', 32.08, 34.78), at('ta2', 32.07, 34.79), at('hf', 32.79, 34.99), at('sea', 32.0, 34.5)]
    const { result } = renderHook(() => useAreaFilter(list))
    expect(result.current.apply(list)).toBe(list)
    await waitFor(() => expect(result.current.shapes).not.toBeNull())
    const shapes = result.current.shapes!
    expect(result.current.counts.map((x) => [shapes[x.index].he, x.count])).toEqual([['תל אביב - יפו', 2], ['חיפה', 1]])
    const clear = result.current.clear
    act(() => result.current.selectAuthority(result.current.counts[0].index))
    expect(result.current.activeCount).toBe(1)
    expect(result.current.apply(list).map((x) => x.id)).toEqual(['ta1', 'ta2'])
    act(() => result.current.clear())
    expect(result.current.clear).toBe(clear)
    expect(result.current.apply(list)).toBe(list)
  })

  it('a regional council opens its settlements; a settlement narrows further', async () => {
    const [a, b] = SETT.filter((s) => s.parent === SETT[0].parent).slice(0, 2)
    const list = [at('k1', a.label[0], a.label[1]), at('k2', a.label[0], a.label[1]), at('k3', b.label[0], b.label[1])]
    const { result } = renderHook(() => useAreaFilter(list))
    await waitFor(() => expect(result.current.shapes).not.toBeNull())
    act(() => result.current.selectAuthority(a.parent!))
    expect(result.current.apply(list)).toHaveLength(3)
    await waitFor(() => expect(result.current.settlementCounts).toHaveLength(2))
    const sets = result.current.settlements!
    expect(result.current.settlementCounts.map((x) => [sets[x.index].he, x.count])).toEqual([[a.he, 2], [b.he, 1]])
    act(() => result.current.selectSettlement(result.current.settlementCounts[1].index))
    expect(result.current.apply(list).map((x) => x.id)).toEqual(['k3'])
    // A new council clears the settlement.
    act(() => result.current.selectAuthority(null))
    expect(result.current.selected).toEqual({ authority: null, settlement: null })
  })
})

describe('<MapAreaFilter>', () => {
  const area = (over: Partial<ReturnType<typeof useAreaFilter>> = {}) => ({
    shapes: AUTH, settlements: null, counts: [], settlementCounts: [], selected: { authority: null, settlement: null },
    selectAuthority: vi.fn(), selectSettlement: vi.fn(), clear: vi.fn(), apply: (l: MapCreator[]) => l, activeCount: 0, ...over,
  }) as ReturnType<typeof useAreaFilter>

  it('buttons with counts, the busiest 12 first, then "show all"', () => {
    const a = area({ counts: Array.from({ length: 14 }, (_, i) => ({ index: i, count: 20 - i })) })
    render(<MapAreaFilter area={a} />)
    const buttons = () => screen.getAllByRole('button', { pressed: false }).filter((b) => b.textContent!.includes(' · '))
    expect(buttons()).toHaveLength(12)
    expect(buttons()[0].textContent).toBe(`${AUTH[0].he} · 20`)
    fireEvent.click(screen.getByRole('button', { name: 'map.area_all' }))
    expect(buttons()).toHaveLength(14)
    fireEvent.click(buttons()[2])
    expect(a.selectAuthority).toHaveBeenCalledWith(2)
  })

  it("a chosen regional council shows its settlements; pressing a chosen one clears it", () => {
    const council = SETT[0].parent!
    const a = area({
      counts: [{ index: council, count: 3 }], selected: { authority: council, settlement: 0 },
      settlements: SETT, settlementCounts: [{ index: 0, count: 2 }, { index: 1, count: 1 }],
    })
    render(<MapAreaFilter area={a} />)
    expect(screen.getByText('map.area_settlements')).toBeTruthy()
    const pressed = screen.getAllByRole('button', { pressed: true })
    expect(pressed.map((b) => b.textContent)).toEqual([`${AUTH[council].he} · 3`, `${SETT[0].he} · 2`])
    fireEvent.click(pressed[1])
    expect(a.selectSettlement).toHaveBeenCalledWith(null)
  })

  it('while loading, and with no creators in any place', () => {
    const { rerender } = render(<MapAreaFilter area={area({ shapes: null })} />)
    expect(screen.getByText('map.area_loading')).toBeTruthy()
    rerender(<MapAreaFilter area={area()} />)
    expect(screen.getByText('map.area_none')).toBeTruthy()
  })
})

describe('useAuthorityOverlay', () => {
  function fakeMap(zoom: number) {
    const panes = new Map<string, { style: Record<string, string> }>()
    const handlers = new Map<string, Set<() => void>>()
    const map = {
      zoom, layers: new Set<unknown>(), attributions: [] as string[],
      getPane: (n: string) => panes.get(n),
      createPane: (n: string) => { const p = { style: {} as Record<string, string> }; panes.set(n, p); return p },
      getZoom: () => map.zoom,
      getSize: () => ({ x: 800, y: 600 }),
      latLngToContainerPoint: () => ({ x: 400, y: 300 }),
      containerPointToLatLng: () => ({ lat: 32, lng: 35 }),
      on: (e: string, h: () => void) => { if (!handlers.has(e)) handlers.set(e, new Set()); handlers.get(e)!.add(h) },
      off: (e: string, h: () => void) => handlers.get(e)?.delete(h),
      hasLayer: (l: unknown) => map.layers.has(l),
      removeLayer: (l: unknown) => map.layers.delete(l),
      attributionControl: { addAttribution: (a: string) => map.attributions.push(a), removeAttribution: () => {} },
      fire: (e: string) => handlers.get(e)?.forEach((h) => h()),
      panes,
    }
    return map
  }
  const shapes = AUTH.slice(0, 3)

  it('authorities at every zoom, settlements from 10, the chosen one, an unclickable pane; gone on unmount', async () => {
    leaflet.polygons = []
    const map = fakeMap(7)
    const ref = { current: map as never }
    const { rerender, unmount } = renderHook(({ selected }) => useAuthorityOverlay({ mapReady: true, mapInstanceRef: ref, shapes, selected }), {
      initialProps: { selected: { authority: null, settlement: null } as { authority: number | null; settlement: number | null } },
    })
    await waitFor(() => expect(map.attributions).toContain('גבולות שיפוט: משרד הפנים'))
    expect(map.panes.get('authorities')!.style.pointerEvents).toBe('none')
    expect(map.panes.get('boundaryLabels')!.style.pointerEvents).toBe('none')
    expect(leaflet.polygons[0].opts.interactive).toBe(false)
    const atZoom7 = map.layers.size // the outlines + the names group
    expect(atZoom7).toBeGreaterThanOrEqual(1)
    map.zoom = 11
    act(() => map.fire('zoomend'))
    await waitFor(() => expect(leaflet.polygons.some((p) => p.opts.dashArray)).toBe(true)) // settlements drawn
    rerender({ selected: { authority: 1, settlement: null } })
    await waitFor(() => expect(leaflet.polygons.some((p) => p.opts.color === '#00E5FF')).toBe(true))
    unmount()
    expect(map.layers.size).toBe(0)
  })

  it('a broken map never throws', async () => {
    const onError = vi.fn()
    process.on('unhandledRejection', onError)
    renderHook(() => useAuthorityOverlay({ mapReady: true, mapInstanceRef: { current: {} as never }, shapes, selected: { authority: 0, settlement: null } }))
    await new Promise((r) => setTimeout(r, 30))
    process.off('unhandledRejection', onError)
    expect(onError).not.toHaveBeenCalled()
  })
})
