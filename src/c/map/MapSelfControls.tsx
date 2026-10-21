'use client'

import { MapPin, MousePointerClick, Trash2 } from 'lucide-react'
import { useTranslation } from '@/i18n/I18nProvider'
import { localePath } from '@/lib/seo'
import { CreatorMapLegend } from './CreatorMapLegend'
import type { MarkerCategory } from './markerStyles'

/**
 * src/c/map/MapSelfControls.tsx  (v0.11.98 — C-8)
 *
 * The bottom-right overlay stack, split out of `CreatorMap.tsx`
 * verbatim: the legend, then either the signed-in user's pin controls
 * (hint, keyboard "place my pin" — WCAG 2.5.7 alternative to clicking
 * the map, v0.11.53 — and "remove me" when on the map) or the guest
 * "join" link. The legend sits here, not bottom-left, so the filter
 * panel (left column) can never cover it (0.11.41).
 *
 * Behaviour lock: `src/test/creator-map.render.test.tsx`.
 */

interface MapSelfControlsProps {
  usedCategories: MarkerCategory[]
  canPlace: boolean
  isOnMap: boolean
  removing: boolean
  onPlaceWithKeyboard: () => void
  onRemoveFromMap: () => void
}

export function MapSelfControls({ usedCategories, canPlace, isOnMap, removing, onPlaceWithKeyboard, onRemoveFromMap }: MapSelfControlsProps) {
  const { t, locale } = useTranslation()
  return (
    <div
      className="absolute bottom-4 right-4 z-[1000] flex flex-col items-end gap-2"
      style={{ maxWidth: 'min(60%, 320px)' }}
    >
      <CreatorMapLegend usedCategories={usedCategories} isOnMap={isOnMap} />

      {canPlace ? (
        <>
          <div className="map-overlay rounded-xl px-3 py-2 text-xs text-white/65 flex items-center gap-1.5">
            <MousePointerClick className="w-3.5 h-3.5 text-cyan-300" aria-hidden="true" />
            {isOnMap
              ? t('map.update_pin_tooltip')
              : t('map.add_pin_tooltip')}
          </div>
          <button
            type="button"
            onClick={onPlaceWithKeyboard}
            className="map-overlay rounded-xl px-3 py-2 text-xs text-cyan-200 hover:bg-white/10 transition-colors border border-cyan-400/20 flex items-center gap-1.5"
          >
            <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
            {isOnMap ? t('map.update_pin_keyboard_btn') : t('map.add_pin_keyboard_btn')}
          </button>
          {isOnMap && (
            <button
              onClick={onRemoveFromMap}
              disabled={removing}
              className="map-overlay rounded-xl px-3 py-2 text-xs text-red-300 hover:bg-red-500/10 transition-colors border border-red-500/20 flex items-center gap-1.5 disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              {removing ? t('map.removing_self') : t('map.remove_self_btn')}
            </button>
          )}
        </>
      ) : (
        <a
          href={localePath('/?auth=register&reason=map', locale)}
          className="map-overlay rounded-xl px-3 py-2 text-xs text-cyan-200 hover:bg-white/10 transition-colors border border-cyan-400/20"
          title={t('map.guest_join_tooltip')}
        >
          {t('map.guest_join_btn')}
        </a>
      )}
    </div>
  )
}
