'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { Shuffle, Clock } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/i18n/I18nProvider'
import { localePath } from '@/lib/seo'
import { withLiveMix } from '@/lib/songOrder'

/**
 * SongOrderToggle (v0.11.140 — MIX-1) — "mixed / newest first" next to the
 * result count on /songs. Shown only when the list has no search and no
 * filter (with them the order is always newest first). "Mixed" keeps this
 * visit's `?mix=` seed, so switching back returns to the same mix.
 */
export function SongOrderToggle({ order }: { order: 'mix' | 'new' }) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { t, locale } = useTranslation()

  const choose = (next: 'mix' | 'new') => {
    if (next === order) return
    const params = withLiveMix(searchParams)
    if (next === 'new') params.set('sort', 'new')
    else params.delete('sort')
    params.delete('page')
    const qs = params.toString()
    router.push(localePath(`/songs${qs ? `?${qs}` : ''}`, locale), { scroll: false })
  }

  const option = (value: 'mix' | 'new', label: string, Icon: typeof Shuffle) => (
    <button
      type="button"
      aria-pressed={order === value}
      onClick={() => choose(value)}
      className={cn(
        'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-all',
        order === value ? 'bg-cyan-400/20 text-cyan-200' : 'text-white/60 hover:text-white',
      )}
    >
      <Icon className="w-3.5 h-3.5" aria-hidden="true" />
      {label}
    </button>
  )

  return (
    <div role="group" aria-label={t('songs.order_label')} className="inline-flex items-center gap-0.5 p-0.5 rounded-xl border border-white/10 bg-white/5">
      {option('mix', t('songs.order_mix'), Shuffle)}
      {option('new', t('songs.order_new'), Clock)}
    </div>
  )
}
