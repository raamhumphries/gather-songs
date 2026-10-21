'use client'

// ============================================================
// useLeafletMap (v0.11.79)
//
// Hook that initialises the Leaflet map + markercluster plugin
// and registers the click + mousemove handlers. Extracted out
// of CreatorMap.tsx during the v0.11.79 file-splitting refactor.
//
// What this hook owns:
//   • the async Leaflet + markercluster dynamic import (with
//     the window.L UMD-shim that markercluster@1.5.3 requires);
//   • the L.map() construction + the basemap tile layer (provider
//     list + failover in ./basemaps.ts since v0.11.89);
//   • the click handler (distance-pick mode OR drop-my-pin mode);
//   • the mousemove + mouseout handlers (cursor hint);
//   • the cluster group creation + iconCreateFunction wiring;
//   • the window-resize listener (for invalidateSize);
//   • the cleanup that runs map.remove() + clears refs.
//
// What this hook does NOT own:
//   • building creator markers (lives in useCreatorMarkers).
//   • the distance-overlay (circle + crosshair) effect (lives
//     in useDistanceFilter).
//   • the React state (selectedCreatorId, hoverPoint, etc.) —
//     the caller passes setters in as callbacks.
//
// Why the refs are RETURNED rather than created internally:
//   useCreatorMarkers + useDistanceFilter both need to read the
//   same Leaflet map instance + cluster group. The clean way to
//   share that across hooks is to instantiate the refs in the
//   top-level component and pass them in. This hook just
//   populates them. The cleanup nullifies them. The contract:
//   `mapReady=true` ⇒ all the refs returned have non-null
//   values.
//
// Re-init policy: the outer effect depends on `canPlace` (the
// click handler captures it at init time and the "drop my pin"
// branch only fires for auth users). When the user signs in /
// out, the map is fully torn down and rebuilt. This matches the
// pre-refactor behaviour exactly — see the dep array in the
// original CreatorMap.tsx init effect.
// ============================================================

import { useEffect, useRef, useState } from 'react'
import { buildClusterHtml } from './markerStyles'
import { getBasemaps, basemapClass, shouldFailover } from './basemaps'
import { coastLines, mapTilesOn, placesForZoom } from './mapOutline'
import { LAND_BOX, LAND_RINGS } from './landOutline'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyLayer = any

export interface UseLeafletMapInput {
  /** The user can place / move their own pin (auth + logged in). Captured
   *  at init time; toggling this re-runs the effect (full map rebuild). */
  canPlace: boolean
  /** A live ref to the "currently picking distance reference point" flag.
   *  Read inside the click handler so toggling pick mode never forces a
   *  full map re-init. */
  isPickingDistanceCenterRef: React.MutableRefObject<boolean>
  /** Called when the user clicks the map while in distance-pick mode. */
  onPickDistanceCenter: (lat: number, lng: number) => void
  /** Called when the user clicks the map while in drop-my-pin mode
   *  (`canPlace=true` AND `isPickingDistanceCenterRef.current=false`). */
  onDropMyPin: (lat: number, lng: number) => void
  /** Called on every mousemove inside the map container. The CreatorMap
   *  shell uses this to position the cursor-hint tooltip. */
  onHover: (point: { x: number; y: number } | null) => void
  /** v0.11.122 — the language of the city names on the outline map. */
  locale?: 'he' | 'en'
}

export interface UseLeafletMapOutput {
  /** DOM ref to the <div> that hosts the map. Pass into the JSX. */
  mapRef: React.RefObject<HTMLDivElement | null>
  /** Live ref to the Leaflet map instance. Null until mapReady=true. */
  mapInstanceRef: React.MutableRefObject<AnyLayer>
  /** Live ref to the markercluster group. Null until mapReady=true. */
  clusterGroupRef: React.MutableRefObject<AnyLayer>
  /** ID-keyed map of marker instances. Populated by useCreatorMarkers. */
  markersByIdRef: React.MutableRefObject<Record<string, AnyLayer>>
  /** The current user's own marker (kept outside the cluster). */
  selfMarkerRef: React.MutableRefObject<AnyLayer>
  /** Distance overlay refs — owned by useDistanceFilter. */
  distanceCircleRef: React.MutableRefObject<AnyLayer>
  distanceCenterMarkerRef: React.MutableRefObject<AnyLayer>
  /** True once L is loaded + map constructed + cluster group attached. */
  mapReady: boolean
}

export function useLeafletMap(input: UseLeafletMapInput): UseLeafletMapOutput {
  const { canPlace, isPickingDistanceCenterRef, onPickDistanceCenter, onDropMyPin, onHover, locale = 'he' } = input

  const mapRef = useRef<HTMLDivElement | null>(null)
  const mapInstanceRef = useRef<AnyLayer>(null)
  const clusterGroupRef = useRef<AnyLayer>(null)
  const markersByIdRef = useRef<Record<string, AnyLayer>>({})
  const selfMarkerRef = useRef<AnyLayer>(null)
  const distanceCircleRef = useRef<AnyLayer>(null)
  const distanceCenterMarkerRef = useRef<AnyLayer>(null)

  const [mapReady, setMapReady] = useState(false)

  // Stable refs to the callbacks so the init effect's dep array stays
  // minimal (only `canPlace` should force a full rebuild). The init
  // effect's body reads these refs at the moment of click/hover, so
  // updates to the callbacks land correctly without re-creating Leaflet.
  const onPickDistanceCenterRef = useRef(onPickDistanceCenter)
  const onDropMyPinRef = useRef(onDropMyPin)
  const onHoverRef = useRef(onHover)
  useEffect(() => {
    onPickDistanceCenterRef.current = onPickDistanceCenter
    onDropMyPinRef.current = onDropMyPin
    onHoverRef.current = onHover
  }, [onPickDistanceCenter, onDropMyPin, onHover])

  // ─── Initialize map + markercluster plugin once ─────────────────
  useEffect(() => {
    if (!mapRef.current || mapInstanceRef.current) return

    let cancelled = false
    ;(async () => {
      const Lmod = await import('leaflet')

      // Resolve the actual Leaflet object. Webpack/turbopack wrap CJS modules
      // imported via dynamic ESM in a namespace where `default` holds the
      // original CJS exports; properties on the namespace are SNAPSHOTTED at
      // module init time, so anything added later (e.g. by a plugin's side
      // effect) lives only on `default`. We unwrap to get the live object.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const L = ((Lmod as any).default ?? Lmod) as typeof import('leaflet')

      // CRITICAL: leaflet.markercluster@1.5.3 does NOT `require('leaflet')`.
      // Its UMD wrapper passes only `exports` to the factory and references
      // `L` as a FREE VARIABLE — i.e., it reads the global `window.L`. If
      // the global isn't set the script throws `ReferenceError: L is not
      // defined` on its first statement, init aborts after the tiles render,
      // and the map looks alive but never gets markers (`mapReady` stays
      // false) — and `mapInstanceRef.current` stays null, which also breaks
      // the city search's flyTo. Setting `window.L` before the import is
      // the fix. (Don't replace an existing window.L if some other plugin
      // already populated it.)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      if (typeof window !== 'undefined' && !(window as any).L) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        ;(window as any).L = L
      }
      await import('leaflet.markercluster')

      if (cancelled || !mapRef.current) return

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      delete (L.Icon.Default.prototype as any)._getIconUrl
      L.Icon.Default.mergeOptions({
        iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
        iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
        shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
      })

      const tilesOn = mapTilesOn()
      const map = L.map(mapRef.current, { center: [31.5, 34.8], zoom: 8, zoomControl: true, ...(tilesOn ? {} : { minZoom: 6, maxZoom: 14 }) })
      // v0.11.122 — no tile basemap (the operator's call): a dark
      // background, the coastline and city names, all shipped with the
      // site (./mapOutline.ts). Distances come from the coordinates, not
      // the tiles, so the distance filter is unaffected.
      if (!tilesOn) {
        mapRef.current.classList.add('map-outline')
        map.createPane('land').style.zIndex = '200'
        const places = map.createPane('placeLabels')
        places.style.zIndex = '350'
        places.style.pointerEvents = 'none'
        L.polygon(LAND_RINGS as unknown as [number, number][][], {
          pane: 'land', interactive: false, stroke: false, fillColor: 'rgba(148, 163, 184, 0.10)', fillOpacity: 1,
        }).addTo(map)
        L.polyline(coastLines(LAND_RINGS, LAND_BOX) as unknown as [number, number][][], {
          pane: 'land', interactive: false, color: 'rgba(148, 163, 184, 0.55)', weight: 1,
        }).addTo(map)
        map.attributionControl.addAttribution('Natural Earth')
        const labels = L.layerGroup().addTo(map)
        const showPlaces = () => {
          labels.clearLayers()
          for (const pl of placesForZoom(map.getZoom())) {
            L.marker([pl.lat, pl.lng], {
              pane: 'placeLabels', interactive: false, keyboard: false,
              icon: L.divIcon({ className: 'map-place-label', html: `<span>${locale === 'en' ? pl.en : pl.he}</span>`, iconSize: [0, 0] }),
            }).addTo(labels)
          }
        }
        showPlaces()
        map.on('zoomend', showPlaces)
      }
      // Basemap tiles — v0.11.89 (status-board U-1). Providers, their
      // order and the failover rule live in `./basemaps.ts` (pure,
      // unit-tested). CARTO `dark_all`, used until v0.11.88, now serves an
      // "API KEY REQUIRED" placeholder to keyless requests; the default
      // list is keyless OpenStreetMap, inverted into the dark palette by
      // the `basemap-invert` class (globals.css).
      //
      // Kept from the 0.11.42 CARTO setup: an empty transparent
      // `errorTileUrl` (a failed tile shows the slate background, not a
      // broken-image icon). Dropped: `crossOrigin` (the map never reads
      // tile pixels, and demanding CORS would fail any provider that
      // doesn't send the header) and the blanket `tileerror → redraw()`
      // (failover below replaces it; a redraw on every error could loop
      // against a provider that is simply down).
      const basemaps = getBasemaps()
      const container = mapRef.current
      let basemapIndex = 0
      let tileErrors = 0
      let tileLoads = 0
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let tileLayer: any = null
      const showBasemap = (index: number) => {
        const basemap = basemaps[index]
        if (tileLayer) map.removeLayer(tileLayer)
        basemapIndex = index
        tileErrors = 0
        tileLoads = 0
        container.classList.remove('basemap-invert', 'basemap-native')
        container.classList.add(basemapClass(basemap))
        tileLayer = L.tileLayer(basemap.url, {
          attribution: basemap.attribution,
          ...(basemap.subdomains ? { subdomains: basemap.subdomains } : {}),
          maxZoom: basemap.maxZoom,
          errorTileUrl:
            'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
        })
        tileLayer.on('tileload', () => { tileLoads++ })
        // A provider that never delivers a single tile (down, blocked by
        // an ad-blocker or a network policy) is swapped for the next one.
        // Once any tile has loaded, later errors are treated as
        // transient and left to Leaflet's own retry on pan / zoom.
        tileLayer.on('tileerror', () => {
          tileErrors++
          if (shouldFailover({ errors: tileErrors, loads: tileLoads, index: basemapIndex, count: basemaps.length })) {
            showBasemap(basemapIndex + 1)
          }
        })
        tileLayer.addTo(map)
      }
      if (tilesOn) showBasemap(0)

      // Defensive: when the user opens the filter panel or resizes the
      // browser, the map container's `clientWidth/Height` can momentarily
      // disagree with Leaflet's cached size — the symptom is a partially
      // black tile pane until the next pan. `invalidateSize()` forces
      // Leaflet to re-measure.
      const onResize = () => map.invalidateSize({ animate: false })
      window.addEventListener('resize', onResize)
      // Stash the cleanup on the map instance so the outer effect's
      // cleanup can remove it without an extra ref.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ;(map as any).__cleanupResize = () =>
        window.removeEventListener('resize', onResize)

      // Click handler — registered UNCONDITIONALLY (0.11.40). Two modes now
      // share the click event:
      //   1. Distance-filter pick mode: when the user picked "בחר/י נקודה
      //      על המפה" in the filter panel, the next click should set the
      //      distance reference point (works for guests + auth users alike).
      //   2. Drop-my-pin mode: an authenticated user clicking anywhere on
      //      the map (when NOT in distance-pick mode) opens SetLocationModal
      //      to place / move their own pin on the map.
      // The flag is read from a ref so toggling pick mode never forces the
      // whole map to re-init (which would also drop the cluster group and
      // every marker). `canPlace` is captured at init time and decides
      // whether the auth-only fallback fires.
      map.on('click', (e: unknown) => {
        const event = e as { latlng: { lat: number; lng: number } }
        if (isPickingDistanceCenterRef.current) {
          onPickDistanceCenterRef.current(event.latlng.lat, event.latlng.lng)
          return
        }
        if (canPlace) {
          onDropMyPinRef.current(event.latlng.lat, event.latlng.lng)
        }
      })

      // Hover hint — also unconditional (0.11.40). The hint text is chosen
      // at render time based on the current pick-mode / canPlace state.
      map.on('mousemove', (e: unknown) => {
        const event = e as { containerPoint: { x: number; y: number } }
        onHoverRef.current({ x: event.containerPoint.x, y: event.containerPoint.y })
      })
      map.on('mouseout', () => onHoverRef.current(null))

      // Defensive guard — if for any reason markercluster failed to attach
      // (rare, but a future bundler change could break it), fall back to a
      // plain layer group so the map at least shows markers. Better than the
      // entire init aborting and leaving an empty map.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const clusterGroup = typeof (L as any).markerClusterGroup === 'function'
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        ? (L as any).markerClusterGroup({
            chunkedLoading: true,
            showCoverageOnHover: false,
            spiderfyOnMaxZoom: true,
            maxClusterRadius: 50,
            disableClusteringAtZoom: 14,
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            iconCreateFunction: (cluster: any) => {
              return L.divIcon({
                html: buildClusterHtml(cluster.getChildCount()),
                className: 'creator-cluster',
                iconSize: [40, 40],
                iconAnchor: [20, 20],
              })
            },
          })
        : L.layerGroup()

      map.addLayer(clusterGroup)

      clusterGroupRef.current = clusterGroup
      mapInstanceRef.current = map
      setMapReady(true)
    })()

    return () => {
      cancelled = true
      if (mapInstanceRef.current) {
        // 0.11.42 — run the window-resize listener cleanup we stashed
        // during init. Done BEFORE map.remove() so the listener can't
        // fire against a half-destroyed map.
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const cleanupResize = (mapInstanceRef.current as any).__cleanupResize
        if (typeof cleanupResize === 'function') cleanupResize()
        mapInstanceRef.current.remove()
        mapInstanceRef.current = null
        clusterGroupRef.current = null
        markersByIdRef.current = {}
        selfMarkerRef.current = null
        // 0.11.40 — also clear the distance overlay refs; they hang off the
        // same Leaflet map instance and would dangle to a destroyed map.
        distanceCircleRef.current = null
        distanceCenterMarkerRef.current = null
      }
      setMapReady(false)
    }
  }, [canPlace, isPickingDistanceCenterRef])

  return {
    mapRef,
    mapInstanceRef,
    clusterGroupRef,
    markersByIdRef,
    selfMarkerRef,
    distanceCircleRef,
    distanceCenterMarkerRef,
    mapReady,
  }
}
