'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Megaphone, X } from 'lucide-react'
import {
  GENRES, SONG_TYPE_LABELS, READINESS_LABELS, CONTRACT_LABELS,
  localizeGenre, localizeSongType, localizeReadiness, localizeContractLabel,
} from '@/lib/constants'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/i18n/I18nProvider'
import { localePath } from '@/lib/seo'
import type { SongType, ReadinessType, ContractType } from '@/t/database'

/**
 * SongFilters — search + facet chips for the /songs index.
 *
 * v0.11.58: filter chip LABELS now render via `localize*()` helpers so
 * they flip per locale; the underlying value stored in the URL query
 * string stays the canonical Hebrew (for genres) or enum code (for
 * type/readiness/contract), matching what's persisted on each row.
 *
 * v0.11.75: `router.push` targets carry the locale prefix so the soft
 * navigation stays in the user's chosen language.
 *
 * v0.11.118 (#7): `openCallSupported` (m025 has run) adds "only songs
 * with an open call" (`?call=1`).
 *
 * The search box is debounced: typing updates local state at once and
 * the URL (`?q=`) only after SEARCH_DEBOUNCE_MS without typing, via
 * `router.replace` so each keystroke is neither a server round-trip nor
 * a history entry. Enter commits immediately; a chip click while a
 * search is pending carries the typed text along with it.
 */
export const SONGS_SEARCH_DEBOUNCE_MS = 300

export function SongFilters({ openCallSupported = false }: { openCallSupported?: boolean }) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { t, locale } = useTranslation()

  const get = (key: string) => searchParams.get(key) ?? ''

  const urlQ = get('q')
  const [q, setQ] = useState(urlQ)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  // Latest values for the deferred commit, so a timer started before a
  // chip click or re-render never pushes stale params.
  const latest = useRef({ searchParams, locale, router })
  useEffect(() => { latest.current = { searchParams, locale, router } })

  const cancelPending = () => {
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = null
  }

  const commitQuery = useCallback((value: string) => {
    cancelPending()
    const { searchParams: sp, locale: loc, router: r } = latest.current
    // Keep the text as typed (a trailing space mid-phrase must survive
    // the URL round-trip back into the box); whitespace-only = no search.
    const term = value.trim() ? value : ''
    if (term === (sp.get('q') ?? '')) return
    const params = new URLSearchParams(sp.toString())
    if (term) params.set('q', term)
    else params.delete('q')
    params.delete('page')
    r.replace(localePath(`/songs?${params.toString()}`, loc), { scroll: false })
  }, [])

  // Follow URL changes made elsewhere (clear button, back/forward) —
  // but never overwrite what the user is in the middle of typing.
  useEffect(() => {
    if (!timerRef.current) setQ(urlQ)
  }, [urlQ])

  useEffect(() => cancelPending, [])

  const onQueryChange = (value: string) => {
    setQ(value)
    cancelPending()
    timerRef.current = setTimeout(() => commitQuery(value), SONGS_SEARCH_DEBOUNCE_MS)
  }

  const update = useCallback(
    (key: string, value: string) => {
      const params = new URLSearchParams(searchParams.toString())
      if (value) params.set(key, value)
      else params.delete(key)
      if (timerRef.current) {
        // Fold the pending search into this navigation.
        cancelPending()
        if (q.trim()) params.set('q', q)
        else params.delete('q')
      }
      params.delete('page')
      router.push(localePath(`/songs?${params.toString()}`, locale), { scroll: false })
    },
    [router, searchParams, locale, q]
  )

  const clear = () => {
    cancelPending()
    setQ('')
    router.push(localePath('/songs', locale), { scroll: false })
  }

  const hasFilters = ['genre', 'type', 'readiness', 'contract', 'call'].some((k) => searchParams.has(k))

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
          value={q}
          onChange={(e) => onQueryChange(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') commitQuery(q) }}
          className="input-glass w-full pr-4 pl-10"
          aria-label={t('common.search')}
        />
      </div>

      {openCallSupported && (
        <button
          type="button"
          aria-pressed={get('call') === '1'}
          onClick={() => update('call', get('call') === '1' ? '' : '1')}
          className={cn(
            'w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium border transition-all text-start',
            get('call') === '1'
              ? 'bg-amber-300/15 border-amber-300/50 text-amber-100'
              : 'bg-white/5 border-white/10 text-white/60 hover:border-white/30 hover:text-white/85'
          )}
        >
          <Megaphone className="w-3.5 h-3.5 flex-none" aria-hidden="true" />
          {t('songs.filter_open_call')}
        </button>
      )}

      {/* Genre */}
      <div>
        <p className="text-xs text-white/60 mb-2">{t('songs.filter_genre')}</p>
        <div className="flex flex-wrap gap-2">
          <Chip label={t('common.all')} active={!get('genre')} onClick={() => update('genre', '')} />
          {GENRES.map((g) => (
            <Chip key={g} label={localizeGenre(g, locale)} active={get('genre') === g} onClick={() => update('genre', get('genre') === g ? '' : g)} />
          ))}
        </div>
      </div>

      {/* Type */}
      <div>
        <p className="text-xs text-white/60 mb-2">{t('songs.filter_type')}</p>
        <div className="flex flex-wrap gap-2">
          <Chip label={t('common.all')} active={!get('type')} onClick={() => update('type', '')} />
          {(Object.keys(SONG_TYPE_LABELS) as SongType[]).map((k) => (
            <Chip key={k} label={localizeSongType(k, locale)} active={get('type') === k} onClick={() => update('type', get('type') === k ? '' : k)} />
          ))}
        </div>
      </div>

      {/* Readiness */}
      <div>
        <p className="text-xs text-white/60 mb-2">{t('songs.filter_readiness')}</p>
        <div className="flex flex-wrap gap-2">
          <Chip label={t('common.all')} active={!get('readiness')} onClick={() => update('readiness', '')} />
          {(Object.keys(READINESS_LABELS) as ReadinessType[]).map((k) => (
            <Chip key={k} label={localizeReadiness(k, locale)} active={get('readiness') === k} onClick={() => update('readiness', get('readiness') === k ? '' : k)} />
          ))}
        </div>
      </div>

      {/* Contract */}
      <div>
        <p className="text-xs text-white/60 mb-2">{t('songs.filter_contract')}</p>
        <div className="flex flex-wrap gap-2">
          <Chip label={t('common.all')} active={!get('contract')} onClick={() => update('contract', '')} />
          {(Object.keys(CONTRACT_LABELS) as ContractType[]).map((k) => (
            <Chip key={k} label={localizeContractLabel(k, locale)} active={get('contract') === k} onClick={() => update('contract', get('contract') === k ? '' : k)} />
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
