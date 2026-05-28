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
