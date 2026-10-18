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

/* ─────────────────────────────────────────────────────────────────────
 *  schema.org JSON-LD builders — v0.11.71 (SEO Foundation Phase 3)
 *
 *  Each builder returns a plain object suitable for passing to the
 *  `<JsonLd>` component (`src/c/seo/JsonLd.tsx`). The component handles
 *  serialisation + `<` escaping; the builders handle the shape +
 *  privacy gates + conditional fields (aggregateRating, sameAs).
 *
 *  Why returns are `Record<string, unknown>` instead of typed interfaces:
 *  schema.org is an open vocabulary; the per-`@type` shape rules are
 *  too loose to model as strict TS interfaces without giving up the
 *  flexibility schema.org itself promotes. We type the INPUTS strictly
 *  (so callers can't forget a field) and treat the outputs as the
 *  presentation-layer payload they are.
 *
 *  Privacy: only public content gets a JSON-LD payload. A private song
 *  returns `null` from buildSongSchema and the caller doesn't render
 *  `<JsonLd>`. This is BELT-AND-SUSPENDERS — v0.11.69 already makes
 *  private songs `noindex`, and the page body 404s for non-owners. But
 *  emitting structured data for the OWNER's view of their own private
 *  song would still be wrong: the rich-result eligibility flows from
 *  the structured data, and a draft shouldn't be eligible.
 * ──────────────────────────────────────────────────────────────────── */

/**
 * Format a duration in seconds as an ISO 8601 duration string.
 *
 * schema.org's `duration` property on `MusicRecording` expects the ISO
 * 8601 duration format: `PT{H}H{M}M{S}S` (PT3M45S for 3:45, PT1H02M for
 * exactly one hour two minutes).
 *
 * Edge cases:
 *  - 0 seconds → `'PT0S'` (zero must still emit something parseable).
 *  - hours suppressed when 0 (PT3M45S, not PT0H3M45S).
 *  - minutes suppressed when 0 AND the duration is ≥1h (PT1H30S not
 *    PT1H0M30S).
 *  - seconds suppressed when 0 AND duration is ≥1m (PT3M not PT3M0S).
 *  - Always emits at least one component (the `PT0S` fallback).
 *
 * We don't model fractional seconds; song duration in the schema is an
 * integer column.
 */
function formatIsoDuration(seconds: number): string {
  if (seconds <= 0) return 'PT0S'
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  let out = 'PT'
  if (h > 0) out += `${h}H`
  if (m > 0) out += `${m}M`
  // Emit seconds when nonzero, OR when the whole duration is < 60s
  // (so `PT45S` survives — without this we'd get `PT` for 0 < n < 60
  // never happens because of the h/m loops, but the explicit guard
  // documents the intent).
  if (s > 0 || (h === 0 && m === 0)) out += `${s}S`
  return out
}

/* ─── Song schema (MusicRecording) ──────────────────────────────────── */

/**
 * Input shape for `buildSongSchema`. Mirrors the columns of
 * `public.songs` plus the joined owner profile fields needed for the
 * `byArtist` relationship. The caller is responsible for selecting
 * these columns from PostgREST — see `src/app/songs/[id]/page.tsx`'s
 * `getSong()` and its joined `profiles` select.
 */
export interface SongSchemaInput {
  id: string
  title: string
  description: string | null
  cover_url: string | null
  duration_seconds: number | null
  genre: string | null
  /** BCP-47 lang tag from m017 (e.g. 'he', 'en', 'ar'). NULL means
   *  unknown; we omit `inLanguage` rather than guess. */
  lyrics_lang: string | null
  /** ISO timestamp from `songs.created_at`. */
  created_at: string
  /** Privacy gate. Builder returns null for `is_public=false`. */
  is_public: boolean
  /** Aggregate from `songs.average_rating` (kept in sync by the
   *  song-ratings trigger). String when the value arrives via
   *  PostgREST's numeric → string coercion; number when computed
   *  client-side. Either form coerces to Number below. */
  average_rating: number | string | null
  /** Number of ratings, also from the songs row. */
  rating_count: number
  /** Joined owner profile. Display name preferred, falls back to
   *  username. URL always uses username. */
  owner: {
    username: string
    display_name: string | null
  }
}

/**
 * Build a schema.org `MusicRecording` object for a song.
 *
 * Returns `null` for `is_public=false` songs — the caller (the song
 * detail page) MUST guard the `<JsonLd>` render with `{schema && …}`.
 *
 * v0.11.72: takes `locale` so the `url` (the canonical Music
 * Recording URL) AND the `byArtist.url` (the canonical Person URL)
 * point at the LOCALE-SPECIFIC version of each. Without this, the
 * Hebrew-page JSON-LD would emit the same URLs as the English-page
 * JSON-LD, contradicting the hreflang alternates declared in the
 * `<head>` and confusing Google's understanding of the language
 * relationship between pages.
 *
 * Conditional fields:
 *   - `description`: only when the song has one (truncated to a
 *     reasonable length to mirror what the meta description shows).
 *   - `image`: only when cover_url is present; resolved to absolute
 *     URL via SITE_URL. Cover URLs from Supabase Storage are already
 *     absolute (`https://...supabase.co/...`), but we don't assume
 *     that — the spec wants absolute URLs and our metadata helper
 *     already accepts both forms. We pass through whatever is set.
 *   - `duration`: only when duration_seconds is a positive integer.
 *   - `genre`: only when set.
 *   - `inLanguage`: only when lyrics_lang is set.
 *   - `aggregateRating`: only when rating_count > 0. Critical — Google
 *     rejects MusicRecording with an aggregateRating that has zero
 *     ratings (it triggers a "missing field 'ratingValue'" error if
 *     average_rating is null but you emitted the block anyway).
 *
 * `isAccessibleForFree: true` because the platform itself is free to
 * browse; this isn't a paywalled product.
 */
export function buildSongSchema(
  song: SongSchemaInput,
  locale: LocaleCode = 'he',
): Record<string, unknown> | null {
  if (!song.is_public) return null

  const ownerName = song.owner.display_name?.trim() || song.owner.username
  const schema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'MusicRecording',
    name: song.title,
    url: localeAbsoluteUrl(`/songs/${song.id}`, locale),
    datePublished: song.created_at,
    isAccessibleForFree: true,
    byArtist: {
      '@type': 'Person',
      name: ownerName,
      url: localeAbsoluteUrl(`/pro/${song.owner.username}`, locale),
    },
  }

  if (song.description?.trim()) {
    schema.description = song.description.trim()
  }
  if (song.cover_url) {
    schema.image = song.cover_url
  }
  if (typeof song.duration_seconds === 'number' && song.duration_seconds > 0) {
    schema.duration = formatIsoDuration(song.duration_seconds)
  }
  if (song.genre) {
    schema.genre = song.genre
  }
  if (song.lyrics_lang) {
    schema.inLanguage = song.lyrics_lang
  }

  // aggregateRating ONLY when there's at least one rating. Coerce
  // average from string|number to Number — PostgREST returns numeric
  // as string; in-memory computed values may be number. Number(null)
  // is 0 so the `null` short-circuit above protects against that.
  if (song.rating_count > 0 && song.average_rating !== null && song.average_rating !== undefined) {
    const avg = Number(song.average_rating)
    if (Number.isFinite(avg) && avg > 0) {
      schema.aggregateRating = {
        '@type': 'AggregateRating',
        ratingValue: avg,
        ratingCount: song.rating_count,
        bestRating: 5,
        worstRating: 1,
      }
    }
  }

  return schema
}

/* ─── Profile schema (Person) ───────────────────────────────────────── */

/**
 * Input shape for `buildProfileSchema`. The caller (`/pro/[username]`)
 * selects these columns from the profiles row plus
 * `profile_expertise_tags` (mapped to a plain string array).
 *
 * NOTE — `expertise_tags` are kept in their original Hebrew form.
 * schema.org's `knowsAbout` accepts free-text strings; Google
 * understands Hebrew text and uses it for topical relevance signals.
 * Translating to English would lose meaning ("שירה" → "singing" is
 * fine, but "אקורדיון דיאטוני" → "diatonic accordion" is awkward and
 * we'd be guessing the locale-target). Leaving them in source form is
 * the safe default.
 */
export interface ProfileSchemaInput {
  username: string
  display_name: string | null
  bio: string | null
  avatar_url: string | null
  website_url: string | null
  youtube_url: string | null
  spotify_url: string | null
  instagram_url: string | null
  soundcloud_url: string | null
  expertise_tags: string[]
  /** Aggregate from `profiles.average_review` (numeric column, may
   *  arrive as string via PostgREST). Number is coerced below. */
  average_review: number | string | null
  /** Number of reviews. */
  review_count: number
}

/**
 * Build a schema.org `Person` object for a creator profile.
 *
 * Always returns a payload — profiles are public-by-default in this
 * app (the page itself doesn't auth-check before rendering, modulo RLS
 * on private fields like email/phone which we don't include in the
 * schema anyway). No null short-circuit here.
 *
 * Why `Person` and not `MusicGroup`: MusicGroup is for bands. The
 * profile model doesn't distinguish individuals from bands yet (a
 * future enhancement could add a `creator_kind` enum). Using `Person`
 * for everyone is a safe default — Google handles it gracefully and
 * matches the bulk of our user base (individual creators).
 *
 * Conditional fields:
 *   - `alternateName`: only when display_name differs from username
 *     (otherwise we'd emit `alternateName: 'alice'` for someone whose
 *     `name` is also 'alice', which is noise).
 *   - `description`: only when bio is set.
 *   - `image`: only when avatar_url is set.
 *   - `knowsAbout`: only when there's at least one expertise tag.
 *   - `sameAs`: array of every non-null social URL; omitted entirely
 *     if all four are null (an empty array would be malformed).
 *   - `aggregateRating`: only when review_count > 0 (same logic as
 *     song schema). Note: schema.org explicitly allows
 *     aggregateRating on Person for creator reviews, distinct from
 *     reviews of products.
 */
export function buildProfileSchema(
  profile: ProfileSchemaInput,
  locale: LocaleCode = 'he',
): Record<string, unknown> {
  const name = profile.display_name?.trim() || profile.username
  const schema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name,
    url: localeAbsoluteUrl(`/pro/${profile.username}`, locale),
  }

  // alternateName: only when display_name is set AND differs from username.
  if (profile.display_name?.trim() && profile.display_name.trim() !== profile.username) {
    schema.alternateName = profile.username
  }
  if (profile.bio?.trim()) {
    schema.description = profile.bio.trim()
  }
  if (profile.avatar_url) {
    schema.image = profile.avatar_url
  }
  if (profile.expertise_tags.length > 0) {
    schema.knowsAbout = profile.expertise_tags
  }

  // sameAs — array of social URLs. Filter to non-null/non-empty.
  const sameAs = [
    profile.website_url,
    profile.youtube_url,
    profile.spotify_url,
    profile.instagram_url,
    profile.soundcloud_url,
  ].filter((url): url is string => typeof url === 'string' && url.trim().length > 0)
  if (sameAs.length > 0) {
    schema.sameAs = sameAs
  }

  // aggregateRating — coerce numeric from PostgREST string.
  if (profile.review_count > 0 && profile.average_review !== null && profile.average_review !== undefined) {
    const avg = Number(profile.average_review)
    if (Number.isFinite(avg) && avg > 0) {
      schema.aggregateRating = {
        '@type': 'AggregateRating',
        ratingValue: avg,
        ratingCount: profile.review_count,
        bestRating: 5,
        worstRating: 1,
      }
    }
  }

  return schema
}

/* ─── Website + Organization schema (home page) ────────────────────── */

/**
 * Build a combined schema.org `WebSite` + `Organization` payload using
 * `@graph`, the idiomatic way to emit multiple top-level schemas in
 * one block.
 *
 * Why both:
 *   - `WebSite` declares the site as a navigable web property with a
 *     name, URL, language set, and tagline. This is what powers the
 *     "Sitelinks" search box if Google ever decides we qualify.
 *   - `Organization` declares Gather Songs as the producing entity.
 *     Pairs with the WebSite via implicit identification (both share
 *     `name` and `url`). Surfaces our logo in Google's knowledge
 *     panel when one is generated for the brand.
 *
 * `potentialAction: SearchAction` (v0.11.87) — advertises the
 *   site-wide search (`/search?q=…`, shipped in v0.11.87) so Google may
 *   show a sitelinks search box. The target is locale-aware: Hebrew
 *   home → `/search`, English home → `/en/search`. Before v0.11.87 it
 *   was deliberately omitted because declaring a search Google can't
 *   find draws a "broken SearchAction" rich-results warning.
 *
 * What's deliberately NOT here:
 *   - `Organization.address`, `.contactPoint`, `.founder` — none of
 *     these are facts the platform exposes about itself publicly.
 *     Inventing them would just add noise.
 *   - A separate `logo` asset distinct from the OG default —
 *     `/og-default.png` doubles as the brand mark for now. When a
 *     dedicated square logo ships, swap the `logo` reference here.
 */
export function buildWebsiteSchema(
  brand: string,
  tagline: string,
  locale: LocaleCode = 'he',
): Record<string, unknown> {
  // Home URL points to the locale-specific home page (un-prefixed for
  // Hebrew, /en for English). The WebSite + Organization pair declares
  // ONE language version of the site; the hreflang annotations in the
  // <head> tell Google about the alternate.
  const homeUrl = localeAbsoluteUrl('/', locale)
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        name: brand,
        url: homeUrl,
        description: tagline,
        // Both supported locales. Order doesn't carry semantic weight
        // for schema.org consumers, but he-IL first matches the
        // platform's primary audience.
        inLanguage: ['he-IL', 'en-US'],
        potentialAction: {
          '@type': 'SearchAction',
          target: {
            '@type': 'EntryPoint',
            urlTemplate: `${localeAbsoluteUrl('/search', locale)}?q={search_term_string}`,
          },
          'query-input': 'required name=search_term_string',
        },
      },
      {
        '@type': 'Organization',
        name: brand,
        url: SITE_URL,
        // /og-default.png doubles as the brand logo. The asset is
        // uploaded manually per the v0.11.69 install guide. If
        // missing, the URL still validates; Google falls back to
        // omitting the logo from any knowledge panel.
        logo: `${SITE_URL}/og-default.png`,
      },
    ],
  }
}
