#!/usr/bin/env node
/**
 * scripts/build-boundaries.mjs  (v0.11.129 — M-1, local-authority boundaries on the map)
 *
 * Builds src/c/map/authorityBoundaries.ts from the Ministry of Interior's
 * statutory jurisdiction boundaries (גבולות שיפוט — "muni_vaadim", open data,
 * https://gisdata-moinil.opendata.arcgis.com/datasets/069298e81f8e4e6fb96aa59913c113cd),
 * as packaged one GeoJSON per authority in github.com/tzagim/geojson-israel
 * (folder geojson-israel-municipalities/, already converted to WGS84).
 *
 * Usage (from the repo root; the data folder is passed as an argument and
 * only parsed as JSON — nothing in it is executed):
 *   node scripts/build-boundaries.mjs <path>/geojson-israel-municipalities
 *
 * What it does:
 *   - skips "ללא שיפוט" (areas with no jurisdiction);
 *   - merges every authority's pieces (a regional council comes as one
 *     polygon per local committee) into one outline with polygon-clipping;
 *   - drops slivers left between pieces, simplifies (Douglas–Peucker) to
 *     ~150 m and rounds to 0.001° — enough for a country map, and small;
 *   - writes each authority: Hebrew + English name, kind, bounding box and
 *     polygons as flat [lat, lng, lat, lng…] arrays in thousandths of a degree.
 */
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import polygonClipping from 'polygon-clipping'

const SRC = process.argv[2]
if (!SRC) {
  console.error('usage: node scripts/build-boundaries.mjs <geojson-israel-municipalities folder>')
  process.exit(1)
}
const OUT = path.resolve('src/c/map/authorityBoundaries.ts')

const PRE = 0.0003 // simplify each piece before merging (~30 m)
const TOL = 0.0015 // final simplification (~150 m)
const MIN_HOLE = 2e-6 // drop holes / pieces smaller than this (deg², ~0.02 km²)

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
const r3 = (v) => Math.round(v * 1000)

// ── read and group ─────────────────────────────────────────────────
const groups = new Map()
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
      const polys = ft.geometry.type === 'Polygon' ? [ft.geometry.coordinates] : ft.geometry.type === 'MultiPolygon' ? ft.geometry.coordinates : []
      const key = p.Muni_Heb.trim()
      if (!groups.has(key)) groups.set(key, { he: key, en: (p.Muni_Eng ?? '').trim(), kind, polys: [] })
      for (const poly of polys) {
        const rings = poly.map((ring) => simplify(ring, PRE)).filter((ring) => ring.length >= 4)
        if (rings.length) groups.get(key).polys.push(rings)
      }
    }
  }
}

// ── merge, clean, simplify, encode ─────────────────────────────────
const out = []
let points = 0
for (const g of [...groups.values()].sort((a, b) => a.he.localeCompare(b.he, 'he'))) {
  if (!g.polys.length) continue
  const merged = g.polys.length === 1 ? [g.polys[0]] : polygonClipping.union(...g.polys.map((p) => [p]))
  const polygons = []
  let minLat = 90, minLng = 180, maxLat = -90, maxLng = -180
  for (const poly of merged) {
    if (area(poly[0]) < MIN_HOLE) continue
    const rings = []
    for (const [i, ring] of poly.entries()) {
      if (i > 0 && area(ring) < MIN_HOLE) continue
      const flat = []
      let prev = ''
      for (const [lng, lat] of simplify(ring, TOL)) {
        const k = `${r3(lat)},${r3(lng)}`
        if (k === prev) continue
        prev = k
        flat.push(r3(lat), r3(lng))
        minLat = Math.min(minLat, lat); maxLat = Math.max(maxLat, lat)
        minLng = Math.min(minLng, lng); maxLng = Math.max(maxLng, lng)
      }
      if (flat.length >= 8) rings.push(flat)
    }
    if (rings.length) { polygons.push(rings); points += rings.reduce((s, r) => s + r.length / 2, 0) }
  }
  if (!polygons.length) continue
  out.push({ he: g.he, en: g.en, kind: g.kind, bbox: [r3(minLat), r3(minLng), r3(maxLat), r3(maxLng)], polygons })
}

const header = `/**
 * src/c/map/authorityBoundaries.ts  (v0.11.129 — M-1)
 *
 * GENERATED DATA — do not edit by hand. Rebuild with
 *   node scripts/build-boundaries.mjs <geojson-israel-municipalities folder>
 *
 * Local-authority boundaries (cities, local and regional councils) from the
 * Ministry of Interior's statutory jurisdiction boundaries (גבולות שיפוט,
 * open data), via github.com/tzagim/geojson-israel. Each authority merged
 * into one outline, simplified to ~150 m. Coordinates are integers in
 * thousandths of a degree, flat [lat, lng, lat, lng, …]; a polygon is
 * [outer ring, …holes]. ${out.length} authorities, ${points} points.
 * Not included in the source: Judea and Samaria.
 */
export type AuthorityKind = 'city' | 'local' | 'regional' | 'industrial'

export interface AuthorityShape {
  he: string
  en: string
  kind: AuthorityKind
  /** [minLat, minLng, maxLat, maxLng], thousandths of a degree. */
  bbox: readonly [number, number, number, number]
  polygons: ReadonlyArray<ReadonlyArray<ReadonlyArray<number>>>
}

export const AUTHORITIES: ReadonlyArray<AuthorityShape> = [
`
const body = out.map((a) => `  ${JSON.stringify(a)},`).join('\n')
writeFileSync(OUT, `${header}${body}\n]\n`)
console.log(`wrote ${OUT}: ${out.length} authorities, ${points} points, ${statSync(OUT).size} bytes`)
