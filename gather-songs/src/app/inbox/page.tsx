import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { MessagesClient } from '@/components/messages/MessagesClient'

export default async function MessagesPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/?auth=login')

  const { data: conversations } = await supabase
    .from('messages')
    .select(`
      *,
      sender:sender_id (id, username, display_name, avatar_url),
      recipient:recipient_id (id, username, display_name, avatar_url)
    `)
    .or(`sender_id.eq.${user.id},recipient_id.eq.${user.id}`)
    .order('created_at', { ascending: false })

  return (
    <div className="container mx-auto px-4 py-8 max-w-5xl">
      <h1 className="text-3xl font-bold text-white mb-8">הודעות</h1>
      <MessagesClient messages={conversations ?? []} currentUserId={user.id} />
    </div>
  )
}
