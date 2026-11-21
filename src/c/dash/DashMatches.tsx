import Link from 'next/link'
import Image from 'next/image'
import { MessageCircle, Sparkles, Search } from 'lucide-react'
import type { LocaleCode } from '@/i18n/config'
import { localePath } from '@/lib/seo'
import { localizeRole } from '@/lib/constants'
import type { DashMatches as DashMatchesData, MatchedPerson } from '@/lib/matchingData'

/**
 * src/c/dash/DashMatches.tsx  (v0.11.114)
 *
 * "Matches for you" on the dashboard, both ways:
 *   - "looking for exactly you": people whose "looking for" tags match
 *     what I do;
 *   - "people you're looking for": people who do what I'm looking for.
 * Each card shows the shared tags, links to the profile and to a message.
 * With no tags of my own, each side asks me to fill them in instead.
 *
 * No hooks — rendered by the server dashboard.
 */

interface DashMatchesProps {
  data: DashMatchesData
  username: string | null
  locale: LocaleCode
  t: (key: string) => string
}

function PersonCard({ p, locale, t }: { p: MatchedPerson; locale: LocaleCode; t: (key: string) => string }) {
  return (
    <li className="rounded-xl bg-white/[0.04] border border-white/[0.06] p-3 flex items-start gap-3 min-w-0">
      {p.avatarUrl ? (
        <Image src={p.avatarUrl} alt="" width={40} height={40} className="w-10 h-10 rounded-full object-cover flex-none" />
      ) : (
        <span className="w-10 h-10 rounded-full bg-gradient-to-br from-cyan-400 to-violet-500 flex items-center justify-center font-bold text-white flex-none" aria-hidden="true">
          {p.name[0]?.toUpperCase()}
        </span>
      )}
      <div className="min-w-0 flex-1">
        <Link href={localePath(`/pro/${p.username}`, locale)} target="_blank" rel="noopener" className="block font-semibold text-white truncate hover:text-cyan-200">
          {p.name}
        </Link>
        {p.tagline && <p className="text-xs text-white/75 line-clamp-2" dir="auto">{p.tagline}</p>}
        {p.city && <p className="text-xs text-white/55 truncate">{p.city}</p>}
        {p.openToCollab && (
          <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-lime-200">
            <span className="w-1.5 h-1.5 rounded-full bg-lime-300" aria-hidden="true" />
            {t('profile.open_to_collab')}
          </p>
        )}
        <ul className="mt-1.5 flex flex-wrap gap-1" aria-label={t('dash.matches_tags_aria')}>
          {p.tags.map((tag) => (
            <li key={tag} className="text-[11px] px-2 py-0.5 rounded-full bg-cyan-400/15 text-cyan-100">{localizeRole(tag, locale)}</li>
          ))}
        </ul>
      </div>
      <Link
        href={localePath(`/inbox?to=${p.profileId}`, locale)}
        target="_blank"
        rel="noopener"
        className="flex-none p-2 rounded-lg text-white/60 hover:text-white hover:bg-white/10"
        aria-label={t('dash.matches_message_aria').replace('{name}', p.name)}
      >
        <MessageCircle className="w-4 h-4" aria-hidden="true" />
      </Link>
    </li>
  )
}

function Column({
  id, icon, title, sub, people, mineEmpty, emptyMine, emptyNone, editHref, locale, t,
}: {
  id: string
  icon: React.ReactNode
  title: string
  sub: string
  people: MatchedPerson[]
  mineEmpty: boolean
  emptyMine: string
  emptyNone: string
  editHref: string
  locale: LocaleCode
  t: (key: string) => string
}) {
  return (
    <section aria-labelledby={id} className="min-w-0">
      <h3 id={id} className="text-sm font-semibold text-white flex items-center gap-2">{icon}{title}</h3>
      <p className="text-xs text-white/55 mb-3">{sub}</p>
      {mineEmpty ? (
        <p className="text-sm text-white/65">
          {emptyMine}{' '}
          <Link href={editHref} className="underline underline-offset-2 text-cyan-300 hover:text-cyan-100">{t('dash.matches_fill_profile')}</Link>
        </p>
      ) : people.length === 0 ? (
        <p className="text-sm text-white/60">{emptyNone}</p>
      ) : (
        <ul className="space-y-2">
          {people.map((p) => <PersonCard key={p.profileId} p={p} locale={locale} t={t} />)}
        </ul>
      )}
    </section>
  )
}

export function DashMatches({ data, username, locale, t }: DashMatchesProps) {
  const editHref = localePath(username ? `/pro/${username}/edit` : '/dash', locale)
  return (
    <section aria-labelledby="dash-matches-heading" className="glass rounded-2xl p-5 mb-8">
      <h2 id="dash-matches-heading" className="text-base font-semibold text-white mb-4">{t('dash.matches_title')}</h2>
      <div className="grid gap-6 md:grid-cols-2">
        <Column
          id="dash-matches-for-me-heading"
          icon={<Sparkles className="w-4 h-4 text-cyan-300" aria-hidden="true" />}
          title={t('dash.matches_looking_for_you')}
          sub={t('dash.matches_looking_for_you_sub')}
          people={data.lookingForMe}
          mineEmpty={data.myExpertise.length === 0}
          emptyMine={t('dash.matches_no_expertise')}
          emptyNone={t('dash.matches_none_yet')}
          editHref={editHref}
          locale={locale}
          t={t}
        />
        <Column
          id="dash-matches-you-want-heading"
          icon={<Search className="w-4 h-4 text-violet-300" aria-hidden="true" />}
          title={t('dash.matches_you_look_for')}
          sub={t('dash.matches_you_look_for_sub')}
          people={data.forMe}
          mineEmpty={data.myLookingFor.length === 0}
          emptyMine={t('dash.matches_no_looking_for')}
          emptyNone={t('dash.matches_none_yet')}
          editHref={editHref}
          locale={locale}
          t={t}
        />
      </div>
    </section>
  )
}
