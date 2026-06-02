import type { Metadata } from 'next'
import Link from 'next/link'
import { Music2, Users, Map, FileText, Heart } from 'lucide-react'
import { getServerT } from '@/i18n/serverT'

// Per-route browser title — v0.11.59. The visible H1 is the brand
// wordmark "Gather Songs"; the document title uses `meta.about.title`
// so the tab reads "אודות | Gather Songs" (he) / "About | Gather Songs" (en).
export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getServerT()
  return { title: t('meta.about.title') }
}

export default async function AboutPage() {
  const { t } = await getServerT()
  return (
    <div className="container mx-auto px-4 py-12 max-w-4xl">
      {/* Hero */}
      <div className="text-center mb-16">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-cyan-400/20 to-violet-500/20 border border-white/10 mb-6">
          <Music2 className="w-8 h-8 text-cyan-400" />
        </div>
        <h1 className="text-4xl font-bold text-white mb-4">
          <span className="text-gradient-cyan" lang="en">Gather Songs</span>
        </h1>
        <p className="text-xl text-white/60 max-w-2xl mx-auto leading-relaxed">
          {t('about.intro')}
        </p>
      </div>

      {/* Mission */}
      <div className="glass rounded-2xl p-8 mb-8 text-center">
        <h2 className="text-2xl font-bold text-white mb-4">{t('about.mission_title')}</h2>
        <p className="text-white/60 leading-relaxed max-w-2xl mx-auto">
          {t('about.mission_body')}
        </p>
      </div>

      {/* Features */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8">
        {[
          { icon: Music2, title: t('about.feature_share_title'),     desc: t('about.feature_share_desc'),     color: 'text-cyan-400' },
          { icon: Users,  title: t('about.feature_community_title'), desc: t('about.feature_community_desc'), color: 'text-violet-400' },
          { icon: Map,    title: t('about.feature_map_title'),       desc: t('about.feature_map_desc'),       color: 'text-lime-400' },
          { icon: FileText, title: t('about.feature_contracts_title'), desc: t('about.feature_contracts_desc'), color: 'text-amber-400' },
        ].map((f) => (
          <div key={f.title} className="glass rounded-2xl p-6">
            <f.icon className={`w-6 h-6 ${f.color} mb-3`} />
            <h3 className="font-semibold text-white mb-2">{f.title}</h3>
            <p className="text-white/50 text-sm">{f.desc}</p>
          </div>
        ))}
      </div>

      {/* CTA */}
      <div className="text-center">
        <p className="text-white/50 mb-6 flex items-center justify-center gap-2">
          <Heart className="w-4 h-4 text-red-400" />
          {t('about.cta_love')}
        </p>
        <Link href="/songs" className="btn-cyan">
          {t('about.cta_discover')}
        </Link>
      </div>
    </div>
  )
}
