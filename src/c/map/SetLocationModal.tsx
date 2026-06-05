'use client'

import { X, MapPin, Loader2, Search, Locate, Sliders } from 'lucide-react'
import { useState, useEffect, useCallback, useId, useRef } from 'react'
import FocusTrap from 'focus-trap-react'
import { createClient } from '@/lib/sb/client'
import { reverseGeocodeIsrael, geocodeIsrael } from '@/lib/geo'
import { useTranslation } from '@/i18n/I18nProvider'

/**
 * SetLocationModal — set a user's "approximate location" on the creator map.
 *
 * v0.11.52 added basic dialog ARIA + Escape-to-close.
 * v0.11.53 turns it into a complete keyboard alternative to clicking the
 * map. The modal can now be opened in two distinct ways:
 *
 * 1. CLICK MODE (the existing flow) — `CreatorMap` listens to a click on
 *    the tile layer, opens this modal with the clicked lat/lng. Nothing
 *    changes for the user; the new keyboard alternatives are present in
 *    the modal as add-ons.
 *
 * 2. KEYBOARD MODE (NEW) — a "Set my location" button anywhere on the
 *    page opens this modal WITHOUT any coordinates. The user picks a
 *    location via one of three input methods:
 *      a) Address search (forward-geocoding via Nominatim, Israel-only).
 *      b) "Use my GPS location" — fires `navigator.geolocation`.
 *      c) Manual lat/lng inputs (advanced fallback, ranges enforced).
 *
 * The save button is disabled until coordinates are populated by ONE of
 * these methods. The same save endpoint is used either way.
 *
 * The modal also gets a proper focus trap (focus-trap-react). Tab cycles
 * inside the dialog; closing the modal returns focus to the trigger.
 */

interface SetLocationModalProps {
  isOpen: boolean
  onClose: () => void
  /** Initial coordinates when invoked in CLICK mode. Pass null/undefined
   *  when opening from a keyboard trigger (KEYBOARD MODE). */
  lat?: number | null
  lng?: number | null
  userId: string
  onSuccess?: () => void
}

// Israel bounding box (loose) — used for client-side validation of manual
// lat/lng entries so a user can't accidentally drop their pin into the sea.
// Matches the Nominatim countrycodes=il restriction we use everywhere else.
const IL_LAT_MIN = 29.4
const IL_LAT_MAX = 33.4
const IL_LNG_MIN = 34.2
const IL_LNG_MAX = 35.95

function withinIsrael(lat: number, lng: number): boolean {
  return lat >= IL_LAT_MIN && lat <= IL_LAT_MAX && lng >= IL_LNG_MIN && lng <= IL_LNG_MAX
}

type InputMethod = 'search' | 'gps' | 'manual'

export function SetLocationModal({
  isOpen,
  onClose,
  lat: initialLat,
  lng: initialLng,
  userId,
  onSuccess,
}: SetLocationModalProps) {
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

  const baseId = useId()
  const id = {
    title: `${baseId}-title`,
    label: `${baseId}-label-input`,
    labelHelp: `${baseId}-label-help`,
    search: `${baseId}-search-input`,
    searchHelp: `${baseId}-search-help`,
    manualLat: `${baseId}-manual-lat`,
    manualLng: `${baseId}-manual-lng`,
    manualHelp: `${baseId}-manual-help`,
    error: `${baseId}-error`,
    searchError: `${baseId}-search-error`,
    gpsError: `${baseId}-gps-error`,
    manualErrorMsg: `${baseId}-manual-error`,
  }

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

  if (!isOpen) return null

  const hasCoords = currentLat !== null && currentLng !== null

  return (
    <div className="fixed inset-0 z-[2000] flex items-center justify-center p-4">
      {/* Backdrop — aria-hidden so AT skips it and just sees the dialog. */}
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* v0.11.53: FocusTrap wrapper. Tab cycles inside the dialog instead
          of leaking to the page behind the backdrop; closing the modal
          returns focus to the element that triggered it. */}
      <FocusTrap
        focusTrapOptions={{
          escapeDeactivates: () => { onClose(); return true },
          allowOutsideClick: true,
          initialFocus: () => {
            // KEYBOARD MODE — focus the search input so the user can type
            // an address immediately. CLICK MODE — focus the close button
            // (less intrusive; the coordinates are already filled in).
            const root = document.getElementById(id.title)?.closest('[role="dialog"]') as HTMLElement | null
            const target = openedWithCoords
              ? root?.querySelector<HTMLElement>(`button[aria-label="${t('setloc.close_window_aria')}"]`)
              : root?.querySelector<HTMLElement>(`#${CSS.escape(id.search)}`)
            return target || (root ?? false)
          },
        }}
      >
        {/* Modal */}
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby={id.title}
          className="glass-lg rounded-2xl p-6 w-full max-w-md relative z-10 space-y-4 max-h-[90vh] overflow-y-auto"
        >
          {/* Header */}
          <div className="flex items-center justify-between pb-3 border-b border-white/10">
            <div className="flex items-center gap-2">
              <MapPin className="w-5 h-5 text-cyan" aria-hidden="true" />
              <h3 id={id.title} className="font-bold text-lg text-white">{t('setloc.title_setting')}</h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={t('setloc.close_window_aria')}
              className="w-8 h-8 rounded-lg glass flex items-center justify-center hover:bg-white/10 transition-colors"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {/* Current selection summary */}
          <div>
            <p className="text-sm text-white/70 mb-2">
              {openedWithCoords
                ? t('setloc.help_existing')
                : t('setloc.help_initial')}
            </p>
            <div className="glass rounded-xl p-3 text-sm space-y-1" role="status" aria-live="polite">
              {hasCoords ? (
                <>
                  <div className="flex items-center gap-2">
                    <span className="text-white/65">{t('setloc.coords_label')}</span>
                    <span className="text-cyan font-mono" dir="ltr">
                      {currentLat!.toFixed(5)}, {currentLng!.toFixed(5)}
                    </span>
                  </div>
                  {isFetchingAddress ? (
                    <div className="flex items-center gap-2">
                      <Loader2 className="w-3 h-3 text-cyan animate-spin" aria-hidden="true" />
                      <span className="text-white/65 text-xs">{t('setloc.address_loading')}</span>
                    </div>
                  ) : locationLabel ? (
                    <div className="flex items-start gap-2">
                      <span className="text-white/65">{t('setloc.address_label')}</span>
                      <span className="text-white/80 flex-1">{locationLabel}</span>
                    </div>
                  ) : null}
                </>
              ) : (
                <span className="text-white/65 text-xs">{t('setloc.no_location_yet')}</span>
              )}
            </div>
          </div>

          {/* Toggle for the alternative-input panel when opened in CLICK mode.
              In KEYBOARD mode we always show the panel. */}
          {openedWithCoords && (
            <button
              type="button"
              onClick={() => setShowAlternatives((v) => !v)}
              aria-expanded={showAlternatives}
              aria-controls={`${baseId}-alternatives`}
              className="text-xs text-cyan/85 hover:text-cyan transition-colors"
            >
              {showAlternatives ? t('setloc.toggle_hide_alts') : t('setloc.toggle_show_alts')}
            </button>
          )}

          {showAlternatives && (
            <div id={`${baseId}-alternatives`} className="space-y-3">
              {/* Method tabs */}
              <div
                role="tablist"
                aria-label={t('setloc.tab_methods_aria')}
                className="flex gap-1 rounded-xl p-1"
                style={{ background: 'rgba(255,255,255,0.04)' }}
              >
                {([
                  { k: 'search', icon: Search, label: t('setloc.tab_search_label') },
                  { k: 'gps', icon: Locate, label: 'GPS' },
                  { k: 'manual', icon: Sliders, label: t('setloc.tab_manual_label') },
                ] as const).map(({ k, icon: Icon, label }) => {
                  const selected = activeMethod === k
                  return (
                    <button
                      key={k}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      aria-controls={`${baseId}-method-${k}`}
                      onClick={() => setActiveMethod(k)}
                      className={
                        'flex-1 inline-flex items-center justify-center gap-1.5 px-2 py-2 rounded-lg text-xs font-medium transition-colors ' +
                        (selected
                          ? 'bg-cyan-400/15 text-cyan border border-cyan-400/30'
                          : 'text-white/65 hover:text-white/85')
                      }
                    >
                      <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                      {label}
                    </button>
                  )
                })}
              </div>

              {/* Search panel */}
              {activeMethod === 'search' && (
                <div id={`${baseId}-method-search`} role="tabpanel" className="space-y-2">
                  <div>
                    <label htmlFor={id.search} className="block text-xs text-white/65 mb-1">
                      {t('setloc.search_heading')}
                    </label>
                    <div className="flex gap-2">
                      <input
                        id={id.search}
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault()
                            handleSearch()
                          }
                        }}
                        placeholder={t('setloc.search_placeholder_short')}
                        className="input-glass flex-1"
                        disabled={isSearching}
                        aria-describedby={id.searchHelp + (searchError ? ' ' + id.searchError : '')}
                        aria-invalid={!!searchError}
                      />
                      <button
                        type="button"
                        onClick={handleSearch}
                        disabled={isSearching || searchQuery.trim().length < 2}
                        className="btn-cyan px-3"
                        aria-label={t('setloc.search_aria')}
                      >
                        {isSearching ? (
                          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <Search className="w-4 h-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                    <p id={id.searchHelp} className="text-xs text-white/65 mt-1">
                      {t('setloc.search_help')}
                    </p>
                    {searchError && (
                      <p
                        id={id.searchError}
                        role="alert"
                        className="text-xs text-red-400 mt-1"
                      >
                        {searchError}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* GPS panel */}
              {activeMethod === 'gps' && (
                <div id={`${baseId}-method-gps`} role="tabpanel" className="space-y-2">
                  <p className="text-xs text-white/65">
                    {t('setloc.gps_help')}
                  </p>
                  <button
                    type="button"
                    onClick={handleGps}
                    disabled={isFindingGps}
                    aria-describedby={gpsError ? id.gpsError : undefined}
                    className="btn-cyan w-full justify-center"
                  >
                    {isFindingGps ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                        <span>{t('setloc.gps_locating_short')}</span>
                      </>
                    ) : (
                      <>
                        <Locate className="w-4 h-4" aria-hidden="true" />
                        <span>{t('setloc.gps_use_current')}</span>
                      </>
                    )}
                  </button>
                  {gpsError && (
                    <p
                      id={id.gpsError}
                      role="alert"
                      className="text-xs text-red-400 mt-1"
                    >
                      {gpsError}
                    </p>
                  )}
                </div>
              )}

              {/* Manual panel */}
              {activeMethod === 'manual' && (
                <div id={`${baseId}-method-manual`} role="tabpanel" className="space-y-2">
                  <p id={id.manualHelp} className="text-xs text-white/65">
                    ${t('setloc.manual_help').replace('{minLat}', String(IL_LAT_MIN)).replace('{maxLat}', String(IL_LAT_MAX)).replace('{minLng}', String(IL_LNG_MIN)).replace('{maxLng}', String(IL_LNG_MAX))}
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label htmlFor={id.manualLat} className="block text-xs text-white/65 mb-1">
                        {t('setloc.manual_lat_label')}
                      </label>
                      <input
                        id={id.manualLat}
                        type="text"
                        inputMode="decimal"
                        value={manualLat}
                        onChange={(e) => setManualLat(e.target.value)}
                        placeholder="32.0853"
                        className="input-glass"
                        dir="ltr"
                        aria-describedby={id.manualHelp + (manualError ? ' ' + id.manualErrorMsg : '')}
                        aria-invalid={!!manualError}
                      />
                    </div>
                    <div>
                      <label htmlFor={id.manualLng} className="block text-xs text-white/65 mb-1">
                        {t('setloc.manual_lng_label')}
                      </label>
                      <input
                        id={id.manualLng}
                        type="text"
                        inputMode="decimal"
                        value={manualLng}
                        onChange={(e) => setManualLng(e.target.value)}
                        placeholder="34.7818"
                        className="input-glass"
                        dir="ltr"
                        aria-describedby={id.manualHelp + (manualError ? ' ' + id.manualErrorMsg : '')}
                        aria-invalid={!!manualError}
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleManualApply}
                    disabled={!manualLat.trim() || !manualLng.trim()}
                    className="btn-cyan w-full justify-center"
                  >
                    {t('setloc.manual_apply')}
                  </button>
                  {manualError && (
                    <p
                      id={id.manualErrorMsg}
                      role="alert"
                      className="text-xs text-red-400 mt-1"
                    >
                      {manualError}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Optional human-readable label for the selected location */}
          <div>
            <label htmlFor={id.label} className="section-label mb-2 block">
              {t('setloc.label_optional_heading')}
            </label>
            <input
              id={id.label}
              type="text"
              value={locationLabel}
              onChange={(e) => setLocationLabel(e.target.value)}
              placeholder={t('setloc.label_optional_placeholder')}
              className="input-glass"
              disabled={isLoading}
              aria-describedby={id.labelHelp}
            />
            <p id={id.labelHelp} className="text-xs text-white/65 mt-1">
              {t('setloc.label_optional_help')}
            </p>
          </div>

          {/* Save-time error message (distinct from per-input errors) */}
          {error && (
            <div
              id={id.error}
              role="alert"
              aria-live="assertive"
              className="bg-red-500/10 border border-red-500/30 rounded-xl p-3 text-sm text-red-400"
            >
              {error}
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isLoading}
              className="flex-1 btn-ghost py-2.5"
            >
              {t('setloc.btn_cancel')}
            </button>
            <button
              type="button"
              onClick={handleSaveLocation}
              disabled={isLoading || !hasCoords}
              aria-describedby={!hasCoords ? id.searchHelp : undefined}
              className="flex-1 btn-cyan py-2.5"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>{t('setloc.saving_short')}</span>
                </>
              ) : (
                t('setloc.save_btn_short')
              )}
            </button>
          </div>
        </div>
      </FocusTrap>
    </div>
  )
}
