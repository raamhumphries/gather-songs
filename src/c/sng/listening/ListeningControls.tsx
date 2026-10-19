'use client'

import {
  Play, Pause, SkipBack, SkipForward, Shuffle,
  X, ChevronDown, ChevronUp, Loader2, ScrollText,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { derivePlayButtonState } from '@/lib/media/playerButtonState'
import { useTranslation } from '@/i18n/I18nProvider'

/**
 * src/c/sng/listening/ListeningControls.tsx  (v0.11.97 — C-7)
 *
 * The right part of the compact strip: prev / play-pause / next /
 * shuffle, the lyrics toggle, expand / minimize and close. Split out of
 * `ListeningMode.tsx` verbatim; every handler comes from the parent.
 *
 * Behaviour lock: `src/test/listening-mode.render.test.tsx`.
 */

interface ListeningControlsProps {
  songCount: number
  isPlaying: boolean
  resolving: boolean
  isLoading: boolean
  hasPlayableNow: boolean
  showLyrics: boolean
  expanded: boolean
  onPrev: () => void
  onTogglePlay: () => void
  onNext: () => void
  onReshuffle: () => void
  onToggleLyrics: () => void
  onToggleExpanded: () => void
  onClose: () => void
}

export function ListeningControls(p: ListeningControlsProps) {
  const { t } = useTranslation()
  const { songCount, isPlaying, hasPlayableNow, showLyrics, expanded } = p
  /*
    v0.11.78 — play/pause button hardened against stuck-spinner bug.
    The contract is encoded in `derivePlayButtonState`
    (src/lib/media/playerButtonState.ts) and pinned by tests in
    `src/test/player-button-state.test.ts`. See Root-Cause Log
    §0.11.78-A for the underlying state leaks that motivated this
    defensive change.

    Rule: when `isPlaying` is true, the button ALWAYS shows the Pause
    icon and is ALWAYS enabled. Otherwise the spinner state shows
    only when truly waiting (resolving or loading AND nothing is
    playing yet).
  */
  const btn = derivePlayButtonState({
    isPlaying,
    resolving: p.resolving,
    isLoading: p.isLoading,
    hasPlayableNow,
  })

  return (
    <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
      <button
        type="button"
        onClick={p.onPrev}
        disabled={songCount === 0}
        className="text-white/55 hover:text-white disabled:opacity-30 disabled:hover:text-white/55 transition-colors p-1.5"
        aria-label={t('listening.prev_aria')}
        title={t('listening.prev_aria')}
      >
        <SkipBack className="w-4 h-4" />
      </button>
      <button
        type="button"
        onClick={p.onTogglePlay}
        disabled={btn.disabled}
        className={cn(
          'w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center transition-all',
          hasPlayableNow
            ? 'bg-cyan-400 text-black shadow-[0_0_22px_rgba(0,229,255,0.45)] hover:brightness-110'
            : 'bg-white/10 text-white/55',
        )}
        aria-label={isPlaying ? t('listening.pause_aria') : t('listening.play_aria')}
        title={isPlaying ? t('listening.pause_aria') : t('listening.play_aria')}
      >
        {btn.icon === 'pause' ? (
          <Pause className="w-4 h-4" />
        ) : btn.icon === 'loader' ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <Play className="w-4 h-4 mr-[-2px]" />
        )}
      </button>
      <button
        type="button"
        onClick={p.onNext}
        disabled={songCount === 0}
        className="text-white/55 hover:text-white disabled:opacity-30 disabled:hover:text-white/55 transition-colors p-1.5"
        aria-label={t('listening.next_aria')}
        title={t('listening.next_aria')}
      >
        <SkipForward className="w-4 h-4" />
      </button>
      <button
        type="button"
        onClick={p.onReshuffle}
        disabled={songCount <= 1}
        className="hidden sm:inline-flex text-white/55 hover:text-violet-300 disabled:opacity-30 disabled:hover:text-white/55 transition-colors p-1.5"
        aria-label={t('listening.shuffle_aria')}
        title={t('listening.shuffle_title')}
      >
        <Shuffle className="w-4 h-4" />
      </button>

      <div
        className="hidden sm:inline-flex items-center w-px h-6 mx-1"
        style={{ background: 'rgba(255,255,255,0.10)' }}
        aria-hidden="true"
      />

      {/*
        Lyrics-panel toggle — v0.11.65. Renders for every track: it
        controls the panel's VISIBILITY, not the lyric's availability
        (the panel shows an empty state). `aria-pressed` — a toggle,
        not a disclosure (the panel is a sibling, not a child).
      */}
      <button
        type="button"
        onClick={p.onToggleLyrics}
        className={cn(
          'transition-colors p-1.5',
          showLyrics
            ? 'text-cyan-300 hover:text-cyan-200'
            : 'text-white/55 hover:text-white',
        )}
        aria-pressed={showLyrics}
        aria-label={
          showLyrics
            ? t('listening.lyrics_hide_aria')
            : t('listening.lyrics_show_aria')
        }
        title={
          showLyrics
            ? t('listening.lyrics_hide_title')
            : t('listening.lyrics_show_title')
        }
      >
        <ScrollText className="w-4 h-4" aria-hidden="true" />
      </button>

      <button
        type="button"
        onClick={p.onToggleExpanded}
        className="text-white/55 hover:text-white transition-colors p-1.5"
        aria-label={expanded ? t('listening.minimize_aria') : t('listening.expand_aria')}
        aria-expanded={expanded}
        title={expanded ? t('listening.minimize_title') : t('listening.expand_title')}
      >
        {expanded ? (
          <ChevronDown className="w-4 h-4" />
        ) : (
          <ChevronUp className="w-4 h-4" />
        )}
      </button>
      <button
        type="button"
        onClick={p.onClose}
        className="text-white/55 hover:text-red-400 transition-colors p-1.5"
        aria-label={t('listening.close_aria')}
        title={t('listening.close_title')}
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  )
}
