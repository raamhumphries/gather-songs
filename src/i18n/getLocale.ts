import 'server-only'

import { cookies, headers } from 'next/headers'
import {
  LOCALE_COOKIE_NAME,
  normaliseLocaleCode,
  type LocaleCode,
} from './config'

/**
 * Resolve the active locale on the SERVER.
 *
 * Priority order (v0.11.72):
 *   1. `x-gather-locale` HEADER set by middleware. This is the source
 *      of truth for the URL-prefix-driven locale ('he' for un-prefixed,
 *      'en' for `/en/...`). Middleware sets this header on every
 *      request that enters the locale-routing logic — so any page
 *      reached through the normal browser navigation path has it.
 *   2. `gather_locale` COOKIE. Used when (a) middleware didn't set the
 *      header (e.g. the request bypassed middleware via a matcher
 *      exclusion — `/sitemap.xml`, `/auth/callback`), and (b) as a
 *      legacy fallback for any code path that may still rely on the
 *      cookie-only model from v0.11.71 and earlier.
 *   3. Default locale (Hebrew) when neither header nor cookie is set.
 *
 * # Why the header takes precedence
 *
 * The URL prefix is the SEO-meaningful signal: Google indexes
 * `/en/about` and `/about` as DIFFERENT URLs and the page content
 * MUST match the URL. If the header says `en` but the cookie says
 * `he` (e.g. a Hebrew user pastes an English link to a friend), we
 * want the English page to render — the URL wins.
 *
 * Conversely, when there's no URL prefix (`/about`), the cookie is
 * what reflects the user's persisted choice from the LanguageSelector.
 * That path falls through to the cookie read below.
 *
 * # Why we don't peek at `Accept-Language`
 *
 *   - The platform's primary audience is Hebrew-speaking Israelis,
 *     and many of them browse with `Accept-Language: en-US` for other
 *     reasons (work laptops, defaults from a fresh OS install).
 *     Auto-detecting would flip them to English against their will.
 *   - The user explicitly choosing in the LanguageSelector — OR
 *     visiting an `/en/...` URL — is the only signal we trust.
 *
 * Called from the root layout once per request. Cheap — `headers()`
 * and `cookies()` are already part of the request fan-out, no extra
 * round-trip.
 */
export async function getCurrentLocale(): Promise<LocaleCode> {
  // 1. Try the middleware-set header first.
  try {
    const headerStore = await headers()
    const headerLocale = headerStore.get('x-gather-locale')
    if (headerLocale) {
      // `normaliseLocaleCode` validates against the supported set and
      // falls back to the default if the value is garbage. So even if
      // someone managed to spoof the header (they can't — middleware
      // overwrites it on every request), the worst they can do is
      // fall through to the default locale.
      return normaliseLocaleCode(headerLocale)
    }
  } catch {
    // headers() can throw if called outside a request scope (e.g.
    // during static analysis or build-time pre-rendering of a page
    // that doesn't actually depend on per-request data). Fall through
    // to the cookie read below.
  }

  // 2. Fall back to the cookie.
  try {
    const cookieStore = await cookies()
    const raw = cookieStore.get(LOCALE_COOKIE_NAME)?.value
    if (raw) return normaliseLocaleCode(raw)
  } catch {
    // Same defensive guard. Fall through to the default.
  }

  // 3. Default locale.
  return normaliseLocaleCode(undefined)
}

/**
 * Server-only helper to retrieve the user-visible pathname (including
 * any `/en/` prefix) for the current request. Used by `generateMetadata`
 * functions and JSON-LD builders to compose absolute URLs for
 * `<link rel="canonical">`, `<link rel="alternate" hreflang="…">`, and
 * schema.org `url` / `mainEntityOfPage` properties.
 *
 * Returns `null` if the header isn't set (the request bypassed
 * middleware — e.g. sitemap/robots routes) so callers can choose
 * the appropriate fallback (typically the no-prefix path they were
 * going to use anyway).
 *
 * v0.11.72.
 */
export async function getRequestPathname(): Promise<string | null> {
  try {
    const headerStore = await headers()
    return headerStore.get('x-gather-pathname')
  } catch {
    return null
  }
}
