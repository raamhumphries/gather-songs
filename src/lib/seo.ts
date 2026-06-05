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
   *  the default `/og-default.png` is emitted. */
  imageUrl?: string | null
  /** Alt text for the image. Falls back to `title` if omitted. */
  imageAlt?: string
  /** When true, emits `<meta name="robots" content="noindex, nofollow">`.
   *  Otherwise the default `index: true, follow: true` from the root
   *  layout cascades (robots IS shallow-merged, unlike openGraph). */
  noindex?: boolean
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
  } = input

  // Brand-suffixed social title. Next.js's `title.template` doesn't
  // apply to og:/twitter: — see helper docstring.
  const socialTitle = `${title} | ${brand}`

  // Image: per-content if provided, else the brand default.
  const resolvedImageUrl = imageUrl || DEFAULT_OG_IMAGE
  const resolvedImageAlt = imageAlt ?? title
  const ogImages = [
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
      images: ogImages,
    },
    twitter: {
      card: 'summary_large_image',
      title: socialTitle,
      description,
      images: [resolvedImageUrl],
    },
  }

  if (canonical !== null) {
    meta.alternates = { canonical }
    if (meta.openGraph) meta.openGraph.url = canonical
  }

  if (noindex) {
    meta.robots = { index: false, follow: false }
  }

  return meta
}
