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
 *   • CreatorMapLegend.tsx  — bottom-right legend overlay.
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
import { MapSearch } from './MapSearch'
import { SetLocationModal } from './SetLocationModal'
import { AddToTeamMenu } from './AddToTeamMenu'
import type { MapTeamHandlers } from './MapPageClient'
import { ResultsAnnouncer } from '@/c/ui/ResultsAnnouncer'
import { createClient } from '@/lib/sb/client'
import { haversineDistanceKm } from '@/lib/geo'
import { useTranslation } from '@/i18n/I18nProvider'
import { MapPin, MessageCircle, MousePointerClick, Trash2, Crosshair } from 'lucide-react'

import { categoryOf, type MarkerCategory } from './markerStyles'
import { useLeafletMap } from './useLeafletMap'
import { useCreatorMarkers } from './useCreatorMarkers'
import { useDistanceFilter } from './useDistanceFilter'
import { CreatorMapLegend } from './CreatorMapLegend'
import { CreatorList } from './CreatorList'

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
}

export function CreatorMap({ creators, currentUserId, isAuthenticated, currentUserMapLocation, teamHandlers }: CreatorMapProps) {
  // ── i18n bootstrap (v0.11.57) ───────────────────────────────────────
  // `dir` flows into the popup HTML builder so the popup container
  // mirrors the page direction (was hardcoded `direction:rtl`). The
  // `popupLabels` bag carries the five popup strings that used to be Hebrew
  // literals inside the template — now sourced from the dictionary so
  // they flip automatically when the user switches language.
  //
  // Memoised on `dir` + `t` (both stable per locale — `t` is a
  // useCallback inside I18nProvider) so the marker-rebuild effect's
  // dependency list doesn't churn on every render.
  const { t, dir, locale } = useTranslation()
  const popupLabels = useMemo(
    () => ({
      expertise: t('map.popup_expertise'),
      lookingFor: t('map.popup_looking_for'),
      profile: t('map.popup_profile'),
      sendMessage: t('map.popup_send_message'),
      signInToContact: t('map.popup_sign_in_to_contact'),
      signInToContactTooltip: t('map.popup_sign_in_to_contact_tooltip'),
    }),
    [t],
  )

  const [selectedExpertise, setSelectedExpertise] = useState<string[]>([])
  const [selectedLookingFor, setSelectedLookingFor] = useState<string[]>([])
  const [selectedCreatorId, setSelectedCreatorId] = useState<string | null>(null)
  const [hoverPoint, setHoverPoint] = useState<{ x: number; y: number } | null>(null)
  const [removing, setRemoving] = useState(false)

  // Per-row "+ לצוות" menu state (0.11.41). `teamMenuFor` holds the
  // creator the menu was opened for AND the anchor's bounding rect so
  // <AddToTeamMenu /> can position itself. NULL = menu closed.
  const [teamMenuFor, setTeamMenuFor] = useState<{
    creator: MapCreator
    anchorRect: DOMRect
  } | null>(null)
  const handleCloseTeamMenu = useCallback(() => setTeamMenuFor(null), [])
  // Bound handlers — AddToTeamMenu expects (teamId, creatorId) signatures,
  // and we want to no-op cleanly if the menu somehow opens for a guest.
  const handleAddToTeam = useCallback(
    async (teamId: string, creatorId: string) => {
      if (!teamHandlers) return
      await teamHandlers.addCreatorToTeam(teamId, creatorId)
    },
    [teamHandlers],
  )
  const handleRemoveFromTeam = useCallback(
    async (teamId: string, creatorId: string) => {
      if (!teamHandlers) return
      await teamHandlers.removeCreatorFromTeam(teamId, creatorId)
    },
    [teamHandlers],
  )
  const handleCreateTeamAndAdd = useCallback(
    async (teamName: string, creatorId: string) => {
      if (!teamHandlers) return
      await teamHandlers.createTeamAndAddCreator(teamName, creatorId)
    },
    [teamHandlers],
  )
  const handleOpenTeamMenu = useCallback((creator: MapCreator, anchorRect: DOMRect) => {
    setTeamMenuFor({ creator, anchorRect })
  }, [])

  const [isSetLocationModalOpen, setIsSetLocationModalOpen] = useState(false)
  const [pendingLocation, setPendingLocation] = useState<{ lat: number; lng: number } | null>(null)

  const canPlace = !!(isAuthenticated && currentUserId)
  const isOnMap = !!currentUserId && creators.some((c) => c.id === currentUserId)

  // ─── Distance filter (state + overlay) ────────────────────────────
  // The hook needs refs that the map-init hook owns, so we plumb them
  // through after useLeafletMap runs (see below). However, the
  // distance-filter pick-mode ref is OWNED by this hook and is what
  // useLeafletMap reads inside its click handler. We initialise the
  // hook with placeholder refs first and pass the real ones through
  // immediately — that works because the overlay effect gates on
  // `mapReady`, which is false until the init hook finishes.
  //
  // To keep the order linear, useDistanceFilter is called BEFORE
  // useLeafletMap below; the distance hook only needs the
  // `isPickingDistanceCenterRef` for the click handler, and the
  // overlay-effect refs are read inside an effect (lazy). Concretely,
  // useDistanceFilter returns its own refs; useLeafletMap returns
  // the map refs; we connect them in the input bag passed to
  // useDistanceFilter via state-after-first-render.
  //
  // Easier in practice: call useLeafletMap FIRST with a placeholder
  // ref, then create useDistanceFilter using the real refs from
  // useLeafletMap. JavaScript is single-threaded so the hook order
  // is fine even though they appear to depend on each other.

  // ─── Refs that distance/markers/leaflet hooks share ──────────────
  // The init hook populates these; the markers + distance-overlay hooks
  // read them. By creating them in this scope and passing them down,
  // we keep ownership clear and the lifecycle simple.
  //
  // We DO have one circular reference: useLeafletMap's click handler
  // needs to read `isPickingDistanceCenterRef`, which is owned by
  // useDistanceFilter. The clean way to break the loop is to keep
  // useDistanceFilter's pick-mode ref independent of the map (it's
  // just a flag), and pass it INTO useLeafletMap.
  //
  // Order of hook calls below:
  //   1. useDistanceFilter — creates the pick-mode ref + distance state.
  //   2. useLeafletMap — receives the pick-mode ref, returns the map refs.
  //   3. useCreatorMarkers — receives both sets of refs + filtered list.
  //
  // useDistanceFilter's OVERLAY effect needs the map refs. It accepts
  // them as input; they're empty refs on the first render but the effect
  // gates on `mapReady` (false until useLeafletMap finishes) so by the
  // time the effect actually runs, the refs are populated.
  // NOTE: refs are stable across renders — passing the same ref object
  // every time is safe and dependency arrays treat it as stable.

  // We need stable click-handler callbacks BEFORE calling useLeafletMap.
  // These reference distance state — but we can use refs to dispatch
  // into the distance hook AFTER it's set up. The cleanest pattern is
  // a circular: declare the distance handler bag inside a ref the
  // map-init hook reads, populated AFTER useDistanceFilter runs.
  //
  // Simpler: hoist the bridge into intermediate refs.
  // ──────────────────────────────────────────────────────────────────

  // requestRefitRef is bumped to true whenever we want the markers hook
  // to re-frame the viewport on its next run (clear filters; new
  // `creators` prop). Owned here because both this component
  // (effect on `creators` prop, handleClearFilters) AND the markers
  // hook (which consumes + resets it) touch it.
  const requestRefitRef = useRef(false)

  // ─── 1. Distance filter state (no map refs needed yet) ────────────
  // Map refs aren't ready on the first render, so we pass placeholders
  // and populate the OVERLAY effect inputs AFTER useLeafletMap returns.
  // Trick: we forward-reference the refs by using lazily-resolved
  // wrappers. Concretely, we declare the refs here and let
  // useLeafletMap fill them.
  //
  // The hooks below use refs that haven't been populated by
  // useLeafletMap yet — but that's fine because the effects that
  // actually USE the refs gate on `mapReady=false` initially.
  //
  // To make this work cleanly we declare the distance-filter call
  // AFTER useLeafletMap below — but useLeafletMap needs the
  // `isPickingDistanceCenterRef` from this hook. The chicken-and-egg
  // is resolved by creating the pick-mode ref OUTSIDE both hooks
  // and passing it into both.

  const isPickingDistanceCenterRefStandalone = useRef(false)

  // Set up the pick-distance-center callback that useLeafletMap's
  // click handler invokes. It needs to update the distance hook's
  // state — but the distance hook hasn't been declared yet. Use a
  // ref-forwarding pattern: the actual handler will be installed
  // after useDistanceFilter declares it.
  const applyPickedCenterRef = useRef<((lat: number, lng: number) => void) | null>(null)
  const onPickDistanceCenter = useCallback((lat: number, lng: number) => {
    applyPickedCenterRef.current?.(lat, lng)
  }, [])

  // Drop-my-pin handler — opens the SetLocationModal.
  const onDropMyPin = useCallback((lat: number, lng: number) => {
    setPendingLocation({ lat, lng })
    setIsSetLocationModalOpen(true)
  }, [])

  // ─── 2. Initialise Leaflet (creates the map refs) ────────────────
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
  })

  // ─── 3. Distance filter (needs the map refs for the overlay) ─────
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

  // Sync the standalone pick-mode ref (read by useLeafletMap's click
  // handler) with the canonical one inside useDistanceFilter. They
  // hold the same value; this just bridges them across hook boundaries.
  useEffect(() => {
    isPickingDistanceCenterRefStandalone.current = isPickingDistanceCenterRef.current
  })
  useEffect(() => {
    isPickingDistanceCenterRefStandalone.current = isPickingDistanceCenter
  }, [isPickingDistanceCenter, isPickingDistanceCenterRef])

  // Install the picked-center handler now that useDistanceFilter has
  // declared it.
  useEffect(() => {
    applyPickedCenterRef.current = applyPickedCenter
  }, [applyPickedCenter])

  // ─── 4. Filtered creators (tag + distance) ───────────────────────
  const { allExpertiseTags, allLookingForTags } = useMemo(() => {
    const expertiseSet = new Set<string>()
    const lookingForSet = new Set<string>()
    creators.forEach((creator) => {
      creator.expertise_tags?.forEach((tag) => expertiseSet.add(tag))
      creator.looking_for_tags?.forEach((tag) => lookingForSet.add(tag))
    })
    return {
      allExpertiseTags: Array.from(expertiseSet).sort(),
      allLookingForTags: Array.from(lookingForSet).sort(),
    }
  }, [creators])

  const filteredCreators = useMemo(() => {
    // Pre-compute distance filter readiness once so we don't redo the
    // ternary for every creator. The distance filter only applies when
    // a source is selected AND a center exists — without those, every
    // creator passes the distance test.
    const distanceActive =
      distance.source !== 'none' &&
      distance.center !== null &&
      Number.isFinite(distance.center.lat) &&
      Number.isFinite(distance.center.lng)

    const noTagFilters =
      selectedExpertise.length === 0 && selectedLookingFor.length === 0
    if (noTagFilters && !distanceActive) return creators

    return creators.filter((creator) => {
      const matchesExpertise =
        selectedExpertise.length === 0 ||
        selectedExpertise.some((tag) => creator.expertise_tags?.includes(tag))
      const matchesLookingFor =
        selectedLookingFor.length === 0 ||
        selectedLookingFor.some((tag) => creator.looking_for_tags?.includes(tag))
      if (!matchesExpertise || !matchesLookingFor) return false

      if (distanceActive) {
        const km = haversineDistanceKm(
          distance.center!.lat,
          distance.center!.lng,
          creator.map_lat,
          creator.map_lng,
        )
        if (!(km <= distance.radiusKm)) return false
      }
      return true
    })
  }, [creators, selectedExpertise, selectedLookingFor, distance])

  // ─── 5. Markers + focusCreator ───────────────────────────────────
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
  // pin), allow exactly ONE re-fit on the next markers rebuild. This is
  // distinct from filter-driven changes (which keep the viewport stable):
  // the upstream dataset itself genuinely changed, so the previous frame
  // may no longer be representative.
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
    // 0.11.40 — "clear all filters" also resets the distance filter, so the
    // user gets a single button that turns off every active narrowing.
    resetDistance()
    // 0.11.42 — request a one-shot re-fit on the next markers-effect run.
    // The viewport gets reframed to the full creator set in the same tick
    // the markers rebuild, so there's no flicker between filter-clear and
    // the new framed view.
    requestRefitRef.current = true
  }, [resetDistance])

  const handleLocationSaved = () => window.location.reload()

  async function removeFromMap() {
    if (!currentUserId) return
    if (!confirm(t('map.confirm_remove_self'))) return
    setRemoving(true)
    const supabase = createClient()
    // v0.11.74 — atomic two-table update via RPC. The previous
    // direct UPDATE on `profiles` is no longer possible because
    // map_lat/map_lng/map_location_label moved to `profile_private`.
    // The RPC sets show_on_map=false AND clears the coords in one
    // PL/pgSQL function so the two tables can never diverge.
    await supabase.rpc('update_my_map_location', {
      p_show_on_map: false,
      p_map_lat: null,
      p_map_lng: null,
      p_map_location_label: null,
    } as never)
    window.location.reload()
  }

  const usedCategories = useMemo(() => {
    const set = new Set<MarkerCategory>()
    filteredCreators.forEach((c) => set.add(categoryOf(c.expertise_tags || [])))
    return Array.from(set)
  }, [filteredCreators])

  // ─── Render ───────────────────────────────────────────────────────
  return (
    <div className="space-y-4">
      {/*
        Polite live-region for SR users (v0.11.60). Map filtering is
        client-side: `filteredCreators` is recomputed by useMemo
        whenever expertise / looking-for / distance state changes.
        We announce the new visible-count after a debounce so a
        single radius-slider drag (which emits many intermediate
        values) collapses into one announcement. The announcer is
        silent on first mount — see ResultsAnnouncer.tsx for details.
      */}
      <ResultsAnnouncer
        count={filteredCreators.length}
        messageKey="a11y.results.map_creators_count"
        zeroMessageKey="a11y.results.map_creators_count_zero"
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Map column */}
        <div className="lg:col-span-2 relative">
          <div
            ref={mapRef}
            // Cursor state (0.11.40): crosshair while ANY clickable mode
            // is active — that's either "drop my pin" (auth user) OR the
            // distance "pick reference point" mode (any user).
            className={`w-full rounded-2xl overflow-hidden ${
              isPickingDistanceCenter || canPlace ? '[&_.leaflet-grab]:cursor-crosshair' : ''
            }`}
            style={{ height: '70vh', minHeight: 460 }}
          />

          {/*
            Cursor hint — text depends on the active click mode (0.11.40):
              • pick-distance-center mode: "click to place reference point"
              • else, authenticated user: "click to drop your pin"
              • guest with no active mode: no hint (a click does nothing)
          */}
          {hoverPoint && (isPickingDistanceCenter || canPlace) && (
            <div
              className={`pointer-events-none absolute z-[1100] glass rounded-lg px-2.5 py-1.5 text-[11px] flex items-center gap-1.5 whitespace-nowrap ${
                isPickingDistanceCenter ? 'text-violet-200' : 'text-cyan-200'
              }`}
              style={{
                left: hoverPoint.x,
                top: hoverPoint.y,
                transform: 'translate(-110%, -130%)',
              }}
            >
              {isPickingDistanceCenter ? (
                <>
                  <Crosshair className="w-3.5 h-3.5" />
                  {t('map.pickref_hover_tip')}
                </>
              ) : (
                <>
                  <MousePointerClick className="w-3.5 h-3.5" />
                  {t('map.placeself_hover_tip')}
                </>
              )}
            </div>
          )}

          {/* Persistent pick-mode banner — surfaces the active state even
              when the cursor is OFF the map (e.g. while the user moves to
              the filter panel). Placed at bottom-center to avoid the four
              overlay corners (search top-right, filter+zoom top-left,
              legend bottom-left, self-controls bottom-right). */}
          {isPickingDistanceCenter && (
            <div className="absolute bottom-20 left-1/2 -translate-x-1/2 z-[1050] glass-lg rounded-xl px-3 py-2 flex items-center gap-2 text-[11px] text-violet-200 shadow-lg pointer-events-auto whitespace-nowrap">
              <Crosshair className="w-3.5 h-3.5" />
              <span>{t('map.pickref_banner')}</span>
              <button
                onClick={() => setIsPickingDistanceCenter(false)}
                className="rounded-md px-2 py-0.5 text-white/60 hover:text-white hover:bg-white/10 transition-colors"
                aria-label={t('map.pickref_cancel_aria')}
              >
                {t('map.pickref_cancel_btn')}
              </button>
            </div>
          )}

          <MapFilters
            availableExpertiseTags={allExpertiseTags}
            availableLookingForTags={allLookingForTags}
            selectedExpertise={selectedExpertise}
            selectedLookingFor={selectedLookingFor}
            onExpertiseChange={setSelectedExpertise}
            onLookingForChange={setSelectedLookingFor}
            onClearFilters={handleClearFilters}
            filteredCount={filteredCreators.length}
            totalCount={creators.length}
            currentUserMapLocation={currentUserMapLocation ?? null}
            distance={distance}
            onDistanceSourceChange={handleDistanceSourceChange}
            onDistanceRadiusChange={handleDistanceRadiusChange}
            onStartPickingCenter={handleStartPickingCenter}
            isPickingCenter={isPickingDistanceCenter}
          />

          <MapSearch onLocationSelect={handleLocationSelect} />

          {/*
            Right-side overlay stack (bottom-anchored, 0.11.41):
              - Legend (always shown when relevant)
              - Self-controls (auth user) OR register prompt (guest)

            Layout history: legend used to live at `bottom-4 left-4` while
            self-controls sat at `bottom-4 right-4`. The filter pill (top-left)
            and its expandable panel cover the whole left column when open
            — on shorter viewports the panel's `max-h-[70vh]` reached down
            far enough to overlap the bottom-left legend, partially hiding
            it. Moving the legend to the right-side stack eliminates that
            overlap entirely: the filter panel lives in the left column,
            the search lives in the top-right, and the legend + self
            controls share the bottom-right column. The two right-side
            stacks (search at top, this one at bottom) never overlap because
            the map is at least 460px tall.
          */}
          <div
            className="absolute bottom-4 right-4 z-[1000] flex flex-col items-end gap-2"
            style={{ maxWidth: 'min(60%, 320px)' }}
          >
            <CreatorMapLegend usedCategories={usedCategories} isOnMap={isOnMap} />

            {/* Self controls / register prompt */}
            {canPlace ? (
              <>
                <div className="glass rounded-xl px-3 py-2 text-xs text-white/65 flex items-center gap-1.5">
                  <MousePointerClick className="w-3.5 h-3.5 text-cyan-300" aria-hidden="true" />
                  {isOnMap
                    ? t('map.update_pin_tooltip')
                    : t('map.add_pin_tooltip')}
                </div>
                {/*
                  v0.11.53: keyboard-accessible alternative to "click the
                  map" — opens SetLocationModal in KEYBOARD MODE (no
                  pre-supplied coordinates), where the user can pick a
                  location via address search, GPS, or manual lat/lng.
                  Mouse users can keep using the click flow; this button
                  exists so the same task is reachable without a pointing
                  device. WCAG 2.5.7 (Dragging Movements) compliance.
                */}
                <button
                  type="button"
                  onClick={() => {
                    setPendingLocation({ lat: NaN, lng: NaN })
                    setIsSetLocationModalOpen(true)
                  }}
                  className="glass rounded-xl px-3 py-2 text-xs text-cyan-200 hover:bg-white/10 transition-colors border border-cyan-400/20 flex items-center gap-1.5"
                >
                  <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                  {isOnMap ? t('map.update_pin_keyboard_btn') : t('map.add_pin_keyboard_btn')}
                </button>
                {isOnMap && (
                  <button
                    onClick={removeFromMap}
                    disabled={removing}
                    className="glass rounded-xl px-3 py-2 text-xs text-red-300 hover:bg-red-500/10 transition-colors border border-red-500/20 flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    {removing ? t('map.removing_self') : t('map.remove_self_btn')}
                  </button>
                )}
              </>
            ) : (
              <a
                href="/?auth=register&reason=map"
                className="glass rounded-xl px-3 py-2 text-xs text-cyan-200 hover:bg-white/10 transition-colors border border-cyan-400/20"
                title={t('map.guest_join_tooltip')}
              >
                {t('map.guest_join_btn')}
              </a>
            )}
          </div>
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

      {/* How-to instructions */}
      <div className="glass rounded-2xl p-5">
        <h2 className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
          <MapPin className="w-4 h-4 text-cyan-400" />
          {t('map.help_title')}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-cyan-300 font-medium">
              <MousePointerClick className="w-4 h-4" />
              {t('map.help_section_join')}
            </div>
            <p className="text-white/55 leading-relaxed">
              {canPlace
                ? t('map.help_join_authed')
                : t('map.help_join_guest')}
            </p>
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-violet-300 font-medium">
              <Trash2 className="w-4 h-4" />
              {t('map.help_section_modify')}
            </div>
            <p className="text-white/55 leading-relaxed">
              {t('map.help_modify_body')}
            </p>
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-lime-300 font-medium">
              <MessageCircle className="w-4 h-4" />
              {t('map.help_section_find')}
            </div>
            <p className="text-white/55 leading-relaxed">
              {t('map.help_find_body')}
            </p>
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-cyan-300 font-medium">
              <Crosshair className="w-4 h-4" />
              {t('map.help_section_distance')}
            </div>
            <p className="text-white/55 leading-relaxed">
              {t('map.help_distance_body')}
            </p>
          </div>
        </div>
      </div>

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
        overflow-y-auto scroller. The menu accepts the anchor's
        bounding rect and positions itself relative to the viewport.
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
