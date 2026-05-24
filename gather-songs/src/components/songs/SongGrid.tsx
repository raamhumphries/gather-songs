import { SongCard } from './SongCard'
import type { SongWithProfile } from '@/types/database'

interface SongGridProps {
  songs: SongWithProfile[]
  currentUserId?: string
  savedIds?: string[]
  emptyMessage?: string
}

export function SongGrid({ songs, currentUserId, savedIds = [], emptyMessage = 'לא נמצאו שירים' }: SongGridProps) {
  if (songs.length === 0) {
    return (
      <div className="col-span-full py-20 text-center">
        <p className="text-4xl mb-4">🎵</p>
        <p className="text-white/40">{emptyMessage}</p>
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
      {songs.map((song) => (
        <SongCard
          key={song.id}
          song={song}
          currentUserId={currentUserId}
          isSaved={savedIds.includes(song.id)}
        />
      ))}
    </div>
  )
}

export function SongGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="glass rounded-2xl overflow-hidden">
          <div className="skeleton aspect-[4/3]" />
          <div className="p-4 space-y-3">
            <div className="skeleton h-4 w-3/4 rounded" />
            <div className="skeleton h-3 w-1/2 rounded" />
            <div className="flex gap-2">
              <div className="skeleton h-5 w-16 rounded-full" />
              <div className="skeleton h-5 w-16 rounded-full" />
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}
