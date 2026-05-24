import { notFound } from 'next/navigation'
import Image from 'next/image'
import Link from 'next/link'
import { MapPin, Music2, Edit } from 'lucide-react'
import { createClient } from '@/lib/sb/server'
import { SongGrid } from '@/c/sng/SongGrid'
import type { SongWithProfile } from '@/t/database'

interface PageProps {
  params: Promise<{ username: string }>
}

// Type definition for the profile query result
type ProfileViewData = {
  id: string
  username: string
  display_name: string | null
  avatar_url: string | null
  bio: string | null
  city: string | null
  profile_expertise_tags: { tag: string }[]
  profile_looking_for_tags: { tag: string }[]
}

export default async function ProfilePage({ params }: PageProps) {
  const { username } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const { data: profile } = await supabase
    .from('profiles')
    .select(`*, profile_expertise_tags (tag), profile_looking_for_tags (tag)`)
    .eq('username', username)
    .single() as { data: ProfileViewData | null }

  if (!profile) notFound()

  const { data: songs } = await supabase
    .from('songs')
    .select(`*, profiles:owner_id (id, username, display_name, avatar_url), song_tags (id, tag), song_files (id, file_type, is_primary)`)
    .eq('owner_id', profile.id)
    .eq('is_public', true)
    .order('created_at', { ascending: false })

  const isOwnProfile = user?.id === profile.id
  const expertiseTags: string[] = profile.profile_expertise_tags?.map((t: { tag: string }) => t.tag) ?? []
  const lookingForTags: string[] = profile.profile_looking_for_tags?.map((t: { tag: string }) => t.tag) ?? []

  return (
    <div className="container mx-auto px-4 py-8 max-w-5xl">
      {/* Profile header */}
      <div className="glass rounded-2xl p-6 mb-8">
        <div className="flex items-start gap-6">
          {/* Avatar */}
          {profile.avatar_url ? (
            <Image 
              src={profile.avatar_url!} 
              alt={profile.display_name ?? profile.username} 
              width={80} 
              height={80} 
              className="rounded-2xl object-cover" 
            />
          ) : (
            <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-cyan-400 to-violet-500 flex items-center justify-center text-2xl font-bold text-white flex-shrink-0">
              {(profile.display_name || profile.username)?.[0]?.toUpperCase()}
            </div>
          )}

          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h1 className="text-2xl font-bold text-white">{profile.display_name || profile.username}</h1>
                <p className="text-white/40 text-sm">@{profile.username}</p>
              </div>
              {isOwnProfile && (
                <Link href={`/pro/${profile.username}/edit`} className="btn-ghost flex items-center gap-2 text-sm">
                  <Edit className="w-4 h-4" />
                  עריכה
                </Link>
              )}
            </div>

            {profile.city && (
              <div className="flex items-center gap-1 text-white/50 text-sm mt-2">
                <MapPin className="w-3 h-3" />
                {profile.city}
              </div>
            )}

            {profile.bio && <p className="text-white/60 text-sm mt-3 leading-relaxed">{profile.bio}</p>}

            {/* Tags */}
            <div className="mt-4 space-y-2">
              {expertiseTags.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {expertiseTags.map((t) => (
                    <span key={t} className="badge bg-cyan-400/10 text-cyan-300 border-cyan-400/20">{t}</span>
                  ))}
                </div>
              )}
              {lookingForTags.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  <span className="text-xs text-white/30">מחפש:</span>
                  {lookingForTags.map((t) => (
                    <span key={t} className="badge bg-violet-400/10 text-violet-300 border-violet-400/20">{t}</span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Songs */}
      <div>
        <h2 className="text-xl font-semibold text-white mb-4 flex items-center gap-2">
          <Music2 className="w-5 h-5 text-cyan-400" />
          שירים ({songs?.length ?? 0})
        </h2>
        <SongGrid
          songs={(songs as SongWithProfile[]) ?? []}
          currentUserId={user?.id}
          emptyMessage="אין שירים ציבוריים עדיין"
        />
      </div>
    </div>
  )
}
