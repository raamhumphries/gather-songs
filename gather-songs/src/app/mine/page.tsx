import { redirect } from 'next/navigation'
import Link from 'next/link'
import { Plus } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { SongGrid } from '@/components/songs/SongGrid'
import type { SongWithProfile } from '@/types/database'

export default async function MySongsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/?auth=login')

  const { data } = await supabase
    .from('songs')
    .select(`*, profiles:owner_id (id, username, display_name, avatar_url), song_tags (id, tag), song_files (id, file_type, is_primary)`)
    .eq('owner_id', user.id)
    .order('created_at', { ascending: false })

  const songs = (data as SongWithProfile[]) ?? []

  return (
    <div className="container mx-auto px-4 py-8 max-w-7xl">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-white">השירים שלי</h1>
          <p className="text-white/50 mt-1">{songs.length} שירים</p>
        </div>
        <Link href="/songs/new" className="btn-cyan flex items-center gap-2">
          <Plus className="w-4 h-4" />
          שיר חדש
        </Link>
      </div>

      <SongGrid songs={songs} currentUserId={user.id} emptyMessage="עדיין לא העלית שירים — התחל עכשיו!" />
    </div>
  )
}
