/**
 * src/test/marker-styles.test.ts (v0.11.79)
 *
 * Unit tests for the pure helpers in `src/c/map/markerStyles.ts`:
 *
 *   • categoryOf()       — Hebrew-keyword routing of expertise tags.
 *   • escapeHtml()       — XSS perimeter for the popup HTML builder.
 *   • safeUrlForCss()    — Allow-list guard for avatar URLs embedded
 *                          into CSS `url('...')` background images.
 *
 * Why these three deserve unit pins
 * ---------------------------------
 *
 *  `escapeHtml` + `safeUrlForCss` form the security perimeter for
 *  CreatorMap popups. The popup HTML is injected via Leaflet's
 *  `popup.setContent(htmlString)` (not React), so escape gaps
 *  translate directly into XSS. Before v0.11.79 these helpers
 *  lived INSIDE CreatorMap.tsx as private functions — they were
 *  not unit-testable. The v0.11.79 file-splitting refactor moved
 *  them out to a pure module, so we can pin the contract now.
 *
 *  `categoryOf` is the function that decides which shape + glow
 *  + icon a creator's marker gets. It scans Hebrew keyword lists,
 *  with a known precedence order (singer > producer > musician
 *  > writer > other). The precedence matters: a creator tagged
 *  both "זמר" and "מפיק" is shown as a singer, because that's
 *  what most users expect to see first. The test set pins that
 *  precedence so a future tweak to CATEGORY_KEYWORDS doesn't
 *  silently change which marker shape a multi-role creator gets.
 *
 * The tests below are pure assertions over the helper signatures.
 * No React, no Leaflet, no DOM — they run in plain Node + vitest.
 */

import { describe, it, expect } from 'vitest'
import {
  categoryOf,
  escapeHtml,
  safeUrlForCss,
} from '@/c/map/markerStyles'

describe('categoryOf', () => {
  it('returns "other" for empty tag list', () => {
    expect(categoryOf([])).toBe('other')
  })

  it('returns "other" when no Hebrew keyword matches', () => {
    expect(categoryOf(['photographer', 'designer'])).toBe('other')
  })

  it('detects singer from זמר', () => {
    expect(categoryOf(['זמר'])).toBe('singer')
  })

  it('detects singer from female form זמרת', () => {
    expect(categoryOf(['זמרת'])).toBe('singer')
  })

  it('detects singer from compound keyword בק-וקאל', () => {
    expect(categoryOf(['בק-וקאל'])).toBe('singer')
  })

  it('detects producer from מפיק', () => {
    expect(categoryOf(['מפיק'])).toBe('producer')
  })

  it('detects producer from הנדסת סאונד', () => {
    expect(categoryOf(['הנדסת סאונד'])).toBe('producer')
  })

  it('detects musician from גיטריסט', () => {
    expect(categoryOf(['גיטריסט'])).toBe('musician')
  })

  it('detects musician from פסנתר', () => {
    expect(categoryOf(['פסנתר'])).toBe('musician')
  })

  it('detects writer from מילים', () => {
    expect(categoryOf(['מילים'])).toBe('writer')
  })

  it('detects writer from מלחין', () => {
    expect(categoryOf(['מלחין'])).toBe('writer')
  })

  // Precedence test: singer wins over the others.
  it('returns singer when both singer and producer keywords are present', () => {
    expect(categoryOf(['זמר', 'מפיק'])).toBe('singer')
  })

  // Substring match — "וקאל" inside a longer Hebrew phrase still routes to singer.
  it('detects singer from וקאל within a longer phrase', () => {
    expect(categoryOf(['וקאל ראשי'])).toBe('singer')
  })

  // Order independence within a single tag list — only category precedence matters.
  it('produces the same category regardless of tag order', () => {
    expect(categoryOf(['גיטריסט', 'זמר'])).toBe('singer')
    expect(categoryOf(['זמר', 'גיטריסט'])).toBe('singer')
  })

  it('falls through to other for unrelated Hebrew text', () => {
    expect(categoryOf(['שירים בעברית'])).toBe('other')
  })
})

describe('escapeHtml', () => {
  it('returns the empty string unchanged', () => {
    expect(escapeHtml('')).toBe('')
  })

  it('returns plain ASCII text unchanged', () => {
    expect(escapeHtml('hello world')).toBe('hello world')
  })

  it('escapes ampersand', () => {
    expect(escapeHtml('Tom & Jerry')).toBe('Tom &amp; Jerry')
  })

  it('escapes less-than', () => {
    expect(escapeHtml('a < b')).toBe('a &lt; b')
  })

  it('escapes greater-than', () => {
    expect(escapeHtml('a > b')).toBe('a &gt; b')
  })

  it('escapes double-quote', () => {
    expect(escapeHtml('say "hi"')).toBe('say &quot;hi&quot;')
  })

  // v0.11.74 — the single-quote escape was added specifically because
  // the popup HTML embeds avatar URLs inside `url('...')`, which is a
  // SINGLE-quoted CSS string. Without escaping `'`, a malicious URL
  // could break out and inject arbitrary CSS.
  it('escapes single-quote (v0.11.74 fix)', () => {
    expect(escapeHtml("it's me")).toBe('it&#x27;s me')
  })

  it('escapes a typical XSS payload', () => {
    const malicious = '<img src=x onerror="alert(1)">'
    const escaped = escapeHtml(malicious)
    expect(escaped).toContain('&lt;')
    expect(escaped).toContain('&gt;')
    expect(escaped).toContain('&quot;')
    // None of the raw chars survive.
    expect(escaped).not.toContain('<')
    expect(escaped).not.toContain('>')
    expect(escaped).not.toContain('"')
  })

  it('escapes ampersand BEFORE entity references so &lt; survives', () => {
    // If we replaced & last, our own &lt; insertion would re-double-encode.
    // This test pins the ordering: & comes first.
    expect(escapeHtml('<')).toBe('&lt;')
    // Round-trip with an embedded ampersand to confirm we don't
    // double-encode our own output.
    expect(escapeHtml('a & < b')).toBe('a &amp; &lt; b')
  })
})

describe('safeUrlForCss', () => {
  it('returns empty for null', () => {
    expect(safeUrlForCss(null)).toBe('')
  })

  it('returns empty for undefined', () => {
    expect(safeUrlForCss(undefined)).toBe('')
  })

  it('returns empty for empty string', () => {
    expect(safeUrlForCss('')).toBe('')
  })

  it('passes https:// URLs through unchanged', () => {
    const url = 'https://example.supabase.co/storage/v1/object/avatar.jpg'
    expect(safeUrlForCss(url)).toBe(url)
  })

  it('passes site-relative paths through unchanged', () => {
    expect(safeUrlForCss('/avatars/me.png')).toBe('/avatars/me.png')
  })

  // v0.11.74 — the four schemes below are REJECTED. They could otherwise
  // be used to load arbitrary content as the popup's background image,
  // leak referer headers, or execute JavaScript in older CSP setups.
  it('rejects javascript: URLs', () => {
    expect(safeUrlForCss('javascript:alert(1)')).toBe('')
  })

  it('rejects data: URLs', () => {
    expect(safeUrlForCss('data:image/png;base64,iVBORw0KGgo=')).toBe('')
  })

  it('rejects file: URLs', () => {
    expect(safeUrlForCss('file:///etc/passwd')).toBe('')
  })

  it('rejects plain http:// URLs (HTTPS-only policy)', () => {
    // HTTP is rejected on purpose — every avatar URL we generate
    // through Supabase Storage publicUrl() is HTTPS. Allowing HTTP
    // would be a downgrade vector.
    expect(safeUrlForCss('http://insecure.example.com/img.png')).toBe('')
  })

  // v0.11.86 — scheme-relative URLs (`//host.example/img.png`) used to
  // pass through because the implementation accepted any string that
  // started with `/`. The browser resolves them as `https://host...`,
  // so they are now rejected explicitly (closes the v0.11.79 soft spot).
  it('rejects scheme-relative URLs (hardened in v0.11.86)', () => {
    expect(safeUrlForCss('//cdn.example.com/img.png')).toBe('')
  })

  it('rejects backslash scheme-relative URLs (/\\host is normalised to //host)', () => {
    expect(safeUrlForCss('/\\cdn.example.com/img.png')).toBe('')
  })

  it('still passes nested site-relative paths through', () => {
    expect(safeUrlForCss('/storage/v1/object/public/avatars/a.png'))
      .toBe('/storage/v1/object/public/avatars/a.png')
  })

  it('rejects non-string inputs defensively', () => {
    // TypeScript will reject this at the call site, but the guard
    // still defends at runtime in case a row from the DB has a
    // surprise type.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect(safeUrlForCss(42 as any)).toBe('')
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect(safeUrlForCss({} as any)).toBe('')
  })
})

// v0.11.98 (§0.11.98-B) — re-framing after a filter.
import { shouldFitToResults } from '@/c/map/filterCreators'

describe('shouldFitToResults', () => {
  it('fits on the first run and when a re-fit was requested', () => {
    expect(shouldFitToResults({ firstFitDone: false, refitRequested: false, anyInView: true })).toBe(true)
    expect(shouldFitToResults({ firstFitDone: true, refitRequested: true, anyInView: true })).toBe(true)
  })
  it('fits when the filter left no result inside the visible map', () => {
    expect(shouldFitToResults({ firstFitDone: true, refitRequested: false, anyInView: false })).toBe(true)
  })
  it('keeps the view while at least one result is visible (radius drag, tag toggle)', () => {
    expect(shouldFitToResults({ firstFitDone: true, refitRequested: false, anyInView: true })).toBe(false)
  })
})
