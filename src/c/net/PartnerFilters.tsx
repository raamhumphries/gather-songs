'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { useCallback, useId } from 'react'
import { X } from 'lucide-react'
import { EXPERTISE_TAGS, localizeRole } from '@/lib/constants'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/i18n/I18nProvider'
import { localePath } from '@/lib/seo'
import { detailParamKeys } from '@/lib/detailFilters'
import { DetailFilterPanel } from './DetailFilterPanel'

/** v0.11.116 — `openSupported`: m024 has run, so "only people open to
 *  collaborate" can filter. v0.11.127 — `detailsSupported`: m028 has run,
 *  so a chosen role opens its services and professional details. */
export function PartnerFilters({ openSupported = false, detailsSupported = false }: { openSupported?: boolean; detailsSupported?: boolean }) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { t, locale } = useTranslation()
  const detailsId = useId()

  const get = (key: string) => searchParams.get(key) ?? ''

  const update = useCallback(
    (key: string, value: string) => {
      const params = new URLSearchParams(searchParams.toString())
      if (value) params.set(key, value)
      else params.delete(key)
      // v0.11.127 — the details belong to the role: a new role clears them.
      if (key === 'expertise') for (const k of detailParamKeys(params)) params.delete(k)
      // v0.11.75 — router.push targets must carry the locale prefix
      // when the user is on /en/... so the soft-nav stays in English.
      router.push(localePath(`/net?${params.toString()}`, locale), { scroll: false })
    },
    [router, searchParams, locale]
  )

  const hasFilters = ['expertise', 'looking', 'open'].some((k) => searchParams.has(k)) || detailParamKeys(searchParams).length > 0


  return (
    <div className="space-y-4">
      {openSupported && (
        <button
          type="button"
          aria-pressed={get('open') === '1'}
          onClick={() => update('open', get('open') === '1' ? '' : '1')}
          className={cn(
            'w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium border transition-all text-start',
            get('open') === '1'
              ? 'bg-lime-400/15 border-lime-400/50 text-lime-200'
              : 'bg-white/5 border-white/10 text-white/60 hover:border-white/30 hover:text-white/85'
          )}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-lime-300 flex-none" aria-hidden="true" />
          {t('net.only_open')}
        </button>
      )}

      {detailsSupported && (
        <section aria-labelledby={detailsId} className="rounded-xl border border-white/10 bg-white/[0.03] p-3 space-y-2">
          <h2 id={detailsId} className="text-xs font-semibold text-white/85">
            {get('expertise') ? t('net.details_for').replace('{role}', localizeRole(get('expertise'), locale)) : t('net.details_heading')}
          </h2>
          <DetailFilterPanel params={Object.fromEntries(searchParams.entries())} update={update} />
        </section>
      )}

      <div>
        <p className="text-xs text-white/60 mb-2">{t('net.expertise')}</p>
        <div className="flex flex-col gap-1.5">
          <Chip label={t('common.all')} active={!get('expertise')} onClick={() => update('expertise', '')} />
          {EXPERTISE_TAGS.map((tag) => (
            <Chip
              key={tag}
              label={localizeRole(tag, locale)}
              active={get('expertise') === tag}
              onClick={() => update('expertise', get('expertise') === tag ? '' : tag)}
            />
          ))}
        </div>
      </div>

      {hasFilters && (
        <button
          onClick={() => router.push(localePath('/net', locale))}
          className="flex items-center gap-1 text-xs text-red-400 hover:text-red-300 transition-colors"
        >
          <X className="w-3 h-3" />
          {t('common.clear_filters')}
        </button>
      )}
    </div>
  )
}

/** A filter chip. Declared once at module level (v0.11.138): defined
 *  inside the component it was a new component type on every render,
 *  so React rebuilt every chip on each change and keyboard focus was lost. */
function Chip({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'px-3 py-1 rounded-full text-xs font-medium transition-all border w-full text-start',
        active
          ? 'bg-violet-400/20 border-violet-400/50 text-violet-300'
          : 'bg-white/5 border-white/10 text-white/50 hover:border-white/30 hover:text-white/80'
      )}
    >
      {label}
    </button>
  )
}
