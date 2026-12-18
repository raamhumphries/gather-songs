import { redirect } from 'next/navigation'
import type { Metadata } from 'next'
import { createClient } from '@/lib/sb/server'
import { SongGrid } from '@/c/sng/SongGrid'
import { getServerT } from '@/i18n/serverT'
import { buildAuthRedirectUrl } from '@/lib/constants'
import { buildPageMetadata } from '@/lib/seo'
import type { SongWithProfile } from '@/t/database'
import { SUGGESTION_COUNT_EMBED, reportSongListError } from '@/lib/songCardStats'

type SavedSongRow = {
  songs: SongWithProfile | null
}

// Per-route browser title — v0.11.59. Guests are redirected by the body;
// the title resolves but is discarded when the response becomes a redirect.
// v0.11.69 — SEO Foundation Phase 1: description + canonical + OG/Twitter.
export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getServerT()
  return buildPageMetadata({
    title: t('meta.favs.title'),
    description: t('meta.favs.description'),
    brand: t('meta.brand_suffix'),
    canonical: '/favs',
    locale,
  })
}

export default async function SavedPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  const { t, locale } = await getServerT()
  // v0.11.67 — guest redirect carries reason + returnTo.
  // v0.11.75 — `locale` threaded for same-language post-sign-in.
  if (!user) redirect(buildAuthRedirectUrl('view-favorites', '/favs', locale))

  const { data, error } = await supabase
    .from('song_saves')
    .select(`songs (*, profiles:owner_id (id, username, display_name, avatar_url), song_tags (id, tag), song_files (id, file_type, is_primary), ${SUGGESTION_COUNT_EMBED})`)
    .eq('user_id', user.id)
    .order('created_at', { ascending: false }) as { data: SavedSongRow[] | null; error: { code?: string; message?: string } | null }
  reportSongListError(error, 'favs')

  const songs = (data?.map((d) => d.songs).filter(Boolean) as SongWithProfile[]) ?? []

  return (
    <div className="container mx-auto px-4 py-8 max-w-7xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-white">{t('favs.title')}</h1>
        <p className="text-white/50 mt-1">{t('songs.results_count_short').replace('{count}', String(songs.length))}</p>
      </div>
      <SongGrid
        songs={songs}
        currentUserId={user.id}
        savedIds={songs.map((s) => s.id)}
        emptyMessage={t('favs.empty')}
      />
    </div>
  )
}
