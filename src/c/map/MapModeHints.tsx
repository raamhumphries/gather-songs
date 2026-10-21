'use client'

import { Crosshair, MousePointerClick } from 'lucide-react'
import { useTranslation } from '@/i18n/I18nProvider'

/**
 * src/c/map/MapModeHints.tsx  (v0.11.98 — C-8)
 *
 * What a click on the map will do, split out of `CreatorMap.tsx`
 * verbatim (0.11.40):
 *   - a hint next to the cursor — "place the reference point" in
 *     distance pick mode, else "drop your pin" for a signed-in user;
 *     nothing for a guest with no mode (a click does nothing);
 *   - a persistent bottom-centre banner while pick mode is on (visible
 *     even when the cursor is off the map), with a cancel button.
 *
 * Behaviour lock: `src/test/creator-map.render.test.tsx`.
 */

interface MapModeHintsProps {
  hoverPoint: { x: number; y: number } | null
  isPickingDistanceCenter: boolean
  canPlace: boolean
  onCancelPicking: () => void
}

export function MapModeHints({ hoverPoint, isPickingDistanceCenter, canPlace, onCancelPicking }: MapModeHintsProps) {
  const { t } = useTranslation()
  return (
    <>
      {hoverPoint && (isPickingDistanceCenter || canPlace) && (
        <div
          className={`pointer-events-none absolute z-[1100] map-overlay rounded-lg px-2.5 py-1.5 text-[11px] flex items-center gap-1.5 whitespace-nowrap ${
            isPickingDistanceCenter ? 'text-violet-200' : 'text-cyan-200'
          }`}
          style={{
            left: hoverPoint.x,
            top: hoverPoint.y,
            transform: 'translate(-110%, -130%)',
          }}
        >
          {isPickingDistanceCenter ? (
            <>
              <Crosshair className="w-3.5 h-3.5" />
              {t('map.pickref_hover_tip')}
            </>
          ) : (
            <>
              <MousePointerClick className="w-3.5 h-3.5" />
              {t('map.placeself_hover_tip')}
            </>
          )}
        </div>
      )}

      {/* Bottom-centre: clear of the four overlay corners (search top-right,
          filter + zoom top-left, legend + self controls bottom-right). */}
      {isPickingDistanceCenter && (
        <div className="absolute bottom-20 left-1/2 -translate-x-1/2 z-[1050] map-overlay rounded-xl px-3 py-2 flex items-center gap-2 text-[11px] text-violet-200 shadow-lg pointer-events-auto whitespace-nowrap">
          <Crosshair className="w-3.5 h-3.5" />
          <span>{t('map.pickref_banner')}</span>
          <button
            onClick={onCancelPicking}
            className="rounded-md px-2 py-0.5 text-white/60 hover:text-white hover:bg-white/10 transition-colors"
            aria-label={t('map.pickref_cancel_aria')}
          >
            {t('map.pickref_cancel_btn')}
          </button>
        </div>
      )}
    </>
  )
}
