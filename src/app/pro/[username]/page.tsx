import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { MapPin, Music2, Edit, Star } from 'lucide-react'
import { createClient } from '@/lib/sb/server'
import { SongGrid } from '@/c/sng/SongGrid'
import { CreatorReviewControl } from '@/c/pro/CreatorReviewControl'
import { CreatorReviewsList } from '@/c/pro/CreatorReviewsList'
import { getServerT } from '@/i18n/serverT'
import { localizeRole } from '@/lib/constants'
import { buildPageMetadata, buildProfileSchema, localePath } from '@/lib/seo'
import { JsonLd } from '@/c/seo/JsonLd'
import { truncateDescription } from '@/lib/utils'
import type { SongWithProfile, CreatorReviewWithReviewer } from '@/t/database'

interface PageProps {
  params: Promise<{ username: string }>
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

function renderReadonlyStars(value: number) {
  return [1, 2, 3, 4, 5].map((star) => (
    <Star
      key={star}
      className={`w-4 h-4 ${
        value >= star ? 'fill-amber-400 text-amber-400' : 'text-white/55'
      }`}
      aria-hidden="true"
    />
  ))
}

export default async function ProfilePage({ params }: PageProps) {
  const { username } = await params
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

  if (!profile) notFound()

  // ── Fan-out: songs, reviews, and (if signed-in) the viewer's own
  //    existing review of this profile, in parallel. ──────────────────
  const [songsRes, reviewsRes, ownReviewRes] = await Promise.all([
    supabase
      .from('songs')
      .select(`*, profiles:owner_id (id, username, display_name, avatar_url), song_tags (id, tag), song_files (id, file_type, is_primary)`)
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
  ])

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
  const ownReview = (ownReviewRes.data as { id: string; rating: number; review_text: string | null } | null) ?? null

  const isOwnProfile = user?.id === profile.id
  const isAuthenticated = !!user
  const expertiseTags: string[] = profile.profile_expertise_tags?.map((t) => t.tag) ?? []
  const lookingForTags: string[] = profile.profile_looking_for_tags?.map((t) => t.tag) ?? []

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

  return (
    <div className="container mx-auto px-4 py-8 max-w-5xl">
      {/* JSON-LD Person — emitted for every profile. v0.11.71. */}
      <JsonLd data={profileSchema} />

      {/* Profile header */}
      <div className="glass rounded-2xl p-6 mb-8">
        <div className="flex items-start gap-6">
          {/* Avatar */}
          {profile.avatar_url ? (
            <Image 
              src={profile.avatar_url} 
              alt={displayName} 
              width={80} 
              height={80} 
              className="rounded-2xl object-cover" 
            />
          ) : (
            <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-cyan-400 to-violet-500 flex items-center justify-center text-2xl font-bold text-white flex-shrink-0">
              {displayName?.[0]?.toUpperCase()}
            </div>
          )}

          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h1 className="text-2xl font-bold text-white">{displayName}</h1>
                <p className="text-white/60 text-sm">@{profile.username}</p>
              </div>
              {isOwnProfile && (
                <Link href={localePath(`/pro/${profile.username}/edit`, locale)} className="btn-ghost flex items-center gap-2 text-sm">
                  <Edit className="w-4 h-4" />
                  {t('profile.edit_short')}
                </Link>
              )}
            </div>

            {/* Review summary chip (0.11.42) — anchored to #reviews */}
            <div className="mt-3 flex items-center flex-wrap gap-x-3 gap-y-1">
              <a
                href="#reviews"
                className="inline-flex items-center gap-2 text-sm text-white/75 hover:text-white transition-colors"
                title={
                  reviewCount > 0
                    ? t('profile.review_title_with').replace('{count}', String(reviewCount))
                    : t('profile.review_title_none')
                }
              >
                <span className="flex items-center gap-0.5" dir="ltr">
                  {renderReadonlyStars(avgReview ? Math.round(avgReview) : 0)}
                </span>
                <span className="text-white/80 font-semibold">
                  {avgReview !== null ? avgReview.toFixed(1) : '—'}
                </span>
                <span className="text-white/60 text-xs">
                  ({(reviewCount === 1 ? t('profile.review_count_one') : t('profile.review_count_many')).replace('{n}', String(reviewCount))})
                </span>
              </a>
            </div>

            {profile.city && (
              <div className="flex items-center gap-1 text-white/50 text-sm mt-2">
                <MapPin className="w-3 h-3" />
                {profile.city}
              </div>
            )}

            {profile.bio && <p className="text-white/60 text-sm mt-3 leading-relaxed">{profile.bio}</p>}

            {/* Tags */}
            <div className="mt-4 space-y-2">
              {expertiseTags.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {expertiseTags.map((tag) => (
                    <span key={tag} className="badge bg-cyan-400/10 text-cyan-300 border-cyan-400/20">{localizeRole(tag, locale)}</span>
                  ))}
                </div>
              )}
              {lookingForTags.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  <span className="text-xs text-white/55">{t('profile.looking_for_label')}</span>
                  {lookingForTags.map((tag) => (
                    <span key={tag} className="badge bg-violet-400/10 text-violet-300 border-violet-400/20">{localizeRole(tag, locale)}</span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Songs */}
      <div className="mb-8">
        <h2 className="text-xl font-semibold text-white mb-4 flex items-center gap-2">
          <Music2 className="w-5 h-5 text-cyan-400" />
          {t('profile.songs_heading').replace('{count}', String(songs?.length ?? 0))}
        </h2>
        <SongGrid
          songs={songs ?? []}
          currentUserId={user?.id}
          emptyMessage={t('profile.songs_empty')}
        />
      </div>

      {/* Reviews section (0.11.42) */}
      <div className="space-y-4">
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
    </div>
  )
}
