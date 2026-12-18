import { notFound, redirect } from 'next/navigation'
import type { Metadata } from 'next'
import Link from 'next/link'
import Image from 'next/image'
import { Lock, Users } from 'lucide-react'
import { createClient } from '@/lib/sb/server'
import { Pager } from '@/c/ui/Pager'
import { FollowButton } from '@/c/pro/FollowButton'
import { getServerT } from '@/i18n/serverT'
import { buildAuthRedirectUrl } from '@/lib/constants'
import { buildPageMetadata, localePath } from '@/lib/seo'
import { parsePage, pageCount, pageQuery } from '@/lib/listQuery'
import { FOLLOW_PAGE_SIZE, getFollowList, getFollowStats, parseFollowTab, type FollowTab } from '@/lib/follow'

/**
 * /following — "המעקב שלי" (v0.11.148 — CRS-1, m036 / OT-27).
 *
 * Two lists, one per tab: the people I follow (`?tab` absent) and the
 * people who follow me (`?tab=followers`). The tabs are links, so each has
 * its own URL and the page works without JavaScript; the pager keeps the
 * tab. The lists are private (the operator's decision F-A): RLS on
 * user_follows returns only rows I am in, and the profile page shows
 * other people only the numbers.
 *
 * Owner-only content: a guest goes to the sign-in modal (reason
 * `view-following`), `robots.ts` disallows the path, and it is not on
 * edgeCache's guest list.
 */
export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getServerT()
  return buildPageMetadata({
    title: t('meta.following.title'),
    description: t('meta.following.description'),
    brand: t('meta.brand_suffix'),
    canonical: '/following',
    locale,
  })
}

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

function Avatar({ name, url }: { name: string; url: string | null }) {
  if (url) return <Image src={url} alt="" width={48} height={48} className="w-12 h-12 rounded-full object-cover flex-none" />
  return (
    <span className="w-12 h-12 rounded-full bg-gradient-to-br from-cyan-400 to-violet-500 flex items-center justify-center font-bold text-white flex-none" aria-hidden="true">
      {name?.[0]?.toUpperCase()}
    </span>
  )
}

export default async function FollowingPage({ searchParams }: PageProps) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  const { t, locale } = await getServerT()
  if (!user) redirect(buildAuthRedirectUrl('view-following', '/following', locale))

  const params = await searchParams
  const tab = parseFollowTab(params.tab)
  const page = parsePage(params.page)
  const [stats, { people, total }] = await Promise.all([
    getFollowStats(supabase, user.id),
    getFollowList(supabase, user.id, tab, page),
  ])
  // Before m036 (OT-27) there is nothing to show: only a hand-typed URL gets here.
  if (!stats.supported) notFound()
  // Past the end (a hand-typed `?page=`, or after unfollowing the last on a page) → page 1.
  if (page > 1 && people.length === 0) redirect(localePath(`/following${pageQuery(params, 1)}`, locale))

  const tabLink = (to: FollowTab) => localePath(to === 'followers' ? '/following?tab=followers' : '/following', locale)
  const tabClass = (on: boolean) =>
    `inline-flex items-center min-h-[40px] px-4 rounded-full text-sm transition-colors ${on ? 'bg-cyan-400/15 text-white font-semibold border border-cyan-400/30' : 'bg-white/[0.05] text-white/65 hover:text-white border border-white/10'}`

  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-white">{t('following.title')}</h1>
        <p className="text-white/50 mt-1 flex items-center gap-1.5 text-sm">
          <Lock className="w-3.5 h-3.5 flex-none" aria-hidden="true" />
          {t('following.private_note')}
        </p>
      </div>

      <nav aria-label={t('following.tabs_aria')} className="flex flex-wrap gap-2 mb-6">
        <Link href={tabLink('following')} className={tabClass(tab === 'following')} aria-current={tab === 'following' ? 'page' : undefined}>
          {t('following.tab_following').replace('{count}', String(stats.following))}
        </Link>
        <Link href={tabLink('followers')} className={tabClass(tab === 'followers')} aria-current={tab === 'followers' ? 'page' : undefined}>
          {t('following.tab_followers').replace('{count}', String(stats.followers))}
        </Link>
      </nav>

      {people.length === 0 ? (
        <div className="glass rounded-2xl p-8 border border-white/5 text-center">
          <Users className="w-8 h-8 text-cyan-300/70 mx-auto mb-3" aria-hidden="true" />
          <p className="text-white/60 max-w-md mx-auto">
            {tab === 'following' ? t('following.empty_following') : t('following.empty_followers')}
          </p>
          {tab === 'following' && (
            <Link href={localePath('/net', locale)} className="btn-cyan inline-flex mt-5">
              {t('following.empty_cta')}
            </Link>
          )}
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {people.map((p) => (
            <li key={p.id} className="glass rounded-2xl p-4 border border-white/5 flex items-center gap-3 min-w-0">
              <Link href={localePath(`/pro/${p.username}`, locale)} className="flex items-center gap-3 min-w-0 flex-1 hover:opacity-85 transition-opacity">
                <Avatar name={p.displayName} url={p.avatarUrl} />
                <span className="flex flex-col min-w-0">
                  <span className="font-semibold text-white truncate">{p.displayName}</span>
                  <span className="text-xs text-white/55" dir="ltr" style={{ textAlign: 'start' }}>@{p.username}</span>
                </span>
              </Link>
              <FollowButton
                profileId={p.id}
                name={p.displayName}
                viewerId={user.id}
                initialFollowing={p.iFollow}
                returnPath="/following"
                variant="compact"
              />
            </li>
          ))}
        </ul>
      )}

      <Pager
        basePath="/following"
        params={params}
        page={page}
        totalPages={pageCount(total, FOLLOW_PAGE_SIZE)}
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
