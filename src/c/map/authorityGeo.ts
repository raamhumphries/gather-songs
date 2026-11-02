import { SCALE, type Shape } from './boundaryData'

/**
 * src/c/map/authorityGeo.ts  (v0.11.129 — M-1)
 *
 * Pure geometry over the decoded boundaries (./boundaryData.ts: absolute
 * flat [lat, lng, …] rings in SCALE units; a polygon is [outer, …holes]).
 * Which authority / settlement a creator is in comes from their location on
 * the map — `profiles.city` is free text and isn't trusted for this.
 */

/** Ray casting on one flat ring (SCALE units). */
function inRing(lat: number, lng: number, ring: ReadonlyArray<number>): boolean {
  let inside = false
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const yi = ring[i], xi = ring[i + 1], yj = ring[j], xj = ring[j + 1]
    if ((yi > lat) !== (yj > lat) && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

/** Is the point (degrees) inside this shape (an outer ring, not in a hole)? */
export function inShape(latDeg: number, lngDeg: number, a: Shape): boolean {
  const lat = latDeg * SCALE, lng = lngDeg * SCALE
  const [minLat, minLng, maxLat, maxLng] = a.bbox
  if (lat < minLat || lat > maxLat || lng < minLng || lng > maxLng) return false
  return a.polygons.some((poly) => inRing(lat, lng, poly[0]) && !poly.slice(1).some((hole) => inRing(lat, lng, hole)))
}

/** The index of the shape containing the point (optionally only shapes passing `only`), or null. */
export function shapeIndexAt(lat: number, lng: number, list: ReadonlyArray<Shape>, only?: (s: Shape) => boolean): number | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null
  const i = list.findIndex((a) => (!only || only(a)) && inShape(lat, lng, a))
  return i === -1 ? null : i
}

/** Leaflet lat/lng arrays for one shape: [polygon][ring][point], in degrees. */
export function shapeLatLngs(a: Shape): [number, number][][][] {
  return a.polygons.map((poly) => poly.map((ring) => {
    const pts: [number, number][] = []
    for (let i = 0; i < ring.length; i += 2) pts.push([ring[i] / SCALE, ring[i + 1] / SCALE])
    return pts
  }))
}

/** The name in the viewer's language (Hebrew when there's no English). */
export function shapeName(a: Pick<Shape, 'he' | 'en'>, locale: string): string {
  return locale === 'en' && a.en ? a.en : a.he
}
