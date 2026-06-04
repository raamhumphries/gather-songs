import type { MetadataRoute } from 'next'

/**
 * robots.txt — v0.11.69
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
 * Sitemap reference: declared even though `sitemap.xml` isn't shipped
 * in this release. v0.11.70 will add `src/app/sitemap.ts` (Next.js
 * File Convention) that emits a dynamic sitemap. Until then Google
 * will receive a 404 on this URL, which is harmless — robots.txt
 * sitemap directives are advisory; missing-sitemap is the most common
 * state on the web.
 *
 * Hardcoded origin matches the `metadataBase` in `src/app/layout.tsx`;
 * if that URL ever moves to an env-driven value, update both.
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
    sitemap: 'https://gather-songs.com/sitemap.xml',
  }
}
