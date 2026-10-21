/**
 * src/c/map/mapOutline.ts  (v0.11.123 — the operator: "maybe I don't need a
 * basemap… for the user it can be without one, but they must see the
 * symbology, and the distance filter must work")
 *
 * The creator map no longer shows map tiles. Distances never came from the
 * tiles — they are computed from the real coordinates (haversine,
 * src/lib/geo.ts) — so the distance filter is unchanged. What the user
 * sees instead: a dark background, the coastline (land vs. sea, no
 * political borders — ./landOutline.ts, Natural Earth) and the names of
 * the main cities, more of them as you zoom in. Everything ships with the
 * site: no tile service, no key, nothing to fail.
 *
 * Tiles can still be switched back on with NEXT_PUBLIC_MAP_TILES=on (the
 * old providers in ./basemaps.ts, OT-5).
 */

/** Tiles only when explicitly switched back on. */
export function mapTilesOn(env: string | undefined = process.env.NEXT_PUBLIC_MAP_TILES): boolean {
  return env?.trim().toLowerCase() === 'on'
}

export interface Place {
  he: string
  en: string
  lat: number
  lng: number
  /** 1 — always; 2 — from zoom 9; 3 — from zoom 10. */
  tier: 1 | 2 | 3
}

/** City names for orientation (approximate city centres). */
export const PLACES: readonly Place[] = [
  { he: 'תל אביב–יפו', en: 'Tel Aviv-Yafo', lat: 32.085, lng: 34.782, tier: 1 },
  { he: 'ירושלים', en: 'Jerusalem', lat: 31.768, lng: 35.214, tier: 1 },
  { he: 'חיפה', en: 'Haifa', lat: 32.794, lng: 34.99, tier: 1 },
  { he: 'באר שבע', en: "Be'er Sheva", lat: 31.252, lng: 34.791, tier: 1 },
  { he: 'אילת', en: 'Eilat', lat: 29.558, lng: 34.952, tier: 1 },
  { he: 'נתניה', en: 'Netanya', lat: 32.322, lng: 34.853, tier: 2 },
  { he: 'אשדוד', en: 'Ashdod', lat: 31.801, lng: 34.644, tier: 2 },
  { he: 'אשקלון', en: 'Ashkelon', lat: 31.669, lng: 34.572, tier: 2 },
  { he: 'נצרת', en: 'Nazareth', lat: 32.7, lng: 35.304, tier: 2 },
  { he: 'טבריה', en: 'Tiberias', lat: 32.796, lng: 35.53, tier: 2 },
  { he: 'קריית שמונה', en: 'Kiryat Shmona', lat: 33.207, lng: 35.57, tier: 2 },
  { he: 'עפולה', en: 'Afula', lat: 32.608, lng: 35.29, tier: 2 },
  { he: 'מודיעין', en: "Modi'in", lat: 31.898, lng: 35.01, tier: 2 },
  { he: 'חדרה', en: 'Hadera', lat: 32.434, lng: 34.92, tier: 2 },
  { he: 'נהריה', en: 'Nahariya', lat: 33.006, lng: 35.095, tier: 2 },
  { he: 'צפת', en: 'Safed', lat: 32.965, lng: 35.496, tier: 2 },
  { he: 'דימונה', en: 'Dimona', lat: 31.069, lng: 35.033, tier: 2 },
  { he: 'מצפה רמון', en: 'Mitzpe Ramon', lat: 30.61, lng: 34.801, tier: 2 },
  { he: 'כרמיאל', en: 'Karmiel', lat: 32.919, lng: 35.295, tier: 3 },
  { he: 'ראשון לציון', en: 'Rishon LeZion', lat: 31.973, lng: 34.793, tier: 3 },
  { he: 'פתח תקווה', en: 'Petah Tikva', lat: 32.084, lng: 34.888, tier: 3 },
  { he: 'הרצליה', en: 'Herzliya', lat: 32.162, lng: 34.845, tier: 3 },
  { he: 'רחובות', en: 'Rehovot', lat: 31.894, lng: 34.812, tier: 3 },
  { he: 'ערד', en: 'Arad', lat: 31.259, lng: 35.213, tier: 3 },
]

/** The places shown at a zoom level. */
export function placesForZoom(zoom: number): Place[] {
  const maxTier = zoom >= 10 ? 3 : zoom >= 9 ? 2 : 1
  return PLACES.filter((p) => p.tier <= maxTier)
}

type LatLng = readonly [number, number]
export interface Box { minLat: number; maxLat: number; minLng: number; maxLng: number }

const near = (a: number, b: number) => Math.abs(a - b) < 1e-6

/** Both points on the same side of the clipping box. */
function alongBoxEdge(a: LatLng, b: LatLng, box: Box): boolean {
  return (near(a[0], b[0]) && (near(a[0], box.minLat) || near(a[0], box.maxLat)))
    || (near(a[1], b[1]) && (near(a[1], box.minLng) || near(a[1], box.maxLng)))
}

/**
 * The coastline to stroke: each land ring as polylines, broken wherever a
 * segment runs along the clipping box — those straight edges aren't coast
 * and would look like a border.
 */
export function coastLines(rings: ReadonlyArray<ReadonlyArray<LatLng>>, box: Box): LatLng[][] {
  const lines: LatLng[][] = []
  for (const ring of rings) {
    if (ring.length < 2) continue
    const pts = [...ring, ring[0]]
    let cur: LatLng[] = [pts[0]]
    for (let i = 1; i < pts.length; i++) {
      if (alongBoxEdge(pts[i - 1], pts[i], box)) {
        if (cur.length > 1) lines.push(cur)
        cur = [pts[i]]
      } else cur.push(pts[i])
    }
    if (cur.length > 1) lines.push(cur)
  }
  return lines
}
