import { Suspense } from 'react'
import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { MapPin, Users, MessageCircle } from 'lucide-react'
import { createClient } from '@/lib/sb/server'
import { PartnerFilters } from '@/c/net/PartnerFilters'
import { ResultsAnnouncer } from '@/c/ui/ResultsAnnouncer'
import { MobileFiltersDrawer } from '@/c/ui/MobileFiltersDrawer'
import { getServerT } from '@/i18n/serverT'
import { buildPageMetadata, localePath } from '@/lib/seo'
import { canonicalTags, localizeRole, tagVariants } from '@/lib/constants'
import { getOpenToCollabIds, getProfileExtras, type ProfileExtra } from '@/lib/profileExtras'
import { activeDetailCount, detailContainment, parseDetailFilters } from '@/lib/detailFilters'
import { cleanServices } from '@/lib/services'

interface PageProps {
  searchParams: Promise<Record<string, string>>
}

// Per-route browser title — v0.11.59.
// v0.11.69 — SEO Foundation Phase 1: description + canonical + OG/Twitter.
// Canonical is `/net` (no query string) — `?expertise=…&looking=…` are
// filter state, not separately indexable URLs.
export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getServerT()
  return buildPageMetadata({
    title: t('meta.net.title'),
    description: t('meta.net.description'),
    brand: t('meta.brand_suffix'),
    canonical: '/net',
    locale,
  })
}

async function getCreators(params: Record<string, string>) {
  const supabase = await createClient()
  let query = supabase
    .from('profiles')
    .select(`
      id, username, display_name, avatar_url, bio, city,
      expertise: profile_expertise_tags (tag),
      looking: profile_looking_for_tags (tag)
    `)
    .not('username', 'is', null)
    .order('created_at', { ascending: false })
    .limit(60)

  if (params.expertise) {
    const { data: expertiseProfiles } = await supabase
      .from('profile_expertise_tags')
      .select('profile_id')
      // v0.11.94 — old spellings of a renamed role match too.
      .in('tag', tagVariants(params.expertise)) as { data: { profile_id: string }[] | null }

    const profileIds = expertiseProfiles?.map((r) => r.profile_id) ?? []
    query = query.in('id', profileIds)
  }

  // v0.11.116 — "only people open to collaborate" (m024; ignored before
  // the operator runs it).
  if (params.open === '1') {
    const openIds = await getOpenToCollabIds(supabase)
    if (openIds) query = query.in('id', openIds)
  }

  // v0.11.127 (P-4) — by the services and professional details (m028):
  // JSON containment, only when the columns exist (probed once).
  const { error: noDetails } = await supabase.from('profiles').select('role_details, services').limit(1)
  const detailsSupported = !noDetails
  if (detailsSupported) {
    const { roleDetails, services } = detailContainment(parseDetailFilters(params))
    if (roleDetails) query = query.contains('role_details', roleDetails as never)
    if (services) query = query.contains('services', JSON.stringify(services) as never)
  }

  const { data } = await query
  const creators = (data ?? []) as Creator[]
  // v0.11.116 — tagline + open badge, in their own query (src/lib/profileExtras.ts).
  const extras = await getProfileExtras(supabase, creators.map((c) => c.id))
  const servicesById = detailsSupported ? await getServiceCodes(supabase, creators.map((c) => c.id)) : new Map<string, string[]>()
  return { creators, extras, detailsSupported, servicesById }
}

/** v0.11.127 — each creator's service codes, for the card line. */
async function getServiceCodes(supabase: Awaited<ReturnType<typeof createClient>>, ids: string[]): Promise<Map<string, string[]>> {
  if (!ids.length) return new Map()
  const { data, error } = await supabase.from('profiles').select('id, services').in('id', ids) as unknown as { data: { id: string; services: unknown }[] | null; error: unknown }
  if (error) return new Map()
  return new Map((data ?? []).map((r) => [r.id, cleanServices(r.services).map((s) => s.code)]))
}

async function getUser() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  return user
}

type Creator = {
  id: string
  username: string
  display_name: string | null
  avatar_url: string | null
  bio: string | null
  city: string | null
  expertise: { tag: string }[]
  looking: { tag: string }[]
}

// CreatorCard pulled out as a pure server-render unit; labels passed
// down via props so the i18n lookup happens once at the page level.
function CreatorCard({
  creator,
  extra,
  services,
  isLoggedIn,
  locale,
  labels,
}: {
  creator: Creator
  /** v0.11.116 — short "about me" line + open badge (m024). */
  extra?: ProfileExtra
  /** v0.11.127 — the service names (m028), shown under the roles. */
  services: string[]
  isLoggedIn: boolean
  /** Active locale — threaded through so internal URLs get the right
   *  prefix. v0.11.75. */
  locale: 'he' | 'en'
  labels: {
    lookingFor: string
    profile: string
    sendMessage: string
    signinToContact: string
    signinTitle: string
    openToCollab: string
    services: string
  }
}) {
  const expertiseTags = canonicalTags(creator.expertise?.map((e) => e.tag) ?? [])
  const lookingTags = canonicalTags(creator.looking?.map((l) => l.tag) ?? [])

  return (
    <div className="glass rounded-2xl p-5 flex flex-col gap-4 hover:border-white/15 border border-white/5 transition-all">
      <div className="flex items-start gap-3">
        {creator.avatar_url ? (
          <Image
            src={creator.avatar_url}
            alt={creator.display_name || creator.username}
            width={48}
            height={48}
            className="rounded-xl object-cover flex-shrink-0"
          />
        ) : (
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-cyan-400 to-violet-500 flex items-center justify-center text-lg font-bold text-white flex-shrink-0">
            {(creator.display_name || creator.username)?.[0]?.toUpperCase()}
          </div>
        )}
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-white truncate">{creator.display_name || creator.username}</p>
          <p className="text-white/60 text-xs truncate"><span dir="ltr">@{creator.username}</span></p>
          {creator.city && (
            <p className="text-white/60 text-xs flex items-center gap-1 mt-0.5">
              <MapPin className="w-2.5 h-2.5" />
              {creator.city}
            </p>
          )}
        </div>
      </div>

      {extra?.openToCollab && (
        <p className="self-start inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-lime-400/15 text-lime-200 border border-lime-400/30">
          <span className="w-1.5 h-1.5 rounded-full bg-lime-300" aria-hidden="true" />
          {labels.openToCollab}
        </p>
      )}

      {extra?.tagline ? (
        <p className="text-white/80 text-sm leading-relaxed line-clamp-2" dir="auto">{extra.tagline}</p>
      ) : creator.bio && (
        <p className="text-white/60 text-sm leading-relaxed line-clamp-2">{creator.bio}</p>
      )}

      {expertiseTags.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {expertiseTags.slice(0, 4).map((t) => (
            <span key={t} className="badge text-xs bg-cyan-400/10 text-cyan-300 border-cyan-400/20">{localizeRole(t, locale)}</span>
          ))}
          {expertiseTags.length > 4 && (
            <span className="badge text-xs text-white/55">+{expertiseTags.length - 4}</span>
          )}
        </div>
      )}

      {services.length > 0 && (
        <p className="text-xs text-white/70">
          <span className="text-white/55">{labels.services} </span>
          {services.slice(0, 3).join(' · ')}{services.length > 3 ? ` +${services.length - 3}` : ''}
        </p>
      )}

      {lookingTags.length > 0 && (
        <div className="flex flex-wrap gap-1.5 items-center">
          <span className="text-xs text-white/55">{labels.lookingFor}</span>
          {lookingTags.slice(0, 3).map((t) => (
            <span key={t} className="badge text-xs bg-violet-400/10 text-violet-300 border-violet-400/20">{localizeRole(t, locale)}</span>
          ))}
        </div>
      )}

      <div className="flex gap-2 mt-auto pt-2 border-t border-white/5">
        <Link href={localePath(`/pro/${creator.username}`, locale)} target="_blank" rel="noopener" className="btn-ghost flex-1 text-sm py-1.5 text-center">
          {labels.profile}
        </Link>
        {isLoggedIn ? (
          <Link href={localePath(`/inbox?to=${creator.id}`, locale)} target="_blank" rel="noopener" className="btn-cyan flex-1 text-sm py-1.5 flex items-center justify-center gap-1.5">
            <MessageCircle className="w-3.5 h-3.5" />
            {labels.sendMessage}
          </Link>
        ) : (
          <Link
            href={localePath(`/?auth=login&reason=contact&to=${creator.id}`, locale)}
            className="btn-ghost flex-1 text-sm py-1.5 text-center text-white/50 hover:text-cyan-300 transition-colors"
            title={labels.signinTitle}
          >
            <MessageCircle className="w-3.5 h-3.5 inline ml-1" />
            {labels.signinToContact}
          </Link>
        )}
      </div>
    </div>
  )
}

export default async function NetworkPage({ searchParams }: PageProps) {
  const params = await searchParams
  const [{ t, locale }, { creators, extras, detailsSupported, servicesById }, user] = await Promise.all([getServerT(), getCreators(params), getUser()])
  const activeFilters = (['expertise', 'looking', 'open'] as const).filter((k) => params[k]).length
    + (detailsSupported ? activeDetailCount(parseDetailFilters(params)) : 0)

  // Card-level labels resolved once and passed as a single prop bag —
  // avoids 60 cards × N keys of redundant dictionary access per request.
  const cardLabels = {
    lookingFor:      t('net.looking_for'),
    profile:         t('net.btn_profile'),
    sendMessage:     t('net.btn_send_message'),
    signinToContact: t('net.btn_signin_to_contact'),
    signinTitle:     t('net.btn_signin_title'),
    openToCollab:    t('profile.open_to_collab'),
    services:        t('net.card_services'),
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-7xl">
      {/*
        Polite live-region for SR users (v0.11.60). Each filter change
        soft-navigates via PartnerFilters; the server re-renders and
        this client component receives a new `count` prop. The
        announcer stays silent on first mount and announces on every
        subsequent change after a short debounce — matching the
        behaviour of the /songs and /map announcers.
      */}
      <ResultsAnnouncer
        count={creators.length}
        messageKey="a11y.results.partners_count"
        zeroMessageKey="a11y.results.partners_count_zero"
      />

      <div className="mb-8">
        <h1 className="text-3xl font-bold text-white mb-2 flex items-center gap-3">
          <Users className="w-8 h-8 text-violet-400" />
          {t('net.title')}
        </h1>
        <p className="text-white/50">{t('net.subtitle')}</p>
      </div>

      <div className="flex gap-8 items-start">
        <aside className="hidden lg:block w-56 flex-shrink-0 glass rounded-2xl p-4 sticky top-24">
          <Suspense fallback={null}>
            <PartnerFilters openSupported={extras.supported} detailsSupported={detailsSupported} />
          </Suspense>
        </aside>

        <main className="flex-1 min-w-0">
          {/* v0.11.117 — the sidebar is desktop-only; phones get the
              same filters in a bottom sheet. */}
          <div className="flex items-center justify-between gap-3 mb-4">
            <p className="text-sm text-white/60">
              {t('net.results_count').replace('{count}', String(creators.length))}
            </p>
            <MobileFiltersDrawer count={creators.length} activeCount={activeFilters}>
              <Suspense fallback={null}>
                <PartnerFilters openSupported={extras.supported} detailsSupported={detailsSupported} />
              </Suspense>
            </MobileFiltersDrawer>
          </div>
          {creators.length === 0 ? (
            <div className="text-center py-20 text-white/55">
              <Users className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p>{t('net.empty')}</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {creators.map((c) => (
                <CreatorCard key={c.id} creator={c} extra={extras.byId.get(c.id)} services={(servicesById.get(c.id) ?? []).map((code) => t(`services.kind.${code}`))} isLoggedIn={!!user} locale={locale} labels={cardLabels} />
              ))}
            </div>
          )}
        </main>
      </div>
    </div>
  )
}
