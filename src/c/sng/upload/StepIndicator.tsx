'use client'

import { cn } from '@/lib/utils'
import { useTranslation } from '@/i18n/I18nProvider'

const STEP_HEADINGS = ['upload.step1_heading', 'upload.step2_heading', 'upload.step3_heading']

/**
 * src/c/sng/upload/StepIndicator.tsx  (v0.11.93)
 *
 * The 1-2-3 step dots at the top of `<UploadSongForm>`. A dot is only
 * clickable back to the current or an earlier step. Split out of
 * `UploadSongForm.tsx` in v0.11.93 (status-board C-6). Markup moved
 * verbatim.
 *
 * v0.11.95 (U-5b) — each dot is a real `type="button"` with an
 * accessible name ("שלב 2 מתוך 3: מדיה"), `aria-current="step"` on the
 * current one, and `disabled` on the steps ahead (they never navigated).
 *
 * Behaviour lock: `src/test/upload-song-form.render.test.tsx`.
 */

interface StepIndicatorProps {
  step: number
  setStep: (step: number) => void
}

export function StepIndicator({ step, setStep }: StepIndicatorProps) {
  const { t } = useTranslation()
  return (
    <div className="flex items-center gap-0" dir="ltr">
      {[1, 2, 3].map((s, i) => (
        <div key={s} className="flex items-center">
          {i > 0 && <div className={cn('h-px w-12', step > s - 1 ? 'bg-cyan-400' : 'bg-white/10')} />}
          <button
            type="button"
            onClick={() => step > s - 1 && setStep(s)}
            disabled={s > step}
            aria-current={step === s ? 'step' : undefined}
            aria-label={t('upload.step_dot_aria').replace('{n}', String(s)).replace('{name}', t(STEP_HEADINGS[i]))}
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
