import type { Metadata } from 'next'
import { createClient } from '@/lib/sb/server'
import { MapPageClient } from '@/c/map/MapPageClient'
import { getServerT } from '@/i18n/serverT'
import { buildPageMetadata } from '@/lib/seo'
import type { MapCreator, CreatorTeamWithMembers, TeamColor } from '@/t/database'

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

// Type definition for the raw creators query result
type ProfileMapData = {
  id: string
  username: string
  display_name: string | null
  avatar_url: string | null
  bio: string | null
  city: string | null
  map_lat: number | null
  map_lng: number | null
  map_location_label: string | null
  expertise_tags: { tag: string }[]
  looking_for_tags: { tag: string }[]
}

// Subset of the current signed-in user's own profile used to seed the
// distance-filter "use my profile location" option (added 0.11.40). We
// query this SEPARATELY from the main `creators` query because the main
// query is filtered to `show_on_map = true`, and the user might want to
// use distance filtering even if they HAVEN'T placed themselves on the
// public map yet (e.g., they set a city in their profile but haven't
// dropped a pin). If they have neither, the filter option is disabled.
type SelfMapData = {
  map_lat: number | null
  map_lng: number | null
  map_location_label: string | null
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

export default async function MapPage() {
  const supabase = await createClient()
  // v0.11.58 — page-level h1/subtitle routed through the dictionary.
  const { t } = await getServerT()

  // Get current user
  const { data: { user } } = await supabase.auth.getUser()

  // Fetch creators (public), the current user's own profile, AND the
  // user's teams (private) in parallel. All three are independent
  // queries, so we kick them off together. RLS on creator_teams /
  // creator_team_members ensures the teams query returns ONLY the
  // current user's rows; for a guest we skip the query entirely.
  const [creatorsRes, selfRes, teamsRes] = await Promise.all([
    supabase
      .from('profiles')
      .select(`
        id,
        username,
        display_name,
        avatar_url,
        bio,
        city,
        map_lat,
        map_lng,
        map_location_label,
        expertise_tags:profile_expertise_tags(tag),
        looking_for_tags:profile_looking_for_tags(tag)
      `)
      .eq('show_on_map', true)
      .not('map_lat', 'is', null),
    user
      ? supabase
          .from('profiles')
          .select('map_lat, map_lng, map_location_label, city')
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
  ]) as [
    { data: ProfileMapData[] | null },
    { data: SelfMapData | null },
    { data: RawTeamRow[] | null },
  ]

  // NOTE: Postgres `numeric`/`decimal` columns (map_lat, map_lng) are
  // serialized by Supabase as STRINGS. Leaflet needs real numbers, so we
  // coerce here - otherwise markers land at NaN and nothing shows on the map.
  const creators: MapCreator[] = ((creatorsRes.data ?? []) as ProfileMapData[])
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
      expertise_tags: p.expertise_tags?.map((t) => t.tag) ?? [],
      looking_for_tags: p.looking_for_tags?.map((t) => t.tag) ?? [],
    }))
    // Drop any rows whose coordinates didn't parse to finite numbers.
    .filter((c) => Number.isFinite(c.map_lat) && Number.isFinite(c.map_lng))

  // Build the current user's own location object - same numeric coercion
  // as above; null when the user is anonymous or hasn't placed a pin.
  const selfRaw = selfRes.data
  let currentUserMapLocation: { lat: number; lng: number; label: string | null } | null = null
  if (selfRaw && selfRaw.map_lat !== null && selfRaw.map_lng !== null) {
    const lat = Number(selfRaw.map_lat)
    const lng = Number(selfRaw.map_lng)
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      currentUserMapLocation = {
        lat,
        lng,
        label: selfRaw.map_location_label ?? selfRaw.city ?? null,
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
            expertise_tags: (m.profile.expertise_tags ?? []).map((t) => t.tag),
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
      />
    </div>
  )
}
