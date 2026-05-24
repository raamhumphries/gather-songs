import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { SongGrid } from '@/components/songs/SongGrid'
import type { SongWithProfile } from '@/types/database'

export default async function SavedPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/?auth=login')

  const { data } = await supabase
    .from('song_saves')
    .select(`songs (*, profiles:owner_id (id, username, display_name, avatar_url), song_tags (id, tag), song_files (id, file_type, is_primary))`)
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })

  const songs = (data?.map((d) => d.songs).filter(Boolean) as unknown as SongWithProfile[]) ?? []

  return (
    <div className="container mx-auto px-4 py-8 max-w-7xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-white">שירים שמורים</h1>
        <p className="text-white/50 mt-1">{songs.length} שירים</p>
      </div>
      <SongGrid songs={songs} currentUserId={user.id} savedIds={songs.map((s) => s.id)} emptyMessage="עדיין לא שמרת שירים — לחץ על הלב בכרטיס שיר" />
    </div>
  )
}
