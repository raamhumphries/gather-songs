import type { Metadata } from 'next'
import Link from 'next/link'
import { getServerT } from '@/i18n/serverT'
import { buildPageMetadata, localePath } from '@/lib/seo'

// Per-route browser title — v0.11.59. Distinct from the visible 404 H1.
// v0.11.69 — SEO Foundation Phase 1.
// 404 pages should NEVER be indexed (`noindex: true`) and don't emit a
// canonical (the URL that triggered the 404 isn't a real identity).
export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getServerT()
  return buildPageMetadata({
    title: t('meta.notfound.title'),
    description: t('meta.notfound.description'),
    brand: t('meta.brand_suffix'),
    canonical: null,
    locale,
    noindex: true,
  })
}

export default async function NotFound() {
  const { t, locale } = await getServerT()
  return (
    <div className="container mx-auto px-4 py-20 text-center">
      <h1 className="text-6xl font-bold text-white mb-4">404</h1>
      <p className="text-white/50 mb-8">{t('notfound.message')}</p>
      <Link href={localePath('/', locale)} className="btn-cyan">
        {t('notfound.back_home')}
      </Link>
    </div>
  )
}
