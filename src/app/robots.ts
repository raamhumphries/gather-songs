import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/seo'

/**
 * robots.txt — v0.11.69, v0.11.70, v0.11.72.
 *
 * Next.js File Conventions: this file's default export is invoked at
 * build time and emits `/robots.txt` automatically.
 *
 * # v0.11.72 — duplicate disallows for /en/-prefixed paths
 *
 * The Hebrew version of the gated routes lives at the un-prefixed paths
 * (`/inbox`, `/dash`, etc.) — they all redirect a guest to
 * `/?auth=login&reason=…`. The English version of those routes lives
 * at `/en/inbox`, `/en/dash`, etc. — middleware rewrites them to the
 * same internal handler so the same redirect logic fires. Both should
 * be Disallowed for crawl-budget reasons; declaring only the Hebrew
 * URLs would leave Google free to crawl every `/en/*` variant of a
 * gated path before discovering they all 302.
 *
 * Same logic: declare BOTH for every gated path.
 *
 * # What we DON'T disallow
 *
 * `/songs/[id]`, `/pro/[username]`, `/songs`, `/map`, `/net`,
 * `/about`, `/contact`, `/tos`, `/deals`, `/` AND their `/en/`
 * counterparts — those ARE the indexable public surface of the site
 * in both languages.
 *
 * # Sitemap reference
 *
 * Single sitemap entry — the dynamic sitemap declares both language
 * versions of every URL via hreflang alternates within ONE `<url>`
 * block (v0.11.72), so there's still only one sitemap.xml URL to
 * point Google at.
 *
 * Hardcoded origin matches the `metadataBase` in `src/app/layout.tsx`
 * via the shared `SITE_URL` constant in `src/lib/seo.ts`.
 */
export default function robots(): MetadataRoute.Robots {
  // Build the disallow set once; both Hebrew (un-prefixed) and
  // English (/en-prefixed) versions of every gated route get
  // declared so crawlers don't waste budget on the alternate-language
  // variant of a gated URL.
  const gatedPaths = [
    '/inbox',
    '/dash',
    '/mine',
    '/favs',
    '/sugg', // v0.11.145 — the suggestions this member sent
    '/following', // v0.11.148 — the member's follow lists (private)
    '/write',
    '/songs/new',
    '/songs/*/edit',
    '/songs/*/versions', // v0.11.93 — owner-only versions manager
    '/pro/*/edit',
    '/auth/callback',
    '/auth/reset-password', // v0.11.144 — needs a recovery session; nothing to index
  ]
  const disallow = [
    ...gatedPaths,
    ...gatedPaths.map((p) => `/en${p}`),
  ]
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow,
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  }
}
