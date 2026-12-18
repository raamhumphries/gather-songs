import { Fragment, type ReactNode } from 'react'
import { notFound, redirect } from 'next/navigation'
import type { Metadata } from 'next'
import { Music2 } from 'lucide-react'
import { createClient } from '@/lib/sb/server'
import { SongGrid } from '@/c/sng/SongGrid'
import { CreatorReviewControl } from '@/c/pro/CreatorReviewControl'
import { CreatorReviewsList } from '@/c/pro/CreatorReviewsList'
import { getServerT } from '@/i18n/serverT'
import { buildPageMetadata, localePath } from '@/lib/seo'
import { buildProfileSchema } from '@/lib/seoSchema'
import { ProfileHero } from '@/c/pro/ProfileHero'
import { ProfileAbout } from '@/c/pro/ProfileAbout'
import { ProfileListening } from '@/c/pro/ProfileListening'
import { ProfileCredits } from '@/c/pro/ProfileCredits'
import { profileCredits, type CreditSourceRow } from '@/lib/profileCredits'
import { getProfileExtras } from '@/lib/profileExtras'
import { resolveOldUsername } from '@/lib/usernameChange'
import { ctaKey, profileLayout, type ProfileSection } from '@/lib/profileRoles'
import { getRoleProfile } from '@/lib/roleProfile'
import { getContractDefault, getDefaultHistory } from '@/lib/rightsRecord'
import { ProfileContractDefault } from '@/c/pro/ProfileContractDefault'
import { ProfileServices } from '@/c/pro/ProfileServices'
import { QuoteRequest } from '@/c/pro/QuoteRequest'
import { ProfileSectionNav, profileNavLinks } from '@/c/pro/ProfileSectionNav'
import { servicesFor } from '@/lib/services'
import { detailFacts } from '@/lib/roleDetails'
import { ProfileCompleteness } from '@/c/pro/ProfileCompleteness'
import { visibleSocialLinks } from '@/c/pro/SocialLinks'
import { profileCompleteness } from '@/lib/profile'
import { JsonLd } from '@/c/seo/JsonLd'
import { truncateDescription } from '@/lib/utils'
import { canonicalTags } from '@/lib/constants'
import type { SongWithProfile, CreatorReviewWithReviewer } from '@/t/database'
import { withCoverColumns } from '@/lib/covers/choice'
import { getFollowStats } from '@/lib/follow'
import { getProfileImageAlts } from '@/lib/imageAlt'
import { SUGGESTION_COUNT_EMBED, reportSongListError } from '@/lib/songCardStats'

interface PageProps {
  params: Promise<{ username: string }>
  searchParams?: Promise<Record<string, string | string[] | undefined>>
}

/**
 * Per-route browser title — v0.11.59.
 *
 * Dynamic: uses the creator's display_name (or username as fallback) so
 * each profile tab reads "Display Name | Gather Songs".
 *
 * No privacy gate: profiles are public-by-default in this app (the
 * page itself doesn't auth-check before rendering), so the metadata
 * function doesn't either. Private profile fields (email, phone) live
 * on the profile row but are gated by RLS at the field-select level —
 * the metadata query reads only the public-safe columns.
 *
 * v0.11.69 — SEO Foundation Phase 1:
 *   - description: profile.bio when set, falls back to a localized
 *     template that mentions the display_name and expertise count.
 *   - canonical: `/pro/${username}` (relative, resolved against
 *     metadataBase in the root layout).
 *   - openGraph.type: 'profile'.
 *   - openGraph.images: profile.avatar_url when set; otherwise the
 *     root-layout default (`/og-default.png`) is inherited via
 *     metadata merging. We don't force-set the default here because
 *     that would lose the inheritance.
 *
 * The metadata query now reads `bio` and `avatar_url` too — three
 * extra columns in an already-tiny SELECT, no extra round-trip.
 */
export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { username } = await params
  const { t, locale } = await getServerT()
  const supabase = await createClient()

  const { data } = await supabase
    .from('profiles')
    .select('display_name, username, bio, avatar_url')
    .eq('username', username)
    .maybeSingle()

  const profile = data as {
    display_name: string | null
    username: string
    bio: string | null
    avatar_url: string | null
  } | null

  const brand = t('meta.brand_suffix')

  if (!profile) {
    // v0.11.143 — a released address: redirect from here too, so a crawler
    // following the old URL is sent to the live one instead of being handed
    // a noindex 404 page. The page body below would redirect anyway; doing
    // it in generateMetadata keeps the two from disagreeing.
    const current = await resolveOldUsername(supabase, username)
    // 307 on purpose — see the note at the same call in the page body below.
    if (current) redirect(localePath(`/pro/${current}`, locale))
    return buildPageMetadata({
      title: t('meta.notfound.title'),
      description: t('meta.notfound.description'),
      brand,
      canonical: null,
      locale,
      noindex: true,
      // v0.11.81 — even the 404 path must NOT emit an explicit
      // `openGraph.images` here: the File Convention sibling
      // (`opengraph-image.tsx`) auto-injects the image URL into the
      // rendered metadata, and any explicit `images` array on this
      // page metadata REPLACES that injection (openGraph is not
      // deep-merged across sources — see §0.11.69-A). The File
      // Convention itself falls through to the brand-default card
      // when the profile row is missing, so the 404 page still gets
      // a valid brand image without needing to reference
      // `/og-default.png` explicitly.
      useFileConventionImage: true,
    })
  }

  const titleText =
    profile.display_name?.trim() ||
    profile.username?.trim() ||
    t('meta.profile_view.fallback_title')

  // Prefer the user-authored bio; truncate to the SEO sweet spot. If
  // empty, fall back to the generic "creator profile" description from
  // the dictionary. We don't try to compose "bio + tags" here — bios
  // already mention expertise in natural language, and the fallback
  // copy is already tuned for a creator profile.
  const rawDescription = profile.bio?.trim()
  const description = rawDescription
    ? truncateDescription(rawDescription, 160)
    : t('meta.profile_view.description')

  return buildPageMetadata({
    title: titleText,
    description,
    brand,
    canonical: `/pro/${profile.username}`,
    locale,
    ogType: 'profile',
    // v0.11.81 — defer to the `opengraph-image.tsx` File Convention
    // sibling for the actual `og:image` / `twitter:image` URL. Next.js
    // auto-injects `/pro/${username}/opengraph-image` into the
    // rendered metadata; that route generates a 1200×630 brand-styled
    // card with the display name + @username + up to three expertise
    // pills + the avatar (or a gradient letter fallback). Before
    // v0.11.81 this branch emitted `og:image = profile.avatar_url`
    // (a naked square avatar with no brand markers or contextual
    // copy). Missing-profile / missing-row cases fall through to the
    // brand default INSIDE the File Convention itself, so this
    // branch doesn't need to gate on absence.
    useFileConventionImage: true,
    imageAlt: titleText,
  })
}

// Type definition for the profile query result.
// Includes 0.11.42 review aggregate columns + v0.11.71 social URLs
// (used by JSON-LD `sameAs`; the page UI doesn't render them yet, but
// extending the SELECT is cheap and keeps the data available).
type ProfileViewData = {
  id: string
  username: string
  display_name: string | null
  avatar_url: string | null
  bio: string | null
  city: string | null
  website_url: string | null
  youtube_url: string | null
  spotify_url: string | null
  instagram_url: string | null
  soundcloud_url: string | null
  average_review: number | string | null   // numeric → string via PostgREST
  review_count: number
  profile_expertise_tags: { tag: string }[]
  profile_looking_for_tags: { tag: string }[]
}

// Shape returned by the joined reviews query.
type RawReviewRow = {
  id: string
  reviewee_id: string
  reviewer_id: string
  rating: number
  review_text: string | null
  created_at: string
  updated_at: string
  reviewer: {
    id: string
    username: string
    display_name: string | null
    avatar_url: string | null
  } | null
}

export default async function ProfilePage({ params, searchParams }: PageProps) {
  const { username } = await params
  // v0.11.108 (§0.11.108-B) — `?listen=1` opens listening mode with this
  // creator's songs (the song page's "listen to <name>'s songs" link).
  const listen = (await searchParams)?.listen === '1'
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  // v0.11.58 — all visible strings localized + locale used to localize
  // each expertise / looking-for tag via `localizeRole()`.
  const { t, locale } = await getServerT()

  // ── Fetch profile + tags ────────────────────────────────────────────
  // v0.11.71 — adds social URL columns for JSON-LD `sameAs` (consumed
  // by buildProfileSchema below). The page UI does not render these
  // yet; they are public-safe columns covered by the public-SELECT
  // RLS policy on profiles.
  const { data: profile } = await supabase
    .from('profiles')
    .select(`
      id, username, display_name, avatar_url, bio, city,
      website_url, youtube_url, spotify_url, instagram_url, soundcloud_url,
      average_review, review_count,
      profile_expertise_tags (tag),
      profile_looking_for_tags (tag)
    `)
    .eq('username', username)
    .single() as { data: ProfileViewData | null }

  // v0.11.143 (m034 / OT-23) — the handle is the profile's address, so a
  // member who changes it would break every link already shared and every
  // URL Google has stored. Before giving up, ask whether this address was
  // released by someone who has since renamed: `resolve_username()` returns
  // the handle that replaced it, and nothing else about the table.
  //
  // It answers NULL — i.e. this really is a 404 — when the member asked for
  // the old address NOT to lead to them any more (the privacy case: a
  // public forward would preserve exactly the connection they severed),
  // when somebody else holds the handle now, and before m034 has run.
  if (!profile) {
    const current = await resolveOldUsername(supabase, username)
  // `redirect()` (307 temporary), NOT `permanentRedirect()` (308, which would
  // be the better SEO signal): a released handle is quarantined for 90 days,
  // not forever, so it CAN belong to somebody else later. A browser that
  // cached a 308 would keep sending that person to the old owner's profile
  // for good, and `resolve_username()` returning NULL could not undo it. The
  // weaker signal is the price of being able to hand a handle on safely.
    if (current) redirect(localePath(`/pro/${current}`, locale))
    notFound()
  }

  // ── Fan-out: songs, reviews, and (if signed-in) the viewer's own
  //    existing review of this profile, in parallel. ──────────────────
  // v0.11.89 — the banner column (`cover_url`) is added by m019, which the
  // operator runs separately (OT-6). Reading it in its own query means a
  // database without the column just yields no banner instead of failing
  // the whole profile SELECT above. `coverSupported` also tells the
  // completeness meter whether to count the banner.
  // v0.11.112 — credits: other people's songs naming this person in the
  // production checklist (m014) or a version's credits (m021; before OT-8
  // that table is missing and the query just errors → no rows).
  // v0.11.133 — `extra` = the owner's cover choice (m031) when it exists;
  // both credit queries go through `withCoverColumns` (retried without it).
  const creditSong = (extra: string) => `song:songs!song_id (id, title, cover_url, genre${extra}, is_public, owner_id, created_at, profiles:owner_id (username, display_name))`
  // v0.11.116 — tagline + open-to-collaborate live in their own query
  // (src/lib/profileExtras.ts): absent until m024 (OT-11) runs.
  // v0.11.124 — the main role + professional details (m028 / OT-15), also
  // in their own query (src/lib/roleProfile.ts).
  // v0.11.125 — the default contract type + history (m029 / OT-16; own queries, no card before it).
  // v0.11.148 — followers / following + "do I follow" (m036 / OT-27; NO_FOLLOW before it).
  const [songsRes, reviewsRes, ownReviewRes, coverRes, checklistCreditsRes, versionCreditsRes, extras, roleProfile, contractDefault, contractHistory, followStats, imageAlts] = await Promise.all([
    supabase
      .from('songs')
      .select(`*, profiles:owner_id (id, username, display_name, avatar_url), song_tags (id, tag), song_files (id, file_type, is_primary), ${SUGGESTION_COUNT_EMBED}`)
      .eq('owner_id', profile.id)
      .eq('is_public', true)
      .order('created_at', { ascending: false }),
    supabase
      .from('creator_reviews')
      .select(`
        id, reviewee_id, reviewer_id, rating, review_text,
        created_at, updated_at,
        reviewer:reviewer_id ( id, username, display_name, avatar_url )
      `)
      .eq('reviewee_id', profile.id)
      .order('created_at', { ascending: false })
      .limit(50),
    user && user.id !== profile.id
      ? supabase
          .from('creator_reviews')
          .select('id, rating, review_text')
          .eq('reviewee_id', profile.id)
          .eq('reviewer_id', user.id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    supabase
      .from('profiles')
      .select('cover_url')
      .eq('id', profile.id)
      .maybeSingle() as unknown as Promise<{ data: { cover_url: string | null } | null; error: unknown }>,
    withCoverColumns((extra) => supabase
      .from('song_production_checklist')
      .select(`role, ${creditSong(extra)}`)
      .eq('assignee_profile_id', profile.id)
      .limit(200)),
    withCoverColumns((extra) => supabase
      .from('song_version_credits')
      .select(`role, ${creditSong(extra)}`)
      .eq('profile_id', profile.id)
      .limit(200)),
    getProfileExtras(supabase, [profile.id]),
    getRoleProfile(supabase, profile.id),
    getContractDefault(supabase, profile.id),
    getDefaultHistory(supabase, profile.id, user?.id === profile.id),
    getFollowStats(supabase, profile.id),
    getProfileImageAlts(supabase, profile.id), // v0.11.149 (A11Y-1, m037)
  ])
  const extra = extras.byId.get(profile.id)
  const coverSupported = !coverRes.error
  const coverUrl = coverSupported ? coverRes.data?.cover_url ?? null : null

  reportSongListError(songsRes.error, 'pro')
  const songs = songsRes.data as SongWithProfile[] | null
  const rawReviews = (reviewsRes.data ?? []) as unknown as RawReviewRow[]
  const reviews: CreatorReviewWithReviewer[] = rawReviews
    .filter((r) => r.reviewer !== null)
    .map((r) => ({
      id: r.id,
      reviewee_id: r.reviewee_id,
      reviewer_id: r.reviewer_id,
      rating: r.rating,
      review_text: r.review_text,
      created_at: r.created_at,
      updated_at: r.updated_at,
      reviewer: r.reviewer!,
    }))
  const credits = profileCredits(
    profile.id,
    (checklistCreditsRes.error ? [] : checklistCreditsRes.data ?? []) as unknown as CreditSourceRow[],
    (versionCreditsRes.error ? [] : versionCreditsRes.data ?? []) as unknown as CreditSourceRow[],
  )
  const ownReview = (ownReviewRes.data as { id: string; rating: number; review_text: string | null } | null) ?? null

  const isOwnProfile = user?.id === profile.id
  const isAuthenticated = !!user
  const expertiseTags: string[] = canonicalTags(profile.profile_expertise_tags?.map((t) => t.tag) ?? [])
  const lookingForTags: string[] = canonicalTags(profile.profile_looking_for_tags?.map((t) => t.tag) ?? [])
  // v0.11.123 — role-based profiles (stage 1): the roles pick the family,
  // which orders the sections and words the contact button. v0.11.124 —
  // the main role, when chosen, decides; the details become the facts strip.
  const layout = profileLayout(expertiseTags, roleProfile.primaryRole)
  const isService = layout.family === 'service'
  const facts = detailFacts(roleProfile.details, layout.kinds, t, locale)
  // v0.11.126 (P-3) — the services and "request a quote" (m028's column).
  const services = roleProfile.services
  const canAddServices = roleProfile.supported && servicesFor(layout.kinds).length > 0
  const showQuote = !isOwnProfile && services.length > 0

  // Coerce DECIMAL → number (Supabase returns numeric as string).
  const avgReview =
    profile.average_review === null || profile.average_review === undefined
      ? null
      : Number(profile.average_review)
  const reviewCount = Number(profile.review_count ?? 0)
  const displayName = profile.display_name || profile.username

  // ── JSON-LD Person schema (v0.11.71, SEO Phase 3) ──────────────────
  //
  // Profiles are public — no privacy gate needed (unlike songs). The
  // schema always emits. We feed the schema with the source-form
  // expertise tags (Hebrew) rather than `localizeRole(tag, locale)`:
  // schema.org `knowsAbout` is a structured-data signal for crawlers,
  // not user-facing display. Crawlers handle Hebrew tags correctly,
  // and feeding through `localizeRole` would mean the en/he versions
  // of the profile emit DIFFERENT knowsAbout values for the SAME
  // creator — which is wrong (the creator's expertise doesn't change
  // by viewer locale).
  const profileSchema = buildProfileSchema({
    username: profile.username,
    display_name: profile.display_name,
    bio: profile.bio,
    avatar_url: profile.avatar_url,
    website_url: profile.website_url,
    youtube_url: profile.youtube_url,
    spotify_url: profile.spotify_url,
    instagram_url: profile.instagram_url,
    soundcloud_url: profile.soundcloud_url,
    expertise_tags: expertiseTags,
    average_review: profile.average_review,
    review_count: reviewCount,
  }, locale)

  // v0.11.123 — artists: songs, credits, reviews; service providers: the
  // work they did, reviews, then their own songs (left out for visitors
  // when there are none).
  const sectionEls: Record<ProfileSection, ReactNode> = {
    songs: isService && !isOwnProfile && (songs?.length ?? 0) === 0 ? null : (
      <div className="mb-8 scroll-mt-24" id="songs">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-semibold text-white flex items-center gap-2">
            <Music2 className="w-5 h-5 text-cyan-400" />
            {t('profile.songs_heading').replace('{count}', String(songs?.length ?? 0))}
          </h2>
          <ProfileListening
            songs={songs ?? []}
            currentUserId={user?.id}
            creatorName={displayName}
            initialOpen={listen}
          />
        </div>
        <SongGrid
          songs={songs ?? []}
          currentUserId={user?.id}
          emptyMessage={t('profile.songs_empty')}
        />
      </div>
    ),
    // v0.11.126 — "what I do" + "request a quote" (visitors only).
    services: (
      <ProfileServices
        username={profile.username}
        services={services}
        isOwnProfile={isOwnProfile}
        canAdd={canAddServices}
        quote={showQuote ? <QuoteRequest profileId={profile.id} services={services} headingKey={ctaKey(layout.kind)} isAuthenticated={isAuthenticated} /> : null}
        locale={locale}
        t={t}
      />
    ),
    // v0.11.112 — songs of others this person is credited on.
    credits: (
      <ProfileCredits credits={credits} asWork={isService} isOwnProfile={isOwnProfile} locale={locale} t={t} />
    ),
    // Reviews (0.11.42)
    reviews: (
      <div className="space-y-4 mb-8 scroll-mt-24" id="reviews">
        {/* Write/edit-review card — hidden on own profile */}
        {!isOwnProfile && (
          <div className="glass rounded-2xl p-5">
            <CreatorReviewControl
              reviewee_id={profile.id}
              reviewee_name={displayName}
              isAuthenticated={isAuthenticated}
              currentUserId={user?.id ?? null}
              existingReview={ownReview}
            />
          </div>
        )}

        {/* Public reviews list — visible to everyone, including guests */}
        <CreatorReviewsList
          revieweeId={profile.id}
          initialReviews={reviews}
          currentUserId={user?.id ?? null}
        />
      </div>
    ),
  }

  // v0.11.126 — the design's "תפקיד כפול? לשונית" (both families → links to each part).
  const navLinks = profileNavLinks(layout, {
    songs: sectionEls.songs !== null,
    services: services.length > 0 || (isOwnProfile && canAddServices),
    credits: credits.length > 0 || (isService && isOwnProfile),
    reviews: true,
  }, t)

  return (
    <div className="container mx-auto px-4 py-8 max-w-5xl">
      {/* JSON-LD Person — emitted for every profile. v0.11.71. */}
      <JsonLd data={profileSchema} />

      {/* v0.11.89 (U-2 / U-4) — banner, avatar, name, stats, and the
          contact / edit action. Before: avatar + name + one-line bio only,
          and no way to contact the creator. */}
      <ProfileHero
        profileId={profile.id}
        username={profile.username}
        displayName={displayName}
        avatarUrl={profile.avatar_url}
        coverUrl={coverUrl}
        city={profile.city}
        avgReview={avgReview}
        reviewCount={reviewCount}
        songCount={songs?.length ?? 0}
        creditCount={credits.length}
        tagline={extra?.tagline ?? null}
        openToCollab={extra?.openToCollab ?? false}
        roles={layout.roles}
        facts={facts}
        ctaKey={ctaKey(layout.kind)}
        ctaHref={showQuote ? '#quote' : undefined}
        creditsFirst={isService}
        isOwnProfile={isOwnProfile}
        isAuthenticated={isAuthenticated}
        follow={followStats}
        viewerId={user?.id ?? null}
        avatarAlt={imageAlts.avatar}
        coverAlt={imageAlts.cover}
        locale={locale}
        t={t}
      />

      {isOwnProfile && (() => {
        const { percent, missing } = profileCompleteness({
          avatar_url: profile.avatar_url,
          cover_url: coverUrl,
          bio: profile.bio,
          city: profile.city,
          expertiseCount: expertiseTags.length,
          linkCount: visibleSocialLinks(profile).length,
          coverSupported,
          tagline: extra?.tagline ?? null,
          taglineSupported: extras.supported,
        })
        return <ProfileCompleteness username={profile.username} percent={percent} missing={missing} locale={locale} t={t} />
      })()}

      <ProfileAbout
        username={profile.username}
        bio={profile.bio}
        links={profile}
        expertiseTags={expertiseTags}
        lookingForTags={lookingForTags}
        isOwnProfile={isOwnProfile}
        locale={locale}
        t={t}
      />

      {contractDefault.supported && (
        <ProfileContractDefault
          username={profile.username}
          profileId={profile.id}
          value={contractDefault.value}
          history={contractHistory}
          isOwnProfile={isOwnProfile}
          locale={locale}
          t={t}
        />
      )}

      <ProfileSectionNav links={navLinks} label={t('profile.nav.aria')} />

      {/* v0.11.123 — the order follows the family (src/lib/profileRoles.ts). */}
      {layout.sections.map((section) => <Fragment key={section}>{sectionEls[section]}</Fragment>)}
    </div>
  )
}
