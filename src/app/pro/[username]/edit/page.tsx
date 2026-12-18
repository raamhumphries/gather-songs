import { redirect, notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { createClient } from '@/lib/sb/server'
import { cleanDetails } from '@/lib/roleDetails'
import { ProfileEditForm } from '@/c/pro/ProfileEditForm'
import { UsernameField } from '@/c/pro/UsernameField'
import { isContractType } from '@/lib/rightsRecord'
import { cleanServices } from '@/lib/services'
import { getServerT } from '@/i18n/serverT'
import { buildAuthRedirectUrl, canonicalTags } from '@/lib/constants'
import { buildPageMetadata, localePath } from '@/lib/seo'

interface PageProps {
  params: Promise<{ username: string }>
}

// Per-route browser title — v0.11.59. Static "Edit profile" label,
// not the user's display_name (the page is the editor; the H1 inside
// the form names the user being edited).
//
// v0.11.69 — SEO Foundation Phase 1. Canonical reflects the dynamic
// `/pro/${username}/edit`. The page is owner-only and robots.txt
// disallows the pattern.
export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { username } = await params
  const { t, locale } = await getServerT()
  return buildPageMetadata({
    title: t('meta.profile_edit.title'),
    description: t('meta.profile_edit.description'),
    brand: t('meta.brand_suffix'),
    canonical: `/pro/${username}/edit`,
    locale,
  })
}

// Type definition for the profile query result.
//
// v0.11.74 — `phone`, `email_public`, `phone_public`, `map_lat`,
// `map_lng`, `map_location_label` moved to `profile_private`.
// The edit form currently doesn't expose phone editing (the
// translation keys exist but the form doesn't wire them yet);
// when it does, the form will need to ALSO fetch profile_private
// via a second await + pass it through. For now the form only
// edits public-on-profiles fields, so this type drops the moved
// columns entirely.
type ProfileEditData = {
  id: string
  username: string
  display_name: string | null
  bio: string | null
  avatar_url: string | null
  city: string | null
  website_url: string | null
  youtube_url: string | null
  spotify_url: string | null
  instagram_url: string | null
  soundcloud_url: string | null
  /** v0.11.89 — present only once m019 has added the column (OT-6). */
  cover_url?: string | null
  tagline?: string | null
  open_to_collab?: boolean | null
  show_on_map: boolean
  profile_expertise_tags: { tag: string }[]
  profile_looking_for_tags: { tag: string }[]
}

export default async function ProfileEditPage({ params }: PageProps) {
  const { username } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  const { t, locale } = await getServerT()
  // v0.11.68 — was `redirect('/?auth=login')` until v0.11.67. Closes the
  // last of v0.11.67's "Identified but deferred" items: the route used to
  // bounce guests to a generic auth modal with no context. Now sends
  // `reason=edit-profile` so the modal explains why the redirect happened,
  // and `returnTo=/pro/<username>/edit` so a successful sign-in lands the
  // user right back on the editor instead of the home page.
  // v0.11.75 — `locale` threaded so the returnTo is the locale-prefixed path.
  if (!user) redirect(buildAuthRedirectUrl('edit-profile', `/pro/${username}/edit`, locale))

  const { data: profile } = await supabase
    .from('profiles')
    .select(`*, profile_expertise_tags (tag), profile_looking_for_tags (tag)`)
    .eq('username', username)
    .single() as { data: ProfileEditData | null }

  if (!profile) notFound()
  // v0.11.75 — non-owner falls back to the locale-aware profile page.
  if (profile.id !== user.id) redirect(localePath(`/pro/${username}`, locale))

  // Normalize null to undefined for component compatibility.
  // v0.11.74 — phone/map_lat/map_lng no longer live on profiles;
  // the form's `save()` updates map data via the
  // `update_my_map_location` RPC, not by reading prior coords.
  const normalizedProfile = {
    ...profile,
    display_name: profile.display_name ?? undefined,
    bio: profile.bio ?? undefined,
    avatar_url: profile.avatar_url ?? undefined,
    city: profile.city ?? undefined,
    website_url: profile.website_url ?? undefined,
    youtube_url: profile.youtube_url ?? undefined,
    spotify_url: profile.spotify_url ?? undefined,
    instagram_url: profile.instagram_url ?? undefined,
    soundcloud_url: profile.soundcloud_url ?? undefined,
    cover_url: profile.cover_url ?? undefined,
    avatar_alt: (profile as { avatar_alt?: string | null }).avatar_alt ?? undefined,
    cover_alt: (profile as { cover_alt?: string | null }).cover_alt ?? undefined,
    tagline: profile.tagline ?? undefined,
    open_to_collab: profile.open_to_collab === true,
  }
  // v0.11.89 — `select('*')` returns `cover_url` only after m019 (OT-6)
  // has added the column; until then the banner field explains why it
  // isn't available yet instead of failing on save.
  const coverSupported = 'cover_url' in profile
  // v0.11.116 — same for m024 (OT-11): "about me" line + open switch.
  const extrasSupported = 'tagline' in profile && 'open_to_collab' in profile
  // v0.11.124 — and for m028 (OT-15): the main role + professional details.
  const detailsSupported = 'primary_role' in profile && 'role_details' in profile
  const roleRow = profile as unknown as { primary_role?: string | null; role_details?: unknown; services?: unknown }
  // v0.11.125 — and for m029 (OT-16): the default contract type.
  const contractSupported = 'default_contract_type' in profile
  const savedDefault = (profile as unknown as { default_contract_type?: unknown }).default_contract_type
  // v0.11.143 — and for m034 (OT-23): choosing your own @handle. Until it
  // runs, the card shows the handle read-only and says the step is pending.
  const usernameSupported = 'username_chosen' in profile && 'username_changed_at' in profile
  const usernameRow = profile as unknown as { username_changed_at?: string | null }

  return (
    <div className="container mx-auto px-4 py-8 max-w-2xl">
      <h1 className="text-3xl font-bold text-white mb-8">{t('profile_edit_page.title')}</h1>
      {/* v0.11.143 — its own card, ABOVE the form and outside it, because
          the handle is not saved by the form's save button: it goes
          through change_my_username() and asks its own question first
          (whether the old address should still lead here). Two buttons
          inside one form would make it unclear which one applies. */}
      <div className="mb-6">
        <UsernameField
          username={profile.username}
          displayName={profile.display_name}
          supported={usernameSupported}
          changedAt={usernameRow.username_changed_at ?? null}
        />
      </div>
      <ProfileEditForm
        profile={normalizedProfile}
        // v0.11.94 — old role spellings become the current ones, so they
        // show as selected and are saved back corrected.
        expertiseTags={canonicalTags(profile.profile_expertise_tags?.map((t: { tag: string }) => t.tag) ?? [])}
        lookingForTags={canonicalTags(profile.profile_looking_for_tags?.map((t: { tag: string }) => t.tag) ?? [])}
        coverSupported={coverSupported}
        extrasSupported={extrasSupported}
        detailsSupported={detailsSupported}
        primaryRole={roleRow.primary_role ?? null}
        roleDetails={cleanDetails(roleRow.role_details)}
        servicesSupported={'services' in profile}
        services={cleanServices(roleRow.services)}
        contractSupported={contractSupported}
        defaultContract={isContractType(savedDefault) ? savedDefault : null}
        // v0.11.149 (A11Y-1) — m037 (OT-28) adds the image descriptions.
        altSupported={'avatar_alt' in profile && 'cover_alt' in profile}
      />
    </div>
  )
}
