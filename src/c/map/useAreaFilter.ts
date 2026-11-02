'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import type { MapCreator } from '@/t/database'
import type { AuthorityShape } from './authorityBoundaries'
import { authorityIndexAt } from './authorityGeo'

/**
 * src/c/map/useAreaFilter.ts  (v0.11.129 — M-1)
 *
 * "Only in <city / local authority>" on the map. The boundaries
 * (./authorityBoundaries.ts, ~180 KB) are loaded only when the map opens.
 * Each creator is placed in an authority by their map location
 * (point-in-polygon); the choices are the authorities that have creators,
 * with counts.
 *
 * Added beside the map's existing filters without touching them
 * (Convention #27): `apply` runs after the other filters and returns the
 * very same array when no authority is chosen; `apply` / `clear` stay the
 * same functions while nothing changes.
 */
export interface AreaCount {
  index: number
  count: number
}

export function useAreaFilter(creators: MapCreator[]) {
  const [shapes, setShapes] = useState<ReadonlyArray<AuthorityShape> | null>(null)
  const [selected, setSelected] = useState<number | null>(null)

  useEffect(() => {
    let alive = true
    import('./authorityBoundaries')
      .then((m) => { if (alive) setShapes(m.AUTHORITIES) })
      .catch(() => { /* no boundaries → no area filter; the map works as before */ })
    return () => { alive = false }
  }, [])

  const areaOf = useMemo(
    () => (shapes ? new Map(creators.map((c) => [c.id, authorityIndexAt(c.map_lat, c.map_lng, shapes)])) : null),
    [shapes, creators],
  )

  /** Authorities with creators, most first (then by name). */
  const counts = useMemo<AreaCount[]>(() => {
    if (!areaOf || !shapes) return []
    const n = new Map<number, number>()
    for (const i of areaOf.values()) if (i !== null) n.set(i, (n.get(i) ?? 0) + 1)
    return [...n.entries()]
      .map(([index, count]) => ({ index, count }))
      .sort((a, b) => b.count - a.count || shapes[a.index].he.localeCompare(shapes[b.index].he, 'he'))
  }, [areaOf, shapes])

  const apply = useCallback(
    (list: MapCreator[]) => (selected === null || !areaOf ? list : list.filter((c) => areaOf.get(c.id) === selected)),
    [selected, areaOf],
  )
  const clear = useCallback(() => setSelected(null), [])

  return { shapes, counts, selected, setSelected, clear, apply, activeCount: selected === null ? 0 : 1 }
}
