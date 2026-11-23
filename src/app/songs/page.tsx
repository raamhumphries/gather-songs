import { Suspense } from 'react'
import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/sb/server'
import { SongFilters } from '@/c/sng/SongFilters'
import { SongsPageClient } from '@/c/sng/SongsPageClient'
import { getServerT } from '@/i18n/serverT'
import { buildPageMetadata, localePath } from '@/lib/seo'
import { openCallSupported } from '@/lib/openCall'
import { sanitizeSearchTerm } from '@/lib/search'
import { GENRES, SONG_TYPE_LABELS, READINESS_LABELS, CONTRACT_LABELS } from '@/lib/constants'
import { SONGS_PAGE_SIZE, firstParam, oneOf, pageCount, pageQuery, pageRange, parsePage } from '@/lib/listQuery'
import { Pager } from '@/c/ui/Pager'
import type { SongWithProfile, SongType, ReadinessType, ContractType } from '@/t/database'

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

const SONG_TYPES = Object.keys(SONG_TYPE_LABELS) as SongType[]
const READINESS = Object.keys(READINESS_LABELS) as ReadinessType[]
const CONTRACTS = Object.keys(CONTRACT_LABELS) as ContractType[]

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

type SongsResult = { songs: SongWithProfile[]; total: number; page: number; callSupported: boolean }

/**
 * v0.11.138 — every filter runs in the database, one page at a time:
 *   - `q` goes through `sanitizeSearchTerm` (as on /search): `%` / `_`
 *     no longer act as wildcards and a one-letter term is ignored;
 *   - type / readiness / contract are Postgres enums — an unknown value
 *     made the whole query fail and the page showed "no songs"; now an
 *     unknown value is ignored. The genre must be one of GENRES;
 *   - `?page=` reads that page (`range`), and `count: 'exact'` returns
 *     the number of all matches, so the count and the pager are right.
 *     Before, only the newest 48 songs could ever be reached.
 */
async function getSongs(params: Record<string, string | string[] | undefined>): Promise<SongsResult> {
  const supabase = await createClient()
  // v0.11.118 (#7) — the open-call columns exist only after m025.
  const callSupported = await openCallSupported(supabase)
  const page = parsePage(params.page)
  const [from, to] = pageRange(page, SONGS_PAGE_SIZE)
  let query = supabase
    .from('songs')
    .select(`
      *,
      profiles:owner_id (id, username, display_name, avatar_url),
      song_tags (id, tag),
      song_files (id, song_id, owner_id, file_path, file_name, file_type, file_size_bytes, is_primary, created_at)
    `, { count: 'exact' })
    .eq('is_public', true)
    // `id` breaks ties so a page never repeats or skips a song.
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .range(from, to)

  const q = sanitizeSearchTerm(firstParam(params.q))
  const genre = oneOf(firstParam(params.genre), GENRES)
  const type = oneOf(firstParam(params.type), SONG_TYPES)
  const readiness = oneOf(firstParam(params.readiness), READINESS)
  const contract = oneOf(firstParam(params.contract), CONTRACTS)
  if (q) query = query.ilike('title', `%${q}%`)
  if (genre) query = query.eq('genre', genre)
  if (type) query = query.eq('song_type', type)
  if (readiness) query = query.eq('readiness', readiness)
  if (contract) query = query.eq('contract_type', contract)
  if (firstParam(params.call) === '1' && callSupported) query = query.not('open_call_roles', 'is', null)

  const { data, count } = await query
  const songs = (data as SongWithProfile[]) ?? []
  return { songs, total: count ?? songs.length, page, callSupported }
}

async function getUser() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  return user
}

export default async function SongsPage({ searchParams }: PageProps) {
  const params = await searchParams
  const [{ t, locale }, { songs, total, page, callSupported }, user] = await Promise.all([getServerT(), getSongs(params), getUser()])
  // v0.11.138 — an old link past the last page (fewer songs now) → page 1.
  if (page > 1 && songs.length === 0) redirect(localePath(`/songs${pageQuery(params, 1)}`, locale))

  return (
    <div className="container mx-auto px-4 py-8 max-w-7xl">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-white mb-2">{t('songs.page_title')}</h1>
        <p className="text-white/50">{t('songs.page_subtitle')}</p>
      </div>

      {/* Mobile: filters in collapsible drawer. Desktop: sidebar */}
      <SongsPageClient
        songs={songs}
        total={total}
        currentUserId={user?.id}
        initialListenOpen={firstParam(params.listen) === '1'}
        filtersComponent={
          <Suspense fallback={null}>
            <SongFilters openCallSupported={callSupported} />
          </Suspense>
        }
        pager={
          <Pager
            basePath="/songs"
            params={params}
            page={page}
            totalPages={pageCount(total, SONGS_PAGE_SIZE)}
            locale={locale}
            labels={{ nav: t('common.pager_nav'), previous: t('common.previous'), next: t('common.next'), pageOf: t('common.pager_page_of') }}
          />
        }
      />
    </div>
  )
}
