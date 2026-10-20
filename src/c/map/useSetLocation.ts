'use client'

import { useState, useEffect, useCallback } from 'react'
import { createClient } from '@/lib/sb/client'
import { reverseGeocodeIsrael, geocodeIsrael } from '@/lib/geo'
import { useTranslation } from '@/i18n/I18nProvider'
import { withinIsrael, type InputMethod } from './setLocationGeo'

/**
 * src/c/map/useSetLocation.ts  (v0.11.103 — C-11)
 *
 * State, effects and handlers of the "set my location" dialog, moved
 * verbatim out of `SetLocationModal.tsx`: the three input methods
 * (address search, GPS, manual lat / lng) converge on one (lat, lng);
 * save = optional city update + the `update_my_map_location` RPC.
 *
 * Behaviour lock: `src/test/set-location-modal.render.test.tsx`.
 */

interface UseSetLocationArgs {
  isOpen: boolean
  onClose: () => void
  initialLat?: number | null
  initialLng?: number | null
  userId: string
  onSuccess?: () => void
}

export function useSetLocation({ isOpen, onClose, initialLat, initialLng, userId, onSuccess }: UseSetLocationArgs) {
  // v0.11.58 — every visible string + every aria-label + every error
  // message routed through the dictionary. `locale` flows into the
  // Nominatim Accept-Language header so search results return in the
  // active language (Hebrew names for HE users, English transliterations
  // for EN users).
  const { t, locale } = useTranslation()

  // Whether the modal was opened with usable pre-supplied coordinates
  // (CLICK mode). `Number.isFinite` excludes NaN, which CreatorMap uses
  // as a sentinel when opening the modal from the keyboard-accessible
  // "Set my location" button — those NaN props mean "no coords yet,
  // user will pick one via search/GPS/manual".
  const openedWithCoords =
    Number.isFinite(initialLat) && Number.isFinite(initialLng)

  // Active coordinates — start from props if provided, otherwise null.
  const [currentLat, setCurrentLat] = useState<number | null>(initialLat ?? null)
  const [currentLng, setCurrentLng] = useState<number | null>(initialLng ?? null)

  // Default the alternative-input emphasis based on opening mode.
  const [activeMethod, setActiveMethod] = useState<InputMethod>('search')
  const [showAlternatives, setShowAlternatives] = useState(!openedWithCoords)

  const [locationLabel, setLocationLabel] = useState('')
  const [detectedCity, setDetectedCity] = useState<string | null>(null)

  const [searchQuery, setSearchQuery] = useState('')
  const [searchError, setSearchError] = useState('')
  const [isSearching, setIsSearching] = useState(false)

  const [gpsError, setGpsError] = useState('')
  const [isFindingGps, setIsFindingGps] = useState(false)

  const [manualLat, setManualLat] = useState('')
  const [manualLng, setManualLng] = useState('')
  const [manualError, setManualError] = useState('')

  const [isLoading, setIsLoading] = useState(false)
  const [isFetchingAddress, setIsFetchingAddress] = useState(false)
  const [error, setError] = useState('')

  // Close on Escape — WCAG 2.4.3 / standard modal expectation. (Note:
  // focus-trap-react also handles Escape via escapeDeactivates below;
  // we keep the explicit listener as belt-and-braces because the trap
  // only listens while it's active.)
  useEffect(() => {
    if (!isOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [isOpen, onClose])

  const fetchAddressFromCoords = useCallback(async (lat: number, lng: number) => {
    setIsFetchingAddress(true)
    try {
      const result = await reverseGeocodeIsrael(lat, lng)
      if (result) {
        setLocationLabel(result.label || '')
        setDetectedCity(result.city ?? null)
      }
    } finally {
      setIsFetchingAddress(false)
    }
  }, [])

  // Reset every piece of internal state when the modal closes, and
  // re-seed from props when it reopens. This is important because the
  // same component instance can be reopened with different coordinates
  // (the user picks one spot, cancels, then picks another); without the
  // reset the second open would show the first attempt's label/city.
  useEffect(() => {
    if (isOpen) {
      const hasInitial = Number.isFinite(initialLat) && Number.isFinite(initialLng)
      setCurrentLat(hasInitial ? (initialLat as number) : null)
      setCurrentLng(hasInitial ? (initialLng as number) : null)
      setShowAlternatives(!hasInitial)
      if (hasInitial) {
        fetchAddressFromCoords(initialLat as number, initialLng as number)
      }
    } else {
      setCurrentLat(null)
      setCurrentLng(null)
      setLocationLabel('')
      setDetectedCity(null)
      setSearchQuery('')
      setSearchError('')
      setGpsError('')
      setManualLat('')
      setManualLng('')
      setManualError('')
      setError('')
      setActiveMethod('search')
      setShowAlternatives(false)
    }
    // We intentionally exclude `fetchAddressFromCoords` from the deps —
    // it's stable (useCallback with []), but TS doesn't know that, and
    // adding it would cause the reset to re-run mid-session if anything
    // upstream re-creates the callback ref.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialLat, initialLng])

  // -------------------------------------------------------------------
  // Input method handlers — each one converges on (lat, lng).
  // -------------------------------------------------------------------

  const handleSearch = useCallback(async () => {
    const q = searchQuery.trim()
    if (q.length < 2) {
      setSearchError(t('setloc.search_error_too_short'))
      return
    }
    setSearchError('')
    setIsSearching(true)
    try {
      const result = await geocodeIsrael(q)
      if (!result) {
        setSearchError(t('setloc.search_error_not_found'))
        return
      }
      setCurrentLat(result.lat)
      setCurrentLng(result.lng)
      setLocationLabel(result.label || q)
      setDetectedCity(result.city ?? null)
    } catch {
      setSearchError(t('setloc.search_error_generic'))
    } finally {
      setIsSearching(false)
    }
  }, [searchQuery])

  const handleGps = useCallback(() => {
    if (!('geolocation' in navigator)) {
      setGpsError(t('setloc.gps_unsupported'))
      return
    }
    setGpsError('')
    setIsFindingGps(true)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const la = pos.coords.latitude
        const ln = pos.coords.longitude
        if (!withinIsrael(la, ln)) {
          // Honest UX: tell the user, don't silently use a coordinate
          // that violates the Israel-only assumption the whole platform
          // is built around. They can still use search or manual entry.
          setGpsError(t('setloc.gps_outside_israel'))
          setIsFindingGps(false)
          return
        }
        setCurrentLat(la)
        setCurrentLng(ln)
        fetchAddressFromCoords(la, ln)
        setIsFindingGps(false)
      },
      (err) => {
        // Map browser geolocation errors to Hebrew. Permission denied is
        // by far the most common cause we'll see.
        const msg =
          err.code === err.PERMISSION_DENIED
            ? t('setloc.gps_denied')
            : err.code === err.POSITION_UNAVAILABLE
              ? t('setloc.gps_unavailable_short')
              : err.code === err.TIMEOUT
                ? t('setloc.gps_timeout_short')
                : t('setloc.gps_error_generic')
        setGpsError(msg)
        setIsFindingGps(false)
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 },
    )
  }, [fetchAddressFromCoords])

  const handleManualApply = useCallback(() => {
    const la = parseFloat(manualLat.replace(',', '.'))
    const ln = parseFloat(manualLng.replace(',', '.'))
    if (!Number.isFinite(la) || !Number.isFinite(ln)) {
      setManualError(t('setloc.manual_invalid_numbers'))
      return
    }
    if (!withinIsrael(la, ln)) {
      setManualError(t('setloc.manual_out_of_israel_short'))
      return
    }
    setManualError('')
    setCurrentLat(la)
    setCurrentLng(ln)
    fetchAddressFromCoords(la, ln)
  }, [manualLat, manualLng, fetchAddressFromCoords])

  // -------------------------------------------------------------------
  // Save
  //
  // v0.11.74 — split into TWO operations:
  //   1) Optional `profiles.city` UPDATE — only if reverse-geocoding
  //      detected a city. Atomic on its own. Failure aborts the save.
  //   2) `update_my_map_location` RPC — atomic two-table UPDATE that
  //      sets profiles.show_on_map AND profile_private.map_lat /
  //      map_lng / map_location_label in one PL/pgSQL function.
  //
  // If step 1 succeeds and step 2 fails, the user has an updated
  // city but no map pin. The error surfaces and the modal stays
  // open so the user can retry. The DB stays consistent because
  // the RPC is internally atomic.
  // -------------------------------------------------------------------

  const handleSaveLocation = async () => {
    if (currentLat === null || currentLng === null) {
      setError(t('setloc.error_no_location'))
      return
    }
    setIsLoading(true)
    setError('')

    try {
      const supabase = createClient()

      // Step 1: city update (only if we have a reverse-geocoded city).
      if (detectedCity) {
        const { error: cityErr } = await supabase
          .from('profiles')
          .update({ city: detectedCity } as never)
          .eq('id', userId)
        if (cityErr) throw cityErr
      }

      // Step 2: atomic map location RPC.
      const { error: rpcErr } = await supabase.rpc('update_my_map_location', {
        p_show_on_map: true,
        p_map_lat: currentLat,
        p_map_lng: currentLng,
        p_map_location_label: locationLabel || null,
      } as never)
      if (rpcErr) throw rpcErr

      onSuccess?.()
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : t('setloc.error_save_fb'))
    } finally {
      setIsLoading(false)
    }
  }

  return {
    t, openedWithCoords,
    currentLat, currentLng,
    activeMethod, setActiveMethod, showAlternatives, setShowAlternatives,
    locationLabel, setLocationLabel,
    searchQuery, setSearchQuery, searchError, isSearching, handleSearch,
    gpsError, isFindingGps, handleGps,
    manualLat, setManualLat, manualLng, setManualLng, manualError, handleManualApply,
    isLoading, isFetchingAddress, error, handleSaveLocation,
  }
}
