'use client'

// ============================================================
// CreatorMapLegend (v0.11.79)
//
// Bottom-right legend overlay for the CreatorMap. Shows the
// user's own marker swatch (when the user is on the map) plus
// one swatch per category currently represented in the
// filtered creator list.
//
// Extracted out of CreatorMap.tsx during the v0.11.79
// file-splitting refactor. Behaviour unchanged.
// ============================================================

import { useTranslation } from '@/i18n/I18nProvider'
import {
  type MarkerCategory,
  CATEGORY_GRADIENT,
  CATEGORY_RADIUS,
  CATEGORY_CLIP,
  CATEGORY_LABEL_KEY,
} from './markerStyles'

interface CreatorMapLegendProps {
  /** Categories currently represented in the filtered creator set.
   *  When empty AND the user isn't on the map, the legend doesn't render. */
  usedCategories: MarkerCategory[]
  /** True iff the current signed-in user has a pin on the map — drives
   *  the "my location" swatch at the start of the legend. */
  isOnMap: boolean
}

export function CreatorMapLegend({ usedCategories, isOnMap }: CreatorMapLegendProps) {
  const { t } = useTranslation()

  if (usedCategories.length === 0 && !isOnMap) return null

  return (
    <div
      className="map-overlay rounded-xl px-3 py-2 flex flex-wrap gap-x-3 gap-y-1 justify-end"
      aria-label={t('map.legend_aria')}
      role="region"
    >
      {isOnMap && (
        <span className="flex items-center gap-1.5 text-[11px] font-semibold text-white">
          <span
            className="inline-block w-3 h-3 rounded-full"
            style={{
              background: 'linear-gradient(135deg, #00E5FF, #A855F7)',
              border: '2px solid #fff',
              boxShadow: '0 0 6px rgba(0,229,255,0.8)',
              boxSizing: 'border-box',
            }}
          />
          {t('map.legend_my_location')}
        </span>
      )}
      {usedCategories.map((cat) => {
        const clipStyle = CATEGORY_CLIP[cat] ? { clipPath: CATEGORY_CLIP[cat] } : {}
        return (
          <span
            key={cat}
            className="flex items-center gap-1.5 text-[11px] text-white/70"
          >
            <span
              className="inline-block w-3 h-3"
              style={{
                background: CATEGORY_GRADIENT[cat],
                borderRadius: CATEGORY_RADIUS[cat],
                ...clipStyle,
                border: '1px solid rgba(255,255,255,0.45)',
                boxSizing: 'border-box',
              }}
            />
            {t(CATEGORY_LABEL_KEY[cat])}
          </span>
        )
      })}
    </div>
  )
}
