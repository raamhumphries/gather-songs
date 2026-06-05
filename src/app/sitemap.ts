import type { MetadataRoute } from 'next'
import { createClient } from '@supabase/supabase-js'
import { localeAbsoluteUrl } from '@/lib/seo'
import type { Database } from '@/t/database'

/**
 * sitemap.xml — v0.11.70 (Phase 2) + v0.11.72 (hreflang Phase 4).
 *
 * Next.js File Conventions: this file's default export is invoked on
 * request and the framework auto-generates an XML response at
 * `/sitemap.xml`. No route handler registration needed.
 *
 * # v0.11.72 — hreflang alternates per entry
 *
 * Every entry now carries an `alternates.languages` object with both
 * the Hebrew (un-prefixed) and English (/en-prefixed) URLs. Next.js's
 * `MetadataRoute.Sitemap` type supports this; the framework emits the
 * `<xhtml:link rel="alternate" hreflang="…">` annotations inside each
 * `<url>` block per the sitemaps.org spec + Google's hreflang docs:
 * https://developers.google.com/search/docs/specialty/international/localized-versions
 *
 * The PRIMARY `<loc>` of each URL is the Hebrew version (the platform's
 * default audience); the English version is declared as the alternate.
 * Google reads both as equally valid language alternates — there's no
 * "preferred" version, only "currently-on-this-page-the-alternates-are".
 *
 * Important: we do NOT emit two separate sitemap entries (one per
 * language). The convention is ONE entry per content URL, with alternates
 * declared inline. Emitting two entries would tell Google the same
 * content lives at TWO canonical URLs, which is the opposite of what
 * hreflang signals.
 *
 * # What's included
 *
 *   - 8 static indexable routes — `/`, `/songs`, `/map`, `/net`,
 *     `/about`, `/tos`, `/deals`, `/contact`.
 *   - Every PUBLIC song — `/songs/[id]` for rows with `is_public=true`.
 *   - Every PROFILE WITH A USERNAME — `/pro/[username]`.
 *
 * Each gets the same hreflang block: he-IL → un-prefixed URL,
 * en-US → /en-prefixed URL, x-default → Hebrew.
 *
 * # What's NOT included (and why)
 *
 *   - Every route under `Disallow` in `robots.ts`.
 *   - `/_not-found`. Not a stable URL identity.
 *   - Private songs and profiles missing a username.
 *
 * Routes excluded in v0.11.70 stay excluded — the hreflang addition
 * doesn't change the set of indexable URLs, only how each one is
 * described.
 *
 * # `revalidate = 3600` (unchanged from v0.11.70)
 *
 * Next.js caches the result for 1 hour before re-running this function.
 * On Cloudflare Workers via OpenNext the value also drives the
 * edge-side cache headers, so Google fetching `/sitemap.xml` gets the
 * cached XML for an hour instead of triggering a DB roundtrip on every
 * request.
 *
 * # 50,000-entry cap (unchanged from v0.11.70)
 *
 * Per the sitemaps.org spec, a single sitemap file may not contain
 * more than 50,000 URLs. The guard below SLICES to 50,000 (newest first)
 * and logs the overflow with `console.error`. Note: the cap applies to
 * the count of `<url>` entries, NOT to alternate hreflang URLs within
 * each entry. So adding alternates doesn't push us closer to the cap.
 *
 * # Why a cookieless Supabase client (unchanged from v0.11.70)
 *
 * The standard `createClient()` helper reads cookies and forces the
 * route dynamic-per-request, defeating the ISR cache. The sitemap
 * reads only public data covered by anon-RLS policies; cookieless is
 * correct AND gets the cache.
 */
export const revalidate = 3600

/** Sitemap entries per the Next.js MetadataRoute.Sitemap shape. */
type SitemapEntry = MetadataRoute.Sitemap[number]

/** Max URLs in one sitemap file per the sitemaps.org spec. */
const MAX_SITEMAP_ENTRIES = 50000

/** Build the per-entry `alternates.languages` block. The PRIMARY
 *  `<loc>` of each entry is the Hebrew URL; the alternates declare
 *  the English version + the x-default reference. Both URLs are
 *  absolute (sitemap spec). */
function buildAlternates(path: string): SitemapEntry['alternates'] {
  return {
    languages: {
      'he-IL': localeAbsoluteUrl(path, 'he'),
      'en-US': localeAbsoluteUrl(path, 'en'),
      // Google's hreflang docs allow x-default in sitemaps via
      // hreflang="x-default" — though most validators accept ANY
      // string key, Google specifically reads x-default.
      'x-default': localeAbsoluteUrl(path, 'he'),
    },
  }
}

/** Build the cookieless anon Supabase client used by this route only. */
function sitemapSupabase() {
  return createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    },
  )
}

/** Returns the 8 static indexable routes with their priorities and
 *  change-frequency hints, each carrying hreflang alternates. */
function staticEntries(now: Date): SitemapEntry[] {
  const items: Array<{
    path: string
    changeFrequency: SitemapEntry['changeFrequency']
    priority: number
  }> = [
    { path: '/', changeFrequency: 'weekly', priority: 1.0 },
    { path: '/songs', changeFrequency: 'daily', priority: 0.9 },
    { path: '/map', changeFrequency: 'weekly', priority: 0.8 },
    { path: '/net', changeFrequency: 'weekly', priority: 0.7 },
    { path: '/about', changeFrequency: 'yearly', priority: 0.5 },
    { path: '/tos', changeFrequency: 'yearly', priority: 0.5 },
    { path: '/deals', changeFrequency: 'yearly', priority: 0.5 },
    { path: '/contact', changeFrequency: 'yearly', priority: 0.5 },
  ]
  return items.map((item) => ({
    url: localeAbsoluteUrl(item.path, 'he'),
    lastModified: now,
    changeFrequency: item.changeFrequency,
    priority: item.priority,
    alternates: buildAlternates(item.path),
  }))
}

/** Parses a TIMESTAMPTZ string from PostgREST into a Date. */
function parseTimestamp(value: string | null | undefined): Date | null {
  if (!value) return null
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? null : d
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date()
  const staticPart = staticEntries(now)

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

    songsPart = songs.map((s) => {
      const path = `/songs/${s.id}`
      return {
        url: localeAbsoluteUrl(path, 'he'),
        lastModified: parseTimestamp(s.updated_at) ?? now,
        changeFrequency: 'weekly' as const,
        priority: 0.7,
        alternates: buildAlternates(path),
      }
    })

    profilesPart = profiles
      .filter((p): p is { username: string; updated_at: string | null } =>
        typeof p.username === 'string' && p.username.length > 0,
      )
      .map((p) => {
        const path = `/pro/${p.username}`
        return {
          url: localeAbsoluteUrl(path, 'he'),
          lastModified: parseTimestamp(p.updated_at) ?? now,
          changeFrequency: 'weekly' as const,
          priority: 0.6,
          alternates: buildAlternates(path),
        }
      })
  } catch (err) {
    // DB unreachable at sitemap-generation time. Log + fall back to
    // static-only. The sitemap is still valid XML; crawlers see fewer
    // URLs, real users are unaffected.
    console.error('[sitemap] failed to fetch dynamic entries:', err)
  }

  const combined = [...staticPart, ...songsPart, ...profilesPart]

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
