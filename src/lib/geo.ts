// ============================================================
// Geocoding helpers (Israel-focused) — OpenStreetMap / Nominatim
// ============================================================
// Used to convert a profile's city text into map coordinates, and to
// convert a clicked map point back into a human-readable label + city.
// Nominatim usage policy: low volume, include Accept-Language. These run
// client-side, mirroring the existing MapSearch / SetLocationModal calls.

const NOMINATIM = 'https://nominatim.openstreetmap.org'

export interface GeoResult {
  lat: number
  lng: number
  label: string
  city?: string
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function pickCity(address: any): string | undefined {
  if (!address) return undefined
  return (
    address.city ||
    address.town ||
    address.village ||
    address.municipality ||
    address.suburb ||
    address.county ||
    undefined
  )
}

/** Forward-geocode a city/place name (Israel only) to coordinates. */
export async function geocodeIsrael(query: string): Promise<GeoResult | null> {
  const q = query?.trim()
  if (!q || q.length < 2) return null
  try {
    const res = await fetch(
      `${NOMINATIM}/search?` +
        new URLSearchParams({
          q,
          format: 'json',
          countrycodes: 'il',
          limit: '1',
          addressdetails: '1',
        }),
      { headers: { 'Accept-Language': 'he' } }
    )
    if (!res.ok) return null
    const data = await res.json()
    if (!Array.isArray(data) || data.length === 0) return null
    const r = data[0]
    const lat = parseFloat(r.lat)
    const lng = parseFloat(r.lon)
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null
    return { lat, lng, label: r.display_name || q, city: pickCity(r.address) }
  } catch {
    return null
  }
}

/** Reverse-geocode coordinates to a label + best-guess city (Israel). */
export async function reverseGeocodeIsrael(lat: number, lng: number): Promise<GeoResult | null> {
  try {
    const res = await fetch(
      `${NOMINATIM}/reverse?` +
        new URLSearchParams({
          lat: lat.toString(),
          lon: lng.toString(),
          format: 'json',
          addressdetails: '1',
        }),
      { headers: { 'Accept-Language': 'he' } }
    )
    if (!res.ok) return null
    const data = await res.json()
    return {
      lat,
      lng,
      label: data.display_name || '',
      city: pickCity(data.address),
    }
  } catch {
    return null
  }
}

// ──────────────────────────────────────────────────────────────
// Haversine — great-circle distance between two lat/lng points,
// returned in kilometres. Used by the creator map's distance
// filter (filter creators within R km of a chosen reference
// point — either the user's saved profile location or an
// arbitrary point they pick on the map). The Earth is treated as
// a perfect sphere of mean radius 6371 km; for Israel-scale
// distances (max ~470 km north-south) this is accurate to well
// under 1% which is far better than the precision of any
// city-level profile location anyway.
// ──────────────────────────────────────────────────────────────

const EARTH_RADIUS_KM = 6371

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180
}

export function haversineDistanceKm(
  aLat: number,
  aLng: number,
  bLat: number,
  bLng: number
): number {
  if (
    !Number.isFinite(aLat) || !Number.isFinite(aLng) ||
    !Number.isFinite(bLat) || !Number.isFinite(bLng)
  ) {
    return Number.POSITIVE_INFINITY
  }
  const dLat = toRadians(bLat - aLat)
  const dLng = toRadians(bLng - aLng)
  const lat1 = toRadians(aLat)
  const lat2 = toRadians(bLat)
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.sin(dLng / 2) ** 2 * Math.cos(lat1) * Math.cos(lat2)
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h))
}
