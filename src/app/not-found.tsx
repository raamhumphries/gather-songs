import type { Metadata } from 'next'
import Link from 'next/link'
import { getServerT } from '@/i18n/serverT'

// Per-route browser title — v0.11.59. Distinct from the visible 404 H1.
export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getServerT()
  return { title: t('meta.notfound.title') }
}

export default async function NotFound() {
  const { t } = await getServerT()
  return (
    <div className="container mx-auto px-4 py-20 text-center">
      <h1 className="text-6xl font-bold text-white mb-4">404</h1>
      <p className="text-white/50 mb-8">{t('notfound.message')}</p>
      <Link href="/" className="btn-cyan">
        {t('notfound.back_home')}
      </Link>
    </div>
  )
}
