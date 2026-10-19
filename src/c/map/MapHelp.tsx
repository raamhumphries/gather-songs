'use client'

import { Crosshair, MapPin, MessageCircle, MousePointerClick, Trash2 } from 'lucide-react'
import { useTranslation } from '@/i18n/I18nProvider'

/**
 * src/c/map/MapHelp.tsx  (v0.11.98 — C-8)
 *
 * The four "how to" cards under the map, split out of `CreatorMap.tsx`
 * verbatim. The "join" card's text depends on whether the viewer can
 * place a pin.
 *
 * Behaviour lock: `src/test/creator-map.render.test.tsx`.
 */
export function MapHelp({ canPlace }: { canPlace: boolean }) {
  const { t } = useTranslation()
  return (
    <div className="glass rounded-2xl p-5">
      <h2 className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
        <MapPin className="w-4 h-4 text-cyan-400" />
        {t('map.help_title')}
      </h2>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-cyan-300 font-medium">
            <MousePointerClick className="w-4 h-4" />
            {t('map.help_section_join')}
          </div>
          <p className="text-white/55 leading-relaxed">
            {canPlace
              ? t('map.help_join_authed')
              : t('map.help_join_guest')}
          </p>
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-violet-300 font-medium">
            <Trash2 className="w-4 h-4" />
            {t('map.help_section_modify')}
          </div>
          <p className="text-white/55 leading-relaxed">
            {t('map.help_modify_body')}
          </p>
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-lime-300 font-medium">
            <MessageCircle className="w-4 h-4" />
            {t('map.help_section_find')}
          </div>
          <p className="text-white/55 leading-relaxed">
            {t('map.help_find_body')}
          </p>
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-cyan-300 font-medium">
            <Crosshair className="w-4 h-4" />
            {t('map.help_section_distance')}
          </div>
          <p className="text-white/55 leading-relaxed">
            {t('map.help_distance_body')}
          </p>
        </div>
      </div>
    </div>
  )
}
