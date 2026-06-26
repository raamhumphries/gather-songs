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
//   • the L.map() construction + dark-mode tile layer;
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
  const { canPlace, isPickingDistanceCenterRef, onPickDistanceCenter, onDropMyPin, onHover } = input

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

      const map = L.map(mapRef.current, { center: [31.5, 34.8], zoom: 8, zoomControl: true })
      // Dark basemap raster tiles. The CartoDB "Dark Matter" basemap STYLE is
      // served from `/dark_all/` for raster (PNG) tiles — the `/dark_matter/`
      // path only exists as a Mapbox-GL vector style.json and returns 404 for
      // raster PNGs, which is exactly what happened in 0.11.37: tiles never
      // loaded and the map went pitch black. Canonical CARTO docs (raster
      // basemap-styles) list `dark_all`, `dark_nolabels`, `dark_only_labels`
      // as the only valid raster paths for the dark family.
      // The slate aesthetic comes from the CSS filter on `.leaflet-tile-pane`
      // (see globals.css) — it lifts the near-black base of `dark_all` up to
      // a slate ≈#202028 so the dark-glass overlays float naturally.
      //
      // 0.11.42 explicit-subdomains fix:
      //   The previous tileLayer call relied on Leaflet's DEFAULT `subdomains:
      //   'abc'` fallback. CartoDB CDN serves the basemap from a/b/c/d, and
      //   leaflet.markercluster + the distance-filter useEffect race triggered
      //   a scenario where the cluster of tiles around the filter's circle
      //   stayed pinned to a single subdomain — that subdomain's per-host
      //   request quota would hit the browser's HTTP/1.1 concurrency cap
      //   (typically 6) and the next batch of tiles after radius re-fit would
      //   stall, leaving the tile pane apparently "black" until a manual pan
      //   or zoom retriggered the queue. Setting `subdomains: 'abcd'` makes
      //   the round-robin use all four hosts and the tiles always finish.
      //   We also pass `errorTileUrl: ''` so any single 404 just shows blank
      //   transparent (the slate placeholder underneath) rather than a broken
      //   image icon that would amplify the "black map" symptom.
      const tileLayer = L.tileLayer(
        'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
        {
          attribution: '©OpenStreetMap ©CartoDB',
          subdomains: 'abcd',
          maxZoom: 19,
          // Empty transparent fallback — keeps the slate placeholder visible
          // for any 404 rather than a broken-image icon.
          errorTileUrl:
            'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
          crossOrigin: true,
        },
      )
      tileLayer.addTo(map)

      // Defensive: when the user opens the filter panel or resizes the
      // browser, the map container's `clientWidth/Height` can momentarily
      // disagree with Leaflet's cached size — the symptom is a partially
      // black tile pane until the next pan. `invalidateSize()` forces
      // Leaflet to re-measure. We listen on the window AND on tile-load
      // errors so the queue resumes after a transient network failure.
      const onResize = () => map.invalidateSize({ animate: false })
      window.addEventListener('resize', onResize)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ;(tileLayer as any).on('tileerror', () => {
        // A single failed tile shouldn't matter, but if SEVERAL fail
        // back-to-back (network flap, ad-blocker, regional CDN hiccup),
        // try once more by re-redrawing. tileLayer.redraw() is cheap.
        try {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          ;(tileLayer as any).redraw()
        } catch {
          /* swallow — best-effort */
        }
      })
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
