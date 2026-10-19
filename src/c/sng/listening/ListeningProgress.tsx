'use client'

import { formatDuration } from '@/lib/utils'
import { useTranslation } from '@/i18n/I18nProvider'

/**
 * src/c/sng/listening/ListeningProgress.tsx  (v0.11.97 — C-7)
 *
 * Elapsed time · seek slider · length, under the compact strip (not for
 * Spotify, whose own embed shows progress). Split out of
 * `ListeningMode.tsx` verbatim.
 *
 * Behaviour lock: `src/test/listening-mode.render.test.tsx`.
 */
export function ListeningProgress({ currentTime, duration, onSeek }: { currentTime: number; duration: number; onSeek: (t: number) => void }) {
  const { t } = useTranslation()
  return (
    <div className="px-3 sm:px-4 pb-1">
      <div className="flex items-center gap-2 text-[10px] text-white/60" dir="ltr">
        <span className="font-mono w-10 text-right">
          {formatDuration(Math.floor(currentTime))}
        </span>
        <input
          type="range"
          min={0}
          max={duration || 100}
          step={0.1}
          value={currentTime}
          onChange={(e) => onSeek(Number(e.target.value))}
          aria-label={t('listening.position_aria')}
          className="flex-1 h-1 appearance-none bg-white/10 rounded-full cursor-pointer
            [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3
            [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:bg-cyan-400
            [&::-webkit-slider-thumb]:rounded-full
            [&::-webkit-slider-thumb]:shadow-[0_0_12px_rgba(0,229,255,0.55)]"
        />
        <span className="font-mono w-10">
          {formatDuration(Math.floor(duration))}
        </span>
      </div>
    </div>
  )
}
