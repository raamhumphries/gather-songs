'use client'

import { useEffect, useState, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { Play, Pause, ChevronUp, X } from 'lucide-react'
import { formatDuration } from '@/lib/utils'
import { useTranslation } from '@/i18n/I18nProvider'

/**
 * src/c/sng/page/MiniPlayerDock.tsx  (v0.11.95 — song page S-5)
 *
 * A small player docked to the bottom of the screen on phones, shown
 * once the listener has pressed play and scrolled the real player off
 * the top of the screen (reading the lyrics, the production tab…). It
 * drives the same `<audio>` as `<SongPlayer>` — this component only
 * renders; the parent owns playback state.
 *
 * - Phones / tablets only (`lg:hidden`): from lg the player stays in the
 *   centre column next to the tabs.
 * - Only for the native audio player. Iframe players (YouTube, Spotify,
 *   Suno embed) can't be controlled from our page.
 * - Portaled to `<body>`: the player card's `backdrop-filter` would
 *   otherwise become the containing block of a `position: fixed` child.
 * - "Back to the player" scrolls the real player into view; the close
 *   button hides the dock until the next play.
 */

interface MiniPlayerDockProps {
  /** The real player; the dock shows while it is above the viewport. */
  targetRef: RefObject<HTMLElement | null>
  title: string
  /** True once the audio has been played at least once. */
  started: boolean
  playing: boolean
  currentTime: number
  duration: number
  onToggle: () => void
}

export function MiniPlayerDock({ targetRef, title, started, playing, currentTime, duration, onToggle }: MiniPlayerDockProps) {
  const { t } = useTranslation()
  const [scrolledPast, setScrolledPast] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const [mounted, setMounted] = useState(false)

  useEffect(() => setMounted(true), [])

  useEffect(() => {
    const el = targetRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(([entry]) => {
      // Only when the player has left through the TOP of the screen.
      setScrolledPast(!entry.isIntersecting && entry.boundingClientRect.top < 0)
    })
    io.observe(el)
    return () => io.disconnect()
  }, [targetRef])

  // A new play brings a dismissed dock back.
  useEffect(() => {
    if (playing) setDismissed(false)
  }, [playing])

  if (!mounted || !started || !scrolledPast || dismissed) return null

  const pct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0
  const backToPlayer = () => {
    const el = targetRef.current
    if (!el) return
    el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    el.focus({ preventScroll: true })
  }

  return createPortal(
    <div
      role="region"
      aria-label={t('player.dock_aria').replace('{title}', title)}
      className="lg:hidden fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
    >
      <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#0B0B12]/95 backdrop-blur shadow-lg shadow-black/40 flex items-center gap-2 p-2 ps-3">
        {/* Progress — a thin line along the top edge, left-to-right like
            the full player's timeline (v0.11.96). */}
        <div className="absolute top-0 inset-x-0 h-0.5 bg-white/10" aria-hidden="true" dir="ltr">
          <div className="h-full bg-cyan-400 ms-0" style={{ width: `${pct}%` }} data-testid="dock-progress" />
        </div>

        <button
          type="button"
          onClick={onToggle}
          aria-label={playing ? t('player.pause_aria') : t('player.play_aria')}
          aria-pressed={playing}
          className="btn-cyan w-10 h-10 flex-shrink-0 flex items-center justify-center rounded-full p-0"
        >
          {playing
            ? <Pause className="w-4 h-4" aria-hidden="true" />
            : <Play className="w-4 h-4 mr-[-2px]" aria-hidden="true" />}
        </button>

        <div className="min-w-0 flex-1">
          <p className="text-sm text-white truncate">{title}</p>
          <p className="text-xs text-white/65">
            {t('player.time_aria')
              .replace('{current}', formatDuration(currentTime))
              .replace('{total}', formatDuration(duration))}
          </p>
        </div>

        <button
          type="button"
          onClick={backToPlayer}
          aria-label={t('player.dock_back')}
          className="p-2 rounded-lg text-white/65 hover:text-white hover:bg-white/5 transition-colors"
        >
          <ChevronUp className="w-5 h-5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label={t('player.dock_close')}
          className="p-2 rounded-lg text-white/65 hover:text-white hover:bg-white/5 transition-colors"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </div>,
    document.body,
  )
}
