import { redirect } from 'next/navigation'
import { Upload } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { UploadSongForm } from '@/components/songs/UploadSongForm'

export default async function UploadSongPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/?auth=login')

  return (
    <div className="container mx-auto px-4 py-8 max-w-2xl">
      <div className="mb-8 text-center">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-cyan-400/10 border border-cyan-400/20 mb-4">
          <Upload className="w-7 h-7 text-cyan-400" />
        </div>
        <h1 className="text-3xl font-bold text-white">העלה שיר</h1>
        <p className="text-white/50 mt-2">שתף את היצירה שלך עם הקהילה</p>
      </div>
      <UploadSongForm userId={user.id} />
    </div>
  )
}
