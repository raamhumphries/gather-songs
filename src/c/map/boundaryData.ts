import type { AuthorityKind } from './authorityBoundaries'

/**
 * src/c/map/boundaryData.ts  (v0.11.129 — M-1)
 *
 * Loads the generated boundary files on demand — the authorities when the
 * map opens, the settlements only when they're needed (zoomed in, or a
 * regional council chosen) — and decodes them once (the files store each
 * ring as steps from point to point; see scripts/build-boundaries.mjs).
 * The promises are cached, so every hook shares one load.
 */
export interface Shape {
  he: string
  en: string
  /** Authorities only. */
  kind?: AuthorityKind
  /** Settlements only: the regional council's index in the authorities. */
  parent?: number
  /** [minLat, minLng, maxLat, maxLng], in SCALE units. */
  bbox: readonly [number, number, number, number]
  /** A point inside the shape for its name, in degrees. */
  label: readonly [number, number]
  /** [polygon][ring] → absolute flat [lat, lng, …] in SCALE units. */
  polygons: number[][][]
}

export const SCALE = 10000

/** A stored ring (first point, then steps) → absolute flat [lat, lng, …]. */
export function decodeRing(ring: ReadonlyArray<number>): number[] {
  const out = ring.slice(0, 2)
  for (let i = 2; i < ring.length; i += 2) out.push(out[i - 2] + ring[i], out[i - 1] + ring[i + 1])
  return out
}

type Raw = { he: string; en: string; kind?: AuthorityKind; parent?: number; bbox: readonly [number, number, number, number]; label: readonly [number, number]; polygons: ReadonlyArray<ReadonlyArray<ReadonlyArray<number>>> }

export function decodeShapes(list: ReadonlyArray<Raw>): Shape[] {
  return list.map((r) => ({
    he: r.he, en: r.en, kind: r.kind, parent: r.parent, bbox: r.bbox,
    label: [r.label[0] / SCALE, r.label[1] / SCALE] as const,
    polygons: r.polygons.map((poly) => poly.map(decodeRing)),
  }))
}

let authorities: Promise<Shape[]> | null = null
let settlements: Promise<Shape[]> | null = null

export function loadAuthorities(): Promise<Shape[]> {
  authorities ??= import('./authorityBoundaries').then((m) => decodeShapes(m.AUTHORITIES))
  authorities.catch(() => { authorities = null })
  return authorities
}

export function loadSettlements(): Promise<Shape[]> {
  settlements ??= import('./settlementBoundaries').then((m) => decodeShapes(m.SETTLEMENTS))
  settlements.catch(() => { settlements = null })
  return settlements
}
