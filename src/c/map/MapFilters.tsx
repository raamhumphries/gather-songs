'use client'

import { X, Filter, Crosshair, MapPin, RotateCcw, Megaphone } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from '@/i18n/I18nProvider'
import { localizeRole } from '@/lib/constants'

// ───── Distance filter — types & constants ─────
// The distance filter chooses an OPTIONAL geographic reference point and
// keeps only creators within R km of it. The reference can come from two
// sources, both of which the user opts into explicitly — there is no
// implicit/silent "use my location" behaviour:
//   - 'profile' : the lat/lng saved on the current user's own profile
//                 (i.e., the creator's own pin on the map). Only
//                 available when the user is signed in AND has placed
//                 their own pin on the map.
//   - 'picked'  : a transient point the user just dropped on the map by
//                 entering "pick reference point" mode and clicking. Lives
//                 only for the current session.
// 'none' means the distance filter is off entirely and is the default.
export type DistanceCenterSource = 'none' | 'profile' | 'picked'

export interface DistanceFilterState {
  source: DistanceCenterSource
  // The active center used for filtering — null when source is 'none' OR
  // when the user picked 'picked' but hasn't actually clicked yet.
  center: { lat: number; lng: number } | null
  radiusKm: number
}

export const DISTANCE_RADIUS_MIN_KM = 1
export const DISTANCE_RADIUS_MAX_KM = 50
export const DISTANCE_RADIUS_DEFAULT_KM = 5

interface MapFiltersProps {
  availableExpertiseTags: string[]
  availableLookingForTags: string[]
  selectedExpertise: string[]
  selectedLookingFor: string[]
  onExpertiseChange: (tags: string[]) => void
  onLookingForChange: (tags: string[]) => void
  /** v0.11.119 — "only creators with an open call" (m025 has run). */
  openCallSupported?: boolean
  onlyOpenCall?: boolean
  onOnlyOpenCallChange?: (on: boolean) => void
  onClearFilters: () => void
  filteredCount: number
  totalCount: number

  // ─── Distance-filter props (added in 0.11.40) ───
  /** The current user's own profile location, if they've placed a pin.
   *  When null the "use my profile location" option is disabled and we
   *  show a helpful explanation instead. */
  currentUserMapLocation: { lat: number; lng: number; label: string | null } | null
  distance: DistanceFilterState
  /** Called when the user changes the distance source (none / profile / picked).
   *  For 'profile' the parent should set the center from
   *  `currentUserMapLocation`; for 'picked' the center remains null until
   *  the user clicks on the map (the parent enters "pick mode"). */
  onDistanceSourceChange: (source: DistanceCenterSource) => void
  onDistanceRadiusChange: (km: number) => void
  /** Called when the user wants to (re)select a point on the map. The
   *  parent enters "pick mode" so the next map click sets the reference. */
  onStartPickingCenter: () => void
  /** Whether the parent map is currently in "pick reference point" mode.
   *  When true, the relevant button shows an active state and a hint. */
  isPickingCenter: boolean
}

export function MapFilters({
  availableExpertiseTags,
  availableLookingForTags,
  selectedExpertise,
  selectedLookingFor,
  onExpertiseChange,
  onLookingForChange,
  openCallSupported = false,
  onlyOpenCall = false,
  onOnlyOpenCallChange,
  onClearFilters,
  filteredCount,
  totalCount,
  currentUserMapLocation,
  distance,
  onDistanceSourceChange,
  onDistanceRadiusChange,
  onStartPickingCenter,
  isPickingCenter,
}: MapFiltersProps) {
  // v0.11.58 — every visible string + every aria-label + every title
  // tooltip routed through the dictionary. `locale` flows into
  // `localizeRole()` so tag pills render the localized form while still
  // toggling the Hebrew canonical (see lib/constants.ts).
  const { t, locale } = useTranslation()
  const [isOpen, setIsOpen] = useState(false)

  const toggleExpertiseTag = (tag: string) => {
    if (selectedExpertise.includes(tag)) {
      onExpertiseChange(selectedExpertise.filter((t) => t !== tag))
    } else {
      onExpertiseChange([...selectedExpertise, tag])
    }
  }

  const toggleLookingForTag = (tag: string) => {
    if (selectedLookingFor.includes(tag)) {
      onLookingForChange(selectedLookingFor.filter((t) => t !== tag))
    } else {
      onLookingForChange([...selectedLookingFor, tag])
    }
  }

  const distanceActive = distance.source !== 'none' && distance.center !== null
  const hasActiveFilters =
    selectedExpertise.length > 0 || selectedLookingFor.length > 0 || distanceActive || onlyOpenCall

  const activeFilterCount =
    selectedExpertise.length + selectedLookingFor.length + (distanceActive ? 1 : 0) + (onlyOpenCall ? 1 : 0)

  return (
    // Position note (0.11.40): The filter pill used to live at top-4 left-4
    // and overlapped Leaflet's default zoom controls (which also sit in
    // the top-left corner). Pushed down to top-20 so the pill sits BELOW
    // the +/- buttons in the same column — every other corner is already
    // occupied (search top-right, legend bottom-left, self-controls
    // bottom-right), so stacking below the zoom buttons is the lowest-
    // friction fix that keeps all overlays addressable.
    // v0.11.90 — while open, the panel must sit ABOVE the bottom-right
    // stack (legend + "my location" buttons, also z-[1000] but later in
    // the DOM, so it painted over the panel on phones — operator
    // screenshot). Closed, it stays at the shared overlay level.
    <div className={`absolute top-20 left-4 max-w-sm ${isOpen ? 'z-[1020]' : 'z-[1000]'}`} data-testid="map-filters">
      {/* Filter toggle button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`glass px-4 py-2.5 rounded-xl font-semibold text-sm flex items-center gap-2 transition-all ${
          hasActiveFilters ? 'border-cyan/40 bg-cyan-dim' : ''
        }`}
      >
        <Filter className="w-4 h-4" />
        <span>{t('map.filters_title')}</span>
        {activeFilterCount > 0 && (
          <span className="bg-cyan text-black px-2 py-0.5 rounded-full text-xs font-bold">
            {activeFilterCount}
          </span>
        )}
      </button>

      {/* Filter panel */}
      {isOpen && (
        <div className="glass-lg mt-2 p-4 rounded-2xl space-y-4 max-h-[70vh] overflow-y-auto w-[min(22rem,calc(100vw-2rem))]">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <div>
              <h3 className="font-bold text-white">{t('map.filters_title')}</h3>
              <p className="text-xs text-white/50 mt-0.5">
                {t('map.filters_subtitle')
                  .replace('{filtered}', String(filteredCount))
                  .replace('{total}', String(totalCount))}
              </p>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              className="w-8 h-8 rounded-lg glass flex items-center justify-center hover:bg-white/10 transition-colors"
              aria-label={t('map.filters_close')}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* v0.11.119 — creators with an open call on one of their songs */}
          {openCallSupported && (
            <button
              type="button"
              aria-pressed={onlyOpenCall}
              onClick={() => onOnlyOpenCallChange?.(!onlyOpenCall)}
              className={`w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium border transition-all text-start ${
                onlyOpenCall
                  ? 'bg-amber-300/15 border-amber-300/50 text-amber-100'
                  : 'bg-white/5 border-white/10 text-white/70 hover:border-white/30 hover:text-white'
              }`}
            >
              <Megaphone className="w-3.5 h-3.5 flex-none" aria-hidden="true" />
              {t('map.filters_open_call')}
            </button>
          )}

          {/* Expertise tags */}
          <div>
            <label className="section-label mb-2 block">{t('map.filters_expertise_section_full')}</label>
            <div className="flex flex-wrap gap-2">
              {availableExpertiseTags.length === 0 ? (
                <p className="text-xs text-white/55">{t('map.filters_no_tags')}</p>
              ) : (
                availableExpertiseTags.map((tag) => (
                  <button
                    key={tag}
                    onClick={() => toggleExpertiseTag(tag)}
                    className={`badge transition-all ${
                      selectedExpertise.includes(tag)
                        ? 'bg-cyan-dim border-cyan/30 text-cyan'
                        : 'bg-white/5 border-white/10 text-white/60 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {/* DISPLAY localized, TOGGLE the Hebrew canonical. */}
                    {localizeRole(tag, locale)}
                  </button>
                ))
              )}
            </div>
          </div>

          {/* "Looking for" tags */}
          <div>
            <label className="section-label mb-2 block">{t('map.filters_looking_for_section')}</label>
            <div className="flex flex-wrap gap-2">
              {availableLookingForTags.length === 0 ? (
                <p className="text-xs text-white/55">{t('map.filters_no_tags')}</p>
              ) : (
                availableLookingForTags.map((tag) => (
                  <button
                    key={tag}
                    onClick={() => toggleLookingForTag(tag)}
                    className={`badge transition-all ${
                      selectedLookingFor.includes(tag)
                        ? 'bg-violet-dim border-violet/30 text-violet'
                        : 'bg-white/5 border-white/10 text-white/60 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {localizeRole(tag, locale)}
                  </button>
                ))
              )}
            </div>
          </div>

          {/* ─── Distance filter (0.11.40) ─── */}
          <div className="border-t border-white/10 pt-4">
            <label className="section-label mb-2 block flex items-center gap-1.5">
              <Crosshair className="w-3.5 h-3.5 text-cyan-300" />
              {t('map.filters_distance_section_full')}
            </label>
            <p className="text-[11px] text-white/60 leading-relaxed mb-3">
              {t('map.filters_distance_help')}
            </p>

            {/* Source selector — radio-like buttons */}
            <div className="space-y-1.5">
              {/* None */}
              <button
                onClick={() => onDistanceSourceChange('none')}
                className={`w-full text-start rounded-xl px-3 py-2 text-xs border transition-colors ${
                  distance.source === 'none'
                    ? 'bg-white/10 border-white/20 text-white'
                    : 'bg-white/[0.03] border-white/5 text-white/60 hover:bg-white/[0.06] hover:text-white'
                }`}
              >
                {t('map.filters_distance_off')}
              </button>

              {/* From my profile location */}
              <button
                onClick={() => {
                  if (currentUserMapLocation) onDistanceSourceChange('profile')
                }}
                disabled={!currentUserMapLocation}
                title={
                  currentUserMapLocation
                    ? t('map.filters_distance_profile_title_ok')
                    : t('map.filters_distance_profile_title_no')
                }
                className={`w-full text-start rounded-xl px-3 py-2 text-xs border transition-colors flex items-center gap-2 ${
                  distance.source === 'profile'
                    ? 'bg-cyan-400/10 border-cyan-400/40 text-cyan-200'
                    : !currentUserMapLocation
                    ? 'bg-white/[0.02] border-white/5 text-white/55 cursor-not-allowed'
                    : 'bg-white/[0.03] border-white/5 text-white/60 hover:bg-white/[0.06] hover:text-white'
                }`}
              >
                <MapPin className="w-3.5 h-3.5 flex-shrink-0" />
                <span className="flex-1">
                  {t('map.filters_distance_profile_btn')}
                  {!currentUserMapLocation && (
                    <span className="block text-[10px] text-white/55 mt-0.5">
                      {t('map.filters_distance_profile_hint_no')}
                    </span>
                  )}
                  {currentUserMapLocation?.label && distance.source === 'profile' && (
                    <span className="block text-[10px] text-cyan-300/70 mt-0.5 truncate">
                      {currentUserMapLocation.label}
                    </span>
                  )}
                </span>
              </button>

              {/* From a point I'll pick on the map */}
              <button
                onClick={() => {
                  // Switching to 'picked' enters pick mode immediately
                  // (and clears any previous picked center so the user
                  // doesn't see a stale circle while picking again).
                  if (distance.source !== 'picked') onDistanceSourceChange('picked')
                  onStartPickingCenter()
                }}
                className={`w-full text-start rounded-xl px-3 py-2 text-xs border transition-colors flex items-center gap-2 ${
                  distance.source === 'picked'
                    ? isPickingCenter
                      ? 'bg-violet-400/15 border-violet-400/60 text-violet-200 animate-pulse'
                      : 'bg-violet-400/10 border-violet-400/40 text-violet-200'
                    : 'bg-white/[0.03] border-white/5 text-white/60 hover:bg-white/[0.06] hover:text-white'
                }`}
              >
                <Crosshair className="w-3.5 h-3.5 flex-shrink-0" />
                <span className="flex-1">
                  {distance.source === 'picked' && distance.center
                    ? isPickingCenter
                      ? t('map.filters_distance_picked_picking')
                      : t('map.filters_distance_picked_chosen')
                    : isPickingCenter
                    ? t('map.filters_distance_picked_prompt')
                    : t('map.filters_distance_picked_idle')}
                </span>
              </button>
            </div>

            {/* Radius slider — visible only when a source is selected */}
            {distance.source !== 'none' && (
              <div className="mt-4 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-white/60">{t('map.filters_distance_radius_label')}</span>
                  <span className="text-cyan-300 font-semibold tabular-nums">
                    {t('map.filters_distance_radius_value').replace('{km}', String(distance.radiusKm))}
                  </span>
                </div>
                <input
                  type="range"
                  min={DISTANCE_RADIUS_MIN_KM}
                  max={DISTANCE_RADIUS_MAX_KM}
                  step={1}
                  value={distance.radiusKm}
                  onChange={(e) => onDistanceRadiusChange(Number(e.target.value))}
                  className="w-full accent-cyan-400 cursor-pointer"
                  aria-label={t('map.filters_distance_radius_aria')}
                />
                <div className="flex justify-between text-[10px] text-white/55">
                  <span>{DISTANCE_RADIUS_MIN_KM} {t('map.filters_distance_km_unit')}</span>
                  <span>{DISTANCE_RADIUS_MAX_KM} {t('map.filters_distance_km_unit')}</span>
                </div>

                {/* Helpful state lines */}
                {distance.source === 'picked' && !distance.center && (
                  <p className="text-[11px] text-violet-300/80 leading-relaxed">
                    {t('map.filters_distance_picked_empty')}
                  </p>
                )}
                {distance.source === 'profile' && !distance.center && (
                  <p className="text-[11px] text-amber-300/80 leading-relaxed">
                    {t('map.filters_distance_profile_empty')}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Clear button */}
          {hasActiveFilters && (
            <button
              onClick={onClearFilters}
              className="w-full btn-ghost text-sm py-2 flex items-center justify-center gap-2"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{t('map.filters_clear_all')}</span>
            </button>
          )}
        </div>
      )}
    </div>
  )
}
