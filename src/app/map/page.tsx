import type { Metadata } from 'next'
import { createClient } from '@/lib/sb/server'
import { MapPageClient } from '@/c/map/MapPageClient'
import { getServerT } from '@/i18n/serverT'
import { buildPageMetadata } from '@/lib/seo'
import { canonicalTags } from '@/lib/constants'
import { getOpenCallsByOwner } from '@/lib/openCall'
import { getMapRoleBits } from '@/lib/mapDetails'
import { fetchAllRows } from '@/lib/fetchAllRows'
import type { MapCreator, CreatorTeamWithMembers, TeamColor, PublicMapCreator } from '@/t/database'

// Per-route browser title — v0.11.59.
// v0.11.69 — SEO Foundation Phase 1: description + canonical + OG/Twitter.
export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getServerT()
  return buildPageMetadata({
    title: t('meta.map.title'),
    description: t('meta.map.description'),
    brand: t('meta.brand_suffix'),
    canonical: '/map',
    locale,
  })
}

// v0.11.74 — Subset of the current signed-in user's own data used
// to seed the distance-filter "use my profile location" option
// (added 0.11.40). We query this SEPARATELY from the main creators
// query because the main query is filtered to opt-in users, and
// the current user might want to use distance filtering even if
// they HAVEN'T placed themselves on the public map yet (e.g., they
// set a city in their profile but haven't dropped a pin). If they
// have neither, the filter option is disabled.
//
// Lat/lng/label live in `profile_private` (owner-only RLS), city
// lives in `profiles`. Two reads, two row shapes. We compose them
// after both resolve.
type SelfPrivateMap = {
  map_lat: number | string | null
  map_lng: number | string | null
  map_location_label: string | null
}
type SelfPublicCity = {
  city: string | null
}

// Raw shape returned by the nested-select for creator_teams. Coupled to
// the .select() call below - if you change one, change the other.
type RawTeamRow = {
  id: string
  owner_id: string
  name: string
  color: TeamColor | null
  position: number
  created_at: string
  updated_at: string
  members?: Array<{
    creator_id: string
    added_at: string
    note: string | null
    profile: {
      id: string
      username: string
      display_name: string | null
      avatar_url: string | null
      city: string | null
      expertise_tags?: { tag: string }[] | null
    } | null
  }> | null
}

// Columns read from the `public_map_creators` view.
const MAP_CREATOR_COLUMNS = `
        id, username, display_name, avatar_url, bio, city,
        map_lat, map_lng, map_location_label,
        expertise_tags, looking_for_tags
      `

export default async function MapPage() {
  const supabase = await createClient()
  // v0.11.58 — page-level h1/subtitle routed through the dictionary.
  const { t } = await getServerT()

  // Get current user
  const { data: { user } } = await supabase.auth.getUser()

  // v0.11.74 — fan-out across four parallel reads. The first
  // (creators) goes through the `public_map_creators` view, which
  // enforces the opt-in privacy gate at the DB level (WHERE
  // show_on_map = true). Previously this was a `from('profiles')`
  // SELECT with the WHERE filter applied client-side — exploitable
  // by an anon caller dropping the WHERE clause. The view fixes
  // that and also pre-aggregates expertise + looking-for tags as
  // TEXT[] arrays, so the old PostgREST embed syntax goes away.
  //
  // The self lat/lng/label now lives in `profile_private`
  // (owner-only RLS); the city stays on `profiles`. We fetch both
  // for the signed-in user and compose them below.
  const [creatorsRes, selfPrivateRes, selfPublicRes, teamsRes, openCalls] = await Promise.all([
    // SC-1 — read every creator, not only the first 1,000 (Supabase's row
    // cap). Under 1,000 this is the exact same single query as before.
    fetchAllRows<PublicMapCreator>(
      () => supabase.from('public_map_creators').select(MAP_CREATOR_COLUMNS),
      (from, to) => supabase
        .from('public_map_creators')
        .select(MAP_CREATOR_COLUMNS)
        .order('id', { ascending: true })
        .range(from, to),
    ),
    user
      ? supabase
          .from('profile_private')
          .select('map_lat, map_lng, map_location_label')
          .eq('id', user.id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    user
      ? supabase
          .from('profiles')
          .select('city')
          .eq('id', user.id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    user
      ? supabase
          .from('creator_teams')
          .select(`
            *,
            members:creator_team_members(
              creator_id, added_at, note,
              profile:profiles(
                id, username, display_name, avatar_url, city,
                expertise_tags:profile_expertise_tags(tag)
              )
            )
          `)
          .order('position', { ascending: true })
          .order('created_at', { ascending: true })
      : Promise.resolve({ data: null }),
    // v0.11.119 — open calls on public songs, by owner (m025; null before it).
    getOpenCallsByOwner(supabase),
  ]) as [
    { data: PublicMapCreator[] | null },
    { data: SelfPrivateMap | null },
    { data: SelfPublicCity | null },
    { data: RawTeamRow[] | null },
    Awaited<ReturnType<typeof getOpenCallsByOwner>>,
  ]

  // NOTE: Postgres `numeric`/`decimal` columns (map_lat, map_lng) are
  // serialized by Supabase as STRINGS. Leaflet needs real numbers, so we
  // coerce here - otherwise markers land at NaN and nothing shows on the map.
  const creators: MapCreator[] = ((creatorsRes.data ?? []) as PublicMapCreator[])
    .map((p) => ({
      id: p.id,
      username: p.username,
      display_name: p.display_name,
      avatar_url: p.avatar_url,
      bio: p.bio,
      city: p.city,
      map_lat: Number(p.map_lat),
      map_lng: Number(p.map_lng),
      map_location_label: p.map_location_label,
      expertise_tags: canonicalTags(p.expertise_tags ?? []),
      looking_for_tags: canonicalTags(p.looking_for_tags ?? []),
      ...(openCalls?.has(p.id) ? { open_calls: openCalls.get(p.id) } : {}),
    }))
    // Drop any rows whose coordinates didn't parse to finite numbers.
    .filter((c) => Number.isFinite(c.map_lat) && Number.isFinite(c.map_lng))

  // v0.11.128 — professional details + services for the details filter
  // (m028; null before it → the map offers no details filter).
  const roleBits = await getMapRoleBits(supabase, creators.map((c) => c.id))
  if (roleBits) {
    for (const c of creators) {
      const bits = roleBits.get(c.id)
      if (bits) { c.role_details = bits.role_details; c.services = bits.services }
    }
  }

  // Build the current user's own location object — same numeric coercion
  // as above; null when the user is anonymous or hasn't placed a pin.
  // We combine the private (lat/lng/label) and public (city) reads.
  const selfPrivate = selfPrivateRes.data
  const selfPublic = selfPublicRes.data
  let currentUserMapLocation: { lat: number; lng: number; label: string | null } | null = null
  if (
    selfPrivate &&
    selfPrivate.map_lat !== null &&
    selfPrivate.map_lng !== null
  ) {
    const lat = Number(selfPrivate.map_lat)
    const lng = Number(selfPrivate.map_lng)
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      currentUserMapLocation = {
        lat,
        lng,
        label: selfPrivate.map_location_label ?? selfPublic?.city ?? null,
      }
    }
  }

  // Normalize the team rows - flatten expertise_tags arrays of {tag}
  // objects to plain string arrays so the rest of the codebase sees
  // CreatorTeamWithMembers verbatim. NB: the same normalization is also
  // implemented client-side (in MapPageClient.refreshTeams) so a later
  // realtime/refresh path can rebuild without going through the server.
  const initialTeams: CreatorTeamWithMembers[] = (teamsRes.data ?? []).map((row) => ({
    id: row.id,
    owner_id: row.owner_id,
    name: row.name,
    color: row.color,
    position: row.position,
    created_at: row.created_at,
    updated_at: row.updated_at,
    members: (row.members ?? []).map((m) => ({
      creator_id: m.creator_id,
      added_at: m.added_at,
      note: m.note,
      profile: m.profile
        ? {
            id: m.profile.id,
            username: m.profile.username,
            display_name: m.profile.display_name,
            avatar_url: m.profile.avatar_url,
            city: m.profile.city,
            expertise_tags: canonicalTags((m.profile.expertise_tags ?? []).map((t) => t.tag)),
          }
        : null,
    })),
  }))

  return (
    <div className="container mx-auto px-4 py-8 max-w-7xl">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-white">{t('mappage.title')}</h1>
        <p className="text-white/50 mt-1">{t('mappage.subtitle')}</p>
      </div>
      <MapPageClient
        creators={creators}
        currentUserId={user?.id || null}
        isAuthenticated={!!user}
        currentUserMapLocation={currentUserMapLocation}
        initialTeams={initialTeams}
        openCallSupported={openCalls !== null}
        detailsSupported={roleBits !== null}
      />
    </div>
  )
}
