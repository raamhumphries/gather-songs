/**
 * i18n configuration — single source of truth for which locales the app
 * supports, which is the default, and per-locale metadata (direction, label).
 *
 * Adding a new language is a 3-step change (see also: docs in
 * src/i18n/README.md and the CHANGELOG entry for v0.11.54):
 *   1. Add a column to `src/i18n/translations.csv` with the locale code as
 *      the header and a value for every row.
 *   2. Add a new entry to `LOCALES` below (code, label, dir).
 *   3. Optionally update `DEFAULT_LOCALE` if the new language becomes the
 *      app's primary language.
 *
 * No code changes are required outside this file — the loader maps CSV
 * columns dynamically against `SUPPORTED_LOCALE_CODES`.
 */

/**
 * Locale codes we actively support. Each must exist as a column in
 * `translations.csv`. The order here is also the order the LanguageSelector
 * renders buttons in.
 *
 * Format note: ISO 639-1 lowercase. Region subtags (e.g. `he-IL`, `en-US`)
 * are intentionally NOT used — the platform is Israel-only on the Hebrew
 * side and locale-neutral English on the other side; adding region tags
 * would multiply translation work without buying us anything user-visible.
 */
export const LOCALES = [
  {
    code: 'he',
    label: 'עברית',
    /** Native-language label shown in the language picker, regardless of
     *  the user's current locale. Hebrew speakers should always see "עברית"
     *  and English speakers should always see "English" so the picker is
     *  legible even when the user is currently in the "wrong" language. */
    nativeLabel: 'עברית',
    dir: 'rtl',
  },
  {
    code: 'en',
    label: 'English',
    nativeLabel: 'English',
    dir: 'ltr',
  },
] as const satisfies ReadonlyArray<{
  code: string
  label: string
  nativeLabel: string
  dir: 'ltr' | 'rtl'
}>

/** Locale code type — narrowed from the `LOCALES` array so the compiler
 *  enforces it everywhere a locale is passed around. */
export type LocaleCode = (typeof LOCALES)[number]['code']

/** Just the codes — handy for `includes()` checks against arbitrary strings. */
export const SUPPORTED_LOCALE_CODES: readonly LocaleCode[] = LOCALES.map(
  (l) => l.code
)

/** Default locale = Hebrew. Israeli-first product. Changing this would
 *  affect every guest's first-paint render. */
export const DEFAULT_LOCALE: LocaleCode = 'he'

/** Cookie name used to persist the user's locale choice. Cookie value is
 *  the literal locale code (e.g. "he", "en"). The cookie is:
 *    - NOT HttpOnly (client must read it before the provider mounts)
 *    - lax SameSite (so cross-origin POSTs from auth providers don't strip it)
 *    - 1-year Max-Age (effectively persistent)
 *  See `src/i18n/setLocale.ts` for the writer. */
export const LOCALE_COOKIE_NAME = 'gather_locale'

/** Lookup helper — returns the locale object for a code, or the default
 *  locale object if the code isn't supported. Never throws. Used by both
 *  server (layout) and client (provider) code, so it stays pure. */
export function getLocaleMeta(code: string | undefined | null) {
  const found = LOCALES.find((l) => l.code === code)
  if (found) return found
  // Non-null assertion: DEFAULT_LOCALE is a LocaleCode, which by construction
  // must exist in LOCALES, so `.find()` here is guaranteed to return.
  return LOCALES.find((l) => l.code === DEFAULT_LOCALE)!
}

/** Normalise an arbitrary string to a known locale code, falling back to
 *  the default. Use this whenever you receive a locale from an untrusted
 *  source (cookie, query string, Accept-Language header in future). */
export function normaliseLocaleCode(code: string | undefined | null): LocaleCode {
  if (code && (SUPPORTED_LOCALE_CODES as readonly string[]).includes(code)) {
    return code as LocaleCode
  }
  return DEFAULT_LOCALE
}
