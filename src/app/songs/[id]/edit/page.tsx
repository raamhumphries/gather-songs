import { redirect, notFound } from 'next/navigation'
import { createClient } from '@/lib/sb/server'
import { EditSongForm } from '@/c/sng/EditSongForm'
import type { Song } from '@/t/database'

interface PageProps {
  params: Promise<{ id: string }>
}

type SongEditData = Song & {
  song_tags: { tag: string }[]
}

export default async function EditSongPage({ params }: PageProps) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/?auth=login')

  const { data: song } = await supabase
    .from('songs')
    .select('*, song_tags(tag)')
    .eq('id', id)
    .single() as { data: SongEditData | null }

  if (!song) notFound()
  if (song.owner_id !== user.id) redirect('/mine')

  return (
    <div className="container mx-auto px-4 py-8 max-w-2xl">
      <h1 className="text-3xl font-bold text-white mb-8">עריכת שיר</h1>
      <EditSongForm song={song} tags={song.song_tags?.map((t: { tag: string }) => t.tag) ?? []} />
    </div>
  )
}
