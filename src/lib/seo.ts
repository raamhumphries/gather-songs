import type { Metadata } from 'next'
import type { LocaleCode } from '@/i18n/config'

/**
 * Production origin — single source of truth for the canonical site URL.
 * v0.11.70 introduced this constant so the same value is used by:
 *   - `metadataBase` in `src/app/layout.tsx` (used by Next.js to resolve
 *     relative URLs in `<link rel="canonical">`, `og:url`, `og:image` etc).
 *   - `src/app/sitemap.ts` (sitemap entries must be absolute URLs per the
 *     sitemaps.org spec; Google rejects relative paths).
 *   - `src/app/robots.ts` (the `sitemap:` directive value).
 *
 * If we ever switch to an env-driven origin (e.g. for a staging tier with
 * its own crawlable hostname), the swap is:
 *
 *   export const SITE_URL =
 *     process.env.NEXT_PUBLIC_SITE_URL ?? 'https://gather-songs.com'
 *
 * Hardcoded for now — Cloudflare Workers preview branches are not publicly
 * indexed, so a preview deployment emitting canonicals/sitemap entries that
 * point at the production hostname is harmless (and arguably correct, since
 * the preview is a mirror of the same content the production URL serves).
 *
 * Trailing slash deliberately OMITTED — every caller composes
 * `${SITE_URL}${path}` where `path` starts with `/`, and a trailing slash
 * here would produce `https://gather-songs.com//about`. The `new URL()`
 * wrapper used as `metadataBase` accepts both forms but normalises
 * differently across Node versions; stripping it here is the safe choice.
 */
export const SITE_URL = 'https://gather-songs.com'

/**
 * Locale URL helpers — v0.11.72.
 *
 * The platform serves Hebrew at un-prefixed paths (`/about`) and English
 * at `/en/`-prefixed paths (`/en/about`). These helpers compose those
 * URLs consistently so every caller — `buildPageMetadata`, the sitemap,
 * JSON-LD builders, the LanguageSelector navigation target — uses the
 * same convention.
 */

/**
 * Build the locale-specific path for a given canonical (un-prefixed)
 * path. Hebrew returns the path unchanged; English prepends `/en`.
 *
 * Edge cases:
 *   - Root path: `/` → he: `/`, en: `/en` (no trailing slash; matches
 *     middleware extraction). Returning `/en/` would create a `/en/`
 *     vs `/en` canonical-vs-href inconsistency.
 *   - Trailing slashes other than root: stripped. The platform doesn't
 *     emit trailing slashes elsewhere; preserving them here would
 *     create canonical inconsistencies.
 *   - Query strings (`/songs?genre=pop`) and hash fragments (`/about#x`)
 *     (v0.11.75): split off BEFORE the slash-normalisation, then
 *     reattach AFTER the prefix is applied. The locale prefix attaches
 *     to the path body only — `/songs?genre=pop` → `/en/songs?genre=pop`,
 *     not `/en/songs?genre=pop` with the `?` somehow consumed by the
 *     normaliser. Verified for these inputs:
 *       localePath('/songs?genre=pop', 'en')        → '/en/songs?genre=pop'
 *       localePath('/songs?genre=pop&q=x', 'en')    → '/en/songs?genre=pop&q=x'
 *       localePath('/about#reviews', 'en')          → '/en/about#reviews'
 *       localePath('/songs?genre=pop#top', 'en')    → '/en/songs?genre=pop#top'
 *       localePath('/', 'en')                       → '/en'
 *       localePath('/?auth=login', 'en')            → '/en?auth=login'
 *       localePath('/songs/', 'en')                 → '/en/songs'
 *       localePath('/songs/abc-123', 'he')          → '/songs/abc-123'
 *       localePath('/?auth=login&reason=x', 'he')   → '/?auth=login&reason=x'
 */
export function localePath(path: string, locale: LocaleCode): string {
  // v0.11.75 — split off query/hash before normalisation. `search('[?#]')`
  // returns the index of the first `?` or `#` (whichever comes first).
  // Splitting here means the slash-strip below only touches the path
  // body, not the query value.
  const queryIndex = path.search(/[?#]/)
  const body = queryIndex === -1 ? path : path.slice(0, queryIndex)
  const tail = queryIndex === -1 ? '' : path.slice(queryIndex)

  // Normalise: strip trailing slash from non-root paths.
  const normalised = body !== '/' ? body.replace(/\/+$/, '') : body

  if (locale === 'he') {
    return normalised + tail
  }
  // English: prepend /en. Root maps to '/en' (not '/en/').
  if (normalised === '/') return '/en' + tail
  return `/en${normalised}${tail}`
}

/** Absolute URL for a locale-specific path. Used by `og:url`,
 *  `canonical`, `<link rel="alternate" hreflang>`, JSON-LD `url`,
 *  and sitemap `<loc>` entries. */
export function localeAbsoluteUrl(path: string, locale: LocaleCode): string {
  return `${SITE_URL}${localePath(path, locale)}`
}

/** Map app locale codes to BCP-47 lang tags for hreflang annotations.
 *  hreflang values must be ISO 639-1 lowercase + ISO 3166-1 region —
 *  `he-IL` and `en-US` are the canonical pairs for this platform.
 *  See Google's hreflang documentation:
 *  https://developers.google.com/search/docs/specialty/international/localized-versions */
export function hreflangTag(locale: LocaleCode): string {
  return locale === 'en' ? 'en-US' : 'he-IL'
}

/**
 * Build the `alternates.languages` object for a `Metadata` response.
 * Used by `buildPageMetadata` and inline by the home page (which
 * builds its metadata directly). Returns an object keyed by hreflang
 * tag + a special `x-default` entry pointing at the Hebrew version
 * (Israeli audience default).
 *
 * The `x-default` is Google's convention for "the version we serve
 * when none of the language alternates match the user". Pointing it
 * at the Hebrew version (the platform's primary audience) is the
 * correct choice — a user with `Accept-Language: fr` arriving at the
 * site should see the Hebrew version, not be flipped to English by
 * default. Setting `x-default` to the same URL as `he-IL` makes the
 * intent explicit.
 */
export function buildLanguageAlternates(path: string): Record<string, string> {
  const heUrl = localeAbsoluteUrl(path, 'he')
  const enUrl = localeAbsoluteUrl(path, 'en')
  return {
    'he-IL': heUrl,
    'en-US': enUrl,
    'x-default': heUrl,
  }
}

/**
 * SEO metadata builder — v0.11.69.
 *
 * Centralizes the per-route shape that every `generateMetadata()` returns
 * so the contract is consistent across the app and a new field added to
 * social-card requirements (e.g. a new `og:` key) only needs editing in
 * one place.
 *
 * # Why this helper exists: Next.js doesn't deep-merge openGraph/twitter
 *
 * The root layout (`src/app/layout.tsx`) declares an `openGraph` and a
 * `twitter` block with `siteName`, `locale`, `alternateLocale`, the
 * default OG image, and `twitter.card: summary_large_image`. Intuitively
 * each child page would only need to override the fields it cares about
 * (title, description, url, type) and inherit the rest. **That's wrong**.
 *
 * Per the Next.js docs on metadata composition:
 *   > Some keys are shallow-merged (`title`, `description`, `robots`),
 *   > while others are REPLACED (`openGraph`, `twitter`, `alternates`).
 *
 * So when a child page sets `openGraph: { title, description, type, url }`,
 * the root layout's `siteName`, `locale`, `alternateLocale`, and `images`
 * are LOST for that page. Same for `twitter`. The result: social previews
 * for child pages would have no site name, no locale tagging, and no
 * fallback image — much worse than just inheriting the root.
 *
 * This helper re-emits the "root defaults" for every page, so the final
 * rendered `<meta>` tags carry the full set. The root layout's openGraph
 * block still serves a purpose: it's the metadata that ships when a route
 * doesn't export its own (the 404 fallback that Next.js synthesises if a
 * page somehow lacks metadata entirely — extremely unlikely in this app
 * since every route exports `generateMetadata`).
 *
 * # What each call passes
 *
 * - `title`, `description`, `brand`, `canonical` — page-specific.
 * - `locale` — REQUIRED (read from `getServerT()` in the caller). Drives
 *   `og:locale` and `og:locale:alternate`. We don't read it inside the
 *   helper to keep the helper hook-free and to make explicit which
 *   pages have a locale-aware metadata path.
 * - `ogType` — defaults to `'website'`. Songs use `'music.song'`,
 *   profiles use `'profile'`.
 * - `imageUrl` — per-content image (song cover, profile avatar). When
 *   undefined, the default `/og-default.png` is emitted instead.
 * - `imageAlt` — required if `imageUrl` is set; falls back to `title`
 *   otherwise.
 * - `noindex` — set true for private/owner-only content. Replaces the
 *   root layout's default `index: true, follow: true`.
 *
 * # The `og:title` / `twitter:title` shape
 *
 * `og:title` / `twitter:title` need the brand suffix baked in (`<page>
 * | Gather Songs`) because Next.js's `title.template` only applies to
 * the document `<title>` tag, NOT to social card meta. Without this,
 * share previews read just "Edit profile" instead of "Edit profile |
 * Gather Songs".
 *
 * # The default image
 *
 * `/og-default.png` is referenced even when the maintainer hasn't yet
 * uploaded the asset. A crawler that fetches the absolute URL and gets
 * a 404 will fall back to showing no image; the meta tag staying in the
 * HTML is harmless. The INSTALL_GUIDE documents creating this asset as
 * a post-release task.
 */
export interface PageMetadataInput {
  /** Page title's unique segment. The document `<title>` gets
   *  `{title} | {brand}` via Next.js's `title.template` (declared in the
   *  root layout); `og:title`/`twitter:title` get the same shape composed
   *  manually below. */
  title: string
  /** Meta description. Should be ≤160 chars; truncate user-content with
   *  `truncateDescription()` first. */
  description: string
  /** Brand suffix (typically `t('meta.brand_suffix')`). Used to build
   *  the social-card title shape `<page> | <brand>` AND to fill
   *  `og:site_name`. */
  brand: string
  /** Page's canonical path (e.g. `/about`, `/songs/${id}`). Resolves
   *  against the root `metadataBase`. Pass `null` for routes that
   *  shouldn't emit a canonical (404, OAuth callback). Filter-driven
   *  query strings are stripped — pass the base path so all filter
   *  variants canonicalize to a single URL. */
  canonical: string | null
  /** Active locale, from `getServerT()`. Drives `og:locale` and
   *  `og:locale:alternate`. */
  locale: LocaleCode
  /** OpenGraph `og:type`. Defaults to `'website'`. */
  ogType?: 'website' | 'music.song' | 'profile' | 'article'
  /** Per-content image (song cover, profile avatar). When undefined,
   *  the default `/og-default.png` is emitted. Ignored when
   *  `useFileConventionImage: true` (the File Convention's
   *  `opengraph-image.tsx` auto-injection drives the image instead). */
  imageUrl?: string | null
  /** Alt text for the image. Falls back to `title` if omitted. */
  imageAlt?: string
  /** When true, emits `<meta name="robots" content="noindex, nofollow">`.
   *  Otherwise the default `index: true, follow: true` from the root
   *  layout cascades (robots IS shallow-merged, unlike openGraph). */
  noindex?: boolean
  /** v0.11.73 — when true, this helper does NOT emit `openGraph.images`
   *  or `twitter.images`. The route is expected to have an
   *  `opengraph-image.tsx` File Convention alongside its `page.tsx`,
   *  which Next.js auto-injects into the final metadata as the route's
   *  `og:image` (and `twitter:image` when `twitter-image.tsx` is
   *  absent — see Next.js File Conventions docs). If the helper
   *  emitted `openGraph.images` here, that array would REPLACE the
   *  File Convention's injection (openGraph is not deep-merged across
   *  sources — see the helper docstring), and the dynamic image would
   *  never reach the rendered `<head>`. Used by `/songs/[id]` since
   *  v0.11.73; future per-content dynamic-image routes (profiles?
   *  see v0.11.74+) should set the same flag. */
  useFileConventionImage?: boolean
}

/** OpenGraph image fallback when no per-content asset is provided. The
 *  maintainer must upload `public/og-default.png` (1200×630) per the
 *  INSTALL_GUIDE; the reference here stays correct either way. */
const DEFAULT_OG_IMAGE = '/og-default.png'

/** Map app locale codes to the OG-spec language-region pairs. */
function ogLocale(locale: LocaleCode): string {
  return locale === 'en' ? 'en_US' : 'he_IL'
}
function ogAlternateLocale(locale: LocaleCode): string {
  return locale === 'en' ? 'he_IL' : 'en_US'
}

export function buildPageMetadata(input: PageMetadataInput): Metadata {
  const {
    title,
    description,
    brand,
    canonical,
    locale,
    ogType = 'website',
    imageUrl,
    imageAlt,
    noindex,
    useFileConventionImage,
  } = input

  // Brand-suffixed social title. Next.js's `title.template` doesn't
  // apply to og:/twitter: — see helper docstring.
  const socialTitle = `${title} | ${brand}`

  // v0.11.73 — when the route has an `opengraph-image.tsx` File
  // Convention sibling, we MUST NOT emit `openGraph.images` /
  // `twitter.images` here. Next.js's File Convention auto-injects the
  // dynamic image URL into the metadata AFTER this helper runs; if we
  // emit an `images` array, the auto-injection is suppressed (Next.js
  // doesn't merge — caller wins). For File-Convention routes, the
  // resolved image array is computed but never written into `meta`.
  const resolvedImageUrl = imageUrl || DEFAULT_OG_IMAGE
  const resolvedImageAlt = imageAlt ?? title
  const ogImages = useFileConventionImage
    ? null
    : [
        {
          url: resolvedImageUrl,
          // Spec dimensions for the brand default. Per-content images
          // (covers, avatars) may not match exactly; values document the
          // INTENT and most crawlers re-inspect the asset themselves.
          width: 1200,
          height: 630,
          alt: resolvedImageAlt,
        },
      ]

  // v0.11.72: locale-aware canonical + hreflang alternates.
  //
  // Canonical points at the URL for the CURRENT locale (Hebrew →
  // un-prefixed; English → /en-prefixed). Without this, both
  // language versions would declare each other as canonical (or
  // both would point at the un-prefixed path) and Google would
  // see them as duplicate content rather than language alternates.
  //
  // `alternates.languages` declares each language version's URL
  // via `<link rel="alternate" hreflang="…">`. Both the he-IL and
  // en-US pages emit the SAME alternates block (the alternates
  // describe the SET of language versions; they're identical from
  // either side of the pair). `x-default` points at the Hebrew
  // version (the platform's default audience).
  //
  // Routes that opt out of canonical entirely (404, auth/callback)
  // also opt out of hreflang — those URLs aren't part of the
  // indexable surface.
  const canonicalUrl = canonical !== null ? localePath(canonical, locale) : null
  const languageAlternates = canonical !== null ? buildLanguageAlternates(canonical) : null

  // When `useFileConventionImage` is set, neither `openGraph.images`
  // nor `twitter.images` is emitted. Next.js then auto-injects the
  // dynamic image (rendered by the route's `opengraph-image.tsx`) into
  // BOTH `og:image` and `twitter:image` via its File Convention layer.
  // Emitting either field here would defeat that injection: the
  // explicit value REPLACES the auto-injected one (openGraph / twitter
  // are not deep-merged across sources — see helper docstring).
  const meta: Metadata = {
    title,
    description,
    openGraph: {
      title: socialTitle,
      description,
      type: ogType,
      siteName: brand,
      locale: ogLocale(locale),
      alternateLocale: ogAlternateLocale(locale),
      ...(ogImages !== null ? { images: ogImages } : {}),
    },
    twitter: {
      card: 'summary_large_image',
      title: socialTitle,
      description,
      ...(useFileConventionImage ? {} : { images: [resolvedImageUrl] }),
    },
  }

  if (canonicalUrl !== null) {
    meta.alternates = {
      canonical: canonicalUrl,
      languages: languageAlternates ?? undefined,
    }
    if (meta.openGraph) {
      // og:url should match the canonical for the current locale.
      meta.openGraph.url = canonicalUrl
    }
  }

  if (noindex) {
    meta.robots = { index: false, follow: false }
  }

  return meta
}
