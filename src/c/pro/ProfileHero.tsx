import Image from 'next/image'
import Link from 'next/link'
import { MapPin, Edit, MessageCircle, Music2, Star, Award, Users } from 'lucide-react'
import type { LocaleCode } from '@/i18n/config'
import { localePath } from '@/lib/seo'
import { localizeRole } from '@/lib/constants'
import { followCountLabel, type FollowStats } from '@/lib/follow'
import { FollowButton } from './FollowButton'
import { imageAltText } from '@/lib/imageAlt'

/**
 * src/c/pro/ProfileHero.tsx  (v0.11.89 — status-board U-2 / U-4)
 *
 * Top of the creator profile: banner (U-4), overlapping avatar, name,
 * @username, city, and two stat chips (rating → #reviews, songs). The
 * action button depends on who is looking:
 *   - own profile  → "Edit profile"
 *   - signed in    → "Send message"  → /inbox?to=<id>
 *   - guest        → "Sign in to send a message" → the auth modal with
 *                    reason=contact (same flow /net uses), which brings
 *                    the guest to the conversation after signing in.
 * Until v0.11.89 the profile page had no way to contact the creator.
 *
 * Banner: `cover_url` when set (column added by m019); otherwise a
 * gradient in the site palette, so the layout is the same either way.
 *
 * No hooks — rendered by the server profile page.
 *
 * v0.11.148 (CRS-1) — once m036 has run (`follow.supported`): a "Follow"
 * button beside the main one (others' profiles) and a followers /
 * following chip in the stats row. The numbers are public; the lists
 * behind them are the owner's only, so the chip links to /following on
 * your own profile and is plain text elsewhere.
 */

interface ProfileHeroProps {
  profileId: string
  username: string
  displayName: string
  avatarUrl: string | null
  coverUrl: string | null
  city: string | null
  avgReview: number | null
  reviewCount: number
  songCount: number
  /** v0.11.112 — songs of others this person is credited on (0 → no chip). */
  creditCount?: number
  /** v0.11.116 (m024) — the short "about me" line and the open badge. */
  tagline?: string | null
  openToCollab?: boolean
  /** v0.11.123 — the person's roles, main one first (shown under the name, up to 3). */
  roles?: string[]
  /** v0.11.124 — the facts strip (from the professional details, m028). */
  facts?: string[]
  /** v0.11.123 — the contact button's i18n key, by role (`profile.send_message` when none). */
  ctaKey?: string
  /** v0.11.126 — where the button goes instead of the inbox ("#quote"). */
  ctaHref?: string
  /** v0.11.123 — service providers: the credits chip comes first. */
  creditsFirst?: boolean
  isOwnProfile: boolean
  isAuthenticated: boolean
  /** v0.11.148 — m036's numbers + whether the reader follows; absent / unsupported → no button, no chip. */
  follow?: FollowStats
  /** v0.11.148 — the signed-in reader's id (the follow button writes as them). */
  viewerId?: string | null
  /** v0.11.149 (A11Y-1, m037) — the owner's descriptions of the photo and the banner. */
  avatarAlt?: string | null
  coverAlt?: string | null
  locale: LocaleCode
  t: (key: string) => string
}

function readonlyStars(value: number) {
  return [1, 2, 3, 4, 5].map((star) => (
    <Star
      key={star}
      className={`w-4 h-4 ${value >= star ? 'fill-amber-400 text-amber-400' : 'text-white/55'}`}
      aria-hidden="true"
    />
  ))
}

export function ProfileHero({
  profileId, username, displayName, avatarUrl, coverUrl, city,
  avgReview, reviewCount, songCount, creditCount = 0, tagline = null, openToCollab = false,
  roles = [], facts = [], ctaKey = 'profile.send_message', ctaHref, creditsFirst = false, isOwnProfile, isAuthenticated, follow, viewerId = null, avatarAlt = null, coverAlt = null, locale, t,
}: ProfileHeroProps) {
  const reviewLabel = (reviewCount === 1 ? t('profile.review_count_one') : t('profile.review_count_many'))
    .replace('{n}', String(reviewCount))
  const songsLabel = (songCount === 1 ? t('profile.stat_songs_one') : t('profile.stat_songs_many'))
    .replace('{n}', String(songCount))

  const creditsChip = creditCount > 0 && (
    <a
      href="#credits"
      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm bg-white/5 border border-white/10 text-white/80 hover:text-white transition-colors"
    >
      <Award className="w-4 h-4 text-violet-300" aria-hidden="true" />
      {(creditCount === 1 ? t('profile.stat_credits_one') : t('profile.stat_credits_many')).replace('{n}', String(creditCount))}
    </a>
  )

  return (
    <div className="glass rounded-2xl overflow-hidden mb-6">
      {/* Banner — decorative (alt="") unless the owner described it (v0.11.149, A11Y-1). */}
      <div className="relative h-32 sm:h-44 bg-gradient-to-br from-cyan-500/30 via-violet-500/25 to-lime-400/15">
        {coverUrl && (
          <Image src={coverUrl} alt={imageAltText(coverAlt, '')} fill sizes="(max-width: 1024px) 100vw, 1024px" className="object-cover" priority />
        )}
      </div>

      <div className="px-5 sm:px-6 pb-6">
        <div className="flex flex-wrap items-end justify-between gap-3 -mt-10 sm:-mt-12">
          {avatarUrl ? (
            <Image
              src={avatarUrl}
              alt={imageAltText(avatarAlt, displayName)}
              width={96}
              height={96}
              className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl object-cover ring-4 ring-[#0A0A12] relative"
            />
          ) : (
            <div
              className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-gradient-to-br from-cyan-400 to-violet-500 ring-4 ring-[#0A0A12] relative flex items-center justify-center text-3xl font-bold text-white"
              aria-hidden="true"
            >
              {displayName?.[0]?.toUpperCase()}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
          {follow?.supported && !isOwnProfile && (
            <FollowButton
              profileId={profileId}
              name={displayName}
              viewerId={viewerId}
              initialFollowing={follow.iFollow}
              returnPath={`/pro/${username}`}
              tall={!isAuthenticated && !ctaHref}
            />
          )}
          {isOwnProfile ? (
            <Link href={localePath(`/pro/${username}/edit`, locale)} className="btn-ghost flex items-center gap-2 text-sm">
              <Edit className="w-4 h-4" aria-hidden="true" />
              {t('profile.edit_short')}
            </Link>
          ) : ctaHref ? (
            // v0.11.126 — a service with a quote form: the button goes to it
            // (guests too; the form signs them in when they continue).
            <a href={ctaHref} className="btn-cyan flex items-center gap-2 text-sm px-4 py-2 rounded-xl">
              <MessageCircle className="w-4 h-4" aria-hidden="true" />
              {t(ctaKey)}
            </a>
          ) : isAuthenticated ? (
            <Link href={localePath(`/inbox?to=${profileId}`, locale)} className="btn-cyan flex items-center gap-2 text-sm px-4 py-2 rounded-xl">
              <MessageCircle className="w-4 h-4" aria-hidden="true" />
              {t(ctaKey)}
            </Link>
          ) : (
            <Link
              href={localePath(`/?auth=login&reason=contact&to=${profileId}`, locale)}
              className="btn-ghost flex items-center gap-2 text-sm"
            >
              <MessageCircle className="w-4 h-4" aria-hidden="true" />
              {/* v0.11.123 — the role's wording, with "sign in" said up front. */}
              {ctaKey === 'profile.send_message' ? t('profile.contact_signin') : t('role.cta_signin').replace('{action}', t(ctaKey))}
            </Link>
          )}
          </div>
        </div>

        <h1 className="text-2xl sm:text-3xl font-bold text-white mt-3">{displayName}</h1>
        {/* v0.11.108 — the @handle lines up under the name (same side); only the handle itself runs LTR. */}
        <p className="text-white/60 text-sm"><span dir="ltr">@{username}</span></p>
        {roles.length > 0 && (
          <p className="text-cyan-200/90 text-sm font-medium mt-1">
            {roles.slice(0, 3).map((r) => localizeRole(r, locale)).join(' · ')}
          </p>
        )}
        {facts.length > 0 && (
          <ul className="mt-2 flex flex-wrap gap-1.5" aria-label={t('details.facts_aria')}>
            {facts.map((f) => (
              <li key={f} className="text-xs px-2.5 py-1 rounded-full bg-cyan-400/10 border border-cyan-400/25 text-cyan-100">{f}</li>
            ))}
          </ul>
        )}
        {tagline && <p className="text-white/85 mt-1.5 max-w-2xl" dir="auto">{tagline}</p>}
        {openToCollab && (
          <p className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-lime-400/15 text-lime-200 border border-lime-400/30">
            <span className="w-1.5 h-1.5 rounded-full bg-lime-300" aria-hidden="true" />
            {t('profile.open_to_collab')}
          </p>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-2">
          {creditsFirst && creditsChip}
          <a
            href="#reviews"
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-sm bg-white/5 border border-white/10 text-white/80 hover:text-white transition-colors"
            title={reviewCount > 0
              ? t('profile.review_title_with').replace('{count}', String(reviewCount))
              : t('profile.review_title_none')}
          >
            <span className="flex items-center gap-0.5" dir="ltr">
              {readonlyStars(avgReview ? Math.round(avgReview) : 0)}
            </span>
            <span className="font-semibold">{avgReview !== null ? avgReview.toFixed(1) : '—'}</span>
            <span className="text-white/60 text-xs">({reviewLabel})</span>
          </a>
          {/* A service provider with no songs of their own has no songs section to jump to. */}
          {!(creditsFirst && songCount === 0) && (
            <a
              href="#songs"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm bg-white/5 border border-white/10 text-white/80 hover:text-white transition-colors"
            >
              <Music2 className="w-4 h-4 text-cyan-400" aria-hidden="true" />
              {songsLabel}
            </a>
          )}
          {!creditsFirst && creditsChip}
          {follow?.supported && (() => {
            const text = `${followCountLabel('followers', follow.followers, t)} · ${followCountLabel('following', follow.following, t)}`
            const chip = 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm bg-white/5 border border-white/10 text-white/80'
            return isOwnProfile ? (
              <Link href={localePath('/following', locale)} className={`${chip} hover:text-white transition-colors`} title={t('follow.counts_link_title')}>
                <Users className="w-4 h-4 text-cyan-300" aria-hidden="true" />
                {text}
              </Link>
            ) : (
              <span className={chip}>
                <Users className="w-4 h-4 text-cyan-300" aria-hidden="true" />
                {text}
              </span>
            )
          })()}
          {city && (
            <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-sm bg-white/5 border border-white/10 text-white/70">
              <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
              {city}
            </span>
          )}
        </div>
      </div>
    </div>
  )
}
