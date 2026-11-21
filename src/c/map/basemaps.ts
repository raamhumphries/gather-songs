// ============================================================
// basemaps.ts (v0.11.89 — status-board U-1)
//
// Which raster tile provider the creator map uses, in priority order,
// and when to fall over to the next one. Pure — no Leaflet, no DOM —
// so the choice logic is unit-tested in `src/test/basemaps.test.ts`.
//
// Why this exists:
//   Until v0.11.88 the map hard-coded CARTO's `dark_all` tiles
//   (`{s}.basemaps.cartocdn.com`). CARTO now answers keyless requests
//   with a placeholder tile reading "API KEY REQUIRED" — a normal 200
//   image, so no error fires and the map silently shows the
//   placeholder (operator screenshot, v0.11.88). The default list
//   below is keyless; a keyed provider can be put first through env
//   vars (operator task OT-5, optional).
//
// Dark look:
//   The keyless providers serve LIGHT tiles. `tone: 'light'` tells the
//   caller to add the `basemap-invert` class to the map container;
//   globals.css then inverts + hue-rotates the tile pane into the
//   site's dark slate palette (markers and popups are outside the tile
//   pane and keep their real colours). A provider that already serves
//   dark tiles is `tone: 'dark'` and gets only a light touch.
//
// Usage policy:
//   tile.openstreetmap.org is a community service — fine for a small
//   site with attribution, not for heavy traffic. When traffic grows,
//   do OT-5 (free key from MapTiler / Stadia and set the env vars).
// ============================================================

export interface Basemap {
  /** Stable id — logged and used in tests. */
  id: string
  /** Leaflet URL template. */
  url: string
  attribution: string
  /** Leaflet `subdomains` — only when the URL contains `{s}`. */
  subdomains?: string
  maxZoom: number
  /** 'light' tiles are inverted into the dark palette by CSS. */
  tone: 'light' | 'dark'
}

/** Keyless providers, best first. */
export const KEYLESS_BASEMAPS: readonly Basemap[] = [
  {
    id: 'osm',
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>',
    maxZoom: 19,
    tone: 'light',
  },
  {
    id: 'osm-fr-hot',
    url: 'https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png',
    attribution:
      '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>, tiles: HOT / OSM France',
    subdomains: 'abc',
    maxZoom: 19,
    tone: 'light',
  },
]

/**
 * The provider list for this build. If `NEXT_PUBLIC_MAP_TILE_URL` is
 * set (OT-5), that provider goes first and the keyless ones stay as
 * fallbacks. A URL that isn't https is ignored — tiles are loaded with
 * `crossOrigin` on an https page.
 */
export function getBasemaps(env: {
  url?: string
  attribution?: string
  tone?: string
} = {
  url: process.env.NEXT_PUBLIC_MAP_TILE_URL,
  attribution: process.env.NEXT_PUBLIC_MAP_TILE_ATTRIBUTION,
  tone: process.env.NEXT_PUBLIC_MAP_TILE_TONE,
}): Basemap[] {
  const url = env.url?.trim()
  if (!url || !url.startsWith('https://')) return [...KEYLESS_BASEMAPS]
  const custom: Basemap = {
    id: 'custom',
    url,
    attribution: env.attribution?.trim() || '© OpenStreetMap',
    subdomains: url.includes('{s}') ? 'abc' : undefined,
    maxZoom: 19,
    tone: env.tone?.trim() === 'light' ? 'light' : 'dark',
  }
  return [custom, ...KEYLESS_BASEMAPS]
}

/** Errors before any tile has loaded that count as "provider is down". */
export const BASEMAP_FAILOVER_ERRORS = 6

/**
 * Should the map move on to the next provider? Only while NO tile from
 * the current provider has loaded yet — once one tile loads, the
 * provider works and later errors are transient (one bad tile, a
 * network flap) and are left to Leaflet. Never past the last provider.
 */
export function shouldFailover(state: {
  errors: number
  loads: number
  index: number
  count: number
}): boolean {
  return (
    state.loads === 0 &&
    state.errors >= BASEMAP_FAILOVER_ERRORS &&
    state.index < state.count - 1
  )
}

/** CSS class for the map container — see globals.css. */
export function basemapClass(basemap: Basemap): string {
  return basemap.tone === 'light' ? 'basemap-invert' : 'basemap-native'
}
