import type { Metadata } from 'next'
import { Suspense } from 'react'
// v0.11.122 — Leaflet's own styles ship with the site (they came from
// unpkg.com, a third party: if it failed, the whole map broke). Before
// globals.css, which overrides parts of them.
import 'leaflet/dist/leaflet.css'
import 'leaflet.markercluster/dist/MarkerCluster.css'
import './globals.css'
import { Navbar } from '@/c/lay/Navbar'
import { Footer } from '@/c/lay/Footer'
import { AuthModalTrigger } from '@/c/auth/AuthModalTrigger'
import { PasswordRecoveryWatcher } from '@/c/auth/PasswordRecoveryWatcher'
import { PageGuide } from '@/c/lay/PageGuide'
import { createClient } from '@/lib/sb/server'
import { I18nProvider } from '@/i18n/I18nProvider'
import { getAllDictionaries, getDictionary } from '@/i18n/load'
import { getCurrentLocale } from '@/i18n/getLocale'
import { getLocaleMeta } from '@/i18n/config'
import { getServerT } from '@/i18n/serverT'
import { SITE_URL } from '@/lib/seo'

/**
 * Root metadata — v0.11.59 + v0.11.69
 *
 * v0.11.59: `title.template` so every page that exports its own
 * `metadata` / `generateMetadata` only has to supply its UNIQUE segment
 * (e.g. "השירים שלי") and Next.js composes the final document title as
 * `"השירים שלי | Gather Songs"` automatically.
 *
 * `title.default` is the fallback that renders on any route that does NOT
 * export its own title — primarily a safety net; in practice every public
 * page exports its own `generateMetadata`.
 *
 * v0.11.69 — SEO foundation (Phase 1):
 *
 *   `metadataBase` set to the production origin. Every relative
 *   `alternates.canonical` / `openGraph.url` / `openGraph.images.url`
 *   declared in a child route resolves against this URL. The earlier
 *   v0.11.59 comment argued against setting it eagerly because it would
 *   "bake a hardcoded origin into every preview deployment" — but that
 *   concern was overcautious. Canonical URLs are an SEO signal, not a
 *   functional dependency: a preview deployment emitting
 *   `<link rel="canonical" href="https://gather-songs.com/...">` is
 *   harmless because crawlers don't reach preview URLs anyway (Vercel
 *   adds `X-Robots-Tag: noindex` automatically on preview deployments,
 *   and Cloudflare Workers preview branches aren't publicly indexed).
 *   The production payoff is large: Google de-duplicates query-string
 *   variations, share-link previews resolve images correctly, and
 *   OpenGraph crawlers (Facebook, Twitter, Slack, WhatsApp) can resolve
 *   `og:image: /og-default.png` against the right origin. Hardcoded for
 *   simplicity; if we ever want env-driven, swap to
 *   `new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'https://gather-songs.com')`
 *   without changing the per-page call shapes.
 *
 *   `openGraph` block here is the ROOT default — child routes override
 *   what they need (title, description, type, images), and Next.js's
 *   metadata-merging composes the rest from this default. `siteName`
 *   and `alternateLocale` only need to live HERE; they cascade down.
 *
 *   `twitter` block follows the same cascade pattern.
 *
 *   `robots` block enables indexing by default. Per-page metadata
 *   functions override this for private content (e.g. `/songs/[id]`
 *   sets `robots: { index: false, follow: false }` for non-public
 *   songs to keep them out of search results).
 */
export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getServerT()
  const brand = t('meta.brand_suffix')
  return {
    // v0.11.70 — origin now sourced from the SITE_URL constant in
    // `src/lib/seo.ts` so `layout.tsx`, `sitemap.ts`, and `robots.ts`
    // all reference the same value. Previously hardcoded inline here.
    metadataBase: new URL(SITE_URL),
    title: {
      template: `%s | ${brand}`,
      default: t('meta.root_default.title'),
    },
    description: t('home.hero_subtitle'),
    // v0.11.72 — root-level default for `alternates.languages`. Child
    // pages OVERRIDE this entirely via their own `buildPageMetadata`
    // call (alternates is in the REPLACED set per the v0.11.69-A
    // root cause). The root default exists so the 404 fallback and
    // any future route that doesn't export its own metadata still
    // gets hreflang annotations pointing at the language-pair home.
    alternates: {
      languages: {
        'he-IL': `${SITE_URL}/`,
        'en-US': `${SITE_URL}/en`,
        'x-default': `${SITE_URL}/`,
      },
    },
    openGraph: {
      title: brand,
      description: t('common.app_tagline'),
      url: SITE_URL,
      siteName: brand,
      locale: locale === 'en' ? 'en_US' : 'he_IL',
      alternateLocale: locale === 'en' ? 'he_IL' : 'en_US',
      type: 'website',
      images: [
        {
          url: '/og-default.png',
          width: 1200,
          height: 630,
          alt: brand,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: brand,
      description: t('common.app_tagline'),
      images: ['/og-default.png'],
    },
    robots: {
      index: true,
      follow: true,
    },
  }
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  // ─── i18n bootstrap (v0.11.54) ──────────────────────────────────────
  // Resolve the active locale from the `gather_locale` cookie (or fall
  // back to the default — Hebrew). We use it twice:
  //   1. To set <html lang dir>, so the document-level attributes match
  //      the user's chosen language for the first paint.
  //   2. As the `initialLocale` prop on <I18nProvider>, so client
  //      components reading useTranslation() see the same value.
  // The dictionaries are read from disk once per process (cached inside
  // getAllDictionaries) and sent down to the client as a JSON payload —
  // no client-side fetch, no client-side parse, no flash.
  const locale = await getCurrentLocale()
  const dictionaries = getAllDictionaries()
  const { dir } = getLocaleMeta(locale)
  // We also keep a server-side dictionary slice for the few strings the
  // layout itself renders (the skip-to-content link below). Those are
  // rendered before the client provider mounts, so they have to be
  // server-side looked up.
  const layoutDict = getDictionary(locale)
  const skipLinkLabel =
    layoutDict['a11y.skip_to_content'] || 'דלג לתוכן המרכזי'

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  let profile = null
  let unreadMessageCount = 0
  let unreadNotificationCount = 0
  if (user) {
    // Fan-out: pull the profile + both unread counts in parallel. The two
    // counts feed the navbar badges; they refresh on every navigation
    // because the root layout is server-rendered per request.
    const [profileRes, msgCountRes, notifCountRes] = await Promise.all([
      supabase
        .from('profiles')
        .select('id, username, display_name, avatar_url')
        .eq('id', user.id)
        .single(),
      supabase
        .from('messages')
        .select('id', { count: 'exact', head: true })
        .eq('recipient_id', user.id)
        .eq('is_read', false),
      supabase
        .from('notifications')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .eq('is_read', false),
    ])
    profile = profileRes.data
    unreadMessageCount = msgCountRes.count ?? 0
    unreadNotificationCount = notifCountRes.count ?? 0
  }

  return (
    <html lang={locale} dir={dir} suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* The root layout loads the font for every page (App Router); the
            rule is written for the Pages Router's _document. */}
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          href="https://fonts.googleapis.com/css2?family=Heebo:wght@300;400;500;600;700;800;900&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="bg-background text-text-primary font-sans antialiased">
        {/* Skip-to-content link — WCAG 2.4.1 Bypass Blocks. Hidden by
            default; revealed when keyboard-focused so users who hit Tab
            on page load can jump past the (long) header straight into
            the main region. Mirrors the global focus-visible ring.
            v0.11.54: label sourced from the i18n dictionary so it flips
            with the active locale. Falls back to the original Hebrew
            string if the key is somehow missing.
            v0.11.57: switched `right-3` → `start-3`. The earlier comment
            justified hardcoded `right-3` as "fine in both directions" —
            but it actually pinned the link to the physical RIGHT in
            both locales, which in LTR ends up at the trailing (end)
            edge of the page. Keyboard users hitting Tab on first paint
            expect the skip link to surface near the LEADING edge of the
            page in their reading direction — `start-3` does that:
            right edge in RTL, left edge in LTR. */}
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only z-[100] top-3 start-3 rounded-lg font-semibold text-sm"
          style={{
            background: 'var(--cyan)',
            color: '#03161A',
            boxShadow: '0 8px 24px rgba(0,229,255,0.45)',
          }}
        >
          {skipLinkLabel}
        </a>

        {/* Background grid pattern */}
        <div
          className="fixed inset-0 pointer-events-none z-0"
          style={{
            backgroundImage: `
              linear-gradient(rgba(255,255,255,0.025) 1px, transparent 1px),
              linear-gradient(90deg, rgba(255,255,255,0.025) 1px, transparent 1px)
            `,
            backgroundSize: '40px 40px',
          }}
        />
        {/* Hero ambient glow */}
        <div
          className="fixed top-0 left-1/2 -translate-x-1/2 w-[800px] h-[400px] pointer-events-none z-0"
          style={{
            background: 'radial-gradient(ellipse 80% 100% at 50% 0%, rgba(0, 229, 255, 0.07), transparent)',
          }}
        />

        <I18nProvider initialLocale={locale} dictionaries={dictionaries}>
          <div className="relative z-10 min-h-screen flex flex-col">
            <Navbar
              user={user}
              profile={profile}
              unreadMessageCount={unreadMessageCount}
              unreadNotificationCount={unreadNotificationCount}
            />
            <main id="main-content" tabIndex={-1} className="flex-1">
              {children}
            </main>
            <Footer />
          </div>

          {/* Global auth modal trigger — listens for `?auth=login|register` and
              optional `&reason=…` on any route, so a redirect like
              `/?auth=login&reason=contact` opens the modal with the right
              informational banner no matter which page rendered it. */}
          {!user && (
            <Suspense fallback={null}>
              <AuthModalTrigger />
            </Suspense>
          )}
          {/* v0.11.146 (§0.11.146-A) — catches a password-recovery session
              that arrived in the URL fragment and forwards it to the
              new-password screen. Mounted unconditionally, NOT under the
              `!user` guard above: in that flow the server render happens
              before the browser has the session, so `user` is null here
              and would be truthy a moment later — either way the reader
              still owes us a password. Renders nothing. */}
          <PasswordRecoveryWatcher />
          {/* v0.11.90 (U-6) — first-visit "what's on this page" guide; the
              Navbar "?" (PageGuideButton) reopens it on demand. */}
          <PageGuide />
        </I18nProvider>
      </body>
    </html>
  )
}
