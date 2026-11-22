import { hasAuthCookie } from '@/lib/edgeCache'
import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import {
  LOCALES,
  DEFAULT_LOCALE,
  LOCALE_COOKIE_NAME,
  type LocaleCode,
} from '@/i18n/config'
import { REWRITE_MARK_HEADER, carriedLocale, splitLocalePrefix } from '@/lib/localeRewrite'

/**
 * Edge middleware — runs on every request. Handles TWO concerns:
 *
 *   (1) Supabase auth session refresh — unchanged behaviour from v0.11.71.
 *       Reads the request's auth cookies, refreshes the access token if
 *       expired, and propagates the refreshed cookies onto the response.
 *
 *   (2) URL-prefix locale routing — NEW in v0.11.72 (hreflang Phase 4).
 *       Maps URL path prefixes to active locale per the convention:
 *         /en/about     →  locale = 'en'  (English explicit)
 *         /en           →  locale = 'en'  (English explicit, home)
 *         /about        →  locale = cookie || 'he'  (Hebrew default)
 *         /             →  locale = cookie || 'he'  (Hebrew default)
 *       English requests get rewritten internally to the canonical
 *       (no-prefix) path so the existing folder structure works as-is.
 *       Hebrew requests are left alone.
 *
 * # Why URL-prefix routing
 *
 * v0.11.71 closed the SEO Foundation (titles, descriptions, canonicals,
 * OG cards, robots.txt, sitemap.xml, JSON-LD) but every page served BOTH
 * languages under the SAME URL — the active locale was decided by the
 * `gather_locale` cookie. That's fine for users but a hard problem for
 * search engines: Google can't index two distinct language versions of
 * the same page if they share a URL. hreflang annotations require
 * distinct URLs per language.
 *
 * The standard Next.js i18n approach is `app/[locale]/...` segment
 * routing, which would require moving every page file under a
 * `[locale]` directory and touching ~70 components that emit internal
 * `<Link href="...">`. That's a refactor of 100+ files. This release
 * takes an equivalent-by-SEO but vastly less invasive path:
 *
 *   - middleware intercepts paths starting with `/en/` (or exactly
 *     `/en`).
 *   - The request is REWRITTEN internally to the no-prefix path
 *     (e.g. `/en/songs/123` → `/songs/123`). Next.js routes it
 *     against the unchanged app/ folder.
 *   - middleware ALSO sets `gather_locale=en` on the request cookies
 *     so server components (including the root layout) see the English
 *     locale via the existing `getCurrentLocale()` cookie reader.
 *   - middleware sets `gather_locale=en` on the response too, so
 *     subsequent client-side navigations preserve the locale until the
 *     user explicitly switches via the LanguageSelector.
 *
 * The user-facing URL stays `/en/...` (rewrite, not redirect — the
 * browser address bar shows the prefixed URL). Google crawls
 * `/en/about` as a distinct URL from `/about`, and the hreflang
 * annotations on each page (added in v0.11.72) tell it they're
 * language alternates of the same content.
 *
 * # Why headers carry the canonical URL
 *
 * After rewrite, Next.js's `headers()` exposes `x-pathname-internal`
 * (the no-prefix path the server router sees) but NOT the original
 * user-visible path. Server components (specifically `generateMetadata`
 * and page components that build absolute URLs for canonical + JSON-LD)
 * need to know the USER-FACING URL to emit correct `<link rel="canonical">`,
 * `<link rel="alternate" hreflang="…">`, and `url` fields in
 * `MusicRecording` / `Person` schemas. We set two custom headers on
 * the rewrite response so pages can read them:
 *
 *   - `x-gather-locale`        — the resolved locale ('he' or 'en').
 *   - `x-gather-pathname`      — the original user-visible pathname
 *                                (e.g. '/en/about'). Used to compute
 *                                the canonical URL on the page.
 *
 * Both headers are SET by middleware (response.headers.set), never
 * READ from the request — so an attacker can't spoof them by including
 * their own `x-gather-locale: en` header in a malicious request.
 *
 * # Why the locale cookie is set on the response even for /en/ paths
 *
 * The cookie is what `setLocaleAction` writes when the user clicks
 * the LanguageSelector. Reading the cookie is also how OAuth callbacks
 * (which don't go through middleware's prefix logic — `/auth/callback`
 * is matcher-excluded) know which locale to redirect to after sign-in.
 * Setting the cookie on every English-prefixed page response keeps the
 * cookie in sync with the URL prefix, so a navigation from `/en/about`
 * to `/en/songs` to `/en/auth/callback` flows naturally.
 *
 * The cookie does NOT override the URL when both are present — the URL
 * always wins (see `getCurrentLocale()` in `src/i18n/getLocale.ts`).
 *
 * # Why this is safe
 *
 *   - Rewrite target is built via `request.nextUrl.clone()` →
 *     always same-origin. No open-redirect risk.
 *   - All custom headers are middleware-controlled (set, never read
 *     from request).
 *   - Locale codes go through `normaliseLocaleCode()` before any
 *     header/cookie write — only validated values reach the response.
 *   - Supabase auth refresh logic runs FIRST (before the rewrite) so
 *     the auth cookies are correctly propagated regardless of locale.
 *     The rewrite response carries the auth cookies + the locale
 *     header in one consistent envelope.
 *
 * # Matcher excludes
 *
 * `_next/static`, `_next/image`, favicon, image assets — these are
 * static and locale-irrelevant. `/auth/callback` is matcher-included
 * (Supabase auth refresh might be relevant there, even though the
 * locale prefix logic skips it via the explicit check below) so we
 * still get auth refresh.
 */

type CookieToSet = {
  name: string
  value: string
  options?: Record<string, unknown>
}

/** Path segments that MUST NOT receive a locale prefix even when the
 *  request comes in with `/en/...`. These are Next.js framework
 *  conventions or API endpoints whose URLs are stable identities
 *  that crawlers + clients reach directly. */
const LOCALE_INELIGIBLE_PATHS = new Set<string>([
  '/sitemap.xml',
  '/robots.txt',
  '/favicon.ico',
  '/og-default.png',
])

/** Detect whether a path is locale-prefixed and return the locale +
 *  the no-prefix internal path. Returns null when there's no prefix. */
function extractLocalePrefix(
  pathname: string,
): { locale: LocaleCode; rest: string } | null {
  // Match `/<locale>` or `/<locale>/...`. Locale must be in the
  // supported list to count; otherwise it's just an oddly-named folder.
  // `/he/...` is accepted too (redirected to the un-prefixed path below).
  return splitLocalePrefix(pathname, LOCALES.map((l) => l.code)) as { locale: LocaleCode; rest: string } | null
}

/** Sets the locale cookie + the two headers server components read. */
function applyLocale(response: NextResponse, locale: LocaleCode, visiblePath: string) {
  response.cookies.set(LOCALE_COOKIE_NAME, locale, {
    path: '/',
    maxAge: 60 * 60 * 24 * 365, // 1 year — matches setLocaleAction
    sameSite: 'lax',
    httpOnly: false,
  })
  response.headers.set('x-gather-locale', locale)
  response.headers.set('x-gather-pathname', visiblePath)
}

export async function middleware(request: NextRequest) {
  // ─── (1) Supabase auth refresh ───────────────────────────────────────
  // Build the initial response that the Supabase SSR client will populate
  // with refreshed cookies. We may later REWRITE this response to a
  // different URL (for /en/...) but the cookie population must happen
  // first so the cookies survive the rewrite envelope.
  let supabaseResponse = NextResponse.next({ request })

  // v0.11.136 (SC-3, first step) — a guest has no Supabase session cookie,
  // so there is nothing to refresh: skip building the client and the
  // getUser() call. Saves CPU on every guest page (Workers Free ≈ 10 ms).
  if (hasAuthCookie(request.headers.get('cookie'))) {
    await refreshAuth(request, (res) => { supabaseResponse = res })
  }

  return routeLocale(request, supabaseResponse)
}

/** Refreshes the Supabase session; `onResponse` receives the response
 *  carrying any refreshed cookies (unchanged logic from before v0.11.136). */
async function refreshAuth(request: NextRequest, onResponse: (res: NextResponse) => void) {
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet: CookieToSet[]) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          )
          const res = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            res.cookies.set(name, value, options)
          )
          onResponse(res)
        },
      },
    }
  )

  // Refresh auth session if needed. This populates supabaseResponse
  // with any cookie updates Supabase wants to apply.
  await supabase.auth.getUser()
}

function routeLocale(request: NextRequest, supabaseResponse: NextResponse) {
  // ─── (2) Locale prefix routing ───────────────────────────────────────
  const pathname = request.nextUrl.pathname

  // Skip prefix logic entirely for ineligible paths (sitemap, robots,
  // favicon, OG image, anything matching one of these well-known names).
  if (LOCALE_INELIGIBLE_PATHS.has(pathname)) {
    return supabaseResponse
  }

  const prefixMatch = extractLocalePrefix(pathname)

  if (prefixMatch && prefixMatch.locale !== DEFAULT_LOCALE) {
    // English-prefixed path. Rewrite to the no-prefix internal path
    // and set the locale via cookie + header so server components
    // render in English.
    const url = request.nextUrl.clone()
    url.pathname = prefixMatch.rest

    // v0.11.113 (§0.11.113-A) — the locale also travels on the forwarded
    // REQUEST: the two headers server components read, and a marker the
    // second middleware run on Cloudflare recognises (see
    // src/lib/localeRewrite.ts). Before, only the response carried it,
    // and that second run overwrote it with Hebrew.
    const requestHeaders = new Headers(request.headers)
    requestHeaders.set('x-gather-locale', prefixMatch.locale)
    requestHeaders.set('x-gather-pathname', pathname)
    requestHeaders.set(REWRITE_MARK_HEADER, pathname)

    // We need to merge the Supabase auth cookies (already on
    // `supabaseResponse`) into the rewrite response. The simplest
    // way is to build the rewrite response and then copy the
    // already-set cookies + headers across.
    const rewriteResponse = NextResponse.rewrite(url, { request: { headers: requestHeaders } })

    // Carry over the Supabase auth cookies (set during the
    // auth.getUser() call above).
    supabaseResponse.cookies.getAll().forEach((cookie) => {
      rewriteResponse.cookies.set(cookie.name, cookie.value, {
        path: cookie.path,
        domain: cookie.domain,
        maxAge: cookie.maxAge,
        expires: cookie.expires,
        httpOnly: cookie.httpOnly,
        secure: cookie.secure,
        sameSite: cookie.sameSite,
      })
    })

    // The locale cookie persists the choice across navigations; the
    // headers let the page compute the user-visible canonical URL even
    // though Next.js's internal router sees the no-prefix path.
    applyLocale(rewriteResponse, prefixMatch.locale, pathname)

    return rewriteResponse
  }

  if (prefixMatch && prefixMatch.locale === DEFAULT_LOCALE) {
    // `/he/...` requested. We don't emit /he URLs as canonical (Hebrew
    // is the default and lives at the un-prefixed path), so redirect
    // to the no-prefix equivalent. Permanent redirect (308) tells
    // crawlers + browsers to update their bookmarks.
    const url = request.nextUrl.clone()
    url.pathname = prefixMatch.rest
    return NextResponse.redirect(url, 308)
  }

  // v0.11.113 (§0.11.113-A) — the second run of an `/en/...` rewrite
  // (Cloudflare): keep the English locale the first run decided.
  const carried = carriedLocale(
    request.headers.get(REWRITE_MARK_HEADER),
    pathname,
    LOCALES.map((l) => l.code),
    DEFAULT_LOCALE,
  )
  if (carried) {
    applyLocale(supabaseResponse, carried.locale as LocaleCode, carried.visiblePath)
    return supabaseResponse
  }

  // Default branch: no prefix. Hebrew locale. Set the locale header
  // so server components don't have to call `getCurrentLocale()`
  // (cookie read) for the canonical URL computation in metadata.
  supabaseResponse.headers.set('x-gather-locale', DEFAULT_LOCALE)
  supabaseResponse.headers.set('x-gather-pathname', pathname)

  return supabaseResponse
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
