/**
 * src/lib/covers/index.ts  (v0.11.132)
 *
 * Generated song covers — what a song shows when its owner did not upload
 * a cover image. The genre picks the colour family; the song id picks the
 * style (one of nine), the exact shade and the details, so a song keeps
 * the same cover forever (also when its title changes). No title on the
 * cover. An uploaded `cover_url` always wins — callers check it first.
 *
 *   generateCoverSvg({ id, genre })  → an SVG document (string)
 *   coverDataUri({ id, genre })      → `data:image/svg+xml,…` for <img src>
 *
 * Rendered through <img> (see `src/c/ui/SongCover.tsx`): every cover is its
 * own document, so ids inside it never collide, the page's DOM stays small,
 * and no `dangerouslySetInnerHTML` is needed. The link-preview image
 * (`next/og`) uses the same data URI.
 *
 * `style` / `variant` are already accepted for stage 2 (the owner picks a
 * style and "shuffles"); stage 1 never passes them. Design + decisions:
 * docs/design/song-covers.md.
 */

import { coverPalette, coverRng, coverSeed } from './palette'
import { COVER_STYLES, COVER_STYLE_KEYS, type CoverStyle } from './styles'

export { COVER_STYLE_KEYS, type CoverStyle } from './styles'
export { COVER_GENRES, COVER_NEUTRAL, coverHash, coverPalette, coverRng, coverSeed, genreFamily } from './palette'

export interface CoverInput {
  /** The song id (`songs.id`). */
  id: string
  /** `songs.genre` — the Hebrew genre value; empty / unknown → neutral. */
  genre?: string | null
  /** Stage 2: the owner's chosen style. Missing / unknown → automatic. */
  style?: string | null
  /** Stage 2: the owner's "shuffle" count. 0 → the song's own cover. */
  variant?: number | null
  /** The paper-grain overlay (on by default). */
  grain?: boolean
}

const isStyle = (s: unknown): s is CoverStyle =>
  typeof s === 'string' && (COVER_STYLE_KEYS as readonly string[]).includes(s)

/** The style a song gets when nobody chose one. Independent of the genre. */
export function coverAutoStyle(id: string, variant = 0): CoverStyle {
  const r = coverRng(coverSeed(id, variant))
  coverPalette(null, r) // the palette always takes the first three numbers
  return COVER_STYLE_KEYS[Math.floor(r() * COVER_STYLE_KEYS.length)]
}

export function generateCoverSvg({ id, genre = null, style = null, variant = 0, grain = true }: CoverInput): string {
  const v = variant && variant > 0 ? Math.floor(variant) : 0
  const r = coverRng(coverSeed(id, v))
  const P = coverPalette(genre, r)
  // Always drawn, even when a style was chosen, so the numbers that follow
  // (the details) do not depend on whether the style was automatic.
  const auto = COVER_STYLE_KEYS[Math.floor(r() * COVER_STYLE_KEYS.length)]
  const out = COVER_STYLES[isStyle(style) ? style : auto](r, P)
  const noise = grain
    ? '<filter id="n"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter>'
    : ''
  return '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400" preserveAspectRatio="xMidYMid slice">'
    + `<defs><linearGradient id="b" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${P.bg1}"/><stop offset="1" stop-color="${P.bg2}"/></linearGradient>${noise}${out.defs ?? ''}</defs>`
    + `<rect width="400" height="400" fill="url(#b)"/>${out.body}`
    + (grain ? '<rect width="400" height="400" filter="url(#n)" opacity=".09"/>' : '')
    + '</svg>'
}

/**
 * Percent-encodes only what a data URI inside an HTML attribute needs.
 * Quotes become %22 (shorter than React's `&quot;`), so the SVG stays
 * readable and small; no base64 (+33%).
 */
export function svgToDataUri(svg: string): string {
  return 'data:image/svg+xml,' + svg
    .replace(/%/g, '%25')
    .replace(/#/g, '%23')
    .replace(/"/g, '%22')
    .replace(/</g, '%3C')
    .replace(/>/g, '%3E')
}

/**
 * Base64 form, for the link-preview image (`next/og` / Satori reads base64
 * data URIs most reliably). The SVG is plain ASCII, so `btoa` is safe.
 */
export function coverBase64Uri(input: CoverInput): string {
  return 'data:image/svg+xml;base64,' + btoa(generateCoverSvg(input))
}

// Bounded memo: the same song appears in several places (card, search,
// profile) and pages re-render; the generator is pure, so caching by input
// is safe on the server and in the browser alike.
const CACHE_MAX = 400
const cache = new Map<string, string>()

export function coverDataUri(input: CoverInput): string {
  const key = `${input.id}|${input.genre ?? ''}|${input.style ?? ''}|${input.variant ?? 0}|${input.grain === false ? 0 : 1}`
  const hit = cache.get(key)
  if (hit !== undefined) return hit
  const uri = svgToDataUri(generateCoverSvg(input))
  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value as string)
  cache.set(key, uri)
  return uri
}

export {
  AUTO_COVER, COVER_CHOICE_COLUMNS, coverChoiceSupported, coverChoiceUpdate, isMissingCoverColumn, readCoverChoice, withCoverColumns,
  type CoverChoice,
} from './choice'
