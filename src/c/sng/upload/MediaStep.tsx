'use client'

import { Upload, Link, Music2 } from 'lucide-react'
import { FILE_LIMITS } from '@/lib/constants'
import { cn } from '@/lib/utils'
import { HelpTooltip } from '@/c/ui/HelpTooltip'
import { useTranslation } from '@/i18n/I18nProvider'
import { INPUT_CLASS as inputClass, type UploadFieldIds } from './form'
import type { UploadSongState } from './useUploadSong'

/**
 * src/c/sng/upload/MediaStep.tsx  (v0.11.93)
 *
 * Step 2 of `<UploadSongForm>`: cover image, audio file, and the
 * YouTube / Spotify / Suno links. Split out of `UploadSongForm.tsx` in
 * v0.11.93 (status-board C-6). Markup moved verbatim.
 *
 * Behaviour lock: `src/test/upload-song-form.render.test.tsx`.
 */

interface MediaStepProps {
  id: UploadFieldIds
  upload: UploadSongState
}

export function MediaStep({ id, upload }: MediaStepProps) {
  const { t } = useTranslation()
  const { form, set, coverPreview, audioFile, handleCover, handleAudio, setStep } = upload

  return (
    <div className="glass rounded-2xl p-6 space-y-4">
      <h2 className="text-lg font-semibold text-white">{t('upload.step2_heading')}</h2>

      {/* Cover — the visible label intentionally wraps the dropzone:
          clicking anywhere in the dotted-border area opens the file
          picker. The actual <input type="file"> is sr-only (not
          `hidden`) so it remains in the focus order for keyboard
          users; Tab lands on it and Space/Enter opens the picker. */}
      <div>
        <label htmlFor={id.cover} className="block text-sm text-white/65 mb-2">{t('upload.cover_section')}</label>
        <label
          htmlFor={id.cover}
          className={cn(
            'flex flex-col items-center justify-center border-2 border-dashed rounded-xl cursor-pointer transition-colors',
            coverPreview ? 'border-cyan-400/50 bg-cyan-400/5' : 'border-white/10 bg-white/5 hover:border-white/30',
          )}
        >
          {coverPreview ? (
            <img src={coverPreview} alt="" className="w-full h-40 object-cover rounded-xl" />
          ) : (
            <div className="py-8 text-center">
              <Upload className="w-8 h-8 text-white/65 mx-auto mb-2" aria-hidden="true" />
              <p className="text-sm text-white/65">{t('upload.cover_upload_hint')}</p>
            </div>
          )}
          <input
            id={id.cover}
            type="file"
            accept="image/*"
            onChange={handleCover}
            className="sr-only"
            aria-label={t('upload.cover_input_aria')}
          />
        </label>
      </div>

      {/* Audio file */}
      <div>
        <label htmlFor={id.audio} className="block text-sm text-white/65 mb-2">{t('upload.audio_section')}</label>
        <label
          htmlFor={id.audio}
          className={cn(
            'flex items-center gap-3 p-4 border-2 border-dashed rounded-xl cursor-pointer transition-colors',
            audioFile ? 'border-cyan-400/50 bg-cyan-400/5' : 'border-white/10 bg-white/5 hover:border-white/30',
          )}
        >
          <Music2
            className={cn('w-5 h-5 flex-shrink-0', audioFile ? 'text-cyan-400' : 'text-white/65')}
            aria-hidden="true"
          />
          <span className="text-sm text-white/65 truncate">
            {audioFile ? audioFile.name : t('upload.audio_upload_hint').replace('{mb}', String(FILE_LIMITS.AUDIO_MAX_MB))}
          </span>
          <input
            id={id.audio}
            type="file"
            accept="audio/*"
            onChange={handleAudio}
            className="sr-only"
            aria-label={t('upload.audio_input_aria').replace('{mb}', String(FILE_LIMITS.AUDIO_MAX_MB))}
          />
        </label>
      </div>

      {/* Or links */}
      <div className="relative flex items-center gap-4">
        <div className="flex-1 h-px bg-white/10" />
        <span className="text-xs text-white/65">{t('upload.or_links')}</span>
        <div className="flex-1 h-px bg-white/10" />
      </div>

      <div>
        <label htmlFor={id.youtube} className="block text-sm text-white/65 mb-1">
          <span lang="en">YouTube</span>
        </label>
        <div className="relative">
          <Link className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/65" aria-hidden="true" />
          <input
            id={id.youtube}
            value={form.youtube_url}
            onChange={(e) => set('youtube_url', e.target.value)}
            placeholder="https://youtube.com/watch?v=..."
            className={`${inputClass} pr-9`}
            dir="ltr"
          />
        </div>
      </div>

      <div>
        <label htmlFor={id.spotify} className="block text-sm text-white/65 mb-1">
          <span lang="en">Spotify</span>
        </label>
        <div className="relative">
          <Link className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/65" aria-hidden="true" />
          <input
            id={id.spotify}
            value={form.spotify_url}
            onChange={(e) => set('spotify_url', e.target.value)}
            placeholder="https://open.spotify.com/track/..."
            className={`${inputClass} pr-9`}
            dir="ltr"
          />
        </div>
      </div>

      {/* 0.11.50 — Suno now requires TWO URLs.
          Background: the same Suno URL cannot serve both as a
          link to the song's page on Suno's site AND as a
          working iframe player. Suno's "song page" URL only
          works as a link; their "embed" URL (from Share →
          Embed) only works as an iframe src. Asking the user
          for both decouples the two roles cleanly. Each input
          carries a `?` tooltip explaining which URL belongs
          where, with a concrete example. Either field can
          stand alone (the player and the link will simply
          degrade in the missing direction) — both filled in
          gives the best UX. */}
      <div className="space-y-3">
        <div className="text-sm font-medium text-white/70 inline-flex items-center gap-1.5">
          <span lang="en">Suno</span>
          <HelpTooltip
            label={t('upload.suno_explain_aria')}
            text={t('upload.suno_explain_body')}
          />
        </div>

        <div>
          <label htmlFor={id.suno} className="flex items-center gap-1.5 text-sm text-white/65 mb-1">
            <span>{t('upload.suno_page_field')}<span lang="en">Suno</span></span>
            <HelpTooltip
              label={t('upload.suno_page_help_aria')}
              text={t('upload.suno_page_help_body')}
            />
          </label>
          <div className="relative">
            <Link className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/65" aria-hidden="true" />
            <input
              id={id.suno}
              value={form.suno_url}
              onChange={(e) => set('suno_url', e.target.value)}
              placeholder="https://suno.com/song/..."
              className={`${inputClass} pr-9`}
              dir="ltr"
            />
          </div>
        </div>

        <div>
          <label htmlFor={id.sunoEmbed} className="flex items-center gap-1.5 text-sm text-white/65 mb-1">
            <span>{t('upload.suno_embed_field')}<span lang="en">Suno</span></span>
            <HelpTooltip
              label={t('upload.suno_embed_help_aria')}
              text={t('upload.suno_embed_help_body')}
            />
          </label>
          <div className="relative">
            <Link className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/65" aria-hidden="true" />
            <input
              id={id.sunoEmbed}
              value={form.suno_embed_url}
              onChange={(e) => set('suno_embed_url', e.target.value)}
              placeholder={t('upload.suno_embed_ph')}
              aria-describedby={id.sunoEmbedHelp}
              className={`${inputClass} pr-9`}
              dir="ltr"
            />
          </div>
          <p id={id.sunoEmbedHelp} className="text-xs text-white/65 mt-1">
            {t('upload.suno_embed_help_below')}
          </p>
        </div>
      </div>

      <div className="flex gap-3">
        <button type="button" onClick={() => setStep(1)} className="btn-ghost flex-1">{t('upload.back_btn')}</button>
        <button type="button" onClick={() => setStep(3)} className="btn-cyan flex-1">{t('upload.next_btn')}</button>
      </div>
    </div>
  )
}
