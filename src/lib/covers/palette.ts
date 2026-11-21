/**
 * src/lib/covers/palette.ts  (v0.11.132)
 *
 * The deterministic building blocks of the generated song covers:
 * genre → colour family, a string hash, a seeded random sequence and the
 * per-song palette. Everything here is pure — no Math.random, no Date,
 * no globals — so the server and the browser produce the same cover and
 * hydration never disagrees. Design: docs/design/song-covers.md.
 */

/**
 * Genre → [hue (deg), saturation (%)]. Keys are the Hebrew `GENRES`
 * values stored in `songs.genre` (src/lib/constants.ts).
 *
 * v0.11.132 — spread out from the approved mockup so that genres that
 * sat too close (mizrahi / country / world in orange, jazz / hip-hop in
 * gold, pop / R&B in pink-violet) are told apart: vivid genres get their
 * own hue band; country, classical, metal and "other" are told apart by
 * low saturation instead.
 */
export const COVER_GENRES: Readonly<Record<string, readonly [number, number]>> = {
  'רוק':           [0, 72],
  'מוזיקת עולם':   [20, 85],
  'מזרחית':        [38, 92],
  'היפ-הופ / ראפ': [56, 90],
  'קאנטרי':        [30, 38],
  'קלאסי':         [48, 18],
  'פולק / אקוסטי': [90, 45],
  'רגאיי':         [122, 62],
  'ילדים':         [152, 70],
  'ים-תיכונית':    [176, 68],
  'אלקטרוני':      [196, 90],
  'דתית / פיוט':   [214, 62],
  "ג'אז":          [238, 55],
  'אחר':           [262, 30],
  'R&B / סול':     [282, 60],
  'פופ':           [322, 75],
  'מטאל':          [0, 6],
}

/** No genre, or a genre that is not in the list → neutral grey-violet. */
export const COVER_NEUTRAL: readonly [number, number] = [250, 9]

/** FNV-1a (32-bit) over Unicode code points. */
export function coverHash(str: string): number {
  let h = 2166136261
  for (const c of str) {
    h ^= c.codePointAt(0) as number
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/** xorshift32, warmed up five rounds. Returns numbers in [0, 1). */
export function coverRng(seed: number): () => number {
  let s = seed || 1
  for (let i = 0; i < 5; i++) { s ^= s << 13; s ^= s >>> 17; s ^= s << 5 }
  return () => {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5
    return ((s >>> 0) % 100000) / 100000
  }
}

/** Seed: the song id alone, or `${id}:${variant}` for a variant > 0. */
export function coverSeed(id: string, variant = 0): number {
  return coverHash(id + (variant ? ':' + variant : ''))
}

/** One decimal — keeps the SVG short and the output stable. */
export const f1 = (n: number): number => Math.round(n * 10) / 10

/** hsl → `#rrggbb` (short to write into the SVG; exact enough to see). */
export function hex(h: number, s: number, l: number): string {
  const hh = (((h % 360) + 360) % 360) / 360
  const ss = Math.max(0, Math.min(100, s)) / 100
  const ll = Math.max(0, Math.min(100, l)) / 100
  const q = ll < 0.5 ? ll * (1 + ss) : ll + ss - ll * ss
  const p = 2 * ll - q
  const ch = (t: number) => {
    let x = t
    if (x < 0) x += 1
    if (x > 1) x -= 1
    const v = x < 1 / 6 ? p + (q - p) * 6 * x : x < 1 / 2 ? q : x < 2 / 3 ? p + (q - p) * (2 / 3 - x) * 6 : p
    return Math.round(v * 255).toString(16).padStart(2, '0')
  }
  return `#${ch(hh + 1 / 3)}${ch(hh)}${ch(hh - 1 / 3)}`
}

export interface CoverPalette {
  /** Main hue (genre hue ± a little, per song) and the second hue. */
  h: number
  h2: number
  s: number
  bg1: string
  bg2: string
  dark: string
  mid: string
  light: string
  pale: string
  accent: string
}

/** The [hue, saturation] family of a genre (neutral when unknown/empty). */
export function genreFamily(genre: string | null | undefined): readonly [number, number] {
  return (genre && COVER_GENRES[genre]) || COVER_NEUTRAL
}

/**
 * The song's palette. Always consumes exactly three random numbers,
 * whatever the genre — so the style pick that follows is the same for a
 * song whatever its genre (changing the genre changes only the colours).
 */
export function coverPalette(genre: string | null | undefined, r: () => number): CoverPalette {
  const [H0, S] = genreFamily(genre)
  const h = H0 + (r() * 14 - 7)
  const sg = r() < 0.5 ? 1 : -1
  const h2 = h + sg * (6 + r() * 12)
  return {
    h, h2, s: S,
    bg1: hex(h, S, 24),
    bg2: hex(h2, S, 8),
    dark: hex(h, Math.min(S, 30), 6),
    mid: hex(h, S, 40),
    light: hex(h2, S, 64),
    pale: hex(h, S * 0.55, 86),
    accent: hex(h2 + sg * 6, Math.min(100, S + 10), 56),
  }
}
