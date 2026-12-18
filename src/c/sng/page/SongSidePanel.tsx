import Image from 'next/image'
import Link from 'next/link'
import { MessageCircle, User, Users, Tag, Handshake, FileSignature } from 'lucide-react'
import type { LocaleCode } from '@/i18n/config'
import { localePath } from '@/lib/seo'
import type { SongListItem, TeamMember } from '@/lib/songPage'
import type { ContractType } from '@/t/database'
import type { FollowStats } from '@/lib/follow'
import { FollowButton } from '@/c/pro/FollowButton'
import { KeepListening } from './KeepListening'

/**
 * src/c/sng/page/SongSidePanel.tsx  (v0.11.92 — song page redesign)
 *
 * The "people and more" column of the combined design:
 *   1. Creator card — avatar, name, short bio, "Send message" (or sign in
 *      to send one; same routes as ProfileHero) and "Profile".
 *   2. Team — the people named in the production checklist, with their
 *      roles; for a chosen version (v0.11.93) its own credits. The owner
 *      sees a hint while it is empty; others don't see an empty card.
 *   3. About — the chosen version's notes (v0.11.93), then the song's
 *      description and tags.
 *   4. Collaborate — contract + readiness, and a message CTA for others.
 *   5. Keep listening — more by the creator / similar songs.
 *
 * v0.11.148 (CRS-1) — a small "Follow" pill beside the creator's name,
 * once m036 has run and the song is not yours.
 */

interface SongSidePanelProps {
  creator: { id: string; username: string; displayName: string; avatarUrl: string | null; bio: string | null }
  team: TeamMember[]
  /** The chosen version's title — null for the original song. */
  versionTitle: string | null
  versionAbout: string | null
  description: string | null
  tags: string[]
  contractLabel: string
  /** v0.11.110 — links "what does it mean?" to this type's card on /deals. */
  contractType?: ContractType
  /** v0.11.115 — "build an agreement for this song" (needs contractType). */
  songId?: string
  /** v0.11.120 (K-2) — m026 has run / an agreement is saved on the song. */
  agreementSupported?: boolean
  hasAgreement?: boolean
  /** v0.11.110 — "similar" listening mode keeps the song's genre. */
  genre?: string | null
  readinessLabel: string
  more: SongListItem[]
  similar: SongListItem[]
  isOwner: boolean
  isAuthenticated: boolean
  /** v0.11.148 — m036: does the reader follow the creator; unsupported → no pill. */
  follow?: FollowStats
  viewerId?: string | null
  locale: LocaleCode
  t: (key: string) => string
}

function Avatar({ name, url, size }: { name: string; url: string | null; size: number }) {
  if (url) {
    return <Image src={url} alt="" width={size} height={size} className="rounded-full object-cover flex-none" style={{ width: size, height: size }} />
  }
  return (
    <span
      className="rounded-full bg-gradient-to-br from-cyan-400 to-violet-500 flex items-center justify-center font-bold text-white flex-none"
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      {name?.[0]?.toUpperCase()}
    </span>
  )
}

export function SongSidePanel({
  creator, team, versionTitle, versionAbout, description, tags, contractLabel, contractType, songId, agreementSupported = false, hasAgreement = false, genre, readinessLabel,
  more, similar, isOwner, isAuthenticated, follow, viewerId = null, locale, t,
}: SongSidePanelProps) {
  const messageHref = isAuthenticated
    ? localePath(`/inbox?to=${creator.id}`, locale)
    : localePath(`/?auth=login&reason=contact&to=${creator.id}`, locale)

  return (
    <aside aria-label={t('songpage.side_aria')} className="space-y-4 min-w-0">
      {/* 1. Creator */}
      <section aria-labelledby="song-creator-heading" className="glass rounded-2xl p-4 space-y-3">
        <h2 id="song-creator-heading" className="text-sm text-white/60 flex items-center gap-2">
          <User className="w-4 h-4" aria-hidden="true" />
          {t('songs.creator_section')}
        </h2>
        <div className="flex items-center justify-between gap-2">
          <Link href={localePath(`/pro/${creator.username}`, locale)} className="flex items-center gap-3 min-w-0 hover:opacity-85 transition-opacity">
            <Avatar name={creator.displayName} url={creator.avatarUrl} size={48} />
            <span className="flex flex-col min-w-0">
              <span className="font-bold text-white truncate">{creator.displayName}</span>
              <span className="text-xs text-white/60" dir="ltr" style={{ textAlign: 'start' }}>@{creator.username}</span>
            </span>
          </Link>
          {follow?.supported && !isOwner && (
            <FollowButton
              profileId={creator.id}
              name={creator.displayName}
              viewerId={viewerId}
              initialFollowing={follow.iFollow}
              returnPath={songId ? `/songs/${songId}` : `/pro/${creator.username}`}
              variant="compact"
            />
          )}
        </div>
        {creator.bio && <p className="text-sm text-white/65 leading-relaxed line-clamp-3">{creator.bio}</p>}
        <div className="flex gap-2">
          {!isOwner && (
            <Link href={messageHref} className="flex-1 inline-flex items-center justify-center gap-2 min-h-[44px] rounded-xl bg-cyan-400/15 text-cyan-100 hover:bg-cyan-400/25 transition-colors text-sm">
              <MessageCircle className="w-4 h-4" aria-hidden="true" />
              {isAuthenticated ? t('profile.send_message') : t('profile.contact_signin')}
            </Link>
          )}
          <Link href={localePath(`/pro/${creator.username}`, locale)} className="flex-1 inline-flex items-center justify-center min-h-[44px] rounded-xl bg-white/[0.06] text-white/85 hover:bg-white/10 transition-colors text-sm">
            {t('songpage.to_profile')}
          </Link>
        </div>
      </section>

      {/* 2. Team */}
      {(team.length > 0 || isOwner) && (
        <section aria-labelledby="song-team-heading" className="space-y-3">
          <h2 id="song-team-heading" className="font-bold text-white flex items-center gap-2">
            <Users className="w-4 h-4 text-cyan-300/80" aria-hidden="true" />
            {versionTitle ? t('songpage.team_heading_version').replace('{title}', versionTitle) : t('songpage.team_heading')}
          </h2>
          {team.length > 0 ? (
            <ul className="grid grid-cols-2 gap-2">
              {team.map((member) => {
                const body = (
                  <>
                    <Avatar name={member.name} url={member.avatarUrl} size={44} />
                    <span className="text-sm font-semibold text-white truncate max-w-full">{member.name}</span>
                    {member.roles.length > 0 && (
                      <span className="text-xs text-white/60 line-clamp-2">{member.roles.join(' · ')}</span>
                    )}
                  </>
                )
                const cls = 'flex flex-col items-center gap-1.5 text-center rounded-2xl p-3 bg-white/[0.04] border border-white/10 h-full'
                return (
                  <li key={member.key}>
                    {member.username
                      ? <Link href={localePath(`/pro/${member.username}`, locale)} className={`${cls} hover:bg-white/[0.07] transition-colors`}>{body}</Link>
                      : <div className={cls}>{body}</div>}
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="text-sm text-white/60 leading-relaxed">
              {versionTitle ? t('songpage.team_empty_version_owner') : t('songpage.team_empty_owner')}
            </p>
          )}
        </section>
      )}

      {/* 3. About — the chosen version, then the song */}
      {versionTitle && versionAbout && (
        <section aria-labelledby="song-version-about-heading" className="glass rounded-2xl p-4 space-y-2">
          <h2 id="song-version-about-heading" className="font-bold text-white">
            {t('songpage.version_about_heading').replace('{title}', versionTitle)}
          </h2>
          <p className="text-sm text-white/70 leading-relaxed whitespace-pre-line">{versionAbout}</p>
        </section>
      )}
      {(description || tags.length > 0) && (
        <section aria-labelledby="song-about-heading" className="glass rounded-2xl p-4 space-y-3">
          <h2 id="song-about-heading" className="font-bold text-white">{t('songs.about_section')}</h2>
          {description && <p className="text-sm text-white/70 leading-relaxed whitespace-pre-line">{description}</p>}
          {tags.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <Tag className="w-3.5 h-3.5 text-white/55" aria-label={t('songs.tags_section')} />
              {tags.map((tag) => <span key={tag} className="badge text-xs">{tag}</span>)}
            </div>
          )}
        </section>
      )}

      {/* 4. Collaborate */}
      <section aria-labelledby="song-collab-heading" className="rounded-2xl p-4 space-y-3 bg-violet-500/[0.08] border border-violet-400/30">
        <h2 id="song-collab-heading" className="font-bold text-white flex items-center gap-2">
          <Handshake className="w-4 h-4 text-violet-300" aria-hidden="true" />
          {t('songpage.collab_heading')}
        </h2>
        <p className="text-sm text-violet-100/85">
          {t('songpage.collab_terms').replace('{contract}', contractLabel).replace('{readiness}', readinessLabel)}
          {' '}
          <Link href={localePath(contractType ? `/deals#contract-${contractType.toLowerCase()}` : '/deals', locale)} className="underline underline-offset-2 text-violet-200 hover:text-white">
            {t('songpage.collab_what_contract')}
          </Link>
        </p>
        {/* v0.11.120 (K-2) — a saved agreement: everyone can read it (the
            "agreement" tab); the owner edits it in the builder. */}
        {songId && hasAgreement ? (
          <Link
            href={localePath(isOwner ? `/deals?song=${songId}#builder` : `/songs/${songId}?tab=agreement`, locale)}
            className="inline-flex items-center gap-1.5 text-sm text-violet-200 hover:text-white underline underline-offset-2"
          >
            <FileSignature className="w-4 h-4" aria-hidden="true" />
            {isOwner ? t('songpage.edit_agreement') : t('songpage.view_agreement')}
          </Link>
        ) : contractType && songId && (
          <Link
            href={localePath(`/deals?type=${contractType.toLowerCase()}&song=${songId}#builder`, locale)}
            className="inline-flex items-center gap-1.5 text-sm text-violet-200 hover:text-white underline underline-offset-2"
          >
            <FileSignature className="w-4 h-4" aria-hidden="true" />
            {isOwner && agreementSupported ? t('songpage.build_save_agreement') : t('songpage.build_agreement')}
          </Link>
        )}
        {!isOwner && (
          <Link href={messageHref} className="flex items-center justify-center min-h-[44px] rounded-xl bg-violet-500/20 text-violet-50 font-semibold hover:bg-violet-500/30 transition-colors text-sm">
            {t('songpage.collab_cta')}
          </Link>
        )}
      </section>

      {/* 5. Keep listening */}
      <KeepListening more={more} similar={similar} creatorName={creator.displayName} creatorUsername={creator.username} genre={genre} />
    </aside>
  )
}
