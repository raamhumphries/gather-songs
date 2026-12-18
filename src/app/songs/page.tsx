import { Suspense } from 'react'
import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/sb/server'
import { SongFilters } from '@/c/sng/SongFilters'
import { SongsPageClient } from '@/c/sng/SongsPageClient'
import { getServerT } from '@/i18n/serverT'
import { buildPageMetadata, localePath } from '@/lib/seo'
import { openCallSupported } from '@/lib/openCall'
import { FOLLOWING_EMBED, FOLLOWING_FILTER_PATH, getFollowStats } from '@/lib/follow'
import { sanitizeSearchTerm } from '@/lib/search'
import { GENRES, SONG_TYPE_LABELS, READINESS_LABELS, CONTRACT_LABELS } from '@/lib/constants'
import { SONGS_PAGE_SIZE, firstParam, oneOf, pageCount, pageQuery, pageRange, parsePage } from '@/lib/listQuery'
import { Pager } from '@/c/ui/Pager'
import { MixSeedSync } from '@/c/sng/MixSeedSync'
import { SongOrderToggle } from '@/c/sng/SongOrderToggle'
import { mixDescending, mixPivot, newMixSeed, parseMixSeed, planMixPage, songListOrder } from '@/lib/songOrder'
import type { SongWithProfile, SongType, ReadinessType, ContractType } from '@/t/database'
import { SUGGESTION_COUNT_EMBED, reportSongListError } from '@/lib/songCardStats'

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

type SongsResult = {
  songs: SongWithProfile[]
  total: number
  page: number
  callSupported: boolean
  /** v0.11.148 (CRS-1) — m036 has run and the reader is signed in: the "people I follow" toggle shows. */
  followSupported: boolean
  /** `?following=1` is on (and allowed). */
  following: boolean
  /** v0.11.140 — 'mix' = this visit's shuffled order (seed below). */
  order: 'mix' | 'new'
  mixSeed: string | null
  /** No search and no filter → the visitor may choose mixed / newest. */
  canMix: boolean
}

const SONG_COLUMNS = `
      *,
      profiles:owner_id (id, username, display_name, avatar_url),
      song_tags (id, tag),
      song_files (id, song_id, owner_id, file_path, file_name, file_type, file_size_bytes, is_primary, created_at),
      ${SUGGESTION_COUNT_EMBED}
    `

type ServerClient = Awaited<ReturnType<typeof createClient>>

/**
 * v0.11.140 (MIX-1) — this visit's shuffled order (src/lib/songOrder.ts):
 * two counts, then one or two plain id ranges. Only public songs, no other
 * filter (filters and search use "newest first").
 */
async function getMixedPage(supabase: ServerClient, seed: string, from: number, to: number) {
  const pivot = mixPivot(seed)
  const desc = mixDescending(seed)
  const count = (segment: 'first' | 'second') => {
    const q = supabase.from('songs').select('id', { count: 'exact', head: true }).eq('is_public', true)
    if (segment === 'first') return desc ? q.lte('id', pivot) : q.gte('id', pivot)
    return desc ? q.gt('id', pivot) : q.lt('id', pivot)
  }
  const [firstRes, secondRes] = await Promise.all([count('first'), count('second')])
  const firstCount = firstRes.count ?? 0
  const total = firstCount + (secondRes.count ?? 0)
  const parts = await Promise.all(planMixPage(from, to, firstCount, total).map(async (r) => {
    let q = supabase.from('songs').select(SONG_COLUMNS).eq('is_public', true)
    if (r.segment === 'first') q = desc ? q.lte('id', pivot) : q.gte('id', pivot)
    else q = desc ? q.gt('id', pivot) : q.lt('id', pivot)
    const { data, error } = await q.order('id', { ascending: !desc }).range(r.from, r.to)
    reportSongListError(error, 'songs')
    return (data as SongWithProfile[]) ?? []
  }))
  return { songs: parts.flat(), total }
}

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
 * v0.11.140 — with no search and no filter, the order is this visit's mix
 * (`?mix=`), unless `?sort=new`.
 */
async function getSongs(params: Record<string, string | string[] | undefined>, userPromise: Promise<{ id: string } | null>): Promise<SongsResult> {
  const supabase = await createClient()
  // v0.11.118 (#7) — the open-call columns exist only after m025.
  // v0.11.148 (CRS-1) — "people I follow" needs m036 and a signed-in reader;
  // the user call runs alongside, not before, the rest.
  const [callSupported, followCheck] = await Promise.all([
    openCallSupported(supabase),
    userPromise.then(async (u) => ({ userId: u?.id ?? null, supported: u ? (await getFollowStats(supabase, u.id)).supported : false })),
  ])
  const { userId, supported: followSupported } = followCheck
  const page = parsePage(params.page)
  const [from, to] = pageRange(page, SONGS_PAGE_SIZE)

  const q = sanitizeSearchTerm(firstParam(params.q))
  const genre = oneOf(firstParam(params.genre), GENRES)
  const type = oneOf(firstParam(params.type), SONG_TYPES)
  const readiness = oneOf(firstParam(params.readiness), READINESS)
  const contract = oneOf(firstParam(params.contract), CONTRACTS)
  const call = firstParam(params.call) === '1' && callSupported
  const following = firstParam(params.following) === '1' && followSupported && !!userId

  const canMix = !q && !(genre || type || readiness || contract || call || following)
  const order = songListOrder({
    searching: !!q,
    filtered: !!(genre || type || readiness || contract || call || following),
    sort: firstParam(params.sort),
  })
  if (order === 'mix') {
    const mixSeed = parseMixSeed(firstParam(params.mix)) ?? newMixSeed()
    const { songs, total } = await getMixedPage(supabase, mixSeed, from, to)
    return { songs, total, page, callSupported, followSupported, following, order, mixSeed, canMix }
  }

  let query = supabase
    .from('songs')
    // v0.11.148 — "people I follow": one query, an `!inner` embed through the
    // owner to user_follows (RLS shows only my own follows), never an id list.
    .select(following ? `${SONG_COLUMNS}, ${FOLLOWING_EMBED}` : SONG_COLUMNS, { count: 'exact' })
    .eq('is_public', true)
    // `id` breaks ties so a page never repeats or skips a song.
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .range(from, to)

  if (q) query = query.ilike('title', `%${q}%`)
  if (genre) query = query.eq('genre', genre)
  if (type) query = query.eq('song_type', type)
  if (readiness) query = query.eq('readiness', readiness)
  if (contract) query = query.eq('contract_type', contract)
  if (call) query = query.not('open_call_roles', 'is', null)
  if (following && userId) query = query.eq(FOLLOWING_FILTER_PATH, userId)

  const { data, count, error } = await query
  reportSongListError(error, 'songs')
  const songs = (data as SongWithProfile[]) ?? []
  return { songs, total: count ?? songs.length, page, callSupported, followSupported, following, order, mixSeed: null, canMix }
}

async function getUser() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  return user
}

export default async function SongsPage({ searchParams }: PageProps) {
  const params = await searchParams
  const userPromise = getUser()
  const [{ t, locale }, { songs, total, page, callSupported, followSupported, following, order, mixSeed, canMix }, user] = await Promise.all([getServerT(), getSongs(params, userPromise), userPromise])
  // v0.11.140 — the pager links and the URL carry this visit's mix seed.
  const listParams = mixSeed ? { ...params, mix: mixSeed } : params
  // v0.11.138 — an old link past the last page (fewer songs now) → page 1.
  if (page > 1 && songs.length === 0) redirect(localePath(`/songs${pageQuery(listParams, 1)}`, locale))

  return (
    <div className="container mx-auto px-4 py-8 max-w-7xl">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-white mb-2">{t('songs.page_title')}</h1>
        <p className="text-white/50">{t('songs.page_subtitle')}</p>
      </div>

      {mixSeed && <MixSeedSync seed={mixSeed} />}

      {/* Mobile: filters in collapsible drawer. Desktop: sidebar */}
      <SongsPageClient
        songs={songs}
        total={total}
        orderToggle={canMix ? (
          <Suspense fallback={null}>
            <SongOrderToggle order={order} />
          </Suspense>
        ) : null}
        currentUserId={user?.id}
        emptyMessage={following ? t('songs.empty_following') : undefined}
        emptyAction={following ? { href: localePath('/net', locale), label: t('following.empty_cta') } : undefined}
        initialListenOpen={firstParam(params.listen) === '1'}
        filtersComponent={
          <Suspense fallback={null}>
            <SongFilters openCallSupported={callSupported} followingSupported={followSupported} />
          </Suspense>
        }
        pager={
          <Pager
            basePath="/songs"
            params={listParams}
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
