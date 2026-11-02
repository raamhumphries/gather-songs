'use client'

import { useEffect, type MutableRefObject } from 'react'
import type { Map as LeafletMap } from 'leaflet'
import { useTranslation } from '@/i18n/I18nProvider'
import { placesForZoom } from './mapOutline'
import { labelBox, placeLabels, sameName, type LabelCandidate } from './labelPlacement'
import { shapeName } from './authorityGeo'
import type { Shape } from './boundaryData'

/**
 * src/c/map/useBoundaryLabels.ts  (v0.11.129 — M-1)
 *
 * The names of the cities, councils and (from zoom 10) settlements, at every
 * zoom, without overlaps (./labelPlacement.ts). The map's own city names
 * (mapOutline.ts, drawn by useLeafletMap — untouched) count as taken space,
 * and a name they already show isn't repeated. Redrawn after every move /
 * zoom, in their own pane that never takes clicks. Called from
 * useAuthorityOverlay — nothing new in CreatorMap (Convention #27).
 */
const PANE = 'boundaryLabels'
export const SETTLEMENT_ZOOM = 10

const STYLE: Record<string, string> = {
  city: 'font-size:12px;font-weight:700;color:rgba(241,245,249,0.85)',
  local: 'font-size:11px;font-weight:600;color:rgba(226,232,240,0.72)',
  industrial: 'font-size:10px;font-weight:600;color:rgba(203,213,225,0.6)',
  regional: 'font-size:11px;font-weight:600;font-style:italic;color:rgba(165,243,252,0.62)',
  settlement: 'font-size:10px;font-weight:500;color:rgba(203,213,225,0.62)',
}
const SIZE: Record<string, number> = { city: 12, local: 11, industrial: 10, regional: 11, settlement: 10 }
const RANK: Record<string, number> = { city: 0, local: 1, industrial: 2, regional: 3, settlement: 4 }

const esc = (s: string) => s.replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`)
const bboxArea = (s: Shape) => (s.bbox[2] - s.bbox[0]) * (s.bbox[3] - s.bbox[1])

interface Args {
  mapReady: boolean
  mapInstanceRef: MutableRefObject<LeafletMap | null>
  authorities: Shape[] | null
  settlements: Shape[] | null
}

export function useBoundaryLabels({ mapReady, mapInstanceRef, authorities, settlements }: Args) {
  const { locale } = useTranslation()

  useEffect(() => {
    if (!mapReady || !mapInstanceRef.current || !authorities) return
    const map = mapInstanceRef.current
    let cancelled = false
    let frame = 0
    let redraw: (() => void) | null = null
    let group: import('leaflet').LayerGroup | null = null

    // Priority order, once: cities, local, industrial, regional, settlements; bigger first.
    const ordered = [
      ...authorities.map((s, i) => ({ s, key: `a${i}`, tier: s.kind ?? 'local' })),
      ...(settlements ?? []).map((s, i) => ({ s, key: `s${i}`, tier: 'settlement' })),
    ].sort((a, b) => RANK[a.tier] - RANK[b.tier] || bboxArea(b.s) - bboxArea(a.s))

    ;(async () => {
      const Lmod = await import('leaflet')
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const L = ((Lmod as any).default ?? Lmod) as typeof import('leaflet')
      if (cancelled) return
      if (!map.getPane(PANE)) {
        const pane = map.createPane(PANE)
        pane.style.zIndex = '340'
        pane.style.pointerEvents = 'none'
      }
      group = L.layerGroup().addTo(map)
      const draw = () => {
        if (!group) return
        const zoom = map.getZoom()
        const size = map.getSize()
        const places = placesForZoom(zoom)
        const obstacles = places.map((p) => {
          const pt = map.latLngToContainerPoint([p.lat, p.lng])
          return labelBox({ text: locale === 'en' ? p.en : p.he, x: pt.x, y: pt.y, size: 11 })
        })
        const candidates: (LabelCandidate & { tier: string })[] = []
        for (const o of ordered) {
          if (o.tier === 'settlement' && zoom < SETTLEMENT_ZOOM) continue
          if (places.some((p) => sameName(p.he, o.s.he))) continue
          const pt = map.latLngToContainerPoint([o.s.label[0], o.s.label[1]])
          candidates.push({ key: o.key, text: shapeName(o.s, locale), x: pt.x, y: pt.y, size: SIZE[o.tier], tier: o.tier })
        }
        const placed = placeLabels(candidates, obstacles, { w: size.x, h: size.y }) as (LabelCandidate & { tier: string })[]
        group.clearLayers()
        for (const c of placed) {
          L.marker(map.containerPointToLatLng([c.x, c.y]), {
            pane: PANE, interactive: false, keyboard: false,
            icon: L.divIcon({
              className: 'map-boundary-label',
              html: `<span style="position:absolute;transform:translate(-50%,-50%);white-space:nowrap;pointer-events:none;text-shadow:0 1px 3px rgba(0,0,0,0.95);${STYLE[c.tier]}">${esc(c.text)}</span>`,
              iconSize: [0, 0],
            }),
          }).addTo(group)
        }
      }
      redraw = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(draw) }
      draw()
      map.on('moveend', redraw)
    })().catch(() => { /* names are an extra — if drawing fails, the map is untouched */ })

    return () => {
      cancelled = true
      cancelAnimationFrame(frame)
      try {
        if (redraw) map.off('moveend', redraw)
        if (group) map.removeLayer(group)
      } catch { /* map already gone */ }
    }
  }, [mapReady, mapInstanceRef, authorities, settlements, locale])
}
