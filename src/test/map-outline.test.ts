/**
 * src/test/map-outline.test.ts  (v0.11.122 — the map without a tile basemap)
 *
 * Tiles are off unless switched on; the city names by zoom; the coastline
 * without the clipping box's straight edges; and a sanity check of the
 * shipped data (every city lies on land, in [lat, lng] order).
 */
import { describe, it, expect } from 'vitest'
import { PLACES, coastLines, mapTilesOn, placesForZoom } from '@/c/map/mapOutline'
import { LAND_BOX, LAND_RINGS } from '@/c/map/landOutline'

function inRing(lat: number, lng: number, ring: ReadonlyArray<readonly [number, number]>): boolean {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [yi, xi] = ring[i], [yj, xj] = ring[j]
    if ((yi > lat) !== (yj > lat) && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

describe('the outline map', () => {
  it('tiles only when switched on', () => {
    expect(mapTilesOn(undefined)).toBe(false)
    expect(mapTilesOn('')).toBe(false)
    expect(mapTilesOn('off')).toBe(false)
    expect(mapTilesOn(' ON ')).toBe(true)
  })

  it('more city names as you zoom in', () => {
    const z8 = placesForZoom(8), z9 = placesForZoom(9), z11 = placesForZoom(11)
    expect(z8.map((p) => p.en)).toEqual(['Tel Aviv-Yafo', 'Jerusalem', 'Haifa', "Be'er Sheva", 'Eilat'])
    expect(z9.length).toBeGreaterThan(z8.length)
    expect(z11).toHaveLength(PLACES.length)
    for (const p of PLACES) { expect(p.he.trim()).not.toBe(''); expect(p.en.trim()).not.toBe('') }
  })

  it('the coastline skips the clipping box edges', () => {
    const box = { minLat: 0, maxLat: 10, minLng: 0, maxLng: 10 }
    // A square clipped by the box on its right side (lng 10).
    const ring: [number, number][] = [[2, 2], [2, 10], [8, 10], [8, 2]]
    const lines = coastLines([ring], box)
    // The edge [2,10]→[8,10] runs along the box: the ring is broken there.
    expect(lines).toEqual([[[2, 2], [2, 10]], [[8, 10], [8, 2], [2, 2]]])
    for (const line of lines) expect(line.some((p, i) => i > 0 && p[1] === 10 && line[i - 1][1] === 10)).toBe(false)
  })

  it('the shipped data: inside its box, and every city is on land', () => {
    expect(LAND_RINGS.length).toBeGreaterThan(0)
    for (const ring of LAND_RINGS) for (const [lat, lng] of ring) {
      expect(lat).toBeGreaterThanOrEqual(LAND_BOX.minLat); expect(lat).toBeLessThanOrEqual(LAND_BOX.maxLat)
      expect(lng).toBeGreaterThanOrEqual(LAND_BOX.minLng); expect(lng).toBeLessThanOrEqual(LAND_BOX.maxLng)
    }
    for (const p of PLACES) expect({ city: p.en, onLand: LAND_RINGS.some((r) => inRing(p.lat, p.lng, r)) }).toEqual({ city: p.en, onLand: true })
  })
})
