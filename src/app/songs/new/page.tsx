import { redirect } from 'next/navigation'
import type { Metadata } from 'next'
import { Upload } from 'lucide-react'
import { createClient } from '@/lib/sb/server'
import { UploadSongForm } from '@/c/sng/UploadSongForm'
import { getServerT } from '@/i18n/serverT'
import { buildAuthRedirectUrl } from '@/lib/constants'
import { buildPageMetadata } from '@/lib/seo'
import { getContractDefault } from '@/lib/rightsRecord'
import { coverChoiceSupported } from '@/lib/covers'
import { imageAltSupported } from '@/lib/imageAlt'

// Per-route browser title — v0.11.59.
// v0.11.69 — SEO Foundation Phase 1: description + canonical + OG/Twitter.
export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getServerT()
  return buildPageMetadata({
    title: t('meta.songs_new.title'),
    description: t('meta.songs_new.description'),
    brand: t('meta.brand_suffix'),
    canonical: '/songs/new',
    locale,
  })
}

export default async function UploadSongPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  const { t, locale } = await getServerT()

  // v0.11.67 — guest redirect now carries a reason + returnTo so
  // the auth modal shows the upload-song explanation and lands the
  // user back here after sign-in.
  // v0.11.75 — `locale` threaded into `buildAuthRedirectUrl` so the
  // English user lands back on `/en/songs/new` after sign-in.
  if (!user) redirect(buildAuthRedirectUrl('upload-song', '/songs/new', locale))

  // v0.11.125 — a new song starts with the person's default contract type
  // (m029 / OT-16; before it runs: not supported, the form works as before).
  // v0.11.133 — the cover picker (CV-2) only once m031 (OT-18) is there.
  // v0.11.149 (A11Y-1) — the cover's description field only once m037 (OT-28) is there.
  const [contractDefault, coverPicker, altSupported] = await Promise.all([
    getContractDefault(supabase, user.id),
    coverChoiceSupported(supabase),
    imageAltSupported(supabase),
  ])

  return (
    <div className="container mx-auto px-4 py-8 max-w-2xl">
      <div className="mb-8 text-center">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-cyan-400/10 border border-cyan-400/20 mb-4">
          <Upload className="w-7 h-7 text-cyan-400" />
        </div>
        <h1 className="text-3xl font-bold text-white">{t('songs_new.title_short')}</h1>
        <p className="text-white/50 mt-2">{t('songs_new.subtitle')}</p>
      </div>
      <UploadSongForm userId={user.id} contractDefault={contractDefault} coverPicker={coverPicker} altSupported={altSupported} />
    </div>
  )
}
