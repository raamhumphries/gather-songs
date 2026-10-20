import type { Metadata } from 'next'
import { getServerT } from '@/i18n/serverT'
import { buildLanguageAlternates, localePath } from '@/lib/seo'
import { buildWebsiteSchema } from '@/lib/seoSchema'
import { JsonLd } from '@/c/seo/JsonLd'
import { LandingComposition } from '@/c/home/LandingComposition'

/**
 * src/app/page.tsx  —  landing page at `/`.
 *
 * v0.11.84 (rewrite):
 *
 *   Replaced the old hero + feature-cards + latest-songs-feed + CTA
 *   layout with a hero-centred composition of navigation tiles. The
 *   new landing is a brand-and-signposting page — a first-time
 *   visitor sees the brand name "Gather-Songs" with the slogan
 *   "לקחת חלק ביצירה" as the focal centre, and the 8 primary areas
 *   of the site (map, network, upload, write, songs, deals + the
 *   secondary about, contact) as glassy tiles arranged in a grid
 *   around the hero band. Everyone sees the same page (unified),
 *   including signed-in returning users; the previous "latest
 *   songs" feed continues to live at `/songs`.
 *
 *   The composition itself is `<LandingComposition>` — this file
 *   stays a thin shell so the SEO plumbing (metadata + JSON-LD)
 *   remains focused and independent of the visual layout.
 *
 * # SEO plumbing preserved from v0.11.83
 *
 * `title.absolute` bypasses the (non-applied) template inherited from
 * `app/layout.tsx` in the same segment. The rest of the metadata
 * matches every other route's shape so crawlers see a consistent
 * set of tags on `/` as on any other page.
 *
 * v0.11.69 — SEO Foundation Phase 1: description + canonical + OG /
 * Twitter. `buildPageMetadata` is deliberately NOT used here because
 * of the `title.absolute` quirk above; the fields are duplicated but
 * mirror the helper's output shape verbatim.
 *
 * v0.11.72 — hreflang. Canonical points at the locale-specific URL;
 * `alternates.languages` declares both versions.
 *
 * v0.11.71 — WebSite + Organization JSON-LD emitted at the top of
 * the JSX. Crawlers parse it wherever it lands in the body.
 */
export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getServerT()
  const brand = t('meta.brand_suffix')
  const pageTitle = t('meta.home.title')
  const description = t('meta.home.description')
  const socialTitle = `${pageTitle} | ${brand}`
  const ogLocale = locale === 'en' ? 'en_US' : 'he_IL'
  const ogAlternateLocale = locale === 'en' ? 'he_IL' : 'en_US'
  const canonicalUrl = localePath('/', locale)
  return {
    title: { absolute: socialTitle },
    description,
    alternates: {
      canonical: canonicalUrl,
      languages: buildLanguageAlternates('/'),
    },
    openGraph: {
      title: socialTitle,
      description,
      url: canonicalUrl,
      type: 'website',
      siteName: brand,
      locale: ogLocale,
      alternateLocale: ogAlternateLocale,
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
      title: socialTitle,
      description,
      images: ['/og-default.png'],
    },
  }
}

export default async function HomePage() {
  // JSON-LD payload uses the same brand + tagline strings as before.
  // Constructed at the shell level (not inside LandingComposition) so
  // the SEO data stays coupled to the route, not to the visual layout.
  const { t, locale } = await getServerT()
  const websiteSchema = buildWebsiteSchema(
    t('meta.brand_suffix'),
    t('common.app_tagline'),
    locale,
  )

  return (
    <>
      {/* JSON-LD WebSite + Organization — emitted on the home page. */}
      <JsonLd data={websiteSchema} />

      {/* The whole visible landing lives here. LandingComposition is a
          server component and calls `getServerT()` itself — the double
          call is fine (server-render caching de-dupes within a request)
          and the composition stays self-contained. */}
      <LandingComposition />

      {/* Note: the global ?auth=…&reason=… listener is mounted in
          src/app/layout.tsx — no per-page trigger needed here. */}
    </>
  )
}
