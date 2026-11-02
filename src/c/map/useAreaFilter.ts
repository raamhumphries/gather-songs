'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import type { MapCreator } from '@/t/database'
import { loadAuthorities, loadSettlements, type Shape } from './boundaryData'
import { shapeIndexAt } from './authorityGeo'

/**
 * src/c/map/useAreaFilter.ts  (v0.11.129 — M-1)
 *
 * "Only in <city / council / settlement>" on the map. The authorities
 * (cities, local and regional councils) load when the map opens; choosing a
 * regional council loads its settlements (kibbutzim, moshavim, villages) and
 * offers them as a second choice. Creators are placed by their map location
 * (point in polygon); the choices are the places that have creators, with
 * counts.
 *
 * Added beside the map's existing filters without touching them
 * (Convention #27): `apply` runs after the other filters and returns the very
 * same array when nothing is chosen; `apply` / `clear` stay the same
 * functions while nothing changes.
 */
export interface AreaCount {
  index: number
  count: number
}

export interface AreaSelection {
  authority: number | null
  settlement: number | null
}

const NONE: AreaSelection = { authority: null, settlement: null }

function countBy(ids: Iterable<number | null>, name: (i: number) => string): AreaCount[] {
  const n = new Map<number, number>()
  for (const i of ids) if (i !== null) n.set(i, (n.get(i) ?? 0) + 1)
  return [...n.entries()]
    .map(([index, count]) => ({ index, count }))
    .sort((a, b) => b.count - a.count || name(a.index).localeCompare(name(b.index), 'he'))
}

export function useAreaFilter(creators: MapCreator[]) {
  const [shapes, setShapes] = useState<Shape[] | null>(null)
  const [settlements, setSettlements] = useState<Shape[] | null>(null)
  const [selected, setSelection] = useState<AreaSelection>(NONE)

  useEffect(() => {
    let alive = true
    loadAuthorities().then((s) => { if (alive) setShapes(s) }).catch(() => { /* no boundaries → no area filter */ })
    return () => { alive = false }
  }, [])

  const regionalChosen = selected.authority !== null && shapes?.[selected.authority]?.kind === 'regional'
  useEffect(() => {
    if (!regionalChosen || settlements) return
    let alive = true
    loadSettlements().then((s) => { if (alive) setSettlements(s) }).catch(() => {})
    return () => { alive = false }
  }, [regionalChosen, settlements])

  const areaOf = useMemo(
    () => (shapes ? new Map(creators.map((c) => [c.id, shapeIndexAt(c.map_lat, c.map_lng, shapes)])) : null),
    [shapes, creators],
  )

  /** Authorities with creators, most first (then by name). */
  const counts = useMemo<AreaCount[]>(
    () => (areaOf && shapes ? countBy(areaOf.values(), (i) => shapes[i].he) : []),
    [areaOf, shapes],
  )

  /** Inside the chosen regional council: each of its creators' settlement. */
  const settlementOf = useMemo(() => {
    if (!regionalChosen || !settlements || !areaOf) return null
    const council = selected.authority
    const out = new Map<string, number | null>()
    for (const c of creators) {
      if (areaOf.get(c.id) !== council) continue
      out.set(c.id, shapeIndexAt(c.map_lat, c.map_lng, settlements, (s) => s.parent === council))
    }
    return out
  }, [regionalChosen, settlements, areaOf, creators, selected.authority])

  const settlementCounts = useMemo<AreaCount[]>(
    () => (settlementOf && settlements ? countBy(settlementOf.values(), (i) => settlements[i].he) : []),
    [settlementOf, settlements],
  )

  const apply = useCallback(
    (list: MapCreator[]) => {
      if (selected.settlement !== null && settlementOf) return list.filter((c) => settlementOf.get(c.id) === selected.settlement)
      if (selected.authority !== null && areaOf) return list.filter((c) => areaOf.get(c.id) === selected.authority)
      return list
    },
    [selected, areaOf, settlementOf],
  )

  const selectAuthority = useCallback((index: number | null) => setSelection({ authority: index, settlement: null }), [])
  const selectSettlement = useCallback((index: number | null) => setSelection((s) => ({ ...s, settlement: index })), [])
  const clear = useCallback(() => setSelection(NONE), [])

  return {
    shapes, settlements, counts, settlementCounts, selected,
    selectAuthority, selectSettlement, clear, apply,
    activeCount: selected.authority === null ? 0 : 1,
  }
}

export type AreaFilter = ReturnType<typeof useAreaFilter>
