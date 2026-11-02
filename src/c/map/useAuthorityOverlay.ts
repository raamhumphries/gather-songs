'use client'

import { useEffect, useRef, useState, type MutableRefObject } from 'react'
import type { Map as LeafletMap, Layer } from 'leaflet'
import { loadSettlements, type Shape } from './boundaryData'
import { shapeLatLngs } from './authorityGeo'
import { SETTLEMENT_ZOOM, useBoundaryLabels } from './useBoundaryLabels'
import type { AreaSelection } from './useAreaFilter'

/**
 * src/c/map/useAuthorityOverlay.ts  (v0.11.129 — M-1)
 *
 * The boundaries on the map (operator, 2026-11-02: lines at every zoom;
 * settlements inside the regional councils; names for everything):
 *   - the authorities' outlines at every zoom;
 *   - the settlements' outlines from zoom 10 (their file loads then);
 *   - the chosen authority / settlement outlined in cyan;
 *   - the names, through useBoundaryLabels.
 * In their own pane (above the land outline, below everything else) that
 * never takes clicks — markers, popups and picking a point work exactly as
 * before. Same add / remove pattern as the distance overlay; the map itself
 * is not touched (Convention #27). Drawing can never throw into the map.
 */
const PANE = 'authorities'

interface Args {
  mapReady: boolean
  mapInstanceRef: MutableRefObject<LeafletMap | null>
  shapes: Shape[] | null
  selected: AreaSelection
}

async function leaflet() {
  const Lmod = await import('leaflet')
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return ((Lmod as any).default ?? Lmod) as typeof import('leaflet')
}

/** The pane for the lines: above the land outline (200), below everything else; never takes clicks. */
function ensurePane(map: LeafletMap) {
  if (map.getPane(PANE)) return
  const pane = map.createPane(PANE)
  pane.style.zIndex = '210'
  pane.style.pointerEvents = 'none'
}

const removeSafely = (map: LeafletMap, layer: Layer | null) => {
  try { if (layer) map.removeLayer(layer) } catch { /* map already gone */ }
}

export function useAuthorityOverlay({ mapReady, mapInstanceRef, shapes, selected }: Args) {
  const [settlements, setSettlements] = useState<Shape[] | null>(null)
  const allRef = useRef<Layer | null>(null)
  const settRef = useRef<Layer | null>(null)
  const selectedRef = useRef<Layer | null>(null)

  // The settlements' file: loaded once the map is zoomed in, or one is chosen.
  useEffect(() => {
    if (!mapReady || !mapInstanceRef.current || settlements) return
    const map = mapInstanceRef.current
    let alive = true
    const check = () => {
      let zoom = 0
      try { zoom = map.getZoom() } catch { return }
      if (zoom >= SETTLEMENT_ZOOM || selected.settlement !== null) {
        loadSettlements().then((s) => { if (alive) setSettlements(s) }).catch(() => {})
      }
    }
    check()
    try { map.on('zoomend', check) } catch { /* not a full map */ }
    return () => { alive = false; try { map.off('zoomend', check) } catch { /* gone */ } }
  }, [mapReady, mapInstanceRef, settlements, selected.settlement])

  // The authorities' outlines, at every zoom.
  useEffect(() => {
    if (!mapReady || !mapInstanceRef.current || !shapes) return
    const map = mapInstanceRef.current
    let cancelled = false
    ;(async () => {
      const L = await leaflet()
      if (cancelled) return
      ensurePane(map)
      allRef.current = L.polygon(shapes.flatMap(shapeLatLngs) as unknown as [number, number][][][], {
        pane: PANE, interactive: false, fill: false, color: 'rgba(148, 163, 184, 0.5)', weight: 0.9,
      }).addTo(map)
      map.attributionControl?.addAttribution('גבולות שיפוט: משרד הפנים')
    })().catch(() => { /* the lines are an extra — if drawing fails, the map is untouched */ })
    return () => {
      cancelled = true
      removeSafely(map, allRef.current)
      allRef.current = null
      try { map.attributionControl?.removeAttribution('גבולות שיפוט: משרד הפנים') } catch { /* gone */ }
    }
  }, [mapReady, mapInstanceRef, shapes])

  // The settlements' outlines, from zoom 10.
  useEffect(() => {
    if (!mapReady || !mapInstanceRef.current || !settlements) return
    const map = mapInstanceRef.current
    let cancelled = false
    let sync: (() => void) | null = null
    ;(async () => {
      const L = await leaflet()
      if (cancelled) return
      ensurePane(map)
      const layer = L.polygon(settlements.flatMap(shapeLatLngs) as unknown as [number, number][][][], {
        pane: PANE, interactive: false, fill: false, color: 'rgba(148, 163, 184, 0.38)', weight: 0.6, dashArray: '2 3',
      })
      settRef.current = layer
      sync = () => {
        const show = map.getZoom() >= SETTLEMENT_ZOOM
        if (show && !map.hasLayer(layer)) layer.addTo(map)
        if (!show && map.hasLayer(layer)) map.removeLayer(layer)
      }
      sync()
      map.on('zoomend', sync)
    })().catch(() => { /* as above */ })
    return () => {
      cancelled = true
      try { if (sync) map.off('zoomend', sync) } catch { /* gone */ }
      removeSafely(map, settRef.current)
      settRef.current = null
    }
  }, [mapReady, mapInstanceRef, settlements])

  // The chosen authority or settlement.
  const chosen = selected.settlement !== null
    ? settlements?.[selected.settlement] ?? null
    : selected.authority !== null ? shapes?.[selected.authority] ?? null : null
  useEffect(() => {
    if (!mapReady || !mapInstanceRef.current || !chosen) return
    const map = mapInstanceRef.current
    let cancelled = false
    ;(async () => {
      const L = await leaflet()
      if (cancelled) return
      ensurePane(map)
      selectedRef.current = L.polygon(shapeLatLngs(chosen) as unknown as [number, number][][][], {
        pane: PANE, interactive: false, color: '#00E5FF', weight: 2, opacity: 0.9, fillColor: '#00E5FF', fillOpacity: 0.06,
      }).addTo(map)
    })().catch(() => { /* as above */ })
    return () => {
      cancelled = true
      removeSafely(map, selectedRef.current)
      selectedRef.current = null
    }
  }, [mapReady, mapInstanceRef, chosen])

  useBoundaryLabels({ mapReady, mapInstanceRef, authorities: shapes, settlements })
}
