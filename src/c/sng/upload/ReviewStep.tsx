'use client'

import { localizeSongType, localizeReadiness, localizeContractLabel } from '@/lib/constants'
import { useTranslation } from '@/i18n/I18nProvider'
import type { UploadSongState } from './useUploadSong'

/**
 * src/c/sng/upload/ReviewStep.tsx  (v0.11.93)
 *
 * Step 3 of `<UploadSongForm>`: read-only summary + submit. Split out
 * of `UploadSongForm.tsx` in v0.11.93 (status-board C-6). Markup moved
 * verbatim.
 *
 * Behaviour lock: `src/test/upload-song-form.render.test.tsx`.
 */

interface ReviewStepProps {
  upload: UploadSongState
}

export function ReviewStep({ upload }: ReviewStepProps) {
  const { t, locale } = useTranslation()
  const { form, audioFile, loading, submit, setStep } = upload

  return (
    <div className="glass rounded-2xl p-6 space-y-4">
      <h2 className="text-lg font-semibold text-white">{t('upload.step3_heading')}</h2>

      <div className="space-y-2 text-sm">
        <div className="flex justify-between py-2 border-b border-white/5">
          <span className="text-white/50">{t('upload.review_name')}</span>
          <span className="text-white">{form.title}</span>
        </div>
        <div className="flex justify-between py-2 border-b border-white/5">
          <span className="text-white/50">{t('upload.review_type')}</span>
          <span className="text-white">{localizeSongType(form.song_type, locale)}</span>
        </div>
        <div className="flex justify-between py-2 border-b border-white/5">
          <span className="text-white/50">{t('upload.review_genre')}</span>
          <span className="text-white">{form.genre || '—'}</span>
        </div>
        <div className="flex justify-between py-2 border-b border-white/5">
          <span className="text-white/50">{t('upload.review_readiness')}</span>
          <span className="text-white">{localizeReadiness(form.readiness, locale)}</span>
        </div>
        <div className="flex justify-between py-2 border-b border-white/5">
          <span className="text-white/50">{t('upload.review_contract')}</span>
          <span className="text-white">{localizeContractLabel(form.contract_type, locale)}</span>
        </div>
        <div className="flex justify-between py-2 border-b border-white/5">
          <span className="text-white/50">{t('upload.review_audio')}</span>
          <span className="text-white">{audioFile ? '✓ ' + audioFile.name : '—'}</span>
        </div>
        <div className="flex justify-between py-2">
          <span className="text-white/50">{t('upload.review_visibility')}</span>
          <span className="text-white">{form.is_public ? t('upload.review_visibility_pub') : t('upload.review_visibility_priv')}</span>
        </div>
      </div>

      <div className="flex gap-3">
        <button onClick={() => setStep(2)} className="btn-ghost flex-1">{t('upload.back_btn')}</button>
        <button onClick={submit} disabled={loading} className="btn-cyan flex-1">
          {loading ? t('upload.submitting') : t('upload.submit_btn')}
        </button>
      </div>
    </div>
  )
}
