'use client'

import { X, MapPin, Loader2 } from 'lucide-react'
import { useId } from 'react'
import FocusTrap from 'focus-trap-react'
import { useSetLocation } from './useSetLocation'
import { LocationMethods } from './LocationMethods'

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
 *
 * v0.11.103 (C-11): state + handlers → `useSetLocation.ts`, the three
 * input-method tabs → `LocationMethods.tsx`, the Israel bounds →
 * `setLocationGeo.ts`. Behaviour lock:
 * `src/test/set-location-modal.render.test.tsx`.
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

export function SetLocationModal({
  isOpen,
  onClose,
  lat: initialLat,
  lng: initialLng,
  userId,
  onSuccess,
}: SetLocationModalProps) {
  const loc = useSetLocation({ isOpen, onClose, initialLat, initialLng, userId, onSuccess })
  const {
    t, openedWithCoords, currentLat, currentLng, showAlternatives, setShowAlternatives,
    locationLabel, setLocationLabel, isLoading, isFetchingAddress, error, handleSaveLocation,
  } = loc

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
              <LocationMethods baseId={baseId} id={id} loc={loc} />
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
