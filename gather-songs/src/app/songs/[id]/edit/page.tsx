import { redirect, notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { EditSongForm } from '@/components/songs/EditSongForm'

interface PageProps {
  params: Promise<{ id: string }>
}

export default async function EditSongPage({ params }: PageProps) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/?auth=login')

  const { data: song } = await supabase.from('songs').select('*, song_tags(tag)').eq('id', id).single()

  if (!song) notFound()
  if (song.owner_id !== user.id) redirect('/mine')

  return (
    <div className="container mx-auto px-4 py-8 max-w-2xl">
      <h1 className="text-3xl font-bold text-white mb-8">עריכת שיר</h1>
      <EditSongForm song={song} tags={song.song_tags?.map((t: { tag: string }) => t.tag) ?? []} />
    </div>
  )
}
