'use client'

import { useId, useState } from 'react'
import { useTranslation } from '@/i18n/I18nProvider'
import { shapeName } from './authorityGeo'
import type { Shape } from './boundaryData'
import type { AreaCount, AreaFilter } from './useAreaFilter'

/**
 * src/c/map/MapAreaFilter.tsx  (v0.11.129 — M-1)
 *
 * "City / local authority" in the map's filter panel: visible choices — the
 * cities and councils that have creators on the map, with how many, the
 * busiest first, the rest behind "show all". A regional council, once
 * chosen, opens its settlements (kibbutzim, moshavim, villages) the same
 * way. One choice per row; pressing it again clears it. A creator counts by
 * their place on the map. Rendered through MapFilters' slot (Convention #27).
 */
const FIRST = 12

function Choices({ shapes, counts, selected, onSelect, locale, t }: {
  shapes: Shape[]
  counts: AreaCount[]
  selected: number | null
  onSelect: (i: number | null) => void
  locale: string
  t: (k: string) => string
}) {
  const [all, setAll] = useState(false)
  const shown = all ? counts : counts.slice(0, FIRST)
  // Keep a chosen place visible even when it's past the first ones.
  const extra = selected !== null && !shown.some((c) => c.index === selected) ? counts.filter((c) => c.index === selected) : []
  return (
    <>
      <div className="flex flex-wrap gap-2">
        {[...extra, ...shown].map(({ index, count }) => {
          const on = selected === index
          return (
            <button
              key={index}
              type="button"
              aria-pressed={on}
              onClick={() => onSelect(on ? null : index)}
              className={`badge transition-all ${on ? 'bg-cyan-dim border-cyan/30 text-cyan' : 'bg-white/5 border-white/10 text-white/60 hover:bg-white/10 hover:text-white'}`}
            >
              {shapeName(shapes[index], locale)} · {count}
            </button>
          )
        })}
      </div>
      {counts.length > FIRST && (
        <button type="button" onClick={() => setAll(!all)} className="text-xs text-cyan-300 hover:text-cyan-100 underline underline-offset-2">
          {all ? t('map.area_fewer') : t('map.area_all').replace('{n}', String(counts.length))}
        </button>
      )}
    </>
  )
}

export function MapAreaFilter({ area }: { area: AreaFilter }) {
  const { t, locale } = useTranslation()
  const id = useId()
  const { shapes, settlements, counts, settlementCounts, selected } = area
  const council = selected.authority !== null && shapes?.[selected.authority]?.kind === 'regional' ? shapes[selected.authority] : null

  return (
    <section aria-labelledby={id} className="space-y-2">
      <h4 id={id} className="section-label">{t('map.area_heading')}</h4>
      {!shapes ? (
        <p className="text-xs text-white/50">{t('map.area_loading')}</p>
      ) : counts.length === 0 ? (
        <p className="text-xs text-white/50">{t('map.area_none')}</p>
      ) : (
        <>
          <Choices shapes={shapes} counts={counts} selected={selected.authority} onSelect={area.selectAuthority} locale={locale} t={t} />
          {council && (
            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-2.5 space-y-2">
              <p className="text-xs font-semibold text-white/80">{t('map.area_settlements').replace('{council}', shapeName(council, locale))}</p>
              {!settlements ? (
                <p className="text-xs text-white/50">{t('map.area_loading')}</p>
              ) : settlementCounts.length === 0 ? (
                <p className="text-xs text-white/50">{t('map.area_settlements_none')}</p>
              ) : (
                <Choices shapes={settlements} counts={settlementCounts} selected={selected.settlement} onSelect={area.selectSettlement} locale={locale} t={t} />
              )}
            </div>
          )}
          <p className="text-[11px] text-white/45">{t('map.area_help')}</p>
        </>
      )}
    </section>
  )
}
