import { notFound } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'
import { ArrowRight, Edit, Music2, Calendar, Tag } from 'lucide-react'
import { createClient } from '@/lib/sb/server'
import { SongPlayer } from '@/c/sng/SongPlayer'
import { SongSuggestions } from '@/c/sng/SongSuggestions'
import { StarRating } from '@/c/ui/StarRating'
import { SONG_TYPE_LABELS, READINESS_COLORS, READINESS_LABELS, CONTRACT_LABELS, CONTRACT_COLORS } from '@/lib/constants'
import { formatRelativeDate } from '@/lib/utils'
import type { SongWithDetails } from '@/t/database'

interface PageProps {
  params: Promise<{ id: string }>
}

async function getSong(id: string): Promise<SongWithDetails | null> {
  console.log('🔍 [getSong] Fetching song with ID:', id)
  
  const supabase = await createClient()
  
  // First, try simple query without joins
  const { data, error } = await supabase
    .from('songs')
    .select('*')
    .eq('id', id)
    .maybeSingle()
  
  if (error) {
    console.error('🔍 [getSong] Error fetching song:', error)
    return null
  }
  
  if (!data) {
    console.warn('🔍 [getSong] No data returned for song ID:', id)
    return null
  }
  
  console.log('🔍 [getSong] Song data retrieved successfully')
  
  // Type assertion to access properties
  const songData = data as any
  
  // Now fetch the related data separately
  const { data: profile } = await supabase
    .from('profiles')
    .select('id, username, display_name, avatar_url, bio')
    .eq('id', songData.owner_id)
    .single()
  
  const { data: tags } = await supabase
    .from('song_tags')
    .select('id, tag')
    .eq('song_id', id)
  
  const { data: files } = await supabase
    .from('song_files')
    .select('id, file_type, file_path, is_primary')
    .eq('song_id', id)
  
  const { data: ratings } = await supabase
    .from('song_ratings')
    .select('rating, user_id')
    .eq('song_id', id)
  
  // Combine manually
  const songWithDetails = {
    ...songData,
    profiles: profile,
    song_tags: tags || [],
    song_files: files || [],
    song_ratings: ratings || []
  }
  
  return songWithDetails as SongWithDetails | null
}

async function getPrimaryFileUrl(storagePath: string) {
  const supabase = await createClient()
  const { data, error } = await supabase.storage
    .from('song-files')
    .createSignedUrl(storagePath, 3600) // Valid for 1 hour
  
  if (error) {
    console.error('Error creating signed URL:', error)
    return null
  }
  
  return data?.signedUrl ?? null
}

export default async function SongDetailPage({ params }: PageProps) {
  const { id } = await params
  console.log('🎵 [SongDetailPage] Loading song with ID:', id)
  
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const song = await getSong(id)
  console.log('🎵 [SongDetailPage] Song data:', song ? 'Found' : 'NOT FOUND')
  
  if (!song) {
    console.error('🎵 [SongDetailPage] Song not found, returning 404')
    notFound()
  }

  if (!song.is_public && song.owner_id !== user?.id) {
    console.log('🎵 [SongDetailPage] Song is private and user is not owner, returning 404')
    notFound()
  }

  const primaryFile = song.song_files?.find((f) => f.is_primary)
  const audioUrl = primaryFile ? await getPrimaryFileUrl(primaryFile.file_path) : null

  const isOwner = user?.id === song.owner_id
  const profile = song.profiles as { username: string; display_name: string; avatar_url?: string; bio?: string }

  const readinessColor = READINESS_COLORS[song.readiness as keyof typeof READINESS_COLORS] ?? 'bg-gray-500/20 text-gray-300'
  const contractColor = CONTRACT_COLORS[song.contract_type as keyof typeof CONTRACT_COLORS] ?? 'bg-gray-500/20 text-gray-300'

  return (
    <div className="container mx-auto px-4 py-8 max-w-5xl">
      {/* Back */}
      <Link href="/songs" className="inline-flex items-center gap-2 text-white/50 hover:text-white mb-6 transition-colors text-sm">
        <ArrowRight className="w-4 h-4" />
        חזור לשירים
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left: cover + player */}
        <div className="lg:col-span-2 space-y-6">
          {/* Cover */}
          {song.cover_url ? (
            <div className="relative aspect-[16/9] rounded-2xl overflow-hidden">
              <Image src={song.cover_url} alt={song.title} fill className="object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
            </div>
          ) : (
            <div className="aspect-[16/9] rounded-2xl bg-gradient-to-br from-cyan-500/10 to-violet-500/10 border border-white/5 flex items-center justify-center">
              <Music2 className="w-16 h-16 text-white/20" />
            </div>
          )}

          {/* Player */}
          <SongPlayer
            audioUrl={audioUrl}
            youtubeUrl={song.youtube_url}
            spotifyUrl={song.spotify_url}
            title={song.title}
          />

          {/* Description */}
          {song.description && (
            <div className="glass rounded-2xl p-5">
              <h3 className="font-semibold text-white mb-2">על השיר</h3>
              <p className="text-white/60 leading-relaxed">{song.description}</p>
            </div>
          )}

          {/* Suggestions */}
          <div className="glass rounded-2xl p-5">
            <SongSuggestions songId={song.id} currentUserId={user?.id} />
          </div>
        </div>

        {/* Right: info */}
        <div className="space-y-4">
          {/* Title + edit */}
          <div className="glass rounded-2xl p-5 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <h1 className="text-xl font-bold text-white leading-tight">{song.title}</h1>
              {isOwner && (
                <Link href={`/songs/${song.id}/edit`} className="btn-ghost p-2 flex-shrink-0">
                  <Edit className="w-4 h-4" />
                </Link>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <span className={`badge ${readinessColor}`}>{READINESS_LABELS[song.readiness as keyof typeof READINESS_LABELS]}</span>
              <span className={`badge ${contractColor}`}>{CONTRACT_LABELS[song.contract_type as keyof typeof CONTRACT_LABELS]}</span>
              {song.genre && <span className="badge">{song.genre}</span>}
              <span className="badge">{SONG_TYPE_LABELS[song.song_type as keyof typeof SONG_TYPE_LABELS]}</span>
            </div>

            {/* Rating */}
            <div className="flex items-center gap-2">
              <StarRating value={song.average_rating ?? 0} readonly size="sm" />
              <span className="text-white/40 text-xs">({song.rating_count ?? 0})</span>
            </div>

            <div className="flex items-center gap-1 text-xs text-white/30">
              <Calendar className="w-3 h-3" />
              {formatRelativeDate(song.created_at)}
            </div>
          </div>

          {/* Creator */}
          <div className="glass rounded-2xl p-5">
            <h3 className="text-sm text-white/50 mb-3">יוצר</h3>
            <Link href={`/pro/${profile.username}`} className="flex items-center gap-3 hover:opacity-80 transition-opacity">
              {profile.avatar_url ? (
                <Image src={profile.avatar_url} alt={profile.display_name} width={40} height={40} className="rounded-full object-cover" />
              ) : (
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-cyan-400 to-violet-500 flex items-center justify-center text-sm font-bold text-white">
                  {(profile.display_name || profile.username)?.[0]?.toUpperCase()}
                </div>
              )}
              <div>
                <p className="font-medium text-white text-sm">{profile.display_name || profile.username}</p>
                <p className="text-white/40 text-xs">@{profile.username}</p>
              </div>
            </Link>
            {profile.bio && <p className="text-white/50 text-xs mt-3 leading-relaxed">{profile.bio}</p>}
          </div>

          {/* Tags */}
          {song.song_tags && song.song_tags.length > 0 && (
            <div className="glass rounded-2xl p-4">
              <div className="flex items-center gap-1 text-xs text-white/40 mb-2">
                <Tag className="w-3 h-3" />
                תגיות
              </div>
              <div className="flex flex-wrap gap-2">
                {song.song_tags.map((t) => (
                  <span key={t.id} className="badge text-xs">{t.tag}</span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
