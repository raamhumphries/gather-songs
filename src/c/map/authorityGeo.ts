import type { AuthorityShape } from './authorityBoundaries'

/**
 * src/c/map/authorityGeo.ts  (v0.11.129 — M-1)
 *
 * Pure geometry over ./authorityBoundaries.ts (coordinates are integers in
 * thousandths of a degree, flat [lat, lng, …]; a polygon is [outer, …holes]).
 * Which authority a creator is in comes from their location on the map —
 * `profiles.city` is free text and isn't trusted for this.
 */

/** Ray casting on one flat ring (thousandths). */
function inRing(lat: number, lng: number, ring: ReadonlyArray<number>): boolean {
  let inside = false
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const yi = ring[i], xi = ring[i + 1], yj = ring[j], xj = ring[j + 1]
    if ((yi > lat) !== (yj > lat) && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

/** Is the point (degrees) inside this authority (outer ring, not in a hole)? */
export function inAuthority(latDeg: number, lngDeg: number, a: AuthorityShape): boolean {
  const lat = latDeg * 1000, lng = lngDeg * 1000
  const [minLat, minLng, maxLat, maxLng] = a.bbox
  if (lat < minLat || lat > maxLat || lng < minLng || lng > maxLng) return false
  return a.polygons.some((poly) => inRing(lat, lng, poly[0]) && !poly.slice(1).some((hole) => inRing(lat, lng, hole)))
}

/** The index of the authority containing the point, or null (outside every one). */
export function authorityIndexAt(lat: number, lng: number, list: ReadonlyArray<AuthorityShape>): number | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null
  const i = list.findIndex((a) => inAuthority(lat, lng, a))
  return i === -1 ? null : i
}

/** Leaflet lat/lng arrays for one authority: [polygon][ring][point]. */
export function authorityLatLngs(a: AuthorityShape): [number, number][][][] {
  return a.polygons.map((poly) => poly.map((ring) => {
    const pts: [number, number][] = []
    for (let i = 0; i < ring.length; i += 2) pts.push([ring[i] / 1000, ring[i + 1] / 1000])
    return pts
  }))
}

/** The authority's name in the viewer's language (Hebrew when no English). */
export function authorityName(a: AuthorityShape, locale: string): string {
  return locale === 'en' && a.en ? a.en : a.he
}
