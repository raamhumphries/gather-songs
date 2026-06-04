import type { Metadata } from 'next'
import { getServerT } from '@/i18n/serverT'
import { buildPageMetadata } from '@/lib/seo'

// Per-route browser title — v0.11.59.
// v0.11.69 — SEO Foundation Phase 1: description + canonical + OG/Twitter.
export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getServerT()
  return buildPageMetadata({
    title: t('meta.tos.title'),
    description: t('meta.tos.description'),
    brand: t('meta.brand_suffix'),
    canonical: '/tos',
    locale,
  })
}

export default async function TermsPage() {
  const { t } = await getServerT()

  const sections = [
    { title: t('tos.section_1_title'), content: t('tos.section_1_body') },
    { title: t('tos.section_2_title'), content: t('tos.section_2_body') },
    { title: t('tos.section_3_title'), content: t('tos.section_3_body') },
    { title: t('tos.section_4_title'), content: t('tos.section_4_body') },
    { title: t('tos.section_5_title'), content: t('tos.section_5_body') },
    { title: t('tos.section_6_title'), content: t('tos.section_6_body') },
    { title: t('tos.section_7_title'), content: t('tos.section_7_body') },
    { title: t('tos.section_8_title'), content: t('tos.section_8_body') },
  ]

  return (
    <div className="container mx-auto px-4 py-12 max-w-3xl">
      <h1 className="text-3xl font-bold text-white mb-2">{t('tos.title')}</h1>
      <p className="text-white/60 text-sm mb-10">{t('tos.last_updated')}</p>

      <div className="space-y-6">
        {sections.map((s) => (
          <div key={s.title} className="glass rounded-2xl p-6">
            <h2 className="font-semibold text-white mb-3">{s.title}</h2>
            <p className="text-white/60 text-sm leading-relaxed">{s.content}</p>
          </div>
        ))}
      </div>

      <div className="mt-8 glass rounded-2xl p-4 text-center text-white/60 text-sm">
        {t('tos.contact_prefix')} <a href="mailto:raamhumphries@gmail.com" className="text-cyan-300 hover:text-cyan-200" dir="ltr">raamhumphries@gmail.com</a>
      </div>
    </div>
  )
}
