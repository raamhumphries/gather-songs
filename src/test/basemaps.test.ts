/**
 * src/test/basemaps.test.ts  (v0.11.89 — status-board U-1)
 *
 * Pins for the creator-map basemap choice (`src/c/map/basemaps.ts`):
 *   - no CARTO by default (it now serves "API KEY REQUIRED" tiles)
 *   - keyless providers are https, attributed to OpenStreetMap
 *   - an https env provider goes first, keyless ones stay as fallback
 *   - failover only while NO tile has loaded, never past the last one
 *   - light tiles get the inverting CSS class
 */

import { describe, it, expect } from 'vitest'
import {
  KEYLESS_BASEMAPS,
  getBasemaps,
  shouldFailover,
  basemapClass,
  BASEMAP_FAILOVER_ERRORS,
} from '@/c/map/basemaps'

describe('getBasemaps', () => {
  it('defaults to the keyless list, with no CARTO host', () => {
    const list = getBasemaps({})
    expect(list.map(b => b.id)).toEqual(KEYLESS_BASEMAPS.map(b => b.id))
    for (const b of list) expect(b.url).not.toContain('cartocdn')
  })

  it('uses only https URLs with OpenStreetMap attribution', () => {
    for (const b of KEYLESS_BASEMAPS) {
      expect(b.url.startsWith('https://')).toBe(true)
      expect(b.attribution).toContain('OpenStreetMap')
      expect(b.url.includes('{s}')).toBe(Boolean(b.subdomains))
    }
  })

  it('puts an https env provider first and keeps the keyless fallbacks', () => {
    const list = getBasemaps({
      url: 'https://api.maptiler.com/maps/dataviz-dark/{z}/{x}/{y}.png?key=abc',
      attribution: '© MapTiler © OpenStreetMap',
    })
    expect(list[0].id).toBe('custom')
    expect(list[0].tone).toBe('dark')
    expect(list[0].subdomains).toBeUndefined()
    expect(list.slice(1).map(b => b.id)).toEqual(KEYLESS_BASEMAPS.map(b => b.id))
  })

  it('honours tone=light and {s} for an env provider', () => {
    const [custom] = getBasemaps({ url: 'https://{s}.tiles.example/{z}/{x}/{y}.png', tone: 'light' })
    expect(custom.tone).toBe('light')
    expect(custom.subdomains).toBe('abc')
  })

  it('ignores a non-https or blank env URL', () => {
    expect(getBasemaps({ url: 'http://tiles.example/{z}/{x}/{y}.png' })[0].id).toBe('osm')
    expect(getBasemaps({ url: '   ' })[0].id).toBe('osm')
  })
})

describe('shouldFailover', () => {
  const base = { errors: BASEMAP_FAILOVER_ERRORS, loads: 0, index: 0, count: 2 }

  it('fails over when the provider never delivered a tile', () => {
    expect(shouldFailover(base)).toBe(true)
  })

  it('waits for enough errors', () => {
    expect(shouldFailover({ ...base, errors: BASEMAP_FAILOVER_ERRORS - 1 })).toBe(false)
  })

  it('never fails over once a tile has loaded (errors are transient then)', () => {
    expect(shouldFailover({ ...base, errors: 100, loads: 1 })).toBe(false)
  })

  it('stays on the last provider', () => {
    expect(shouldFailover({ ...base, index: 1, count: 2 })).toBe(false)
  })
})

describe('basemapClass', () => {
  it('inverts light tiles and leaves dark tiles native', () => {
    expect(basemapClass({ ...KEYLESS_BASEMAPS[0], tone: 'light' })).toBe('basemap-invert')
    expect(basemapClass({ ...KEYLESS_BASEMAPS[0], tone: 'dark' })).toBe('basemap-native')
  })
})
