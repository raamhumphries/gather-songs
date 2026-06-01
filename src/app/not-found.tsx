import Link from 'next/link'
import { getServerT } from '@/i18n/serverT'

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
