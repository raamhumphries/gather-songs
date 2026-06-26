'use client'

// ============================================================
// useDistanceFilter (v0.11.79)
//
// Hook that manages the distance-filter UI: the source picker
// ('none' / 'profile' / 'picked'), the chosen center coordinates,
// the radius slider value, the "pick mode" flag, the overlay
// effect that draws the radius circle + crosshair marker, and
// the three handlers passed down to <MapFilters />.
//
// Extracted out of CreatorMap.tsx during the v0.11.79
// file-splitting refactor.
//
// What this hook owns:
//   • `distance` state ({source, center, radiusKm});
//   • `isPickingDistanceCenter` state + the live ref (read by
//     the map-click handler in useLeafletMap);
//   • the overlay useEffect that adds + removes the L.circle
//     + L.marker reference overlay layers;
//   • the three handlers: source change, radius change, start-
//     picking-center;
//   • the `setPickedCenter(lat, lng)` action the map-click
//     handler dispatches when the user clicks the map in
//     pick mode.
//
// What this hook does NOT own:
//   • Leaflet init / cleanup (lives in useLeafletMap);
//   • marker rebuild (lives in useCreatorMarkers);
//   • the actual `filteredCreators` calculation — the parent
//     component reads `distance` and runs the haversine filter
//     inside its own useMemo.
//
// The overlay effect lives here (not in useLeafletMap) because
// it depends on the `distance` state — which is owned by this
// hook — and on `mapReady`, which it receives as input. Keeping
// state + the effect that visualises it together is the cleanest
// boundary.
// ============================================================

import { useCallback, useEffect, useRef, useState } from 'react'
import {
  type DistanceFilterState,
  type DistanceCenterSource,
  DISTANCE_RADIUS_DEFAULT_KM,
} from './MapFilters'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyLayer = any

export interface UseDistanceFilterInput {
  mapReady: boolean
  mapInstanceRef: React.MutableRefObject<AnyLayer>
  distanceCircleRef: React.MutableRefObject<AnyLayer>
  distanceCenterMarkerRef: React.MutableRefObject<AnyLayer>
  /** The current signed-in user's own map location. Null when the user
   *  hasn't pinned themselves on the map. When null, switching the source
   *  to 'profile' is a no-op (the button is also disabled upstream). */
  currentUserMapLocation: { lat: number; lng: number; label: string | null } | null
}

export interface UseDistanceFilterOutput {
  distance: DistanceFilterState
  setDistance: React.Dispatch<React.SetStateAction<DistanceFilterState>>
  isPickingDistanceCenter: boolean
  setIsPickingDistanceCenter: React.Dispatch<React.SetStateAction<boolean>>
  /** Live ref to the pick-mode flag — read by useLeafletMap's click handler. */
  isPickingDistanceCenterRef: React.MutableRefObject<boolean>
  /** Resets distance to defaults; called by the clear-filters action. */
  resetDistance: () => void
  /** Called by useLeafletMap's click handler when the user clicks in pick mode. */
  applyPickedCenter: (lat: number, lng: number) => void
  /** Three handlers wired into <MapFilters />. */
  handleDistanceSourceChange: (source: DistanceCenterSource) => void
  handleDistanceRadiusChange: (km: number) => void
  handleStartPickingCenter: () => void
}

export function useDistanceFilter(input: UseDistanceFilterInput): UseDistanceFilterOutput {
  const { mapReady, mapInstanceRef, distanceCircleRef, distanceCenterMarkerRef, currentUserMapLocation } = input

  // ─── Distance filter state (0.11.40) ───
  // The whole filter is a self-contained, off-by-default control. Toggling
  // it on doesn't reposition / re-zoom the map — it only filters which
  // creators show up in the markers + list. Visual feedback is the
  // translucent circle and crosshair marker drawn over the map.
  const [distance, setDistance] = useState<DistanceFilterState>({
    source: 'none',
    center: null,
    radiusKm: DISTANCE_RADIUS_DEFAULT_KM,
  })
  // "Pick mode" — when true, the NEXT map click sets the distance
  // reference point instead of opening the SetLocationModal. Kept in a
  // ref alongside the state so the click handler (registered once in the
  // init effect) can read the current value without forcing a full
  // map re-init each time the user toggles the mode.
  const [isPickingDistanceCenter, setIsPickingDistanceCenter] = useState(false)
  const isPickingDistanceCenterRef = useRef(false)
  useEffect(() => {
    isPickingDistanceCenterRef.current = isPickingDistanceCenter
  }, [isPickingDistanceCenter])

  // ─── Distance overlay: radius circle + reference marker (0.11.40) ─────
  // Keeps the visual representation of the distance filter in sync with
  // `distance`. We add/remove a single L.circle (the radius) and a single
  // L.marker (a crosshair at the center) so the user can SEE which area
  // is being filtered. The overlays are stored in refs so we can remove
  // them between renders without rebuilding the whole map.
  useEffect(() => {
    if (!mapReady || !mapInstanceRef.current) return
    const map = mapInstanceRef.current

    let cancelled = false
    ;(async () => {
      const Lmod = await import('leaflet')
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const L = ((Lmod as any).default ?? Lmod) as typeof import('leaflet')
      if (cancelled) return

      // Remove previous overlays first — simpler than diffing.
      if (distanceCircleRef.current) {
        map.removeLayer(distanceCircleRef.current)
        distanceCircleRef.current = null
      }
      if (distanceCenterMarkerRef.current) {
        map.removeLayer(distanceCenterMarkerRef.current)
        distanceCenterMarkerRef.current = null
      }

      if (distance.source === 'none' || !distance.center) return
      const { lat, lng } = distance.center
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return

      // Circle color hint: cyan for the user's own location, violet for
      // a manually picked point. Matches the buttons in MapFilters so the
      // two halves of the UI read as a single control.
      const isProfile = distance.source === 'profile'
      const stroke = isProfile ? '#00E5FF' : '#A855F7'
      const fill = isProfile ? '#00E5FF' : '#A855F7'

      const circle = L.circle([lat, lng], {
        radius: distance.radiusKm * 1000, // Leaflet expects metres
        color: stroke,
        weight: 2,
        opacity: 0.85,
        dashArray: '6 6',
        fillColor: fill,
        fillOpacity: 0.08,
        // Clicks should pass through to the map (so the user can keep
        // clicking to re-pick / drop their pin even when the cursor is
        // over the circle). Leaflet's interactive: false achieves this.
        interactive: false,
      }).addTo(map)
      distanceCircleRef.current = circle

      const refIcon = L.divIcon({
        html: `
          <div style="
            position:relative;width:32px;height:32px;
            display:flex;align-items:center;justify-content:center;
          ">
            <div style="
              position:absolute;inset:0;border-radius:50%;
              background:${isProfile ? 'rgba(0,229,255,0.16)' : 'rgba(168,85,247,0.18)'};
              border:2px solid ${stroke};
              box-shadow:0 0 12px ${isProfile ? 'rgba(0,229,255,0.55)' : 'rgba(168,85,247,0.55)'};
              box-sizing:border-box;
            "></div>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none"
              stroke="${stroke}" stroke-width="2.4" stroke-linecap="round"
              stroke-linejoin="round" style="position:relative;z-index:1">
              <circle cx="12" cy="12" r="10"/>
              <line x1="22" y1="12" x2="18" y2="12"/>
              <line x1="6" y1="12" x2="2" y2="12"/>
              <line x1="12" y1="6" x2="12" y2="2"/>
              <line x1="12" y1="22" x2="12" y2="18"/>
            </svg>
          </div>`,
        className: 'creator-distance-center',
        iconSize: [32, 32],
        iconAnchor: [16, 16],
      })
      const refMarker = L.marker([lat, lng], {
        icon: refIcon,
        // Make sure the reference marker sits above creator markers but
        // doesn't intercept clicks (so re-picking and pin-dropping still
        // work right where the marker is).
        interactive: false,
        keyboard: false,
        zIndexOffset: 1500,
      }).addTo(map)
      distanceCenterMarkerRef.current = refMarker

      // 0.11.42 — re-measure the map after adding overlays. Without this,
      // when the filter panel grew (opening the distance section) the
      // tile pane's cached dimensions could lag behind the actual
      // container size, leaving an unloaded tile band on one edge that
      // visually read as "black".
      try {
        map.invalidateSize({ animate: false })
      } catch {
        /* swallow */
      }
    })()

    return () => {
      cancelled = true
    }
  }, [mapReady, distance, mapInstanceRef, distanceCircleRef, distanceCenterMarkerRef])

  const resetDistance = useCallback(() => {
    setDistance({ source: 'none', center: null, radiusKm: DISTANCE_RADIUS_DEFAULT_KM })
    setIsPickingDistanceCenter(false)
  }, [])

  const applyPickedCenter = useCallback((lat: number, lng: number) => {
    // Set the distance reference point; clear pick mode.
    setDistance((prev) => ({
      ...prev,
      // Source is already 'picked' (the panel button enters pick mode
      // only after switching source) — but we set it explicitly so a
      // click in pick mode is always self-consistent.
      source: 'picked',
      center: { lat, lng },
    }))
    setIsPickingDistanceCenter(false)
  }, [])

  // ─── Distance handlers passed down to <MapFilters /> ─────────────────
  // Wrapped in useCallback so MapFilters' button-click identity stays
  // stable across re-renders (cheap correctness; not strictly required).
  const handleDistanceSourceChange = useCallback(
    (source: DistanceCenterSource) => {
      setIsPickingDistanceCenter(false) // any source change cancels pick mode
      if (source === 'none') {
        setDistance((prev) => ({ ...prev, source: 'none', center: null }))
        return
      }
      if (source === 'profile') {
        if (!currentUserMapLocation) {
          // Guard — the button should already be disabled in this case,
          // but defend against stale prop state anyway.
          return
        }
        setDistance((prev) => ({
          ...prev,
          source: 'profile',
          center: {
            lat: currentUserMapLocation.lat,
            lng: currentUserMapLocation.lng,
          },
        }))
        return
      }
      // 'picked' — clear any previous center; the map click will set it.
      setDistance((prev) => ({ ...prev, source: 'picked', center: null }))
    },
    [currentUserMapLocation],
  )

  const handleDistanceRadiusChange = useCallback((km: number) => {
    setDistance((prev) => ({ ...prev, radiusKm: km }))
  }, [])

  const handleStartPickingCenter = useCallback(() => {
    setIsPickingDistanceCenter(true)
  }, [])

  return {
    distance,
    setDistance,
    isPickingDistanceCenter,
    setIsPickingDistanceCenter,
    isPickingDistanceCenterRef,
    resetDistance,
    applyPickedCenter,
    handleDistanceSourceChange,
    handleDistanceRadiusChange,
    handleStartPickingCenter,
  }
}
