import { Suspense } from 'react'
import type { Metadata } from 'next'
import { createClient } from '@/lib/sb/server'
import { SongGrid, SongGridSkeleton } from '@/c/sng/SongGrid'
import { SongFilters } from '@/c/sng/SongFilters'
import { SongsPageClient } from '@/c/sng/SongsPageClient'
import { getServerT } from '@/i18n/serverT'
import { buildPageMetadata } from '@/lib/seo'
import { openCallSupported } from '@/lib/openCall'
import type { SongWithProfile } from '@/t/database'

interface PageProps {
  searchParams: Promise<Record<string, string>>
}

// Per-route browser title — v0.11.59.
// v0.11.69 — SEO Foundation Phase 1.
// Canonical IS `/songs` even when `?genre=rock&readiness=demo&q=foo`
// is set — filter query strings produce visually-distinct pages but
// they're not separately indexable identities. Letting Google index
// each filter combination would dilute the page's SEO authority across
// dozens of near-duplicate URLs. The canonical here points them all
// back to the base `/songs`.
export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getServerT()
  return buildPageMetadata({
    title: t('meta.songs.title'),
    description: t('meta.songs.description'),
    brand: t('meta.brand_suffix'),
    canonical: '/songs',
    locale,
  })
}

async function getSongs(params: Record<string, string>): Promise<{ songs: SongWithProfile[]; callSupported: boolean }> {
  const supabase = await createClient()
  // v0.11.118 (#7) — the open-call columns exist only after m025.
  const callSupported = await openCallSupported(supabase)
  let query = supabase
    .from('songs')
    .select(`
      *,
      profiles:owner_id (id, username, display_name, avatar_url),
      song_tags (id, tag),
      song_files (id, song_id, owner_id, file_path, file_name, file_type, file_size_bytes, is_primary, created_at)
    `)
    .eq('is_public', true)
    .order('created_at', { ascending: false })
    .limit(48)

  if (params.q) query = query.ilike('title', `%${params.q}%`)
  if (params.genre) query = query.eq('genre', params.genre)
  if (params.type) query = query.eq('song_type', params.type)
  if (params.readiness) query = query.eq('readiness', params.readiness)
  if (params.contract) query = query.eq('contract_type', params.contract)
  if (params.call === '1' && callSupported) query = query.not('open_call_roles', 'is', null)

  const { data } = await query
  return { songs: (data as SongWithProfile[]) ?? [], callSupported }
}

async function getUser() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  return user
}

export default async function SongsPage({ searchParams }: PageProps) {
  const params = await searchParams
  const [{ t }, { songs, callSupported }, user] = await Promise.all([getServerT(), getSongs(params), getUser()])

  return (
    <div className="container mx-auto px-4 py-8 max-w-7xl">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-white mb-2">{t('songs.page_title')}</h1>
        <p className="text-white/50">{t('songs.page_subtitle')}</p>
      </div>

      {/* Mobile: filters in collapsible drawer. Desktop: sidebar */}
      <SongsPageClient
        songs={songs}
        currentUserId={user?.id}
        initialListenOpen={params.listen === '1'}
        filtersComponent={
          <Suspense fallback={null}>
            <SongFilters openCallSupported={callSupported} />
          </Suspense>
        }
      />
    </div>
  )
}
