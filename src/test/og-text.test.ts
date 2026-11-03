/**
 * Unit tests for `src/lib/og/text.ts` — the pure text helpers that
 * both OG image renderers (song at `songs/[id]/opengraph-image.tsx`
 * and profile at `pro/[username]/opengraph-image.tsx`) depend on.
 *
 * Purpose: pin the behaviour so a future refactor can't silently
 * change how titles are truncated, how RTL is detected, or how
 * expertise-tag lists are shaped, without failing the test suite.
 * All four helpers are pure — no I/O, no globals — so the tests are
 * fast and deterministic.
 *
 * Precedent: `src/test/marker-styles.test.ts` (v0.11.79) unit-tests
 * `src/c/map/markerStyles.ts` the same way after that module was
 * extracted from `CreatorMap.tsx`. This file is the OG-image
 * analogue.
 */

import { describe, it, expect } from 'vitest'
import {
  isRtlScript,
  bidiTokens,
  visualWord,
  truncateForOg,
  pickTopExpertiseTags,
  avatarFallbackGlyph,
} from '@/lib/og/text'

describe('isRtlScript', () => {
  it('returns true for Hebrew-first strings', () => {
    expect(isRtlScript('שלום')).toBe(true)
    expect(isRtlScript('מפיק מוזיקלי')).toBe(true)
    expect(isRtlScript('אבירם')).toBe(true)
  })

  it('returns true for Arabic-first strings', () => {
    // Arabic block folded for defence in depth even though it's rare
    // on the platform.
    expect(isRtlScript('مرحبا')).toBe(true)
  })

  it('returns false for Latin-first strings', () => {
    expect(isRtlScript('Hello')).toBe(false)
    expect(isRtlScript('My Song Title')).toBe(false)
    expect(isRtlScript('Aviram')).toBe(false)
  })

  it('returns false for digit-first strings', () => {
    // ASCII digits are > 0x2F, so they're the "dominant script signal"
    // and produce false.
    expect(isRtlScript('123 שלום')).toBe(false)
    expect(isRtlScript('2024 Album')).toBe(false)
  })

  it('skips leading whitespace when looking for the dominant script', () => {
    expect(isRtlScript('    שלום')).toBe(true)
    expect(isRtlScript('  Hello')).toBe(false)
  })

  it('skips leading ASCII punctuation', () => {
    // ASCII punctuation is <= 0x2F for chars like `!` `"` `#` `$` `%`
    // `&` `'` `(` `)` `*` `+` `,` `-` `.` `/`. So a leading `!` should
    // be skipped and Hebrew still detected.
    expect(isRtlScript('!שלום')).toBe(true)
    expect(isRtlScript('!Hello')).toBe(false)
  })

  it('returns false for empty strings', () => {
    expect(isRtlScript('')).toBe(false)
  })

  it('returns false for whitespace-only strings', () => {
    expect(isRtlScript('   ')).toBe(false)
    expect(isRtlScript('\t\n')).toBe(false)
  })
})

describe('truncateForOg', () => {
  it('returns short strings unchanged', () => {
    expect(truncateForOg('Hello', 20)).toBe('Hello')
    expect(truncateForOg('שלום', 20)).toBe('שלום')
  })

  it('returns exact-fit strings unchanged (boundary case)', () => {
    const s = 'abcde'
    expect(truncateForOg(s, 5)).toBe('abcde')
  })

  it('trims leading and trailing whitespace before evaluating length', () => {
    expect(truncateForOg('   Hello   ', 20)).toBe('Hello')
  })

  it('truncates at the last word boundary when one exists past 60% of the cap', () => {
    // 40-char string, cap 20. Space at index 19 ("The quick brown fox"
    // — position 19 is between "fox" and "jumps"). Should truncate
    // there and add ellipsis.
    const input = 'The quick brown fox jumps over lazy dogs'
    const result = truncateForOg(input, 20)
    expect(result).toBe('The quick brown fox…')
  })

  it('hard-cuts at maxChars-1 when no space is available at all', () => {
    // No spaces → hard cut at maxChars-1 = 9, plus ellipsis.
    const input = 'abcdefghijklmnopqrstuvwxyz'
    const result = truncateForOg(input, 10)
    expect(result).toBe('abcdefghi…')
  })

  it('hard-cuts when the only space is too early (before 60% of cap)', () => {
    // Cap 20 → 60% = 12. The only space is at index 5 ("hello"),
    // which is less than 12, so we hard-cut at maxChars-1 = 19.
    const input = 'hello NOSPACEUNTILNOWXXXX'
    const result = truncateForOg(input, 20)
    // slicePoint = 5 (the space), 5 > 12 is false, so cut = 19.
    // slice(0, 19).trimEnd() + '…'  → 'hello NOSPACEUNTILN…'
    expect(result).toBe('hello NOSPACEUNTILN…')
  })

  it('handles empty input', () => {
    expect(truncateForOg('', 10)).toBe('')
  })

  it('truncates Hebrew strings the same way', () => {
    // Hebrew string, cap 5. "שלום עולם" → length 9. Space at index 4.
    // slicePoint > 0.6 * 5 = 3 → yes, use it. Result: "שלום…".
    const input = 'שלום עולם'
    expect(truncateForOg(input, 5)).toBe('שלום…')
  })

  it('produces a typographic ellipsis (single glyph), not three dots', () => {
    const result = truncateForOg('a b c d e f g h i j k l m n o p', 10)
    // The last character must be the U+2026 ellipsis, not three ASCII
    // dots. Assert the codepoint explicitly.
    expect(result.charCodeAt(result.length - 1)).toBe(0x2026)
  })
})

describe('pickTopExpertiseTags', () => {
  it('returns empty array on empty input', () => {
    expect(pickTopExpertiseTags([], 3)).toEqual([])
  })

  it('returns all tags when fewer than the cap', () => {
    expect(pickTopExpertiseTags(['a', 'b'], 3)).toEqual(['a', 'b'])
  })

  it('returns exactly the first `max` tags when input is longer than cap', () => {
    expect(pickTopExpertiseTags(['a', 'b', 'c', 'd', 'e'], 3)).toEqual(['a', 'b', 'c'])
  })

  it('deduplicates case-insensitively, keeping first-seen casing', () => {
    // "Producer" comes before "producer" → first-seen casing wins.
    expect(pickTopExpertiseTags(['Producer', 'producer', 'Singer'], 3)).toEqual([
      'Producer',
      'Singer',
    ])
  })

  it('deduplicates Hebrew tags exactly (case-fold is a no-op on Hebrew)', () => {
    expect(pickTopExpertiseTags(['מפיק', 'מפיק', 'זמר'], 3)).toEqual(['מפיק', 'זמר'])
  })

  it('drops whitespace-only tags', () => {
    expect(pickTopExpertiseTags(['a', '   ', 'b', ''], 5)).toEqual(['a', 'b'])
  })

  it('trims whitespace around tags', () => {
    expect(pickTopExpertiseTags(['  producer  ', ' singer '], 3)).toEqual([
      'producer',
      'singer',
    ])
  })

  it('preserves input order', () => {
    // Order matters — first-added tags from the DB should appear first
    // on the OG card. The helper must not reorder.
    expect(pickTopExpertiseTags(['zeta', 'alpha', 'beta'], 3)).toEqual([
      'zeta',
      'alpha',
      'beta',
    ])
  })

  it('returns empty when max is 0', () => {
    expect(pickTopExpertiseTags(['a', 'b', 'c'], 0)).toEqual([])
  })

  it('normalises negative max to 0', () => {
    expect(pickTopExpertiseTags(['a', 'b', 'c'], -2)).toEqual([])
  })

  it('normalises fractional max via floor', () => {
    // Math.floor(2.9) = 2.
    expect(pickTopExpertiseTags(['a', 'b', 'c', 'd'], 2.9)).toEqual(['a', 'b'])
  })

  it('skips non-string entries defensively', () => {
    // Simulates a bad DB row. Real code path shouldn't produce these,
    // but the helper is defensive — a runtime failure here would kill
    // the OG image.
    const dirty = ['a', null, undefined, 42, 'b'] as unknown as string[]
    expect(pickTopExpertiseTags(dirty, 5)).toEqual(['a', 'b'])
  })
})

describe('avatarFallbackGlyph', () => {
  it('returns the uppercase first letter for Latin display names', () => {
    expect(avatarFallbackGlyph('alice')).toBe('A')
    expect(avatarFallbackGlyph('Aviram')).toBe('A')
    expect(avatarFallbackGlyph('bob dylan')).toBe('B')
  })

  it('returns the first Hebrew letter as-is (Hebrew has no case)', () => {
    expect(avatarFallbackGlyph('אבירם')).toBe('א')
    expect(avatarFallbackGlyph('שלום')).toBe('ש')
  })

  it('returns digits as-is', () => {
    expect(avatarFallbackGlyph('2024 Band')).toBe('2')
  })

  it('skips leading whitespace and punctuation', () => {
    expect(avatarFallbackGlyph('   alice')).toBe('A')
    expect(avatarFallbackGlyph('!שלום')).toBe('ש')
    expect(avatarFallbackGlyph('.Aviram')).toBe('A')
  })

  it('returns middle-dot fallback for empty input', () => {
    expect(avatarFallbackGlyph('')).toBe('·')
  })

  it('returns middle-dot fallback for whitespace-only input', () => {
    expect(avatarFallbackGlyph('   ')).toBe('·')
    expect(avatarFallbackGlyph('\t\n')).toBe('·')
  })

  it('returns middle-dot fallback for punctuation-only input', () => {
    // A string of only ASCII punctuation (<= 0x2F) skips through
    // every character and falls through to the default.
    expect(avatarFallbackGlyph('!!!')).toBe('·')
    expect(avatarFallbackGlyph('...')).toBe('·')
  })

  it('handles a null-safe path when display name is undefined-like', () => {
    // TypeScript signature enforces string, but the guard `?? ''`
    // inside the function protects against runtime surprises from
    // untyped DB responses.
    expect(avatarFallbackGlyph(undefined as unknown as string)).toBe('·')
    expect(avatarFallbackGlyph(null as unknown as string)).toBe('·')
  })
})

describe('bidiTokens / visualWord (Satori has no bidi)', () => {
  it('reverses Hebrew letters within each word, keeps logical word order', () => {
    expect(bidiTokens('כמו הוויפ שלך', true)).toEqual(['ומכ', 'פיווה', 'ךלש'])
  })
  it('keeps Latin runs intact and grouped inside an RTL paragraph', () => {
    expect(bidiTokens('שיר feat Drake', true)).toEqual(['ריש', 'feat Drake'])
  })
  it('groups and reverses a Hebrew run inside an LTR paragraph', () => {
    expect(bidiTokens('Love שיר אהבה', false)).toEqual(['Love', 'הבהא ריש'])
  })
  it('mirrors brackets and keeps digits LTR', () => {
    expect(visualWord('(רמיקס)', true)).toBe('(סקימר)')
    expect(visualWord('2שיר', true)).toBe('ריש2')
  })
  it('puts a trailing ellipsis on the visual left of an RTL word', () => {
    expect(visualWord('שלום…', true)).toBe('…םולש')
  })
  it('leaves pure-Latin text untouched', () => {
    expect(bidiTokens('Hello  world', false)).toEqual(['Hello', 'world'])
    expect(bidiTokens('   ', true)).toEqual([])
  })
})
