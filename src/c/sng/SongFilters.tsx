'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { useCallback } from 'react'
import { X } from 'lucide-react'
import { GENRES, SONG_TYPE_LABELS, READINESS_LABELS, CONTRACT_LABELS } from '@/lib/constants'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/i18n/I18nProvider'

/**
 * SongFilters — search + facet chips for the /songs index.
 *
 * v0.11.56: section labels, "all" chip, search placeholder, and clear
 * button routed through the i18n dictionary. The domain enums themselves
 * (GENRES, SONG_TYPE_LABELS, READINESS_LABELS, CONTRACT_LABELS) still come
 * from src/lib/constants — they're stored on song rows in Hebrew and act
 * as the canonical labels at the data layer; localizing them is a future
 * stage that needs constants→key migration + a backfill pass.
 */
export function SongFilters() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { t } = useTranslation()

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
          placeholder={t('songs.search_placeholder')}
          value={get('q')}
          onChange={(e) => update('q', e.target.value)}
          className="input-glass w-full pr-4 pl-10"
          aria-label={t('common.search')}
        />
      </div>

      {/* Genre */}
      <div>
        <p className="text-xs text-white/60 mb-2">{t('songs.filter_genre')}</p>
        <div className="flex flex-wrap gap-2">
          <Chip label={t('common.all')} active={!get('genre')} onClick={() => update('genre', '')} />
          {GENRES.map((g) => (
            <Chip key={g} label={g} active={get('genre') === g} onClick={() => update('genre', get('genre') === g ? '' : g)} />
          ))}
        </div>
      </div>

      {/* Type */}
      <div>
        <p className="text-xs text-white/60 mb-2">{t('songs.filter_type')}</p>
        <div className="flex flex-wrap gap-2">
          <Chip label={t('common.all')} active={!get('type')} onClick={() => update('type', '')} />
          {Object.entries(SONG_TYPE_LABELS).map(([k, v]) => (
            <Chip key={k} label={v} active={get('type') === k} onClick={() => update('type', get('type') === k ? '' : k)} />
          ))}
        </div>
      </div>

      {/* Readiness */}
      <div>
        <p className="text-xs text-white/60 mb-2">{t('songs.filter_readiness')}</p>
        <div className="flex flex-wrap gap-2">
          <Chip label={t('common.all')} active={!get('readiness')} onClick={() => update('readiness', '')} />
          {Object.entries(READINESS_LABELS).map(([k, v]) => (
            <Chip key={k} label={v} active={get('readiness') === k} onClick={() => update('readiness', get('readiness') === k ? '' : k)} />
          ))}
        </div>
      </div>

      {/* Contract */}
      <div>
        <p className="text-xs text-white/60 mb-2">{t('songs.filter_contract')}</p>
        <div className="flex flex-wrap gap-2">
          <Chip label={t('common.all')} active={!get('contract')} onClick={() => update('contract', '')} />
          {Object.entries(CONTRACT_LABELS).map(([k, v]) => (
            <Chip key={k} label={v} active={get('contract') === k} onClick={() => update('contract', get('contract') === k ? '' : k)} />
          ))}
        </div>
      </div>

      {hasFilters && (
        <button onClick={clear} className="flex items-center gap-1 text-xs text-red-400 hover:text-red-300 transition-colors">
          <X className="w-3 h-3" />
          {t('common.clear_filters')}
        </button>
      )}
    </div>
  )
}
