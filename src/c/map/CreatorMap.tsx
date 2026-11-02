'use client'

/**
 * CreatorMap — the public networking map.
 *
 * v0.11.79 refactor: this component was 1,656 lines pre-split.
 * The implementation has been decomposed across the following
 * siblings (all in `src/c/map/`):
 *
 *   • markerStyles.ts       — pure helpers + constants
 *                             (categoryOf, escapeHtml, safeUrlForCss,
 *                             buildMarkerHtml, buildSelfMarkerHtml,
 *                             buildClusterHtml, buildPopupHtml, plus
 *                             all CATEGORY_* maps).
 *   • useLeafletMap.ts      — Leaflet + markercluster init + map
 *                             click/mousemove handlers + cleanup.
 *   • useCreatorMarkers.ts  — marker-rebuild effect + focusCreator
 *                             imperative action + fitBounds budget.
 *   • useDistanceFilter.ts  — distance state + pick-mode flag +
 *                             radius/source/center handlers +
 *                             the overlay (circle + crosshair) effect.
 *   • CreatorMapLegend.tsx  — the legend (under the map since v0.11.122).
 *   • CreatorList.tsx       — right-side scrollable creator list +
 *                             per-row team button.
 *
 * What stays here:
 *   • the React state owned by the page shell (selected creator,
 *     hover point, set-location modal open state, team-menu state,
 *     remove-self-from-map loading flag);
 *   • the `filteredCreators` useMemo (tag + distance filtering);
 *   • the tag-set derivation (`allExpertiseTags` / `allLookingForTags`);
 *   • wiring the hooks together;
 *   • the JSX layout — toolbar, map div, filters/search, overlays,
 *     legend, list, help section, and the modal/menu portals;
 *   • the `removeFromMap()` server action call (RPC).
 *
 * Behavioural promise: the v0.11.79 split is purely structural.
 * Every flag, every effect dep, every callback signature, every
 * DOM attribute is preserved exactly. Hebrew RTL + English LTR
 * both work, the v0.11.42 fitBounds budget still holds, the
 * v0.11.74 security perimeter (escapeHtml + safeUrlForCss) is
 * unchanged. The 45 v0.11.78 tests must still pass; new
 * marker-styles tests are additive.
 *
 * History prior to v0.11.79 (kept for context):
 *
 *   0.11.31 — markers clustered via leaflet.markercluster; per-
 *             category SHAPE + color (not just color); legend
 *             reflects shape language; guest CTA carries
 *             reason=contact for the AuthModal banner.
 *
 *   0.11.57+ — popup + self-marker labels routed through the
 *              i18n dictionary; `dir`/`locale` threaded so the
 *              popup mirrors the active language.
 *
 *   0.11.74  — security hardening (escapeHtml ' coverage,
 *              safeUrlForCss allow-list, dangerouslySetInnerHTML
 *              removed elsewhere) + map_lat/map_lng moved off
 *              `profiles` onto `profile_private`; remove-from-map
 *              now goes through the `update_my_map_location` RPC.
 *
 *   0.11.75  — locale-aware popup hrefs (the three internal links
 *              now use the localePath() prefix).
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { MapCreator } from '@/t/database'
import { MapFilters } from './MapFilters'
import { MapDetailFilters } from './MapDetailFilters'
import { useMapDetailFilter } from './useMapDetailFilter'
import { useAreaFilter } from './useAreaFilter'
import { useAuthorityOverlay } from './useAuthorityOverlay'
import { MapAreaFilter } from './MapAreaFilter'
import { MapSearch } from './MapSearch'
import { SetLocationModal } from './SetLocationModal'
import { AddToTeamMenu } from './AddToTeamMenu'
import type { MapTeamHandlers } from './MapPageClient'
import { ResultsAnnouncer } from '@/c/ui/ResultsAnnouncer'
import { createClient } from '@/lib/sb/client'
import { useTranslation } from '@/i18n/I18nProvider'

import { useLeafletMap } from './useLeafletMap'
import { useCreatorMarkers } from './useCreatorMarkers'
import { useDistanceFilter } from './useDistanceFilter'
import { CreatorList } from './CreatorList'
import { collectTags, filterCreators, usedCategoriesOf } from './filterCreators'
import { useTeamMenu } from './useTeamMenu'
import { MapModeHints } from './MapModeHints'
import { MapSelfControls } from './MapSelfControls'
import { CreatorMapLegend } from './CreatorMapLegend'
import { MapHelp } from './MapHelp'

interface CreatorMapProps {
  creators: MapCreator[]
  currentUserId?: string | null
  isAuthenticated?: boolean
  // The current signed-in user's own map location (if they've placed a
  // pin on the map). Passed through to MapFilters so the "סינון לפי
  // מרחק → מהמיקום שלי בפרופיל" option is only enabled when there's
  // actually a saved location to use as the reference point.
  currentUserMapLocation?: { lat: number; lng: number; label: string | null } | null
  /**
   * Team mutation handlers + the user's current teams. NULL for guests
   * (no teams feature). When provided, each creator row in the right-side
   * list gets a "+ לצוות" button that opens an <AddToTeamMenu />.
   * The handlers themselves originate in <MapPageClient />.
   */
  teamHandlers?: MapTeamHandlers | null
  /** v0.11.119 — m025 has run: offer "only creators with an open call". */
  openCallSupported?: boolean
  /** v0.11.128 — m028 has run: offer the details / services filter. */
  detailsSupported?: boolean
}

export function CreatorMap({ creators, currentUserId, isAuthenticated, currentUserMapLocation, teamHandlers, openCallSupported = false, detailsSupported = false }: CreatorMapProps) {
  // ── i18n bootstrap (v0.11.57) ───────────────────────────────────────
  // `dir` flows into the popup HTML builder so the popup mirrors the
  // page direction; `popupLabels` are the popup's strings. Memoised on
  // `t` (stable per locale) so the marker-rebuild effect doesn't churn.
  const { t, dir, locale } = useTranslation()
  const popupLabels = useMemo(
    () => ({
      expertise: t('map.popup_expertise'),
      lookingFor: t('map.popup_looking_for'),
      profile: t('map.popup_profile'),
      sendMessage: t('map.popup_send_message'),
      signInToContact: t('map.popup_sign_in_to_contact'),
      signInToContactTooltip: t('map.popup_sign_in_to_contact_tooltip'),
      openCall: t('map.popup_open_call'),
    }),
    [t],
  )

  const [selectedExpertise, setSelectedExpertise] = useState<string[]>([])
  const [selectedLookingFor, setSelectedLookingFor] = useState<string[]>([])
  const [onlyOpenCall, setOnlyOpenCall] = useState(false)
  // v0.11.128 — details / services, added beside the filters above (useMapDetailFilter.ts).
  const detailFilter = useMapDetailFilter(selectedExpertise)
  const areaFilter = useAreaFilter(creators) // v0.11.129 — city / local authority (M-1)
  // v0.11.122 (§0.11.122-B) — while the filters are open the map shows no
  // other overlay (search, legend, my-pin buttons), so nothing covers them.
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [selectedCreatorId, setSelectedCreatorId] = useState<string | null>(null)
  const [hoverPoint, setHoverPoint] = useState<{ x: number; y: number } | null>(null)
  const [removing, setRemoving] = useState(false)

  // Per-row "+ לצוות" menu (0.11.41) — useTeamMenu (v0.11.98).
  const {
    teamMenuFor,
    handleOpenTeamMenu,
    handleCloseTeamMenu,
    handleAddToTeam,
    handleRemoveFromTeam,
    handleCreateTeamAndAdd,
  } = useTeamMenu(teamHandlers)

  const [isSetLocationModalOpen, setIsSetLocationModalOpen] = useState(false)
  const [pendingLocation, setPendingLocation] = useState<{ lat: number; lng: number } | null>(null)

  const canPlace = !!(isAuthenticated && currentUserId)
  const isOnMap = !!currentUserId && creators.some((c) => c.id === currentUserId)

  // ─── Hook wiring ──────────────────────────────────────────────────
  // Order: useLeafletMap (creates the map refs) → useDistanceFilter
  // (needs those refs for its overlay effect, which gates on
  // `mapReady`) → useCreatorMarkers.
  //
  // The one loop: the map's click handler must know whether distance
  // pick mode is on, and apply a picked center — both owned by
  // useDistanceFilter, which is called after. Broken with two refs
  // created here: `isPickingDistanceCenterRefStandalone` (synced from
  // the distance hook below) and `applyPickedCenterRef` (installed
  // below). Refs are stable, so passing them early is safe.

  // requestRefitRef is set when the markers hook should re-frame the
  // viewport on its next run (clear filters; new `creators` prop). The
  // markers hook consumes + resets it.
  const requestRefitRef = useRef(false)

  const isPickingDistanceCenterRefStandalone = useRef(false)
  const applyPickedCenterRef = useRef<((lat: number, lng: number) => void) | null>(null)
  const onPickDistanceCenter = useCallback((lat: number, lng: number) => {
    applyPickedCenterRef.current?.(lat, lng)
  }, [])

  // Drop-my-pin handler — opens the SetLocationModal.
  const onDropMyPin = useCallback((lat: number, lng: number) => {
    setPendingLocation({ lat, lng })
    setIsSetLocationModalOpen(true)
  }, [])

  // ─── 1. Initialise Leaflet (creates the map refs) ────────────────
  const {
    mapRef,
    mapInstanceRef,
    clusterGroupRef,
    markersByIdRef,
    selfMarkerRef,
    distanceCircleRef,
    distanceCenterMarkerRef,
    mapReady,
  } = useLeafletMap({
    canPlace,
    isPickingDistanceCenterRef: isPickingDistanceCenterRefStandalone,
    onPickDistanceCenter,
    onDropMyPin,
    onHover: setHoverPoint,
    locale,
  })

  // ─── 2. Distance filter (needs the map refs for the overlay) ─────
  const {
    distance,
    isPickingDistanceCenter,
    setIsPickingDistanceCenter,
    isPickingDistanceCenterRef,
    resetDistance,
    applyPickedCenter,
    handleDistanceSourceChange,
    handleDistanceRadiusChange,
    handleStartPickingCenter,
  } = useDistanceFilter({
    mapReady,
    mapInstanceRef,
    distanceCircleRef,
    distanceCenterMarkerRef,
    currentUserMapLocation: currentUserMapLocation ?? null,
  })

  // Bridge the pick-mode flag and the picked-center handler into the
  // refs the map's click handler reads.
  useEffect(() => {
    isPickingDistanceCenterRefStandalone.current = isPickingDistanceCenterRef.current
  })
  useEffect(() => {
    isPickingDistanceCenterRefStandalone.current = isPickingDistanceCenter
  }, [isPickingDistanceCenter, isPickingDistanceCenterRef])
  // v0.11.122 — picking a point closes the filters (the map must be free
  // to click, also on a phone) and brings them back once it's picked.
  useEffect(() => {
    applyPickedCenterRef.current = (lat: number, lng: number) => {
      applyPickedCenter(lat, lng)
      setFiltersOpen(true)
    }
  }, [applyPickedCenter])
  const startPickingCenter = useCallback(() => {
    setFiltersOpen(false)
    handleStartPickingCenter()
  }, [handleStartPickingCenter])

  // ─── 3. Filtered creators (tag + distance) ───────────────────────
  const { allExpertiseTags, allLookingForTags } = useMemo(() => collectTags(creators), [creators])
  const filteredCreators = useMemo(
    () => areaFilter.apply(detailFilter.apply(filterCreators(creators, selectedExpertise, selectedLookingFor, distance, onlyOpenCall))),
    [creators, selectedExpertise, selectedLookingFor, distance, onlyOpenCall, detailFilter.apply, areaFilter.apply],
  )

  useAuthorityOverlay({ mapReady, mapInstanceRef, shapes: areaFilter.shapes, selected: areaFilter.selected })

  // ─── 4. Markers + focusCreator ───────────────────────────────────
  const { focusCreator: focusCreatorRaw } = useCreatorMarkers({
    mapReady,
    mapInstanceRef,
    clusterGroupRef,
    markersByIdRef,
    selfMarkerRef,
    filteredCreators,
    isAuthenticated: !!isAuthenticated,
    currentUserId,
    dir,
    popupLabels,
    locale,
    selfMarkerLabel: t('map.self_marker_label'),
    onMarkerClick: setSelectedCreatorId,
    requestRefitRef,
  })

  const focusCreator = useCallback(
    (creator: MapCreator) => {
      setSelectedCreatorId(creator.id)
      focusCreatorRaw(creator)
    },
    [focusCreatorRaw],
  )

  // 0.11.42 — When the underlying `creators` prop changes (a fresh server
  // render landed — e.g. the user came back to /map after adding their own
  // pin), allow exactly ONE re-fit on the next markers rebuild. Filter
  // changes keep the viewport stable; a new dataset may not.
  useEffect(() => {
    requestRefitRef.current = true
  }, [creators])

  // ─── Search / clear / remove-self handlers ────────────────────────
  const handleLocationSelect = useCallback(
    (lat: number, lng: number, bounds?: [number, number, number, number]) => {
      const map = mapInstanceRef.current
      if (!map) return
      ;(async () => {
        const Lmod = await import('leaflet')
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const L = ((Lmod as any).default ?? Lmod) as typeof import('leaflet')
        if (bounds) {
          const leafletBounds = L.latLngBounds([bounds[0], bounds[2]], [bounds[1], bounds[3]])
          map.fitBounds(leafletBounds, { padding: [50, 50] })
        } else {
          // No bbox returned — neighborhood-level fallback. Was 13 (town
          // overview); 14 places the user inside the area they searched for
          // without being so wide they lose the point they just picked.
          map.setView([lat, lng], 14)
        }
      })()
    },
    [mapInstanceRef],
  )

  const handleClearFilters = useCallback(() => {
    setSelectedExpertise([])
    setSelectedLookingFor([])
    setOnlyOpenCall(false)
    detailFilter.clear()
    areaFilter.clear()
    // 0.11.40 — "clear all filters" also resets the distance filter, so the
    // user gets a single button that turns off every active narrowing.
    resetDistance()
    // 0.11.42 — request a one-shot re-fit on the next markers-effect run,
    // in the same tick the markers rebuild (no flicker).
    requestRefitRef.current = true
  }, [resetDistance, detailFilter.clear, areaFilter.clear])

  const handleLocationSaved = () => window.location.reload()

  async function removeFromMap() {
    if (!currentUserId) return
    if (!confirm(t('map.confirm_remove_self'))) return
    setRemoving(true)
    const supabase = createClient()
    // v0.11.74 — atomic two-table update via RPC: map_lat/map_lng/
    // map_location_label live on `profile_private`; the RPC sets
    // show_on_map=false AND clears the coords in one function so the
    // two tables can never diverge.
    await supabase.rpc('update_my_map_location', {
      p_show_on_map: false,
      p_map_lat: null,
      p_map_lng: null,
      p_map_location_label: null,
    } as never)
    window.location.reload()
  }

  const usedCategories = useMemo(() => usedCategoriesOf(filteredCreators), [filteredCreators])

  // ─── Render ───────────────────────────────────────────────────────
  return (
    <div className="space-y-4">
      {/* Polite live-region (v0.11.60): the visible count after a
          debounce, so one radius-slider drag is one announcement;
          silent on first mount. */}
      <ResultsAnnouncer
        count={filteredCreators.length}
        messageKey="a11y.results.map_creators_count"
        zeroMessageKey="a11y.results.map_creators_count_zero"
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Map column */}
        <div className="lg:col-span-2 space-y-2">
        <div className="relative">
          {/* Cursor state (0.11.40): crosshair while ANY clickable mode
              is active — "drop my pin" (auth user) OR the distance "pick
              reference point" mode (any user).
              v0.11.98 (§0.11.98-A) — the changing class lives on this
              wrapper, NOT on the Leaflet container: React rewrites a
              node's whole `className` when it changes, which wiped the
              classes Leaflet and the basemap code add to the container
              (`leaflet-container`, `basemap-invert`, …) — the base map
              vanished as soon as a guest started picking a point. */}
          <div className={isPickingDistanceCenter || canPlace ? '[&_.leaflet-grab]:cursor-crosshair' : undefined}>
            <div
              ref={mapRef}
              className="w-full rounded-2xl overflow-hidden"
              style={{ height: '70vh', minHeight: 460 }}
            />
          </div>

          <MapModeHints
            hoverPoint={hoverPoint}
            isPickingDistanceCenter={isPickingDistanceCenter}
            canPlace={canPlace}
            onCancelPicking={() => setIsPickingDistanceCenter(false)}
          />

          <MapFilters
            availableExpertiseTags={allExpertiseTags}
            availableLookingForTags={allLookingForTags}
            selectedExpertise={selectedExpertise}
            selectedLookingFor={selectedLookingFor}
            onExpertiseChange={setSelectedExpertise}
            onLookingForChange={setSelectedLookingFor}
            openCallSupported={openCallSupported}
            onlyOpenCall={onlyOpenCall}
            onOnlyOpenCallChange={setOnlyOpenCall}
            detailSlot={detailsSupported ? <MapDetailFilters role={detailFilter.role} params={detailFilter.params} update={detailFilter.update} /> : null}
            detailActiveCount={detailFilter.activeCount}
            areaSlot={<MapAreaFilter shapes={areaFilter.shapes} counts={areaFilter.counts} selected={areaFilter.selected} onSelect={areaFilter.setSelected} />}
            areaActiveCount={areaFilter.activeCount}
            onClearFilters={handleClearFilters}
            filteredCount={filteredCreators.length}
            totalCount={creators.length}
            currentUserMapLocation={currentUserMapLocation ?? null}
            distance={distance}
            onDistanceSourceChange={handleDistanceSourceChange}
            onDistanceRadiusChange={handleDistanceRadiusChange}
            onStartPickingCenter={startPickingCenter}
            isPickingCenter={isPickingDistanceCenter}
            isOpen={filtersOpen}
            onOpenChange={setFiltersOpen}
          />

          {!filtersOpen && <MapSearch onLocationSelect={handleLocationSelect} />}

          {!filtersOpen && !isPickingDistanceCenter && <MapSelfControls
            canPlace={canPlace}
            isOnMap={isOnMap}
            removing={removing}
            onPlaceWithKeyboard={() => {
              // v0.11.53 — keyboard mode: no pre-supplied coordinates.
              setPendingLocation({ lat: NaN, lng: NaN })
              setIsSetLocationModalOpen(true)
            }}
            onRemoveFromMap={removeFromMap}
          />}
        </div>

          {/* v0.11.122 — the legend sits under the map, outside it: always
              visible (also while filtering) and never on top of anything. */}
          <CreatorMapLegend usedCategories={usedCategories} isOnMap={isOnMap} />
        </div>

        {/* Creator list column */}
        <CreatorList
          filteredCreators={filteredCreators}
          totalCreators={creators.length}
          selectedCreatorId={selectedCreatorId}
          currentUserId={currentUserId}
          isAuthenticated={!!isAuthenticated}
          teamHandlers={teamHandlers}
          selectedExpertise={selectedExpertise}
          selectedLookingFor={selectedLookingFor}
          onFocusCreator={focusCreator}
          onClearFilters={handleClearFilters}
          onOpenTeamMenu={handleOpenTeamMenu}
          openTeamMenuCreatorId={teamMenuFor?.creator.id ?? null}
        />
      </div>

      <MapHelp canPlace={canPlace} />

      {/* Set Location Modal */}
      {pendingLocation && (
        <SetLocationModal
          isOpen={isSetLocationModalOpen}
          onClose={() => {
            setIsSetLocationModalOpen(false)
            setPendingLocation(null)
          }}
          lat={pendingLocation.lat}
          lng={pendingLocation.lng}
          userId={currentUserId!}
          onSuccess={handleLocationSaved}
        />
      )}

      {/*
        Add-to-team menu (0.11.41) — rendered at the page level (not
        nested inside the list row) so it can use position:fixed
        coordinates without being clipped by the right-column's
        overflow-y-auto scroller.
      */}
      {teamMenuFor && teamHandlers && (
        <AddToTeamMenu
          creatorId={teamMenuFor.creator.id}
          creatorName={teamMenuFor.creator.display_name || teamMenuFor.creator.username}
          teams={teamHandlers.teams}
          anchorRect={teamMenuFor.anchorRect}
          onClose={handleCloseTeamMenu}
          onAddToTeam={handleAddToTeam}
          onRemoveFromTeam={handleRemoveFromTeam}
          onCreateTeamAndAdd={handleCreateTeamAndAdd}
        />
      )}

    </div>
  )
}
