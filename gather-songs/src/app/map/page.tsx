import dynamic from 'next/dynamic'
import { createClient } from '@/lib/supabase/server'
import type { MapCreator } from '@/types/database'

const CreatorMap = dynamic(
  () => import('@/components/map/CreatorMap').then((m) => m.CreatorMap),
  { ssr: false, loading: () => <div className="w-full rounded-2xl bg-white/5 animate-pulse" style={{ height: '70vh' }} /> }
)

export default async function MapPage() {
  const supabase = await createClient()
  const { data } = await supabase
    .from('profiles')
    .select('id, username, display_name, avatar_url, city, map_lat, map_lng, expertise_tags:profile_expertise_tags(tag)')
    .not('map_lat', 'is', null)

  const creators: MapCreator[] = (data ?? []).map((p) => ({
    ...p,
    map_lat: p.map_lat ?? 0,
    map_lng: p.map_lng ?? 0,
    map_location_label: null,
    bio: null,
    looking_for_tags: [],
    expertise_tags: (p.expertise_tags as { tag: string }[])?.map((t) => t.tag) ?? [],
  }))

  return (
    <div className="container mx-auto px-4 py-8 max-w-7xl">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-white">מפת יוצרים</h1>
        <p className="text-white/50 mt-1">גלה יוצרים ישראלים לפי מיקום</p>
      </div>
      <CreatorMap creators={creators} />
    </div>
  )
}
