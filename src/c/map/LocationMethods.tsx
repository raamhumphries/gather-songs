'use client'

import { Search, Locate, Sliders, Loader2 } from 'lucide-react'
import { IL_LAT_MIN, IL_LAT_MAX, IL_LNG_MIN, IL_LNG_MAX } from './setLocationGeo'
import type { useSetLocation } from './useSetLocation'

/**
 * src/c/map/LocationMethods.tsx  (v0.11.103 — C-11)
 *
 * The three ways to pick a location in the "set my location" dialog
 * — address search, GPS, manual lat / lng — as tabs, moved verbatim
 * out of `SetLocationModal.tsx`. State and handlers come from
 * `useSetLocation`.
 */

interface LocationMethodsProps {
  baseId: string
  id: { search: string; searchHelp: string; searchError: string; gpsError: string; manualLat: string; manualLng: string; manualHelp: string; manualErrorMsg: string }
  loc: ReturnType<typeof useSetLocation>
}

export function LocationMethods({ baseId, id, loc }: LocationMethodsProps) {
  const {
    t, activeMethod, setActiveMethod,
    searchQuery, setSearchQuery, searchError, isSearching, handleSearch,
    gpsError, isFindingGps, handleGps,
    manualLat, setManualLat, manualLng, setManualLng, manualError, handleManualApply,
  } = loc
  return (
    <>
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
    </>
  )
}
