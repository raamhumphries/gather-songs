/**
 * Pure text helpers shared by every Open Graph image route.
 *
 * # Why this module exists (v0.11.81)
 *
 * v0.11.73 shipped the per-song dynamic OG image at
 * `src/app/songs/[id]/opengraph-image.tsx` with local copies of
 * `isRtlScript()` and `truncateForOg()`. v0.11.81 adds a sibling
 * per-profile OG image at `src/app/pro/[username]/opengraph-image.tsx`
 * that needs identical behaviour from those helpers. Rather than
 * duplicating the functions into a second route file (two sources of
 * truth for the same rules, drifting silently on future edits), the
 * helpers move here — the song route imports from this module, the
 * profile route imports from this module, and any third OG route in
 * the future gets the same behaviour by importing the same module.
 *
 * Precedent: `src/c/map/markerStyles.ts` (v0.11.79) extracted pure
 * helpers from `CreatorMap.tsx` for the same "one canonical source +
 * unit-testable in isolation" reason. This module is the OG-image
 * analogue.
 *
 * # Contract
 *
 * The helpers are pure — no I/O, no globals, no side effects, no
 * timing dependence. Same input → same output, always. Behaviour
 * MUST match the v0.11.73 song OG image exactly so that migrating
 * an existing consumer to this module produces byte-identical
 * rendered PNGs. The 15+ tests in `src/test/og-text.test.ts` are the
 * canary that protects that promise.
 */

/**
 * Detect whether a string starts with Hebrew (or Arabic) script.
 *
 * Used by the OG image renderers to pick the correct `direction` +
 * `text-align` for a title / display-name / creator-name element.
 * Satori (the SVG engine behind `next/og`'s `ImageResponse`) does
 * NOT reliably resolve `dir="auto"`, so callers pass the resolved
 * direction explicitly per element.
 *
 * The range U+0590–05FF covers the Hebrew block. We also fold
 * U+0600–06FF (Arabic) so the gate is robust for Arabic-language
 * content (rare on the platform but cheap to handle).
 *
 * Whitespace + ASCII punctuation are skipped when looking for the
 * dominant script — a title like "    שלום" (leading spaces) or
 * "!שלום" (leading exclamation) is still detected as RTL. Empty
 * strings and strings that are ONLY whitespace / punctuation return
 * `false` (LTR is the safe default).
 */
export function isRtlScript(s: string): boolean {
  for (let i = 0; i < s.length; i++) {
    const code = s.charCodeAt(i)
    if (code >= 0x0590 && code <= 0x06ff) return true
    // Skip whitespace + punctuation when looking for the dominant script —
    // a title like "    שלום" should still be detected as RTL.
    if (code > 0x002f) {
      // Hit a non-whitespace, non-Hebrew-or-Arabic glyph — that's the
      // dominant script signal.
      return false
    }
  }
  return false
}

/**
 * Truncate a string to a max display length, appending an ellipsis
 * only when truncation actually happened. Word-boundary aware — we
 * look for the last whitespace before the cap so we don't slice
 * through a word.
 *
 * Used for the song title (≤44 chars), creator name (≤32 chars),
 * profile display name (≤34 chars), and username (≤28 chars) in the
 * OG image renderers. Limits chosen per the calling route.
 *
 * Hebrew characters are roughly equal-width to Latin sans-serif at
 * the relevant point sizes; the same caps apply to both scripts.
 *
 * # Edge cases
 *
 *   - `input=""`  → `""` (no truncation, no ellipsis).
 *   - `input="   x   "` → `"x"` (leading/trailing whitespace trimmed).
 *   - `input.length === maxChars` → returned as-is (boundary case).
 *   - `input.length > maxChars` and NO space at all (e.g. a 60-char
 *     hash) → hard-cut at `maxChars - 1` + typographic ellipsis.
 *   - `input.length > maxChars` with a space near the end but well
 *     past the sweet spot → we prefer the hard-cut over a very-short
 *     word-boundary truncation (rule: word-boundary must be at
 *     >60% of `maxChars` to be preferred over hard-cut).
 */
export function truncateForOg(input: string, maxChars: number): string {
  const cleaned = input.trim()
  if (cleaned.length <= maxChars) return cleaned
  // Find last space at or before maxChars - 1 so we don't break mid-word.
  const slicePoint = cleaned.lastIndexOf(' ', maxChars - 1)
  const cut = slicePoint > maxChars * 0.6 ? slicePoint : maxChars - 1
  return cleaned.slice(0, cut).trimEnd() + '…'
}

/**
 * Pick up to `max` expertise tags from a raw input array, in the
 * caller-supplied order, deduped case-insensitively.
 *
 * # Why this exists (v0.11.81)
 *
 * The profile OG image renders up to 3 expertise tag "pills" under
 * the display name. The `profile_expertise_tags` table has no
 * primary / order column — just `{profile_id, tag, created_at}` per
 * row. The route sorts the DB query by `created_at ASC` (first-added
 * tags come first, a reasonable proxy for "primary expertise") and
 * passes the resulting `string[]` to this helper for the final
 * shaping. Keeping the shaping in a pure function separates the
 * DB-ordering concern from the display-picking concern, and gives us
 * something to unit-test.
 *
 * # Behaviour
 *
 *   - Whitespace-only tags are dropped (`"  "` → not returned).
 *   - Tags trimmed on both sides before consideration.
 *   - Case-insensitive dedupe (`"מפיק"` and `"מפיק"` are one tag;
 *     `"Producer"` and `"producer"` are one tag). First-seen casing
 *     is retained.
 *   - Preserves the input order for the tags that survive the filter
 *     — the DB query decides ordering; this helper only slices +
 *     dedupes.
 *   - `max === 0` returns `[]`. Negative `max` normalised to 0.
 *   - Empty input returns `[]`.
 */
export function pickTopExpertiseTags(tags: string[], max: number): string[] {
  const cap = Math.max(0, Math.floor(max))
  if (cap === 0) return []
  const seen = new Set<string>()
  const out: string[] = []
  for (const raw of tags) {
    if (typeof raw !== 'string') continue
    const trimmed = raw.trim()
    if (trimmed.length === 0) continue
    const key = trimmed.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(trimmed)
    if (out.length >= cap) break
  }
  return out
}

/**
 * Pick a single-character fallback glyph for a profile that has no
 * avatar_url. Used inside the avatar circle in the profile OG image.
 *
 * # Behaviour
 *
 *   - Latin letters → uppercased (`"alice"` → `"A"`).
 *   - Hebrew letters → passed through as-is (Hebrew has no case).
 *   - Digits → passed through as-is.
 *   - Leading whitespace / punctuation → skipped to find the first
 *     "real" glyph (`"  !שלום"` → `"ש"`).
 *   - Empty string, whitespace-only, or a string with no letter-like
 *     glyph → the brand default `"·"` (middle dot, U+00B7).
 *
 * The brand default was chosen over `"?"` because a question mark
 * on a share card reads as "we don't know who this is" (weak trust
 * signal); the middle dot reads as a neutral placeholder.
 */
export function avatarFallbackGlyph(displayName: string): string {
  const s = displayName ?? ''
  for (let i = 0; i < s.length; i++) {
    const ch = s[i]
    const code = s.charCodeAt(i)
    // Skip whitespace + ASCII punctuation (< 0x30 covers space +
    // most punctuation) — same threshold as isRtlScript.
    if (code <= 0x002f) continue
    // Latin lower → upper. Hebrew, Arabic, digits, and Latin upper
    // pass through as-is. `toUpperCase` on a Hebrew glyph is a
    // no-op (Hebrew has no case) so this branch is safe for RTL too.
    return ch.toUpperCase()
  }
  return '·'
}

/**
 * Bidi shaping for Satori (v0.11.133).
 *
 * # Why this exists
 *
 * Satori — the engine behind `next/og`'s `ImageResponse` — has no
 * Unicode Bidirectional Algorithm. It lays every text node out
 * left-to-right in LOGICAL order, and `direction: 'rtl'` only affects
 * alignment, not glyph order. A Hebrew title like "כמו הוויפ שלך"
 * therefore rendered as "ךלש פיווה ומכ" on WhatsApp / Facebook link
 * previews (letters mirrored, word order flipped).
 *
 * The fix: hand Satori text that is ALREADY in visual order. We split
 * the string into word tokens, reverse the characters of every RTL
 * run inside a word (mirroring brackets on the way), and let the
 * caller lay the tokens out in a flex row — `row-reverse` for an RTL
 * paragraph, `row` for an LTR one. Rendering per word (instead of
 * reversing the whole string) keeps line-wrapping correct: the first
 * logical words land on the first line.
 *
 * Consecutive words of the direction OPPOSITE to the paragraph (e.g.
 * "feat Drake" inside a Hebrew title) are grouped into one token so
 * they keep their internal reading order.
 *
 * This is a deliberately small subset of UAX #9 — enough for song
 * titles, names and tags — not a full implementation.
 */

const MIRROR: Record<string, string> = {
  '(': ')', ')': '(',
  '[': ']', ']': '[',
  '{': '}', '}': '{',
  '<': '>', '>': '<',
  '«': '»', '»': '«',
}

function isRtlChar(ch: string): boolean {
  const code = ch.charCodeAt(0)
  return (code >= 0x0590 && code <= 0x08ff) || (code >= 0xfb1d && code <= 0xfdff) || (code >= 0xfe70 && code <= 0xfeff)
}

/** Strong-LTR: Latin (and other non-RTL) letters plus digits. */
function isStrongLtrChar(ch: string): boolean {
  return !isRtlChar(ch) && /[\p{L}\p{N}]/u.test(ch)
}

function reverseRtlRun(run: string): string {
  return Array.from(run)
    .reverse()
    .map((c) => MIRROR[c] ?? c)
    .join('')
}

/**
 * Reorder a single whitespace-free word into visual (left-to-right)
 * order. `rtl` is the word's own direction.
 */
export function visualWord(word: string, rtl: boolean): string {
  const chars = Array.from(word)
  if (!chars.some(isRtlChar)) return word
  // Split into runs. In an RTL word every non-strong-LTR char (Hebrew,
  // punctuation, ellipsis) belongs to the RTL side; in an LTR word only
  // actual RTL letters do.
  const runs: { rtl: boolean; text: string }[] = []
  for (const ch of chars) {
    const chRtl = rtl ? !isStrongLtrChar(ch) : isRtlChar(ch)
    const last = runs[runs.length - 1]
    if (last && last.rtl === chRtl) last.text += ch
    else runs.push({ rtl: chRtl, text: ch })
  }
  const shaped = runs.map((r) => (r.rtl ? reverseRtlRun(r.text) : r.text))
  return (rtl ? shaped.reverse() : shaped).join('')
}

type WordDir = 'rtl' | 'ltr' | 'neutral'

function wordDir(word: string): WordDir {
  const chars = Array.from(word)
  if (chars.some(isRtlChar)) return 'rtl'
  if (chars.some(isStrongLtrChar)) return 'ltr'
  return 'neutral'
}

/**
 * Split `text` into visual-order tokens for a Satori flex row.
 *
 * Returned tokens are in LOGICAL order; the caller lays them out with
 * `flexDirection: rtl ? 'row-reverse' : 'row'` and a gap between
 * them. Each token's characters are already in visual order.
 */
export function bidiTokens(text: string, rtl: boolean): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return []
  const base: WordDir = rtl ? 'rtl' : 'ltr'

  // Resolve neutral words: they take the direction of their neighbours
  // when both sides agree, otherwise the paragraph direction.
  const raw = words.map(wordDir)
  const dirs: ('rtl' | 'ltr')[] = raw.map((d, i) => {
    if (d !== 'neutral') return d
    let prev: WordDir = base
    for (let j = i - 1; j >= 0; j--) if (raw[j] !== 'neutral') { prev = raw[j]; break }
    let next: WordDir = base
    for (let j = i + 1; j < raw.length; j++) if (raw[j] !== 'neutral') { next = raw[j]; break }
    return prev === next ? (prev as 'rtl' | 'ltr') : base
  })

  const tokens: string[] = []
  let i = 0
  while (i < words.length) {
    const d = dirs[i]
    if (d === base) {
      tokens.push(visualWord(words[i], d === 'rtl'))
      i++
      continue
    }
    // Group a run of opposite-direction words into one token.
    const group: string[] = []
    while (i < words.length && dirs[i] === d) {
      group.push(visualWord(words[i], d === 'rtl'))
      i++
    }
    if (d === 'rtl') group.reverse()
    tokens.push(group.join(' '))
  }
  return tokens
}
