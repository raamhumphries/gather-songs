'use client'

import { useEffect, useRef, type MutableRefObject } from 'react'
import type { Map as LeafletMap, Layer } from 'leaflet'
import type { AuthorityShape } from './authorityBoundaries'
import { authorityLatLngs } from './authorityGeo'

/**
 * src/c/map/useAuthorityOverlay.ts  (v0.11.129 — M-1)
 *
 * Thin local-authority boundary lines on the map, in their own pane
 * (above the land outline, below everything else) that never takes clicks —
 * markers, popups and picking a point work exactly as before. All lines show
 * from zoom 9 (the whole country at once would be noise); the chosen
 * authority is always outlined in cyan. Same add / remove pattern as the
 * distance overlay (useDistanceFilter.ts); the map itself is not touched
 * (Convention #27).
 */
const MIN_ZOOM = 9
const PANE = 'authorities'

interface Args {
  mapReady: boolean
  mapInstanceRef: MutableRefObject<LeafletMap | null>
  shapes: ReadonlyArray<AuthorityShape> | null
  selected: number | null
}

/** The pane for the lines: above the land outline (200), below everything else; never takes clicks. */
function ensurePane(map: LeafletMap) {
  if (map.getPane(PANE)) return
  const pane = map.createPane(PANE)
  pane.style.zIndex = '210'
  pane.style.pointerEvents = 'none'
}

async function leaflet() {
  const Lmod = await import('leaflet')
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return ((Lmod as any).default ?? Lmod) as typeof import('leaflet')
}

export function useAuthorityOverlay({ mapReady, mapInstanceRef, shapes, selected }: Args) {
  const allRef = useRef<Layer | null>(null)
  const selectedRef = useRef<Layer | null>(null)

  // All outlines, shown from MIN_ZOOM.
  useEffect(() => {
    if (!mapReady || !mapInstanceRef.current || !shapes) return
    const map = mapInstanceRef.current
    let cancelled = false
    let sync: (() => void) | null = null
    ;(async () => {
      const L = await leaflet()
      if (cancelled) return
      ensurePane(map)
      const layer = L.polygon(shapes.flatMap(authorityLatLngs) as unknown as [number, number][][][], {
        pane: PANE, interactive: false, fill: false, color: 'rgba(148, 163, 184, 0.45)', weight: 0.8,
      })
      allRef.current = layer
      sync = () => {
        const show = map.getZoom() >= MIN_ZOOM
        if (show && !map.hasLayer(layer)) layer.addTo(map)
        if (!show && map.hasLayer(layer)) map.removeLayer(layer)
      }
      sync()
      map.on('zoomend', sync)
      map.attributionControl?.addAttribution('גבולות שיפוט: משרד הפנים')
    })().catch(() => { /* the lines are an extra — if drawing fails, the map is untouched */ })
    return () => {
      cancelled = true
      try {
        if (sync) map.off('zoomend', sync)
        if (allRef.current) map.removeLayer(allRef.current)
        map.attributionControl?.removeAttribution('גבולות שיפוט: משרד הפנים')
      } catch { /* map already gone */ }
      allRef.current = null
    }
  }, [mapReady, mapInstanceRef, shapes])

  // The chosen authority.
  useEffect(() => {
    if (!mapReady || !mapInstanceRef.current || !shapes || selected === null || !shapes[selected]) return
    const map = mapInstanceRef.current
    let cancelled = false
    ;(async () => {
      const L = await leaflet()
      if (cancelled) return
      ensurePane(map)
      selectedRef.current = L.polygon(authorityLatLngs(shapes[selected]) as unknown as [number, number][][][], {
        pane: PANE, interactive: false, color: '#00E5FF', weight: 2, opacity: 0.9, fillColor: '#00E5FF', fillOpacity: 0.06,
      }).addTo(map)
    })().catch(() => { /* as above */ })
    return () => {
      cancelled = true
      try { if (selectedRef.current) map.removeLayer(selectedRef.current) } catch { /* map already gone */ }
      selectedRef.current = null
    }
  }, [mapReady, mapInstanceRef, shapes, selected])
}
