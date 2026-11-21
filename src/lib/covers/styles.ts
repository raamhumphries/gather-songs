/**
 * src/lib/covers/styles.ts  (v0.11.132)
 *
 * The nine cover styles. Each one draws on a 400×400 canvas and keeps
 * its key content inside roughly x 50..350, y 100..300 — square slots
 * (song page, search, profile, link preview) show the whole square, the
 * wide song card shows the middle band (`preserveAspectRatio` slice).
 *
 * A style is `draw(r, P) → { defs?, body }`: `r` is the song's seeded
 * random sequence, `P` its palette. Every cover is its own SVG document
 * (rendered through an <img> data URI), so the short ids used in `defs`
 * never collide on the page.
 *
 * Output size matters (a /songs page holds up to 48 covers inline), so
 * repeated shapes go through <use>, <pattern> and shared group
 * attributes instead of being written out one by one.
 */

import { f1, hex, type CoverPalette } from './palette'

export const COVER_STYLE_KEYS = [
  'radial', 'lissajous', 'strings', 'piano', 'staff', 'landscape', 'ripples', 'vu', 'bauhaus',
] as const
export type CoverStyle = (typeof COVER_STYLE_KEYS)[number]

export interface StyleOutput { defs?: string; body: string }
type Draw = (r: () => number, P: CoverPalette) => StyleOutput

const W = 400, H = 400, CX = 200, CY = 200

/** Sound circle — a circular visualiser, like a pulsing speaker. */
const radial: Draw = (r, P) => {
  const cx = f1(CX + r() * 60 - 30), N = 84
  const k1 = 2 + Math.floor(r() * 5), k2 = 5 + Math.floor(r() * 7), p1 = r() * 6, p2 = r() * 6
  let rings = ''
  for (const [rr, w, o] of [[190, 1, 0.05], [150, 1, 0.07], [112, 1, 0.1], [86, 18, 0.08]])
    rings += `<circle cx="${cx}" cy="${CY}" r="${rr}" stroke-width="${w}" stroke-opacity="${o}"/>`
  let pale = '', acc = ''
  for (let i = 0; i < N; i++) {
    const t = (i / N) * Math.PI * 2
    const L = 10 + 56 * (0.5 + 0.5 * Math.sin(t * k1 + p1)) * (0.55 + 0.45 * Math.sin(t * k2 + p2))
    const seg = `M${f1(cx + 40 * Math.cos(t))} ${f1(CY + 40 * Math.sin(t))}L${f1(cx + (40 + L) * Math.cos(t))} ${f1(CY + (40 + L) * Math.sin(t))}`
    if (i % 7 === 0) acc += seg
    else pale += seg
  }
  return {
    body: `<g fill="none" stroke="${P.light}">${rings}</g>`
      + `<g stroke-width="2.6" stroke-linecap="round" stroke-opacity=".9"><path d="${pale}" stroke="${P.pale}"/><path d="${acc}" stroke="${P.accent}"/></g>`
      + `<circle cx="${cx}" cy="${CY}" r="30" fill="${P.mid}"/><circle cx="${cx}" cy="${CY}" r="10" fill="${P.dark}"/>`,
  }
}

/** Oscilloscope — the Lissajous figure two tones draw together. */
const lissajous: Draw = (r, P) => {
  const pairs = [[1, 2], [2, 3], [3, 4], [3, 5], [4, 5], [1, 3], [2, 5], [5, 6], [3, 7]]
  const [a, b] = pairs[Math.floor(r() * pairs.length)]
  const d = r() * Math.PI
  const pts: string[] = []
  for (let i = 0; i <= 540; i++) {
    const t = (i / 540) * Math.PI * 2
    pts.push(`${f1(CX + 150 * Math.sin(a * t + d))} ${f1(CY + 100 * Math.sin(b * t))}`)
  }
  let grid = ''
  for (let v = 25; v < W; v += 25) grid += `M${v} 0V${H}M0 ${v}H${W}`
  return {
    defs: `<path id="q" d="M${pts.join('L')}" fill="none"/><filter id="g" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="4"/></filter>`,
    body: `<path d="${grid}" stroke="${P.light}" stroke-opacity=".06"/>`
      + `<use href="#q" stroke="${P.accent}" stroke-width="7" stroke-opacity=".35" filter="url(#g)"/>`
      + `<use href="#q" stroke="${P.pale}" stroke-width="1.6"/>`,
  }
}

/** Strings — vibrating guitar strings over the sound hole. */
const strings: Draw = (r, P) => {
  const rot = f1(r() * 16 - 8), hx = f1(110 + r() * 180)
  let env = '', lines = ''
  for (let i = 0; i < 10; i++) {
    const y0 = 20 + i * 40, k = 1 + Math.floor(r() * 4), A = 3 + r() * 12
    const x0 = -80, hw = 560 / k
    // A standing wave's blur: one quadratic arc per half-wave, out and back.
    let p = `M${x0} ${y0}`
    for (let j = 0; j < k; j++) p += `Q${f1(x0 + hw * (j + 0.5))} ${f1(y0 - 2 * A * (j % 2 ? -1 : 1))} ${f1(x0 + hw * (j + 1))} ${y0}`
    for (let j = k - 1; j >= 0; j--) p += `Q${f1(x0 + hw * (j + 0.5))} ${f1(y0 + 2 * A * (j % 2 ? -1 : 1))} ${f1(x0 + hw * j)} ${y0}`
    env += p + 'Z'
    lines += `<path d="M-80 ${y0}H480" stroke-width="${f1(0.8 + (i % 6) * 0.35)}"/>`
  }
  return {
    body: `<circle cx="${hx}" cy="${CY}" r="64" fill="${P.dark}" fill-opacity=".55"/>`
      + `<g fill="none" stroke="${P.light}"><circle cx="${hx}" cy="${CY}" r="72" stroke-opacity=".25" stroke-width="5"/><circle cx="${hx}" cy="${CY}" r="84" stroke-opacity=".12" stroke-width="2"/></g>`
      + `<g transform="rotate(${rot} ${CX} ${CY})"><path d="${env}" fill="${P.light}" fill-opacity=".14"/><g stroke="${P.pale}" stroke-opacity=".9">${lines}</g></g>`,
  }
}

/** Keys — a tilted keyboard with a few keys "pressed", like a chord. */
const piano: Draw = (r, P) => {
  const rot = f1(r() * 50 - 25)
  const pressed = new Set([Math.floor(r() * 12) + 8, Math.floor(r() * 12) + 8, Math.floor(r() * 12) + 8])
  let whites = '', blacks = ''
  for (let i = 0, x = -300; x < 700; x += 30, i++) {
    whites += pressed.has(i) ? `<use href="#w" x="${x}" fill="${P.accent}" fill-opacity=".95"/>` : `<use href="#w" x="${x}"/>`
    if ([0, 1, 3, 4, 5].includes(i % 7)) blacks += `<use href="#k" x="${x}"/>`
  }
  return {
    defs: `<rect id="w" y="-150" width="28" height="700" rx="3"/><rect id="k" x="21" y="-150" width="17" height="420" rx="2"/>`
      + `<linearGradient id="f" x1="0" y1="0" x2="0" y2="1"><stop offset=".4" stop-opacity="0"/><stop offset="1" stop-opacity=".6"/></linearGradient>`,
    body: `<g transform="rotate(${rot} ${CX} ${CY})"><g fill="${hex(P.h, P.s * 0.35, 82)}" fill-opacity=".78">${whites}</g><g fill="${P.dark}">${blacks}</g></g>`
      + `<rect width="${W}" height="${H}" fill="${P.mid}" fill-opacity=".25"/><rect width="${W}" height="${H}" fill="url(#f)"/>`,
  }
}

/** Flowing staff — a music staff curling like a ribbon, with notes. */
const staff: Draw = (r, P) => {
  const A = 18 + r() * 28, fr = ((1 + r() * 1.4) * Math.PI * 2) / W, ph = r() * 6.28, c = CY + r() * 24 - 12
  const yy = (x: number, o: number) => c + o + A * Math.sin(fr * x + ph)
  const pts: string[] = []
  for (let x = -10; x <= W + 10; x += 6) pts.push(`${x} ${f1(yy(x, 0))}`)
  let echoes = ''
  for (const off of [-125, 125]) for (const o of [-8, 0, 8]) echoes += `<use href="#s" y="${off + o}"/>`
  let staffLines = ''
  for (const o of [-16, -8, 0, 8, 16]) staffLines += `<use href="#s" y="${o}"/>`
  let heads = '', stems = ''
  for (let x = 340; x > 60; x -= 30 + r() * 16) {
    const li = Math.floor(r() * 9) - 4, y = f1(yy(x, li * 4)), up = li < 0, sx = f1(up ? x - 5.6 : x + 5.6)
    heads += `<ellipse cx="${f1(x)}" cy="${y}" rx="6.4" ry="4.6" transform="rotate(-20 ${f1(x)} ${y})" fill="${r() < 0.2 ? P.accent : P.pale}"/>`
    stems += `M${sx} ${y}V${f1(up ? y + 26 : y - 26)}`
  }
  return {
    defs: `<path id="s" d="M${pts.join('L')}" fill="none"/>`,
    body: `<g stroke="${P.pale}" stroke-opacity=".14">${echoes}</g>`
      + `<use href="#s" stroke="${P.light}" stroke-opacity=".08" stroke-width="52"/>`
      + `<g stroke="${P.pale}" stroke-opacity=".55" stroke-width="1.2">${staffLines}</g>`
      + `<path d="${stems}" stroke="${P.pale}" stroke-width="1.4"/>${heads}`,
  }
}

/** Soundscape — mountains made of sound waves, with a sun or moon. */
const landscape: Draw = (r, P) => {
  const sx = f1(90 + r() * 220), sy = f1(130 + r() * 40), sr = f1(28 + r() * 16)
  let g = `<circle cx="${sx}" cy="${sy}" r="${f1(sr + 18)}" fill="${P.accent}" fill-opacity=".15"/><circle cx="${sx}" cy="${sy}" r="${sr}" fill="${r() < 0.5 ? P.accent : P.pale}" fill-opacity=".95"/>`
  for (let L = 0; L < 4; L++) {
    const base = 236 + L * 40, amp = 80 - L * 12, k1 = r() * 0.05 + 0.02, k2 = r() * 0.15 + 0.08, p1 = r() * 6, p2 = r() * 6
    let p = `M-10 ${H}`
    for (let x = -10; x <= W + 10; x += 5) {
      const v = Math.abs(Math.sin(x * k1 + p1)) * (0.55 + 0.45 * Math.sin(x * k2 + p2))
      p += `L${x} ${f1(base - amp * v)}`
    }
    g += `<path d="${p}L${W + 10} ${H}Z" fill="${shade(P, L)}"/>`
  }
  return { body: g }
}
const shade = (P: CoverPalette, L: number) => hex(P.h + L * 3, P.s, 34 - L * 8)

/** Ripples — two sound sources interfering, like stones dropped in water. */
const ripples: Draw = (r, P) => {
  const x1 = f1(90 + r() * 90), y1 = f1(130 + r() * 140), x2 = f1(220 + r() * 90), y2 = f1(130 + r() * 140), st = f1(10 + r() * 5)
  let g = ''
  for (const [x, y, c] of [[x1, y1, P.pale], [x2, y2, P.light]] as const) {
    g += `<g transform="translate(${x} ${y})" stroke="${c}">`
    for (let rr = st; rr < 520; rr += st) g += `<circle r="${f1(rr)}" stroke-opacity="${Math.round(Math.max(0.08, 0.5 - rr / 900) * 100) / 100}"/>`
    g += '</g>'
  }
  return {
    body: `<g fill="none" stroke-width="1.3">${g}</g><g fill="${P.accent}"><circle cx="${x1}" cy="${y1}" r="6"/><circle cx="${x2}" cy="${y2}" r="6"/></g>`,
  }
}

/** VU meter — an LED level meter at one moment of the song, with a reflection. */
const vu: Draw = (r, P) => {
  const n = 17, x0 = 50, cw = 13, step = 18, seg = 16, sh = 8, pitch = 11, base = 300
  const k = r() * 0.6 + 0.25, ph = r() * 6, k2 = r() * 1.3 + 0.6, ph2 = r() * 6
  // Segment j of a column sits at y = base - (j + 1) * pitch; the patterns
  // repeat one segment per tile, aligned to those rows (289 mod 11 = 3).
  const tile = (id: string, y: number, fill: string) =>
    `<pattern id="${id}" x="${x0}" y="${y}" width="${step}" height="${pitch}" patternUnits="userSpaceOnUse"><rect width="${cw}" height="${sh}" rx="1.5" fill="${fill}"/></pattern>`
  const zone = (x: number, a: number, b: number, id: string) =>
    b > a ? `<rect x="${x}" y="${base - b * pitch}" width="${cw}" height="${(b - a) * pitch}" fill="url(#${id})"/>` : ''
  let track = '', lit = '', refl = '', peaks = ''
  for (let i = 0; i < n; i++) {
    const v = 0.25 + 0.75 * Math.abs(Math.sin(i * k + ph)) * (0.6 + 0.4 * Math.sin(i * k2 + ph2))
    const on = Math.max(2, Math.round(v * seg)), x = x0 + i * step
    track += `<rect x="${x}" y="${base - seg * pitch}" width="${cw}" height="${seg * pitch}"/>`
    lit += zone(x, 0, Math.min(on, seg - 7), 'l') + zone(x, seg - 7, Math.min(on, seg - 3), 't') + zone(x, seg - 3, on, 'a')
    refl += `<rect x="${x}" y="${base + 4}" width="${cw}" height="${Math.min(on, 6) * pitch}"/>`
    const pk = Math.min(seg - 1, on + 1 + Math.floor(r() * 2))
    peaks += `<rect x="${x}" y="${base - (pk + 1) * pitch}" width="${cw}" height="2.5"/>`
  }
  return {
    defs: tile('t', 3, P.pale) + tile('l', 3, P.light) + tile('a', 3, P.accent) + tile('r', 7, P.light)
      + `<linearGradient id="mg" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="#262626"/></linearGradient>`
      + `<mask id="m" maskUnits="userSpaceOnUse" x="0" y="${base}" width="${W}" height="80"><rect y="${base + 4}" width="${W}" height="66" fill="url(#mg)"/></mask>`,
    body: `<g fill="url(#t)" fill-opacity=".07">${track}</g><g fill-opacity=".95">${lit}</g>`
      + `<g fill="url(#r)" fill-opacity=".16" mask="url(#m)">${refl}</g><g fill="${P.pale}" fill-opacity=".85">${peaks}</g>`,
  }
}

/** Geometric poster — a gig-poster composition on a 4×4 grid. */
const bauhaus: Draw = (r, P) => {
  const cols = [P.mid, P.light, P.accent, P.pale, P.dark]
  const pick = () => cols[Math.floor(r() * cols.length)]
  let g = ''
  for (let gx = 0; gx < 4; gx++) for (let gy = 0; gy < 4; gy++) {
    const x = gx * 100, y = gy * 100, t = Math.floor(r() * 7), rot = Math.floor(r() * 4) * 90, ox = x + 50, oy = y + 50
    if (r() < 0.35) g += `<rect x="${x}" y="${y}" width="100" height="100" fill="${pick()}" fill-opacity=".35"/>`
    let s = ''
    if (t === 0) s = `<path d="M${x} ${y + 100}A100 100 0 0 1 ${x + 100} ${y}L${x} ${y}Z" fill="${pick()}"/>`
    else if (t === 1) s = `<path d="M${x + 6} ${oy}A44 44 0 0 1 ${x + 94} ${oy}Z" fill="${pick()}"/>`
    else if (t === 2) s = `<circle cx="${ox}" cy="${oy}" r="34" fill="${pick()}"/>`
    else if (t === 3) { let d = ''; for (let i = 0; i < 5; i++) d += `M${x + 10} ${y + 16 + i * 16}H${x + 90}`; s = `<path d="${d}" stroke="${P.pale}" stroke-opacity=".8" stroke-width="8"/>` }
    else if (t === 4) s = `<circle cx="${ox}" cy="${oy}" r="34" fill="none" stroke="${pick()}" stroke-width="10"/>`
    else if (t === 5) s = `<path d="M${x + 8} ${y + 92}L${ox} ${y + 8}L${x + 92} ${y + 92}Z" fill="${pick()}"/>`
    if (s) g += rot ? `<g transform="rotate(${rot} ${ox} ${oy})">${s}</g>` : s
  }
  return { body: g }
}

export const COVER_STYLES: Readonly<Record<CoverStyle, Draw>> = {
  radial, lissajous, strings, piano, staff, landscape, ripples, vu, bauhaus,
}
