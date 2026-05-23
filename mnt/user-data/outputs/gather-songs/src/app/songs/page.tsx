import { Suspense } from 'react'
import { createClient } from '@/lib/supabase/server'
import { SongGrid, SongGridSkeleton } from '@/components/songs/SongGrid'
import { SongFilters } from '@/components/songs/SongFilters'
import type { SongWithProfile } from '@/types/database'

interface PageProps {
  searchParams: Promise<Record<string, string>>
}

async function getSongs(params: Record<string, string>): Promise<SongWithProfile[]> {
  const supabase = await createClient()
  let query = supabase
    .from('songs')
    .select(`
      *,
      profiles:owner_id (id, username, display_name, avatar_url),
      song_tags (id, tag),
      song_files (id, file_type, is_primary)
    `)
    .eq('is_public', true)
    .order('created_at', { ascending: false })
    .limit(48)

  if (params.q) query = query.ilike('title', `%${params.q}%`)
  if (params.genre) query = query.eq('genre', params.genre)
  if (params.type) query = query.eq('song_type', params.type)
  if (params.readiness) query = query.eq('readiness', params.readiness)
  if (params.contract) query = query.eq('contract_type', params.contract)

  const { data } = await query
  return (data as SongWithProfile[]) ?? []
}

async function getUser() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  return user
}

export default async function SongsPage({ searchParams }: PageProps) {
  const params = await searchParams
  const [songs, user] = await Promise.all([getSongs(params), getUser()])

  return (
    <div className="container mx-auto px-4 py-8 max-w-7xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-white mb-2">גלה שירים</h1>
        <p className="text-white/50">מצא שירים ישראליים מיוצרים מקומיים</p>
      </div>

      <div className="flex gap-8 items-start">
        {/* Filters sidebar */}
        <aside className="w-64 flex-shrink-0 glass rounded-2xl p-4 sticky top-24">
          <Suspense fallback={null}>
            <SongFilters />
          </Suspense>
        </aside>

        {/* Grid */}
        <main className="flex-1 min-w-0">
          <div className="mb-4 text-sm text-white/40">{songs.length} שירים נמצאו</div>
          <Suspense fallback={<SongGridSkeleton />}>
            <SongGrid
              songs={songs}
              currentUserId={user?.id}
              emptyMessage="לא נמצאו שירים התואמים לחיפוש"
            />
          </Suspense>
        </main>
      </div>
    </div>
  )
}
