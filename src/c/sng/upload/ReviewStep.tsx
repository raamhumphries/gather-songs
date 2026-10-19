'use client'

import Link from 'next/link'
import { localizeGenre, localizeSongType, localizeReadiness, localizeContractLabel } from '@/lib/constants'
import { useTranslation } from '@/i18n/I18nProvider'
import { localePath } from '@/lib/seo'
import { personName } from '@/lib/lyricsSource'
import type { UploadSongState } from './useUploadSong'

/**
 * src/c/sng/upload/ReviewStep.tsx  (v0.11.93)
 *
 * Step 3 of `<UploadSongForm>`: read-only summary + submit. Split out
 * of `UploadSongForm.tsx` in v0.11.93 (status-board C-6). Markup moved
 * verbatim.
 *
 * v0.11.95 (U-5b) — the genre is localised like the other rows; when
 * the song saved but audio / tags failed, a notice + link to the song
 * replaces the buttons (a second submit would create a duplicate).
 *
 * Behaviour lock: `src/test/upload-song-form.render.test.tsx`.
 */

interface ReviewStepProps {
  upload: UploadSongState
}

export function ReviewStep({ upload }: ReviewStepProps) {
  const { t, locale } = useTranslation()
  const { form, audioFile, loading, submit, setStep, savedSongId, saveWarnings, kind, lyricsSource } = upload

  return (
    <div className="glass rounded-2xl p-6 space-y-4">
      <h2 className="text-lg font-semibold text-white">{t('upload.step3_heading')}</h2>

      <div className="space-y-2 text-sm">
        <div className="flex justify-between py-2 border-b border-white/5">
          <span className="text-white/50">{t('upload.review_kind')}</span>
          <span className="text-white">{t(`upload.kind_${kind}`)}</span>
        </div>
        {kind === 'lyrics_version' && lyricsSource && (
          <div className="flex justify-between gap-3 py-2 border-b border-white/5">
            <span className="text-white/50">{t('upload.review_lyrics_source')}</span>
            <span className="text-white text-end">
              {lyricsSource.title} · {personName(lyricsSource.writer, t('upload.lyrics_source_writer_unknown'))}
            </span>
          </div>
        )}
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
          <span className="text-white">{form.genre ? localizeGenre(form.genre, locale) : '—'}</span>
        </div>
        <div className="flex justify-between py-2 border-b border-white/5">
          <span className="text-white/50">{t('upload.review_readiness')}</span>
          <span className="text-white">{localizeReadiness(form.readiness, locale)}</span>
        </div>
        <div className="flex justify-between py-2 border-b border-white/5">
          <span className="text-white/50">{t('upload.review_contract')}</span>
          <span className="text-white">{localizeContractLabel(form.contract_type, locale)}</span>
        </div>
        {kind !== 'lyrics' && (
          <div className="flex justify-between py-2 border-b border-white/5">
            <span className="text-white/50">{t('upload.review_audio')}</span>
            <span className="text-white">{audioFile ? '✓ ' + audioFile.name : '—'}</span>
          </div>
        )}
        <div className="flex justify-between py-2">
          <span className="text-white/50">{t('upload.review_visibility')}</span>
          <span className="text-white">{form.is_public ? t('upload.review_visibility_pub') : t('upload.review_visibility_priv')}</span>
        </div>
      </div>

      {savedSongId ? (
        <div role="status" className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-4 space-y-3 text-sm">
          <p className="font-semibold text-amber-200">{t('upload.saved_with_warnings')}</p>
          <ul className="list-disc ps-5 space-y-1 text-white/80">
            {saveWarnings.map((w) => <li key={w}>{t(`upload.warn_${w}`)}</li>)}
          </ul>
          <Link href={localePath(`/songs/${savedSongId}`, locale)} className="btn-cyan w-full inline-block text-center">
            {t('upload.go_to_song')}
          </Link>
        </div>
      ) : (
        <div className="flex gap-3">
          <button type="button" onClick={() => setStep(2)} className="btn-ghost flex-1">{t('upload.back_btn')}</button>
          <button type="button" onClick={submit} disabled={loading} className="btn-cyan flex-1">
            {loading ? t('upload.submitting') : t('upload.submit_btn')}
          </button>
        </div>
      )}
    </div>
  )
}
