import { createClient } from '@/lib/sb/server'
import { CreatorMap } from '@/c/map/CreatorMap'
import type { MapCreator } from '@/t/database'

// Type definition for the raw query result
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

export default async function MapPage() {
  const supabase = await createClient()

  // Get current user
  const { data: { user } } = await supabase.auth.getUser()

  // Fetch the public-map dataset and the current user's own profile in
  // parallel — they're independent queries.
  const [creatorsRes, selfRes] = await Promise.all([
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
  ]) as [
    { data: ProfileMapData[] | null },
    { data: SelfMapData | null },
  ]

  // NOTE: Postgres `numeric`/`decimal` columns (map_lat, map_lng) are
  // serialized by Supabase as STRINGS. Leaflet needs real numbers, so we
  // coerce here — otherwise markers land at NaN and nothing shows on the map.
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

  // Build the current user's own location object — same numeric coercion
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

  return (
    <div className="container mx-auto px-4 py-8 max-w-7xl">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-white">מפת יוצרים</h1>
        <p className="text-white/50 mt-1">גלה יוצרים ישראלים לפי מיקום, מומחיות והעדפות</p>
      </div>
      <CreatorMap
        creators={creators}
        currentUserId={user?.id || null}
        isAuthenticated={!!user}
        currentUserMapLocation={currentUserMapLocation}
      />
    </div>
  )
}
