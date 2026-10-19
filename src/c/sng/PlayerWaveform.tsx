import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { WAVEFORM_BARS } from '@/lib/waveform'

/**
 * src/c/sng/PlayerWaveform.tsx  (v0.11.96 — song page S-8)
 *
 * The native player's timeline: one bar per slice of the song, the
 * played part in cyan. `peaks` is null until the audio is decoded (after
 * the first play) — then flat bars stand in. The real control is the
 * range input passed as `children`, stretched invisibly over the bars,
 * so keyboard, screen readers and click-to-seek work as before; the
 * frame shows its focus ring.
 *
 * Always left-to-right, like the times under it (and like YouTube in
 * Hebrew): a timeline, not text.
 */

const FLAT = new Array<number>(WAVEFORM_BARS).fill(0.18)

export function PlayerWaveform({ peaks, progress, children }: { peaks: number[] | null; progress: number; children: ReactNode }) {
  const bars = peaks && peaks.length > 0 ? peaks : FLAT
  const played = Math.round(Math.min(1, Math.max(0, progress)) * bars.length)
  return (
    <div
      dir="ltr"
      data-testid="player-waveform"
      data-real={peaks ? 'true' : 'false'}
      className="relative h-12 rounded-lg has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-cyan-400"
    >
      <div aria-hidden="true" className="absolute inset-0 flex items-center gap-[2px] px-0.5">
        {bars.map((h, i) => (
          <span
            key={i}
            className={cn('flex-1 rounded-full transition-colors', i < played ? 'bg-cyan-400' : 'bg-white/20')}
            style={{ height: `${Math.max(8, Math.round(h * 100))}%` }}
          />
        ))}
      </div>
      {children}
    </div>
  )
}
