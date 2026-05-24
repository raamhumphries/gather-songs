'use client'

import { useState } from 'react'
import { SlidersHorizontal, X } from 'lucide-react'
import { SongGrid } from './SongGrid'
import type { SongWithProfile } from '@/types/database'

interface SongsPageClientProps {
  songs: SongWithProfile[]
  currentUserId?: string
  filtersComponent: React.ReactNode
}

export function SongsPageClient({ songs, currentUserId, filtersComponent }: SongsPageClientProps) {
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false)

  return (
    <>
      {/* Mobile filter toggle */}
      <div className="lg:hidden mb-4 flex items-center justify-between">
        <p className="text-sm text-white/40">{songs.length} שירים</p>
        <button
          onClick={() => setMobileFiltersOpen(true)}
          className="btn-ghost flex items-center gap-2 text-sm"
        >
          <SlidersHorizontal className="w-4 h-4" />
          סינון
        </button>
      </div>

      {/* Mobile filters drawer */}
      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setMobileFiltersOpen(false)}
          />
          <div
            className="absolute bottom-0 right-0 left-0 rounded-t-3xl p-6 max-h-[85vh] overflow-y-auto"
            style={{ background: 'rgba(12,12,20,0.98)', border: '1px solid rgba(255,255,255,0.08)' }}
          >
            <div className="flex items-center justify-between mb-6">
              <h2 className="font-semibold text-white">סינון</h2>
              <button onClick={() => setMobileFiltersOpen(false)} className="btn-ghost p-2">
                <X className="w-5 h-5" />
              </button>
            </div>
            {filtersComponent}
            <button
              onClick={() => setMobileFiltersOpen(false)}
              className="btn-cyan w-full mt-6"
            >
              הצג תוצאות ({songs.length})
            </button>
          </div>
        </div>
      )}

      {/* Desktop layout */}
      <div className="flex gap-8 items-start">
        {/* Sidebar - desktop only */}
        <aside className="hidden lg:block w-64 flex-shrink-0 glass rounded-2xl p-4 sticky top-24">
          {filtersComponent}
        </aside>

        {/* Grid */}
        <main className="flex-1 min-w-0">
          <div className="hidden lg:block mb-4 text-sm text-white/40">
            {songs.length} שירים נמצאו
          </div>
          <SongGrid
            songs={songs}
            currentUserId={currentUserId}
            emptyMessage="לא נמצאו שירים התואמים לחיפוש"
          />
        </main>
      </div>
    </>
  )
}
