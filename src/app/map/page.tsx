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

export default async function MapPage() {
  const supabase = await createClient()
  
  // Get current user
  const { data: { user } } = await supabase.auth.getUser()
  
  const { data } = await supabase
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
    .not('map_lat', 'is', null) as { data: ProfileMapData[] | null }

  // NOTE: Postgres `numeric`/`decimal` columns (map_lat, map_lng) are
  // serialized by Supabase as STRINGS. Leaflet needs real numbers, so we
  // coerce here — otherwise markers land at NaN and nothing shows on the map.
  const creators: MapCreator[] = ((data ?? []) as ProfileMapData[])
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
      />
    </div>
  )
}
