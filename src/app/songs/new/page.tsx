import { redirect } from 'next/navigation'
import type { Metadata } from 'next'
import { Upload } from 'lucide-react'
import { createClient } from '@/lib/sb/server'
import { UploadSongForm } from '@/c/sng/UploadSongForm'
import { getServerT } from '@/i18n/serverT'
import { buildAuthRedirectUrl } from '@/lib/constants'

// Per-route browser title — v0.11.59.
export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getServerT()
  return { title: t('meta.songs_new.title') }
}

export default async function UploadSongPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  // v0.11.67 — guest redirect now carries a reason + returnTo so
  // the auth modal shows the upload-song explanation and lands the
  // user back here after sign-in.
  if (!user) redirect(buildAuthRedirectUrl('upload-song', '/songs/new'))
  const { t } = await getServerT()

  return (
    <div className="container mx-auto px-4 py-8 max-w-2xl">
      <div className="mb-8 text-center">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-cyan-400/10 border border-cyan-400/20 mb-4">
          <Upload className="w-7 h-7 text-cyan-400" />
        </div>
        <h1 className="text-3xl font-bold text-white">{t('songs_new.title_short')}</h1>
        <p className="text-white/50 mt-2">{t('songs_new.subtitle')}</p>
      </div>
      <UploadSongForm userId={user.id} />
    </div>
  )
}
