'use client'

import { useId } from 'react'
import { useTranslation } from '@/i18n/I18nProvider'
import { uploadFieldIds } from './upload/form'
import { useUploadSong } from './upload/useUploadSong'
import type { ContractDefault } from '@/lib/rightsRecord'
import { StepIndicator } from './upload/StepIndicator'
import { BasicInfoStep } from './upload/BasicInfoStep'
import { MediaStep } from './upload/MediaStep'
import { ReviewStep } from './upload/ReviewStep'

/**
 * v0.11.93 — split (status-board C-6). This file used to hold the whole
 * 730-line upload wizard. It is now the public entry (same export, same
 * props) that composes pieces from `./upload/`:
 *
 *   - form.ts            form shape, field ids, file validation, `songs` payload
 *   - useUploadSong.ts   state + Supabase / storage writes + redirect
 *   - StepIndicator.tsx  the 1-2-3 dots
 *   - BasicInfoStep.tsx  step 1 (details, tags, visibility)
 *   - MediaStep.tsx      step 2 (cover, audio, links, Suno)
 *   - ReviewStep.tsx     step 3 (summary + submit)
 *
 * Behaviour lock: `src/test/upload-song-form.render.test.tsx`.
 */

interface UploadSongFormProps {
  userId: string
  /** v0.11.125 — the person's default contract type (m029 / OT-16). */
  contractDefault?: ContractDefault
  /** v0.11.133 — m031 is there: offer the cover picker (CV-2). */
  coverPicker?: boolean
  /** v0.11.149 (A11Y-1) — m037 has run: the cover gets a description field. */
  altSupported?: boolean
}

export function UploadSongForm({ userId, contractDefault, coverPicker = false, altSupported = false }: UploadSongFormProps) {
  // v0.11.58 — all visible strings + every aria-label + Suno help body
  // routed through the dictionary. The select options for song_type /
  // readiness / contract / genre render via `localize*()` helpers so
  // they swap between Hebrew and English without changing the underlying
  // VALUE that goes into Supabase (the option `value=` attribute stays
  // the canonical enum code or Hebrew genre string).
  const { t } = useTranslation()
  const upload = useUploadSong(userId, contractDefault, coverPicker, altSupported)
  const { step, setStep, error } = upload

  // Stable ids for label↔input pairing across the multi-step form
  // (see `uploadFieldIds`).
  const baseId = useId()
  const id = uploadFieldIds(baseId)

  return (
    <div className="max-w-2xl mx-auto space-y-8">
      {/* Step indicator */}
      <StepIndicator step={step} setStep={setStep} />

      {error && (
        <div
          id={id.error}
          role="alert"
          aria-live="assertive"
          className="bg-red-500/10 border border-red-500/30 rounded-xl p-4 text-red-400 text-sm"
        >
          <p className="font-semibold mb-1">{t('upload.error_label')}</p>
          <p>{error}</p>
        </div>
      )}

      {/* Step 1: Basic Info */}
      {step === 1 && <BasicInfoStep id={id} upload={upload} />}

      {/* Step 2: Media */}
      {step === 2 && <MediaStep id={id} upload={upload} />}

      {/* Step 3: Review */}
      {step === 3 && <ReviewStep upload={upload} />}
    </div>
  )
}
