'use client'

import { useId } from 'react'
import { useTranslation } from '@/i18n/I18nProvider'
import { localizeRole } from '@/lib/constants'
import { DetailFilterPanel } from '@/c/net/DetailFilterPanel'

/**
 * src/c/map/MapDetailFilters.tsx  (v0.11.128 — P-4b)
 *
 * The details / services part of the map's filter panel: the same panel
 * as partner search (`DetailFilterPanel`), fed by `useMapDetailFilter`
 * instead of the URL. Until exactly one role is chosen it says so.
 */
interface MapDetailFiltersProps {
  role: string | null
  params: Record<string, string>
  update: (key: string, value: string) => void
}

export function MapDetailFilters({ role, params, update }: MapDetailFiltersProps) {
  const { t, locale } = useTranslation()
  const id = useId()
  return (
    <section aria-labelledby={id} className="rounded-xl border border-white/10 bg-white/[0.03] p-3 space-y-2">
      <h4 id={id} className="text-xs font-semibold text-white/85">
        {role ? t('net.details_for').replace('{role}', localizeRole(role, locale)) : t('net.details_heading')}
      </h4>
      {role ? <DetailFilterPanel params={params} update={update} /> : <p className="text-xs text-white/50">{t('map.details_pick_one_role')}</p>}
    </section>
  )
}
