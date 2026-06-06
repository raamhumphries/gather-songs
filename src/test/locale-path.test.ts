/**
 * src/test/locale-path.test.ts (v0.11.77)
 *
 * Unit tests for `localePath()` from `src/lib/seo.ts`.
 *
 * # The contract being tested
 *
 * `localePath(path, locale)` takes a BARE path (no locale prefix
 * already applied) and returns the locale-aware variant:
 *   - For 'he' (default): returns `path` unchanged (just normalises
 *     trailing slashes on non-root paths).
 *   - For 'en':           prepends `/en` to the path.
 *
 * Callers that hold a path that MAY already have a locale prefix
 * must strip the prefix themselves before calling — see
 * `I18nProvider.setLocale` for the canonical stripping regex.
 * `localePath` is NOT idempotent in the sense of "calling it twice
 * with the same locale gives the same result" — `localePath('/about',
 * 'en')` returns `/en/about`, but `localePath('/en/about', 'en')`
 * returns `/en/en/about`. This is intentional: the function's job is
 * "apply the locale prefix", not "compute the canonical locale URL".
 *
 * # Why test this function specifically
 *
 *   - It's the single source of truth for locale-aware URL composition.
 *   - It's used in 30+ call sites across the codebase (per v0.11.75).
 *   - A regression here would surface as broken navigation across
 *     EVERY linked surface — high blast radius for a small pure
 *     function.
 *   - v0.11.77's EN-button-bug fix in `I18nProvider.setLocale` uses
 *     a manually-derived URL composition that mirrors the same shape.
 *     If these diverge, language switching would land users at
 *     different URLs than `<LLink>` links predicted — bad UX. Pinning
 *     the contract here makes drift visible.
 */
import { describe, it, expect } from 'vitest'
import { localePath } from '@/lib/seo'

describe('localePath', () => {
  describe('Hebrew (default locale) — returns path unchanged', () => {
    it('returns "/" unchanged for root', () => {
      expect(localePath('/', 'he')).toBe('/')
    })

    it('returns "/about" unchanged for a static page', () => {
      expect(localePath('/about', 'he')).toBe('/about')
    })

    it('returns "/songs/abc-123" unchanged for a dynamic route', () => {
      expect(localePath('/songs/abc-123', 'he')).toBe('/songs/abc-123')
    })

    it('strips trailing slash on non-root paths', () => {
      expect(localePath('/about/', 'he')).toBe('/about')
    })

    it('preserves query strings on Hebrew paths', () => {
      expect(localePath('/songs?genre=pop', 'he')).toBe('/songs?genre=pop')
    })

    it('preserves hash fragments on Hebrew paths', () => {
      expect(localePath('/songs#top', 'he')).toBe('/songs#top')
    })

    it('preserves both query AND hash on Hebrew paths', () => {
      expect(localePath('/songs?genre=pop#top', 'he')).toBe('/songs?genre=pop#top')
    })
  })

  describe('English — prefixes with /en', () => {
    it('returns "/en" for root', () => {
      expect(localePath('/', 'en')).toBe('/en')
    })

    it('returns "/en/about" for a static page', () => {
      expect(localePath('/about', 'en')).toBe('/en/about')
    })

    it('returns "/en/songs/abc-123" for a dynamic route', () => {
      expect(localePath('/songs/abc-123', 'en')).toBe('/en/songs/abc-123')
    })

    it('preserves query strings when prefixing for English', () => {
      expect(localePath('/songs?genre=pop&readiness=ready', 'en')).toBe(
        '/en/songs?genre=pop&readiness=ready',
      )
    })

    it('preserves hash fragments when prefixing for English', () => {
      expect(localePath('/songs#top', 'en')).toBe('/en/songs#top')
    })

    it('preserves BOTH query string AND hash for English', () => {
      expect(localePath('/songs?genre=pop#top', 'en')).toBe('/en/songs?genre=pop#top')
    })

    it('strips trailing slash on non-root paths', () => {
      expect(localePath('/about/', 'en')).toBe('/en/about')
    })
  })

  describe('Contract caveats — documented non-idempotency', () => {
    // These tests pin the BEHAVIOUR (function doesn't strip existing
    // prefix), not a desirable property. Callers that hold a path
    // potentially carrying a prefix must strip it themselves before
    // calling. See `I18nProvider.setLocale` for the canonical stripper.

    it('double-prefixes when input already has /en (caller responsibility to strip)', () => {
      expect(localePath('/en/about', 'en')).toBe('/en/en/about')
    })

    it('does NOT strip /en prefix when switching to Hebrew (caller responsibility)', () => {
      expect(localePath('/en/about', 'he')).toBe('/en/about')
    })
  })
})
