'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { useCallback } from 'react'
import { X } from 'lucide-react'
import { EXPERTISE_TAGS, LOOKING_FOR_TAGS } from '@/lib/constants'
import { cn } from '@/lib/utils'

export function PartnerFilters() {
  const router = useRouter()
  const searchParams = useSearchParams()

  const get = (key: string) => searchParams.get(key) ?? ''

  const update = useCallback(
    (key: string, value: string) => {
      const params = new URLSearchParams(searchParams.toString())
      if (value) params.set(key, value)
      else params.delete(key)
      router.push(`/net?${params.toString()}`, { scroll: false })
    },
    [router, searchParams]
  )

  const hasFilters = ['expertise', 'looking'].some((k) => searchParams.has(k))

  const Chip = ({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) => (
    <button
      onClick={onClick}
      className={cn(
        'px-3 py-1 rounded-full text-xs font-medium transition-all border w-full text-right',
        active
          ? 'bg-violet-400/20 border-violet-400/50 text-violet-300'
          : 'bg-white/5 border-white/10 text-white/50 hover:border-white/30 hover:text-white/80'
      )}
    >
      {label}
    </button>
  )

  return (
    <div className="space-y-4">
      <div>
        <p className="text-xs text-white/40 mb-2">מומחיות</p>
        <div className="flex flex-col gap-1.5">
          <Chip label="הכל" active={!get('expertise')} onClick={() => update('expertise', '')} />
          {EXPERTISE_TAGS.map((t) => (
            <Chip
              key={t}
              label={t}
              active={get('expertise') === t}
              onClick={() => update('expertise', get('expertise') === t ? '' : t)}
            />
          ))}
        </div>
      </div>

      {hasFilters && (
        <button
          onClick={() => router.push('/net')}
          className="flex items-center gap-1 text-xs text-red-400 hover:text-red-300 transition-colors"
        >
          <X className="w-3 h-3" />
          נקה סינון
        </button>
      )}
    </div>
  )
}
