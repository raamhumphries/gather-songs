import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/seo'

/**
 * robots.txt — v0.11.69, v0.11.70
 *
 * Next.js File Conventions: this file's default export is invoked at
 * build time and emits `/robots.txt` automatically. No route handler
 * registration needed; the file's existence under `src/app/robots.ts`
 * (alongside the route segments) IS the wiring.
 *
 * Why disallow this specific set:
 *
 *   `/inbox`, `/dash`, `/mine`, `/favs` — owner-gated routes. A guest
 *   hitting any of them redirects to `/?auth=login&reason=…` (per the
 *   v0.11.67 server-component redirect machinery), so a crawler would
 *   never see the actual page content anyway. Listing the routes in
 *   `Disallow` saves crawl budget — Google won't waste fetches on URLs
 *   that always 302 to the login modal.
 *
 *   `/write` — songwriting workspace. Drafts live in localStorage; the
 *   page renders identical chrome for every visitor and has no shared
 *   stable content to index.
 *
 *   `/songs/new`, `/songs/*\/edit`, `/pro/*\/edit` — write/edit flows.
 *   Same logic as the dashboard set: gated routes whose content depends
 *   entirely on the signed-in user. The wildcard pattern matches every
 *   song id and every username; Google's robots-txt syntax supports
 *   `*` matching but NOT regex.
 *
 *   `/auth/callback` — OAuth provider callback. A pure redirect handler
 *   with no rendered HTML; indexing it is meaningless.
 *
 * Why NO disallow for `/songs/[id]`, `/pro/[username]`, `/songs`,
 * `/map`, `/net`, `/about`, `/contact`, `/tos`, `/deals`, `/` — those
 * ARE the indexable public surface of the site. Private songs are
 * gated by `is_public=false` at the row level, and their metadata sets
 * `robots: { index: false, follow: false }` at the page level (see
 * `src/app/songs/[id]/page.tsx#generateMetadata`). robots.txt is a
 * BROAD prefilter, not the privacy boundary — the per-page noindex is.
 *
 * Sitemap reference: declared as part of v0.11.69. v0.11.70 shipped the
 * actual `src/app/sitemap.ts` (Next.js File Convention) emitting a
 * dynamic sitemap with the 8 indexable static routes plus every public
 * song and every profile with a username. The URL emitted here MUST
 * remain absolute (robots.txt `Sitemap:` directive only accepts
 * absolute URLs per https://www.sitemaps.org/protocol.html#submit_robots).
 *
 * Hardcoded origin matches the `metadataBase` in `src/app/layout.tsx`;
 * if that URL ever moves to an env-driven value, update the
 * `SITE_URL` constant in `src/lib/seo.ts` — this file already imports
 * from there.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: [
          '/inbox',
          '/dash',
          '/mine',
          '/favs',
          '/write',
          '/songs/new',
          '/songs/*/edit',
          '/pro/*/edit',
          '/auth/callback',
        ],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  }
}
