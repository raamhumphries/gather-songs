'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Play, Pause } from 'lucide-react'
import { formatDuration } from '@/lib/utils'
import { useTranslation } from '@/i18n/I18nProvider'
import { PlayerWaveform } from '@/c/sng/PlayerWaveform'
import { useWaveformPeaks } from '@/lib/waveform'
import { switchTime } from '@/lib/songCompare'

/**
 * src/c/sng/compare/VersionCompare.tsx  (v0.11.99 — song page S-4, design ב׳)
 *
 * ONE player for two versions. Pressing א׳ / ב׳ pauses the one playing
 * and carries on from the same second in the other, so the listener
 * hears exactly what changed. Two hidden <audio> elements (one per
 * side) make the switch instant: the other side is already loaded.
 *
 * The version selects are plain navigation (`?a=` / `?b=`): the page
 * signs the two chosen files and remounts this player (keyed by the
 * pair), so a new pair always starts from the top on side A.
 *
 * Only for uploaded audio files — the page never renders it otherwise
 * (`comparableItems` in src/lib/songCompare.ts).
 */

type Side = 'a' | 'b'

export interface CompareSide {
  id: string
  title: string
  /** Kind · recording date. */
  meta: string
  url: string | null
}

interface VersionCompareProps {
  /** The localized `/songs/<id>/compare` path; the selects add `?a=&b=`. */
  basePath: string
  options: { id: string; title: string }[]
  a: CompareSide
  b: CompareSide
}

export function VersionCompare({ basePath, options, a, b }: VersionCompareProps) {
  const { t } = useTranslation()
  const router = useRouter()
  const [active, setActive] = useState<Side>('a')
  const [playing, setPlaying] = useState(false)
  const [started, setStarted] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const aRef = useRef<HTMLAudioElement | null>(null)
  const bRef = useRef<HTMLAudioElement | null>(null)
  // Read by the media event handlers, which can fire after a switch.
  const activeRef = useRef<Side>('a')
  const audio = (side: Side) => (side === 'a' ? aRef.current : bRef.current)

  const side = active === 'a' ? a : b
  const peaks = useWaveformPeaks(side.url, started)

  useEffect(() => {
    const el = audio(active)
    if (!el) return
    const mine = () => activeRef.current === active
    const onTime = () => { if (mine()) setCurrentTime(el.currentTime) }
    const onLoaded = () => { if (mine()) setDuration(Number.isFinite(el.duration) ? el.duration : 0) }
    const onPlay = () => { if (mine()) { setPlaying(true); setStarted(true) } }
    const onPause = () => { if (mine()) setPlaying(false) }
    setCurrentTime(el.currentTime)
    if (el.readyState >= 1) onLoaded()
    else setDuration(0)
    el.addEventListener('timeupdate', onTime)
    el.addEventListener('loadedmetadata', onLoaded)
    el.addEventListener('durationchange', onLoaded)
    el.addEventListener('play', onPlay)
    el.addEventListener('pause', onPause)
    el.addEventListener('ended', onPause)
    return () => {
      el.removeEventListener('timeupdate', onTime)
      el.removeEventListener('loadedmetadata', onLoaded)
      el.removeEventListener('durationchange', onLoaded)
      el.removeEventListener('play', onPlay)
      el.removeEventListener('pause', onPause)
      el.removeEventListener('ended', onPause)
    }
  }, [active])

  const switchTo = (next: Side) => {
    if (next === activeRef.current) return
    const from = audio(activeRef.current)
    const to = audio(next)
    if (!from || !to) return
    const wasPlaying = !from.paused
    to.currentTime = switchTime(from.currentTime, to.duration)
    from.pause()
    activeRef.current = next
    setActive(next)
    setPlaying(wasPlaying)
    if (wasPlaying) void to.play()?.catch(() => setPlaying(false))
  }

  const toggle = () => {
    const el = audio(activeRef.current)
    if (!el) return
    if (el.paused) void el.play()?.catch(() => setPlaying(false))
    else el.pause()
  }

  const seek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const el = audio(activeRef.current)
    if (!el) return
    el.currentTime = Number(e.target.value)
    setCurrentTime(Number(e.target.value))
  }

  const choose = (which: Side, id: string) => {
    const pair = which === 'a' ? { a: id, b: b.id } : { a: a.id, b: id }
    router.replace(`${basePath}?${new URLSearchParams(pair).toString()}`, { scroll: false })
  }

  const selectClass =
    'min-h-[44px] w-full rounded-xl bg-white/[0.06] border border-white/15 px-3 text-sm text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400'

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3">
        {(['a', 'b'] as const).map((which) => {
          const current = which === 'a' ? a : b
          const other = which === 'a' ? b : a
          return (
            <label key={which} className="flex flex-col gap-1 text-xs text-white/65 min-w-0">
              {t(`compare.side_${which}`)}
              <select
                value={current.id}
                onChange={(e) => choose(which, e.target.value)}
                aria-label={t(`compare.select_${which}_aria`)}
                data-testid={`compare-select-${which}`}
                className={selectClass}
              >
                {options.filter((o) => o.id !== other.id).map((o) => (
                  <option key={o.id} value={o.id} className="bg-slate-900">
                    {o.title}
                  </option>
                ))}
              </select>
            </label>
          )
        })}
      </div>

      <section aria-label={t('compare.player_aria')} className="glass rounded-3xl p-5 space-y-4">
        <audio ref={aRef} src={a.url ?? undefined} preload={started ? 'auto' : 'metadata'} />
        <audio ref={bRef} src={b.url ?? undefined} preload={started ? 'auto' : 'metadata'} />

        <div role="group" aria-label={t('compare.switch_aria')} className="mx-auto flex w-fit gap-1 p-1 rounded-full bg-white/[0.06]">
          {(['a', 'b'] as const).map((which) => {
            const on = which === active
            return (
              <button
                key={which}
                type="button"
                onClick={() => switchTo(which)}
                aria-pressed={on}
                data-testid={`compare-switch-${which}`}
                className={`min-w-[112px] min-h-[52px] rounded-full text-xl font-bold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                  on ? 'bg-cyan-400 text-slate-950' : 'text-white hover:bg-white/10'
                }`}
              >
                {t(`compare.side_${which}`)}
              </button>
            )
          })}
        </div>

        <p className="text-center text-sm text-white/70" aria-live="polite" data-testid="compare-now">
          {t('compare.playing_now').replace('{title}', side.title)}
          {side.meta && <span className="text-white/55"> · {side.meta}</span>}
        </p>

        <div className="space-y-1" dir="ltr">
          <PlayerWaveform peaks={peaks} progress={duration > 0 ? currentTime / duration : 0}>
            <input
              type="range"
              min={0}
              max={duration || 100}
              value={currentTime}
              onChange={seek}
              aria-label={t('player.position_aria')}
              aria-valuetext={t('player.time_aria').replace('{current}', formatDuration(currentTime)).replace('{total}', formatDuration(duration))}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer m-0"
            />
          </PlayerWaveform>
        </div>

        <div className="flex items-center justify-center gap-5 text-xs text-white/65" dir="ltr">
          <span className="min-w-[3ch]">{formatDuration(currentTime)}</span>
          <button
            type="button"
            onClick={toggle}
            aria-label={playing ? t('player.pause_aria') : t('player.play_aria')}
            aria-pressed={playing}
            data-testid="compare-play"
            className="w-14 h-14 rounded-full bg-white text-slate-950 flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            {playing ? <Pause className="w-5 h-5" aria-hidden="true" /> : <Play className="w-5 h-5" aria-hidden="true" />}
          </button>
          <span className="min-w-[3ch]">{formatDuration(duration)}</span>
        </div>
      </section>
    </div>
  )
}
