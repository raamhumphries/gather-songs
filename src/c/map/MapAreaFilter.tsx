'use client'

import { useId, useState } from 'react'
import { useTranslation } from '@/i18n/I18nProvider'
import type { AuthorityShape } from './authorityBoundaries'
import { authorityName } from './authorityGeo'
import type { AreaCount } from './useAreaFilter'

/**
 * src/c/map/MapAreaFilter.tsx  (v0.11.129 — M-1)
 *
 * "City / local authority" in the map's filter panel: visible choices —
 * the authorities that have creators on the map, with how many — the
 * busiest first, the rest behind "show all". One choice; pressing it again
 * clears it. A creator counts in an authority by their place on the map.
 * Rendered through MapFilters' slot (Convention #27).
 */
const FIRST = 12

interface MapAreaFilterProps {
  shapes: ReadonlyArray<AuthorityShape> | null
  counts: AreaCount[]
  selected: number | null
  onSelect: (index: number | null) => void
}

export function MapAreaFilter({ shapes, counts, selected, onSelect }: MapAreaFilterProps) {
  const { t, locale } = useTranslation()
  const id = useId()
  const [all, setAll] = useState(false)
  const shown = all ? counts : counts.slice(0, FIRST)
  // Keep a chosen authority visible even when it's past the first ones.
  const extra = selected !== null && !shown.some((c) => c.index === selected) ? counts.filter((c) => c.index === selected) : []

  return (
    <section aria-labelledby={id} className="space-y-2">
      <h4 id={id} className="section-label">{t('map.area_heading')}</h4>
      {!shapes ? (
        <p className="text-xs text-white/50">{t('map.area_loading')}</p>
      ) : counts.length === 0 ? (
        <p className="text-xs text-white/50">{t('map.area_none')}</p>
      ) : (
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
                  {authorityName(shapes[index], locale)} · {count}
                </button>
              )
            })}
          </div>
          {counts.length > FIRST && (
            <button type="button" onClick={() => setAll(!all)} className="text-xs text-cyan-300 hover:text-cyan-100 underline underline-offset-2">
              {all ? t('map.area_fewer') : t('map.area_all').replace('{n}', String(counts.length))}
            </button>
          )}
          <p className="text-[11px] text-white/45">{t('map.area_help')}</p>
        </>
      )}
    </section>
  )
}
