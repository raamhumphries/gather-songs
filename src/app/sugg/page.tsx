import { redirect } from 'next/navigation'
import type { Metadata } from 'next'
import Link from 'next/link'
import Image from 'next/image'
import { Lock, MessageSquare } from 'lucide-react'
import { createClient } from '@/lib/sb/server'
import { SongCover } from '@/c/ui/SongCover'
import { Pager } from '@/c/ui/Pager'
import { getServerT } from '@/i18n/serverT'
import { buildAuthRedirectUrl } from '@/lib/constants'
import { buildPageMetadata, localePath } from '@/lib/seo'
import { parsePage, pageCount, pageQuery } from '@/lib/listQuery'
import { formatRelativeDate } from '@/lib/utils'
import {
  getSentSuggestions,
  sentSuggestionSummary,
  SENT_SUGGESTIONS_PAGE_SIZE,
} from '@/lib/sentSuggestions'

/**
 * /sugg — "ההצעות ששלחתי" (v0.11.145, §0.11.145-A).
 *
 * The page behind the dashboard's "הצעות שנשלחו" card. The card counted
 * the member's suggestions but linked to `/mine` (their own songs), so
 * clicking a count of other people's songs opened a list that could
 * never hold one. Now the count has its own page.
 *
 * Owner-only content: a guest is sent to the auth modal with a reason +
 * returnTo (v0.11.67 / v0.11.75), and `robots.ts` disallows the path in
 * both languages.
 *
 * Gated, so no edge cache: `src/lib/edgeCache.ts` caches only the
 * public pages on its GUEST_PAGES list, and /sugg is not on it.
 */
export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getServerT()
  return buildPageMetadata({
    title: t('meta.sugg.title'),
    description: t('meta.sugg.description'),
    brand: t('meta.brand_suffix'),
    canonical: '/sugg',
    locale,
  })
}

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export default async function SentSuggestionsPage({ searchParams }: PageProps) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  const { t, locale } = await getServerT()
  if (!user) redirect(buildAuthRedirectUrl('view-suggestions', '/sugg', locale))

  const params = await searchParams
  const page = parsePage(params.page)
  const { items, total } = await getSentSuggestions(supabase, user.id, page)
  // Past the end (a hand-typed `?page=`) → back to the first page, as on
  // /songs and /net; otherwise the empty state would claim there is nothing
  // to show while the count above it says otherwise.
  if (page > 1 && items.length === 0) redirect(localePath(`/sugg${pageQuery(params, 1)}`, locale))

  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-white">{t('sugg.title')}</h1>
        <p className="text-white/50 mt-1">{t('sugg.count').replace('{count}', String(total))}</p>
      </div>

      {items.length === 0 ? (
        <div className="glass rounded-2xl p-8 border border-white/5 text-center">
          <MessageSquare className="w-8 h-8 text-lime-300/70 mx-auto mb-3" aria-hidden="true" />
          <p className="text-white/60 max-w-md mx-auto">{t('sugg.empty')}</p>
          <Link href={localePath('/songs', locale)} className="btn-cyan inline-flex mt-5">
            {t('sugg.empty_cta')}
          </Link>
        </div>
      ) : (
        <ul className="grid gap-3">
          {items.map((s) => {
            const summary = sentSuggestionSummary(s)
            return (
              <li key={s.id} className="glass rounded-2xl p-4 border border-white/5 flex items-start gap-3 min-w-0">
                {s.song.coverUrl ? (
                  <Image src={s.song.coverUrl} alt="" width={56} height={56} className="w-14 h-14 rounded-xl object-cover flex-none" />
                ) : (
                  <SongCover
                    songId={s.song.id}
                    genre={s.song.genre}
                    style={s.song.coverStyle}
                    variant={s.song.coverVariant}
                    className="w-14 h-14 rounded-xl flex-none"
                  />
                )}

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 min-w-0">
                    <Link
                      href={localePath(`/songs/${s.song.id}`, locale)}
                      className="font-semibold text-white truncate hover:text-cyan-200"
                    >
                      {s.song.title}
                    </Link>
                    {!s.song.isPublic && (
                      <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-white/[0.06] text-white/60 flex-none">
                        <Lock className="w-3 h-3" aria-hidden="true" />
                        {t('common.private')}
                      </span>
                    )}
                  </div>

                  {s.song.ownerName && (
                    <p className="text-xs text-white/55 truncate">
                      {s.song.ownerUsername ? (
                        <Link href={localePath(`/pro/${s.song.ownerUsername}`, locale)} className="hover:text-white/80">
                          {t('sugg.song_by').replace('{name}', s.song.ownerName)}
                        </Link>
                      ) : (
                        t('sugg.song_by').replace('{name}', s.song.ownerName)
                      )}
                    </p>
                  )}

                  {summary && (
                    <p className="mt-1.5 text-sm text-white/75 line-clamp-2" dir="auto">{summary}</p>
                  )}

                  <div className="mt-2 flex items-center gap-2 flex-wrap">
                    <span className="badge text-xs">{t(`suggestion.type_${s.type}`)}</span>
                    <span className="text-xs text-white/40">{formatRelativeDate(s.createdAt)}</span>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <Pager
        basePath="/sugg"
        params={params}
        page={page}
        totalPages={pageCount(total, SENT_SUGGESTIONS_PAGE_SIZE)}
        locale={locale}
        labels={{
          nav: t('common.pager_nav'),
          previous: t('common.previous'),
          next: t('common.next'),
          pageOf: t('common.pager_page_of'),
        }}
      />
    </div>
  )
}
