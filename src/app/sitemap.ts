import type { MetadataRoute } from 'next'
import { createClient } from '@supabase/supabase-js'
import { SITE_URL } from '@/lib/seo'
import type { Database } from '@/t/database'

/**
 * sitemap.xml — v0.11.70 (SEO Foundation Phase 2)
 *
 * Next.js File Conventions: this file's default export is invoked on
 * request and the framework auto-generates an XML response at
 * `/sitemap.xml` matching the sitemaps.org 0.9 schema. No route handler
 * registration needed; the file's existence under `src/app/sitemap.ts`
 * IS the wiring (parallel to `robots.ts`).
 *
 * # What's included
 *
 *   - 8 static indexable routes — `/`, `/songs`, `/map`, `/net`,
 *     `/about`, `/tos`, `/deals`, `/contact`. Priorities reflect
 *     intent: home is 1.0, the primary content hub (`/songs`) is 0.9,
 *     networking surfaces are 0.7–0.8, marketing/legal are 0.5.
 *     `changefreq` reflects how often the resource ACTUALLY changes:
 *     the songs feed grows daily, the map/network grows weekly, the
 *     legal/marketing pages change once a year if ever.
 *
 *   - Every PUBLIC song — `/songs/[id]` for rows with `is_public=true`.
 *     `lastModified` uses `songs.updated_at` (set on every edit by the
 *     `trg_songs_updated_at` trigger). Private songs are deliberately
 *     EXCLUDED: their detail pages 404 for non-owners and emit
 *     `<meta name="robots" content="noindex">` per v0.11.69, so
 *     putting them in the sitemap would be inconsistent (and would
 *     also leak song titles via the URL set if a crawler ever
 *     enumerated them).
 *
 *   - Every PROFILE WITH A USERNAME — `/pro/[username]`. The schema
 *     declares `username TEXT UNIQUE NOT NULL` so the `IS NOT NULL`
 *     filter is defensive — if a future migration ever loosens that
 *     constraint, the filter still does the right thing. `lastModified`
 *     uses `profiles.updated_at`.
 *
 * # What's NOT included (and why)
 *
 *   - Every route under `Disallow` in `robots.ts`: `/inbox`, `/dash`,
 *     `/mine`, `/favs`, `/write`, `/songs/new`, `/songs/*\/edit`,
 *     `/pro/*\/edit`, `/auth/callback`. These are owner-gated; a
 *     guest hitting any of them redirects to `/?auth=login&reason=…`,
 *     so a crawler would never see real content. Listing them in the
 *     sitemap would just waste crawl budget.
 *
 *   - `/_not-found`. Not a stable URL identity.
 *
 *   - Private songs and profiles missing a username (see above).
 *
 * # `revalidate = 3600`
 *
 * Next.js caches the result for 1 hour before re-running this function.
 * On Cloudflare Workers via OpenNext the value also drives the
 * edge-side cache headers, so Google fetching `/sitemap.xml` gets the
 * cached XML for an hour instead of triggering a DB roundtrip on every
 * request. New songs/profiles take up to 1 hour to appear in the
 * sitemap — acceptable; Google itself often takes hours to days to
 * recrawl after a sitemap ping. If we ever want instant inclusion,
 * change to `revalidate = 0` and accept a DB hit per crawler request
 * (cheap; only happens on Googlebot/Bingbot hits, not real users).
 *
 * # 50,000-entry cap
 *
 * Per the sitemaps.org spec, a single sitemap file may not contain
 * more than 50,000 URLs (and must be ≤50 MB uncompressed). We don't
 * paginate into a sitemap index in this version — we'll cross that
 * bridge if/when the public song+profile count approaches the limit.
 * The guard below SLICES to 50,000 (newest first) and logs the
 * overflow with `console.error`. `console.error` is allowed in this
 * project ONLY for genuine anomalies (per the project rules); hitting
 * the cap is exactly such an anomaly — the operator needs to know to
 * implement a sitemap index.
 *
 * # Locale handling
 *
 * The site is bilingual (he-IL default, en-US via the `gather_locale`
 * cookie) but URL-shaped routing is locale-AGNOSTIC — `/about`
 * displays Hebrew or English depending on the visitor's cookie, NOT
 * on the path. Emitting separate entries for each language with the
 * same URL would mislead crawlers; emitting `<xhtml:link rel="alternate"
 * hreflang="…">` requires distinct URLs per language. Per the brief,
 * hreflang is deferred to a conditional Phase 4 (v0.11.72) — until
 * then the sitemap declares ONE entry per URL and the `<html lang>`
 * attribute on the rendered page indicates the active language.
 *
 * # Why a cookieless Supabase client
 *
 * The `createClient()` helper in `@/lib/sb/server` reads cookies — it's
 * designed for per-request user sessions. Reading `cookies()` in a
 * route forces Next.js to mark it dynamic per-request and disables the
 * `revalidate = 3600` ISR cache (Next.js can't reuse a cached response
 * across users who each have their own cookie jar). The sitemap reads
 * only public data — public songs + profiles, both already covered by
 * the anon-RLS policies in `db/pol.sql`. There's nothing user-specific
 * to read. So we build a NEW Supabase client here using only the URL
 * and the anon key, with `auth: { persistSession: false }` so no token
 * refresh logic runs. This client is purely an anon HTTP wrapper —
 * cookieless, sessionless, cacheable.
 *
 * # Why the queries are wrapped in try/catch
 *
 * A sitemap failure must NEVER block deployment or break the public
 * site. If the DB is unreachable at sitemap-generation time (Supabase
 * outage, env vars misconfigured, etc.), we fall back to the static
 * routes only. Crawlers see a smaller sitemap rather than a 500.
 */
export const revalidate = 3600

/** Sitemap entries per the Next.js MetadataRoute.Sitemap shape. */
type SitemapEntry = MetadataRoute.Sitemap[number]

/** Max URLs in one sitemap file per the sitemaps.org spec. */
const MAX_SITEMAP_ENTRIES = 50000

/** Build the cookieless anon Supabase client used by this route only.
 *  Lazy because the env vars aren't guaranteed to be set at module
 *  import time during certain build phases — calling inside the
 *  default export keeps the failure mode predictable (the try/catch
 *  in the handler swallows it, sitemap degrades to static-only). */
function sitemapSupabase() {
  return createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      auth: {
        // Critical: no session, no token refresh, no cookies. The
        // sitemap runs as a pure anon HTTP request against PostgREST.
        persistSession: false,
        autoRefreshToken: false,
      },
    },
  )
}

/** Returns the 8 static indexable routes with their priorities and
 *  change-frequency hints. All entries share `lastModified = now` —
 *  the static pages don't have per-row timestamps, and emitting the
 *  generation time tells crawlers the sitemap is fresh (matches the
 *  `revalidate = 3600` cadence). */
function staticEntries(now: Date): SitemapEntry[] {
  return [
    {
      url: `${SITE_URL}/`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 1.0,
    },
    {
      url: `${SITE_URL}/songs`,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/map`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    {
      url: `${SITE_URL}/net`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.7,
    },
    {
      url: `${SITE_URL}/about`,
      lastModified: now,
      changeFrequency: 'yearly',
      priority: 0.5,
    },
    {
      url: `${SITE_URL}/tos`,
      lastModified: now,
      changeFrequency: 'yearly',
      priority: 0.5,
    },
    {
      url: `${SITE_URL}/deals`,
      lastModified: now,
      changeFrequency: 'yearly',
      priority: 0.5,
    },
    {
      url: `${SITE_URL}/contact`,
      lastModified: now,
      changeFrequency: 'yearly',
      priority: 0.5,
    },
  ]
}

/** Parses a TIMESTAMPTZ string from PostgREST into a Date. Returns
 *  `null` on any parse failure so the caller can fall back to the
 *  build-time `now`. We don't throw — a bad timestamp on one row
 *  shouldn't poison the whole sitemap. */
function parseTimestamp(value: string | null | undefined): Date | null {
  if (!value) return null
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? null : d
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date()
  const staticPart = staticEntries(now)

  // Read public songs + profiles in parallel. Both queries use the
  // anon-RLS policies that already gate guest access to public
  // content; no service-role escalation needed.
  //
  // The server-side Supabase client reads its credentials from
  // NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY — same
  // env vars every page uses.
  //
  // If env vars are not configured (e.g. during a CI build that
  // doesn't have them set), we skip the DB call silently and return
  // the static-only sitemap. This is a configuration state, not an
  // anomaly — production deployments always have the env vars set,
  // and the operator who chose to build without them already knows.
  // Only the "env vars set BUT query failed" path uses console.error.
  let songsPart: SitemapEntry[] = []
  let profilesPart: SitemapEntry[] = []
  const haveEnv =
    !!process.env.NEXT_PUBLIC_SUPABASE_URL &&
    !!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (haveEnv) try {
    const supabase = sitemapSupabase()
    const [songsRes, profilesRes] = await Promise.all([
      supabase
        .from('songs')
        .select('id, updated_at')
        .eq('is_public', true)
        .order('updated_at', { ascending: false }),
      supabase
        .from('profiles')
        .select('username, updated_at')
        .not('username', 'is', null)
        .order('updated_at', { ascending: false }),
    ])

    const songs = (songsRes.data ?? []) as Array<{
      id: string
      updated_at: string | null
    }>
    const profiles = (profilesRes.data ?? []) as Array<{
      username: string | null
      updated_at: string | null
    }>

    songsPart = songs.map((s) => ({
      url: `${SITE_URL}/songs/${s.id}`,
      lastModified: parseTimestamp(s.updated_at) ?? now,
      changeFrequency: 'weekly' as const,
      priority: 0.7,
    }))

    profilesPart = profiles
      // Defensive: the IS NOT NULL filter SHOULD make this redundant,
      // but if PostgREST ever returns a row with null username (e.g.
      // due to a schema migration in progress), we skip it rather
      // than emit a URL like `/pro/null`.
      .filter((p): p is { username: string; updated_at: string | null } =>
        typeof p.username === 'string' && p.username.length > 0,
      )
      .map((p) => ({
        url: `${SITE_URL}/pro/${p.username}`,
        lastModified: parseTimestamp(p.updated_at) ?? now,
        changeFrequency: 'weekly' as const,
        priority: 0.6,
      }))
  } catch (err) {
    // DB unreachable at sitemap-generation time. Log + fall back to
    // static-only. The sitemap is still valid XML; crawlers see fewer
    // URLs, real users are unaffected.
    console.error('[sitemap] failed to fetch dynamic entries:', err)
  }

  const combined = [...staticPart, ...songsPart, ...profilesPart]

  // 50,000-entry cap (sitemaps.org spec). Slice newest-first because
  // both song + profile queries `.order('updated_at', desc)` above,
  // and the static routes (which we always want to include) live at
  // the top of the array. If we ever overflow, we keep the static
  // routes + the most-recently-updated content; the older long tail
  // gets dropped until we ship a sitemap-index.
  if (combined.length > MAX_SITEMAP_ENTRIES) {
    console.error(
      `[sitemap] entry count ${combined.length} exceeds sitemaps.org ` +
        `cap of ${MAX_SITEMAP_ENTRIES}; truncating. Implement a sitemap ` +
        `index when this becomes routine. ` +
        `See https://www.sitemaps.org/protocol.html#index`,
    )
    return combined.slice(0, MAX_SITEMAP_ENTRIES)
  }

  return combined
}
