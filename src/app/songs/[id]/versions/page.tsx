import { redirect, notFound } from 'next/navigation'
import type { Metadata } from 'next'
import Link from 'next/link'
import { createClient } from '@/lib/sb/server'
import { getServerT } from '@/i18n/serverT'
import { buildAuthRedirectUrl } from '@/lib/constants'
import { buildPageMetadata, localePath } from '@/lib/seo'
import { isMissingTable } from '@/lib/songPageData'
import { DirectionalIcon } from '@/c/ui/DirectionalIcon'
import { SongVersionsManager, type ManagedVersion } from '@/c/sng/versions/SongVersionsManager'
import type { SongFileOption } from '@/c/sng/versions/VersionForm'

/**
 * /songs/[id]/versions — the owner's "Versions" page (v0.11.93, song
 * page S-2). Owner-only, like /songs/[id]/edit: guests go to sign in
 * (back here afterwards), other users go to /mine.
 *
 * Until the operator runs m021 (OT-8) the tables don't exist; the page
 * then explains that instead of showing the manager.
 */

interface PageProps {
  params: Promise<{ id: string }>
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params
  const { t, locale } = await getServerT()
  return buildPageMetadata({
    title: t('versions.page_title'),
    description: t('versions.page_description'),
    brand: t('meta.brand_suffix'),
    canonical: `/songs/${id}/versions`,
    locale,
    noindex: true,
  })
}

export default async function SongVersionsPage({ params }: PageProps) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  const { t, locale } = await getServerT()

  if (!user) redirect(buildAuthRedirectUrl('edit-song', `/songs/${id}/versions`, locale))

  const { data: song } = await supabase
    .from('songs')
    .select('id, title, owner_id')
    .eq('id', id)
    .maybeSingle() as { data: { id: string; title: string; owner_id: string } | null }
  if (!song) notFound()
  if (song.owner_id !== user.id) redirect(localePath('/mine', locale))

  const [versionsRes, creditsRes, filesRes] = await Promise.all([
    supabase.from('song_versions').select('*').eq('song_id', id).order('position', { ascending: true }).order('created_at', { ascending: true }),
    supabase
      .from('song_version_credits')
      .select('version_id, profile_id, name, role, position, profile:profiles!profile_id(username)')
      .eq('song_id', id)
      .order('position', { ascending: true }),
    supabase.from('song_files').select('id, file_name, is_primary').eq('song_id', id).order('created_at', { ascending: true }),
  ])

  const installed = !isMissingTable(versionsRes.error)
  const credits = (creditsRes.data ?? []) as unknown as ({ version_id: string } & ManagedVersion['credits'][number])[]
  const versions: ManagedVersion[] = ((versionsRes.data ?? []) as ManagedVersion[]).map((v) => ({
    ...v,
    credits: credits.filter((c) => c.version_id === v.id),
  }))

  return (
    <div className="container mx-auto px-4 py-8 max-w-3xl space-y-6">
      <Link
        href={localePath(`/songs/${id}`, locale)}
        className="inline-flex items-center gap-2 text-white/60 hover:text-white transition-colors text-sm"
      >
        <DirectionalIcon intent="back" className="w-4 h-4" />
        {t('versions.back_to_song')}
      </Link>

      <div className="space-y-2">
        <h1 className="text-3xl font-bold text-white">{t('versions.page_title')}</h1>
        <p className="text-white/70">
          <span className="font-semibold text-white">{song.title}</span> · {t('versions.intro')}
        </p>
      </div>

      {installed ? (
        <SongVersionsManager
          songId={song.id}
          ownerId={user.id}
          versions={versions}
          files={(filesRes.data ?? []) as SongFileOption[]}
        />
      ) : (
        <div role="status" className="glass rounded-2xl p-5 space-y-2 border border-amber-400/30">
          <h2 className="font-bold text-amber-200">{t('versions.not_ready_title')}</h2>
          <p className="text-white/75 leading-relaxed">{t('versions.not_ready_body')}</p>
        </div>
      )}
    </div>
  )
}
