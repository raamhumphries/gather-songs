'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { useCallback } from 'react'
import { X } from 'lucide-react'
import { GENRES, SONG_TYPE_LABELS, READINESS_LABELS, CONTRACT_LABELS } from '@/lib/constants'
import { cn } from '@/lib/utils'

export function SongFilters() {
  const router = useRouter()
  const searchParams = useSearchParams()

  const get = (key: string) => searchParams.get(key) ?? ''

  const update = useCallback(
    (key: string, value: string) => {
      const params = new URLSearchParams(searchParams.toString())
      if (value) params.set(key, value)
      else params.delete(key)
      params.delete('page')
      router.push(`/songs?${params.toString()}`, { scroll: false })
    },
    [router, searchParams]
  )

  const clear = () => router.push('/songs', { scroll: false })

  const hasFilters = ['genre', 'type', 'readiness', 'contract'].some((k) => searchParams.has(k))

  const Chip = ({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) => (
    <button
      onClick={onClick}
      className={cn(
        'px-3 py-1 rounded-full text-xs font-medium transition-all border',
        active
          ? 'bg-cyan-400/20 border-cyan-400/50 text-cyan-300'
          : 'bg-white/5 border-white/10 text-white/50 hover:border-white/30 hover:text-white/80'
      )}
    >
      {label}
    </button>
  )

  return (
    <div className="space-y-4">
      {/* Search */}
      <div className="relative">
        <input
          type="text"
          placeholder="חפש שיר, יוצר, תגית..."
          value={get('q')}
          onChange={(e) => update('q', e.target.value)}
          className="input-glass w-full pr-4 pl-10"
        />
      </div>

      {/* Genre */}
      <div>
        <p className="text-xs text-white/60 mb-2">ז'אנר</p>
        <div className="flex flex-wrap gap-2">
          <Chip label="הכל" active={!get('genre')} onClick={() => update('genre', '')} />
          {GENRES.map((g) => (
            <Chip key={g} label={g} active={get('genre') === g} onClick={() => update('genre', get('genre') === g ? '' : g)} />
          ))}
        </div>
      </div>

      {/* Type */}
      <div>
        <p className="text-xs text-white/60 mb-2">סוג שיר</p>
        <div className="flex flex-wrap gap-2">
          <Chip label="הכל" active={!get('type')} onClick={() => update('type', '')} />
          {Object.entries(SONG_TYPE_LABELS).map(([k, v]) => (
            <Chip key={k} label={v} active={get('type') === k} onClick={() => update('type', get('type') === k ? '' : k)} />
          ))}
        </div>
      </div>

      {/* Readiness */}
      <div>
        <p className="text-xs text-white/60 mb-2">שלב הפקה</p>
        <div className="flex flex-wrap gap-2">
          <Chip label="הכל" active={!get('readiness')} onClick={() => update('readiness', '')} />
          {Object.entries(READINESS_LABELS).map(([k, v]) => (
            <Chip key={k} label={v} active={get('readiness') === k} onClick={() => update('readiness', get('readiness') === k ? '' : k)} />
          ))}
        </div>
      </div>

      {/* Contract */}
      <div>
        <p className="text-xs text-white/60 mb-2">חוזה</p>
        <div className="flex flex-wrap gap-2">
          <Chip label="הכל" active={!get('contract')} onClick={() => update('contract', '')} />
          {Object.entries(CONTRACT_LABELS).map(([k, v]) => (
            <Chip key={k} label={v} active={get('contract') === k} onClick={() => update('contract', get('contract') === k ? '' : k)} />
          ))}
        </div>
      </div>

      {hasFilters && (
        <button onClick={clear} className="flex items-center gap-1 text-xs text-red-400 hover:text-red-300 transition-colors">
          <X className="w-3 h-3" />
          נקה סינון
        </button>
      )}
    </div>
  )
}
