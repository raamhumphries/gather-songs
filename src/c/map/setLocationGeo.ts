/**
 * src/c/map/setLocationGeo.ts  (v0.11.103 — C-11)
 *
 * The Israel-only bounds the "set my location" dialog checks GPS and
 * manual entries against, moved verbatim out of `SetLocationModal.tsx`.
 */

// Israel bounding box (loose) — used for client-side validation of manual
// lat/lng entries so a user can't accidentally drop their pin into the sea.
// Matches the Nominatim countrycodes=il restriction we use everywhere else.
export const IL_LAT_MIN = 29.4
export const IL_LAT_MAX = 33.4
export const IL_LNG_MIN = 34.2
export const IL_LNG_MAX = 35.95

export function withinIsrael(lat: number, lng: number): boolean {
  return lat >= IL_LAT_MIN && lat <= IL_LAT_MAX && lng >= IL_LNG_MIN && lng <= IL_LNG_MAX
}

export type InputMethod = 'search' | 'gps' | 'manual'
