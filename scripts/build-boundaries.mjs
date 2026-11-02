#!/usr/bin/env node
/**
 * scripts/build-boundaries.mjs  (v0.11.129 — M-1, boundaries on the map)
 *
 * Builds two generated files from the Ministry of Interior's statutory
 * jurisdiction boundaries (גבולות שיפוט — "muni_vaadim", open data,
 * https://gisdata-moinil.opendata.arcgis.com/datasets/069298e81f8e4e6fb96aa59913c113cd),
 * as packaged one GeoJSON per authority in github.com/tzagim/geojson-israel
 * (folder geojson-israel-municipalities/, already converted to WGS84):
 *   - src/c/map/authorityBoundaries.ts — cities, local and regional councils;
 *   - src/c/map/settlementBoundaries.ts — the settlements (kibbutzim,
 *     moshavim, villages…) inside the regional councils.
 *
 * Usage (from the repo root; the data folder is passed as an argument and
 * only parsed as JSON — nothing in it is executed):
 *   node scripts/build-boundaries.mjs <path>/geojson-israel-municipalities
 *
 * What it does:
 *   - skips "ללא שיפוט" (areas with no jurisdiction);
 *   - authorities: merges every authority's pieces (a regional council comes
 *     as one polygon per settlement) into one outline with polygon-clipping;
 *   - settlements: one shape per settlement of a regional council, linked
 *     to its council;
 *   - drops slivers, simplifies (Douglas–Peucker) to ~30 m, rounds to
 *     0.0001° (~11 m) — the same grid for both, so shared edges line up;
 *   - a label point inside each shape (polylabel), for its name on the map.
 *   Coordinates: integers in ten-thousandths of a degree; each ring is its
 *   first [lat, lng] then the step to each next point (decoded by decodeRing
 *   in src/c/map/boundaryData.ts); a polygon is [outer ring, …holes].
 */
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import polygonClipping from 'polygon-clipping'
import polylabel from 'polylabel'

const SRC = process.argv[2]
if (!SRC) {
  console.error('usage: node scripts/build-boundaries.mjs <geojson-israel-municipalities folder>')
  process.exit(1)
}
const OUT_AUTH = path.resolve('src/c/map/authorityBoundaries.ts')
const OUT_SETT = path.resolve('src/c/map/settlementBoundaries.ts')

const SCALE = 10000 // ten-thousandths of a degree (~11 m)
const PRE = 0.0001 // simplify each piece before merging (~10 m)
const TOL = 0.0003 // final simplification (~30 m)
const MIN_AREA = 2e-7 // drop holes / pieces smaller than this (deg², ~2,000 m²)

const KIND = { 'עירייה': 'city', 'מועצה מקומית': 'local', 'מועצה אזורית': 'regional', 'מועצה מקומית תעשייתית': 'industrial' }

// ── geometry helpers (lng, lat pairs) ──────────────────────────────
function sqSegDist(p, a, b) {
  let x = a[0], y = a[1], dx = b[0] - x, dy = b[1] - y
  if (dx !== 0 || dy !== 0) {
    const t = ((p[0] - x) * dx + (p[1] - y) * dy) / (dx * dx + dy * dy)
    if (t > 1) { x = b[0]; y = b[1] } else if (t > 0) { x += dx * t; y += dy * t }
  }
  dx = p[0] - x; dy = p[1] - y
  return dx * dx + dy * dy
}
function simplify(points, tol) {
  if (points.length <= 4) return points
  const sq = tol * tol
  const keep = new Uint8Array(points.length)
  keep[0] = keep[points.length - 1] = 1
  const stack = [[0, points.length - 1]]
  while (stack.length) {
    const [first, last] = stack.pop()
    let max = 0, idx = -1
    for (let i = first + 1; i < last; i++) {
      const d = sqSegDist(points[i], points[first], points[last])
      if (d > max) { max = d; idx = i }
    }
    if (max > sq) { keep[idx] = 1; stack.push([first, idx], [idx, last]) }
  }
  return points.filter((_, i) => keep[i])
}
function area(ring) {
  let s = 0
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) s += (ring[j][0] - ring[i][0]) * (ring[j][1] + ring[i][1])
  return Math.abs(s / 2)
}
const rs = (v) => Math.round(v * SCALE)
/** Store a ring as its first point then the step to each next one (much shorter text). */
function delta(flat) {
  const out = [flat[0], flat[1]]
  for (let i = 2; i < flat.length; i += 2) out.push(flat[i] - flat[i - 2], flat[i + 1] - flat[i - 1])
  return out
}

/** A shape's polygons ([outer, …holes] in lng/lat) → the stored record, or null. */
function encode(polys) {
  const polygons = []
  let minLat = 90, minLng = 180, maxLat = -90, maxLng = -180
  let biggest = null, biggestArea = 0
  for (const poly of polys) {
    const a = area(poly[0])
    if (a < MIN_AREA) continue
    if (a > biggestArea) { biggestArea = a; biggest = poly }
    const rings = []
    for (const [i, ring] of poly.entries()) {
      if (i > 0 && area(ring) < MIN_AREA) continue
      const flat = []
      let prev = ''
      for (const [lng, lat] of simplify(ring, TOL)) {
        const k = `${rs(lat)},${rs(lng)}`
        if (k === prev) continue
        prev = k
        flat.push(rs(lat), rs(lng))
        minLat = Math.min(minLat, lat); maxLat = Math.max(maxLat, lat)
        minLng = Math.min(minLng, lng); maxLng = Math.max(maxLng, lng)
      }
      if (flat.length >= 8) rings.push(delta(flat))
    }
    if (rings.length) polygons.push(rings)
  }
  if (!polygons.length) return null
  const [lng, lat] = polylabel(biggest, 0.0005)
  return { bbox: [rs(minLat), rs(minLng), rs(maxLat), rs(maxLng)], label: [rs(lat), rs(lng)], polygons }
}
const points = (rec) => rec.polygons.reduce((s, p) => s + p.reduce((t, r) => t + r.length / 2, 0), 0)

// ── read and group ─────────────────────────────────────────────────
const authorities = new Map()
const settlements = []
for (const dir of readdirSync(SRC).sort()) {
  const folder = path.join(SRC, dir)
  if (!statSync(folder).isDirectory()) continue
  for (const file of readdirSync(folder)) {
    if (!file.endsWith('.geojson')) continue
    const fc = JSON.parse(readFileSync(path.join(folder, file), 'utf8'))
    for (const ft of fc.features ?? []) {
      const p = ft.properties ?? {}
      const kind = KIND[p.Sug_Muni]
      if (!kind || !p.Muni_Heb || !ft.geometry) continue
      const raw = ft.geometry.type === 'Polygon' ? [ft.geometry.coordinates] : ft.geometry.type === 'MultiPolygon' ? ft.geometry.coordinates : []
      const polys = raw.map((poly) => poly.map((ring) => simplify(ring, PRE)).filter((ring) => ring.length >= 4)).filter((poly) => poly.length)
      const key = p.Muni_Heb.trim()
      if (!authorities.has(key)) authorities.set(key, { he: key, en: (p.Muni_Eng ?? '').trim(), kind, polys: [] })
      authorities.get(key).polys.push(...polys)
      if (kind === 'regional' && p.Vaad_Heb && p.Vaad_Heb.trim()) {
        settlements.push({ he: p.Vaad_Heb.trim(), en: (p.Vaad_Eng ?? '').trim(), parent: key, polys })
      }
    }
  }
}

// ── authorities ────────────────────────────────────────────────────
const authOut = []
for (const g of [...authorities.values()].sort((a, b) => a.he.localeCompare(b.he, 'he'))) {
  if (!g.polys.length) continue
  const merged = g.polys.length === 1 ? [g.polys[0]] : polygonClipping.union(...g.polys.map((p) => [p]))
  const rec = encode(merged)
  if (rec) authOut.push({ he: g.he, en: g.en, kind: g.kind, ...rec })
}
const authIndex = new Map(authOut.map((a, i) => [a.he, i]))

// ── settlements (merged per name within a council) ─────────────────
const settGroups = new Map()
for (const s of settlements) {
  const k = `${s.parent}|${s.he}`
  if (!settGroups.has(k)) settGroups.set(k, { ...s, polys: [] })
  settGroups.get(k).polys.push(...s.polys)
}
const settOut = []
for (const s of [...settGroups.values()].sort((a, b) => a.he.localeCompare(b.he, 'he'))) {
  if (!authIndex.has(s.parent)) continue
  const merged = s.polys.length === 1 ? [s.polys[0]] : polygonClipping.union(...s.polys.map((p) => [p]))
  const rec = encode(merged)
  if (rec) settOut.push({ he: s.he, en: s.en, parent: authIndex.get(s.parent), ...rec })
}

const SOURCE = ` * From the Ministry of Interior's statutory jurisdiction boundaries (גבולות
 * שיפוט, open data), via github.com/tzagim/geojson-israel. Coordinates are
 * integers in ten-thousandths of a degree (SCALE); each ring is its first
 * [lat, lng] then the step to each next point (decodeRing in boundaryData.ts);
 * a polygon is [outer ring, …holes]; \`label\` is a point inside the shape for
 * its name. Simplified to ~30 m. Not included in the source: Judea and Samaria.`

writeFileSync(OUT_AUTH, `/**
 * src/c/map/authorityBoundaries.ts  (v0.11.129 — M-1)
 *
 * GENERATED DATA — do not edit by hand. Rebuild with
 *   node scripts/build-boundaries.mjs <geojson-israel-municipalities folder>
 *
 * Local authorities — cities, local and regional councils — each merged
 * into one outline. ${authOut.length} authorities, ${authOut.reduce((s, a) => s + points(a), 0)} points.
${SOURCE}
 */
export const SCALE = ${SCALE}

export type AuthorityKind = 'city' | 'local' | 'regional' | 'industrial'

export interface AuthorityShape {
  he: string
  en: string
  kind: AuthorityKind
  /** [minLat, minLng, maxLat, maxLng], in SCALE units. */
  bbox: readonly [number, number, number, number]
  /** [lat, lng] inside the shape, in SCALE units. */
  label: readonly [number, number]
  polygons: ReadonlyArray<ReadonlyArray<ReadonlyArray<number>>>
}

export const AUTHORITIES: ReadonlyArray<AuthorityShape> = [
${authOut.map((a) => `  ${JSON.stringify(a)},`).join('\n')}
]
`)
writeFileSync(OUT_SETT, `/**
 * src/c/map/settlementBoundaries.ts  (v0.11.129 — M-1)
 *
 * GENERATED DATA — do not edit by hand. Rebuild with
 *   node scripts/build-boundaries.mjs <geojson-israel-municipalities folder>
 *
 * The settlements (kibbutzim, moshavim, villages…) inside the regional
 * councils; \`parent\` is the council's index in AUTHORITIES. ${settOut.length} settlements, ${settOut.reduce((s, a) => s + points(a), 0)} points.
${SOURCE}
 */
import type { AuthorityShape } from './authorityBoundaries'

export interface SettlementShape extends Omit<AuthorityShape, 'kind'> {
  /** The regional council's index in AUTHORITIES. */
  parent: number
}

export const SETTLEMENTS: ReadonlyArray<SettlementShape> = [
${settOut.map((s) => `  ${JSON.stringify(s)},`).join('\n')}
]
`)
for (const f of [OUT_AUTH, OUT_SETT]) console.log(`wrote ${f}: ${statSync(f).size} bytes`)
console.log(`authorities ${authOut.length}, settlements ${settOut.length}`)
