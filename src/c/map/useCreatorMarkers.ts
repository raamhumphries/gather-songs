'use client'

// ============================================================
// useCreatorMarkers (v0.11.79)
//
// Hook that rebuilds the creator markers on the Leaflet map
// whenever the filtered creator set (or locale / auth state)
// changes, and provides the `focusCreator()` imperative action
// the right-side list calls when a row is clicked.
//
// Extracted out of CreatorMap.tsx during the v0.11.79
// file-splitting refactor.
//
// What this hook owns:
//   • the marker-rebuild useEffect (dep array carries every
//     value that influences a marker's appearance or its popup
//     contents);
//   • the fitBounds budget — `hasInitiallyFitRef` +
//     `requestRefitRef` — so filter-driven changes don't pan
//     the map; only the FIRST render after mapReady, an
//     explicit clear-filters action, or a fresh `creators`
//     prop re-frame the viewport (0.11.42 root cause);
//   • the imperative `focusCreator(creator)` action that
//     zoom-and-pans to a marker and opens its popup.
//
// What this hook does NOT own:
//   • Leaflet init (lives in useLeafletMap);
//   • the distance overlay (lives in useDistanceFilter);
//   • any React state shown in the UI shell — the click handler
//     receives `onSelect(id)` and `selectedCreatorId` lives in
//     the parent component.
//
// The two refs `hasInitiallyFitRef` and `requestRefitRef` are
// owned by THIS hook; the parent flips `requestRefitRef.current
// = true` from its "creators prop changed" effect and from the
// "clear filters" handler, and this hook reads + resets the
// flag inside the marker rebuild.
// ============================================================

import { shouldFitToResults } from './filterCreators'
import { useCallback, useEffect, useRef } from 'react'
import type { MapCreator } from '@/t/database'
import type { LocaleCode } from '@/i18n/config'
import {
  buildMarkerHtml,
  buildSelfMarkerHtml,
  categoryOf,
} from './markerStyles'
import { buildPopupHtml, type PopupLabels } from './markerStyles'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyLayer = any

export interface UseCreatorMarkersInput {
  mapReady: boolean
  mapInstanceRef: React.MutableRefObject<AnyLayer>
  clusterGroupRef: React.MutableRefObject<AnyLayer>
  markersByIdRef: React.MutableRefObject<Record<string, AnyLayer>>
  selfMarkerRef: React.MutableRefObject<AnyLayer>
  filteredCreators: MapCreator[]
  isAuthenticated: boolean
  currentUserId: string | null | undefined
  dir: 'rtl' | 'ltr'
  popupLabels: PopupLabels
  locale: LocaleCode
  selfMarkerLabel: string
  onMarkerClick: (creatorId: string) => void
  /** Bumped by handleClearFilters to request a one-shot re-fit on the
   *  NEXT markers-effect run. Owned by the parent component so it can
   *  also be set when the `creators` prop changes. */
  requestRefitRef: React.MutableRefObject<boolean>
}

export interface UseCreatorMarkersOutput {
  focusCreator: (creator: MapCreator) => void
}

export function useCreatorMarkers(input: UseCreatorMarkersInput): UseCreatorMarkersOutput {
  const {
    mapReady,
    mapInstanceRef,
    clusterGroupRef,
    markersByIdRef,
    selfMarkerRef,
    filteredCreators,
    isAuthenticated,
    currentUserId,
    dir,
    popupLabels,
    locale,
    selfMarkerLabel,
    onMarkerClick,
    requestRefitRef,
  } = input

  // 0.11.42 — fitBounds budget. The markers effect used to call
  // map.fitBounds EVERY time filteredCreators changed (radius slider drag,
  // tag toggle, distance source switch — all triggered new array
  // references via useMemo, even when the underlying coordinates were
  // unchanged). The constant pan+zoom animations:
  //   (a) made the map feel out of control while the user was still
  //       interacting with the filter panel;
  //   (b) repeatedly invalidated the tile fetch queue, occasionally
  //       leaving a partially-rendered (apparently "black") tile pane
  //       when the new viewport's tiles hadn't downloaded yet.
  // This ref flips to true once we've fit bounds to the INITIAL creator
  // set; after that we only re-fit when the user explicitly clears all
  // filters (via handleClearFilters), or when the dataset shape changes
  // in a way that genuinely warrants re-framing (new external `creators`
  // prop). Within-session filter toggles leave the viewport alone.
  const hasInitiallyFitRef = useRef(false)

  // Stable callback ref so the marker click handlers don't churn deps.
  const onMarkerClickRef = useRef(onMarkerClick)
  useEffect(() => { onMarkerClickRef.current = onMarkerClick }, [onMarkerClick])

  // ─── Rebuild markers when the filtered set changes (and on first ready) ─
  useEffect(() => {
    if (!mapReady || !mapInstanceRef.current || !clusterGroupRef.current) return

    let cancelled = false
    ;(async () => {
      const Lmod = await import('leaflet')
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const L = ((Lmod as any).default ?? Lmod) as typeof import('leaflet')
      if (cancelled) return

      clusterGroupRef.current.clearLayers()
      markersByIdRef.current = {}
      if (selfMarkerRef.current) {
        mapInstanceRef.current.removeLayer(selfMarkerRef.current)
        selfMarkerRef.current = null
      }

      filteredCreators.forEach((creator) => {
        if (!Number.isFinite(creator.map_lat) || !Number.isFinite(creator.map_lng)) return

        const isSelf = !!currentUserId && creator.id === currentUserId
        const cat = categoryOf(creator.expertise_tags || [])

        const icon = L.divIcon({
          html: isSelf ? buildSelfMarkerHtml(selfMarkerLabel) : buildMarkerHtml(cat),
          className: isSelf ? 'creator-marker creator-marker-self' : 'creator-marker',
          iconSize: isSelf ? [56, 56] : [40, 40],
          iconAnchor: isSelf ? [28, 28] : [20, 20],
        })

        const popup = L.popup({ className: 'creator-popup', maxWidth: 300, minWidth: 220 }).setContent(
          // v0.11.57 — pass `dir` + `popupLabels` so the popup renders
          // in the active language and reading direction. See the
          // `PopupLabels` interface and `buildPopupHtml` in markerStyles.
          // v0.11.75 — `locale` threaded so the three popup hrefs
          // (profile, inbox, guest sign-in) resolve to the same-language
          // URL the user is on.
          buildPopupHtml(creator, !!isAuthenticated, currentUserId, dir, popupLabels, locale),
        )

        const marker = L.marker([creator.map_lat, creator.map_lng], { icon }).bindPopup(popup)
        marker.on('click', () => onMarkerClickRef.current(creator.id))
        if (isSelf) {
          // Outside the cluster + raised z-index → the user's own pin is always
          // on top and never hidden inside a collapsed cluster.
          marker.setZIndexOffset(1000)
          marker.addTo(mapInstanceRef.current)
          selfMarkerRef.current = marker
        } else {
          clusterGroupRef.current.addLayer(marker)
        }
        markersByIdRef.current[creator.id] = marker
      })

      if (filteredCreators.length > 0) {
        // 0.11.42 — fitBounds budget. See hasInitiallyFitRef / requestRefitRef
        // comments at the top of the hook. We only auto-fit:
        //   (a) on the FIRST render after the map is ready, so the initial
        //       view frames the entire creator set rather than the seeded
        //       Israel-wide [31.5, 34.8] zoom-8 view, AND
        //   (b) whenever the user explicitly clears all filters (which
        //       flips requestRefitRef so the next run re-frames the
        //       full creator set), OR
        //   (c) whenever the underlying creators PROP itself changes (a
        //       fresh server render landed) — tracked by the parent
        //       flipping requestRefitRef in its creators-change effect.
        // Filter-driven changes (tag toggle, distance source, radius
        // slider drag) leave the viewport alone — the visible circle +
        // crosshair are enough feedback. This stops the
        // pan/zoom/tile-refetch storm that previously left the tile
        // pane apparently black until the user manually nudged the map.
        // v0.11.98 (§0.11.98-B) — also re-frame when the filter left none
        // of its results inside the visible map (they looked "vanished").
        const view = mapInstanceRef.current.getBounds()
        const anyInView = filteredCreators.some(
          (c) => Number.isFinite(c.map_lat) && Number.isFinite(c.map_lng) && view.contains([c.map_lat, c.map_lng]),
        )
        const shouldFit = shouldFitToResults({
          firstFitDone: hasInitiallyFitRef.current,
          refitRequested: requestRefitRef.current,
          anyInView,
        })
        if (shouldFit) {
          const bounds = L.latLngBounds(
            filteredCreators.map((c) => [c.map_lat, c.map_lng] as [number, number]),
          )
          mapInstanceRef.current.fitBounds(bounds, { padding: [50, 50], maxZoom: 12 })
          hasInitiallyFitRef.current = true
          requestRefitRef.current = false
        }
      }

      // Defensive invalidateSize — paired with the window-resize listener
      // in the init effect. Triggers a Leaflet re-measure on every marker
      // rebuild, which is cheap and clears any stale tile artifacts left
      // behind by a layout shift (e.g. the filter panel growing/shrinking).
      try {
        mapInstanceRef.current.invalidateSize({ animate: false })
      } catch {
        /* swallow — map may have been torn down between async ticks */
      }
    })()

    return () => {
      cancelled = true
    }
    // v0.11.57 — `dir` and `popupLabels` are in deps. Both are stable
    // per locale (dir is derived from locale; popupLabels is memoised on
    // `t` which is `useCallback` per locale), so the marker rebuild runs
    // once per locale change rather than on every render.
    // v0.11.75 — `locale` itself in deps for the popup-href computation.
    // Same stability shape as the others — locale doesn't change mid-render.
    // The rebuild on locale change is intentional: the popup's three
    // internal hrefs flip to the locale-prefixed form.
  }, [
    mapReady,
    mapInstanceRef,
    clusterGroupRef,
    markersByIdRef,
    selfMarkerRef,
    filteredCreators,
    isAuthenticated,
    currentUserId,
    dir,
    popupLabels,
    locale,
    selfMarkerLabel,
    requestRefitRef,
  ])

  const focusCreator = useCallback(
    (creator: MapCreator) => {
      const map = mapInstanceRef.current
      const cluster = clusterGroupRef.current
      if (!map) return

      // Single-creator focus zoom. The previous value (13) was a "town overview"
      // level — the marker ended up as a tiny dot lost in the city, with no
      // street context. Leaflet/OSM POI conventions put single-point focus at
      // zoom 15–17; we use 16: enough to see the marker's street block clearly
      // while keeping a sliver of neighborhood context. We never zoom OUT — if
      // the user already drilled in further (e.g. 17–18), respect that.
      const FOCUS_ZOOM = 16
      const targetZoom = Math.max(map.getZoom() || 0, FOCUS_ZOOM)

      const marker = markersByIdRef.current[creator.id]
      if (!marker) {
        map.flyTo([creator.map_lat, creator.map_lng], targetZoom, { duration: 0.8 })
        return
      }
      // The self-marker lives outside the cluster, so `zoomToShowLayer` can't
      // resolve it — fly to it directly instead. `hasLayer` tells the two apart.
      const inCluster = cluster && typeof cluster.hasLayer === 'function' && cluster.hasLayer(marker)
      if (inCluster && typeof cluster.zoomToShowLayer === 'function') {
        // markercluster: open the cluster first (it picks its own zoom — usually
        // just deep enough to spiderfy), THEN ensure we're at street-level focus.
        // Without the second step, dense areas (Tel Aviv) would stop at zoom
        // ~14, which is still too far out for "I clicked one specific creator."
        cluster.zoomToShowLayer(marker, () => {
          if ((map.getZoom() || 0) < FOCUS_ZOOM) {
            map.flyTo([creator.map_lat, creator.map_lng], FOCUS_ZOOM, { duration: 0.5 })
            setTimeout(() => marker.openPopup(), 550)
          } else {
            setTimeout(() => marker.openPopup(), 100)
          }
        })
      } else {
        map.flyTo([creator.map_lat, creator.map_lng], targetZoom, { duration: 0.8 })
        setTimeout(() => marker.openPopup(), 850)
      }
    },
    [mapInstanceRef, clusterGroupRef, markersByIdRef],
  )

  return { focusCreator }
}
