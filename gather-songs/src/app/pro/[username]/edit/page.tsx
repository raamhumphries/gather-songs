import { redirect, notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { ProfileEditForm } from '@/components/pro/ProfileEditForm'

interface PageProps {
  params: Promise<{ username: string }>
}

export default async function ProfileEditPage({ params }: PageProps) {
  const { username } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/?auth=login')

  const { data: profile } = await supabase
    .from('profiles')
    .select(`*, profile_expertise_tags (tag), profile_looking_for_tags (tag)`)
    .eq('username', username)
    .single()

  if (!profile) notFound()
  if (profile.id !== user.id) redirect(`/pro/${username}`)

  return (
    <div className="container mx-auto px-4 py-8 max-w-2xl">
      <h1 className="text-3xl font-bold text-white mb-8">עריכת פרופיל</h1>
      <ProfileEditForm
        profile={profile}
        expertiseTags={profile.profile_expertise_tags?.map((t: { tag: string }) => t.tag) ?? []}
        lookingForTags={profile.profile_looking_for_tags?.map((t: { tag: string }) => t.tag) ?? []}
      />
    </div>
  )
}
