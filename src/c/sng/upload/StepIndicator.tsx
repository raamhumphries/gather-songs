'use client'

import { cn } from '@/lib/utils'

/**
 * src/c/sng/upload/StepIndicator.tsx  (v0.11.93)
 *
 * The 1-2-3 step dots at the top of `<UploadSongForm>`. A dot is only
 * clickable back to the current or an earlier step. Split out of
 * `UploadSongForm.tsx` in v0.11.93 (status-board C-6). Markup moved
 * verbatim.
 *
 * Behaviour lock: `src/test/upload-song-form.render.test.tsx`.
 */

interface StepIndicatorProps {
  step: number
  setStep: (step: number) => void
}

export function StepIndicator({ step, setStep }: StepIndicatorProps) {
  return (
    <div className="flex items-center gap-0" dir="ltr">
      {[1, 2, 3].map((s, i) => (
        <div key={s} className="flex items-center">
          {i > 0 && <div className={cn('h-px w-12', step > s - 1 ? 'bg-cyan-400' : 'bg-white/10')} />}
          <button
            onClick={() => step > s - 1 && setStep(s)}
            className={cn(
              'w-8 h-8 rounded-full text-sm font-bold transition-all border',
              step === s
                ? 'bg-cyan-400 border-cyan-400 text-black'
                : step > s
                ? 'bg-cyan-400/20 border-cyan-400/50 text-cyan-400'
                : 'bg-white/5 border-white/10 text-white/55'
            )}
          >
            {s}
          </button>
        </div>
      ))}
      <div className={cn('h-px w-12', step > 2 ? 'bg-cyan-400' : 'bg-white/10')} />
    </div>
  )
}
