import { redirect } from 'next/navigation'
import type { Metadata } from 'next'
import Link from 'next/link'
import { Plus } from 'lucide-react'
import { createClient } from '@/lib/sb/server'
import { SongGrid } from '@/c/sng/SongGrid'
import { getServerT } from '@/i18n/serverT'
import { buildAuthRedirectUrl } from '@/lib/constants'
import { buildPageMetadata, localePath } from '@/lib/seo'
import type { SongWithProfile } from '@/t/database'
import { SUGGESTION_COUNT_EMBED, reportSongListError } from '@/lib/songCardStats'

// Per-route browser title — v0.11.59.
// v0.11.69 — SEO Foundation Phase 1: description + canonical + OG/Twitter.
export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getServerT()
  return buildPageMetadata({
    title: t('meta.mine.title'),
    description: t('meta.mine.description'),
    brand: t('meta.brand_suffix'),
    canonical: '/mine',
    locale,
  })
}

export default async function MySongsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  const { t, locale } = await getServerT()
  // v0.11.67 — guest redirect carries reason + returnTo.
  // v0.11.75 — `locale` threaded for same-language post-sign-in.
  if (!user) redirect(buildAuthRedirectUrl('view-mine', '/mine', locale))

  const { data, error } = await supabase
    .from('songs')
    .select(`*, profiles:owner_id (id, username, display_name, avatar_url), song_tags (id, tag), song_files (id, file_type, is_primary), ${SUGGESTION_COUNT_EMBED}`)
    .eq('owner_id', user.id)
    .order('created_at', { ascending: false })

  reportSongListError(error, 'mine')
  const songs = (data as SongWithProfile[]) ?? []

  return (
    <div className="container mx-auto px-4 py-8 max-w-7xl">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-white">{t('mine.title')}</h1>
          <p className="text-white/50 mt-1">{t('songs.results_count_short').replace('{count}', String(songs.length))}</p>
        </div>
        <Link href={localePath('/songs/new', locale)} className="btn-cyan flex items-center gap-2">
          <Plus className="w-4 h-4" />
          {t('mine.new_song')}
        </Link>
      </div>

      <SongGrid
        songs={songs}
        currentUserId={user.id}
        emptyMessage={t('mine.empty')}
      />
    </div>
  )
}
