'use client'

import Link from 'next/link'
import { SongCard } from './SongCard'
import { useTranslation } from '@/i18n/I18nProvider'
import type { SongWithProfile } from '@/t/database'

interface SongGridProps {
  songs: SongWithProfile[]
  currentUserId?: string
  savedIds?: string[]
  /** Optional override for the empty-grid message. If omitted, falls back
   *  to a localized default. Callers that already pass a localized
   *  string (e.g. server components going through getServerT) continue
   *  to work unchanged. */
  emptyMessage?: string
  /** v0.11.148 — an optional next step under the empty message ("people I follow" → find partners). */
  emptyAction?: { href: string; label: string }
}

export function SongGrid({ songs, currentUserId, savedIds = [], emptyMessage, emptyAction }: SongGridProps) {
  const { t } = useTranslation()
  const message = emptyMessage ?? t('songs.empty_no_songs_yet')

  if (songs.length === 0) {
    return (
      <div className="col-span-full py-20 text-center">
        <p className="text-4xl mb-4" aria-hidden="true">🎵</p>
        <p className="text-white/60 max-w-md mx-auto">{message}</p>
        {emptyAction && (
          <Link href={emptyAction.href} className="btn-cyan inline-flex mt-5">
            {emptyAction.label}
          </Link>
        )}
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
