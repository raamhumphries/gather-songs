'use client'

import { Upload, Link, Music2 } from 'lucide-react'
import { FILE_LIMITS } from '@/lib/constants'
import { cn } from '@/lib/utils'
import { HelpTooltip } from '@/c/ui/HelpTooltip'
import { useTranslation } from '@/i18n/I18nProvider'
import { INPUT_CLASS as inputClass, type UploadFieldIds } from './form'
import type { UploadSongState } from './useUploadSong'
import { MediaLinkProblem } from '../MediaLinkProblem'
import { CoverPicker } from '@/c/sng/CoverPicker'
import { ImageAltInput } from '@/c/ui/ImageAltInput'

/**
 * src/c/sng/upload/MediaStep.tsx  (v0.11.93)
 *
 * Step 2 of `<UploadSongForm>`: cover image, audio file, and the
 * YouTube / Spotify / Suno links. Split out of `UploadSongForm.tsx` in
 * v0.11.93 (status-board C-6). Markup moved verbatim.
 *
 * v0.11.95 — lyrics only: just the cover (no audio is asked of a
 * writer). Otherwise every link is checked as it is typed: one that
 * won't play shows what to do under the field and blocks "next", and
 * "next" also needs at least one playable source.
 *
 * Behaviour lock: `src/test/upload-song-form.render.test.tsx`.
 */

interface MediaStepProps {
  id: UploadFieldIds
  upload: UploadSongState
}

export function MediaStep({ id, upload }: MediaStepProps) {
  const { t } = useTranslation()
  const { form, set, coverPreview, audioFile, handleCover, handleAudio, setStep, kind, linkErrors, step2Block, coverPicker, coverAlt } = upload
  const err = (key: keyof typeof linkErrors) => ({
    'aria-invalid': linkErrors[key] ? true : undefined,
    'aria-describedby': linkErrors[key] ? `${id[key]}-problem` : undefined,
  })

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
            <img src={coverPreview} alt={coverAlt?.value.trim() ?? ''} className="w-full h-40 object-cover rounded-xl" />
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
        {/* v0.11.149 (A11Y-1, m037) — what the picture shows, for screen readers. */}
        {coverPreview && coverAlt && (
          <div className="mt-3"><ImageAltInput value={coverAlt.value} onChange={coverAlt.onChange} /></div>
        )}
      </div>

      {/* v0.11.133 (CV-2) — the owner picks the generated cover (after m031). */}
      {coverPicker && (
        <CoverPicker
          songId={coverPicker.songId}
          genre={form.genre || null}
          value={coverPicker.value}
          onChange={coverPicker.onChange}
          hasImage={!!coverPreview}
          uploadContext
        />
      )}

      {kind === 'lyrics' ? (
        <p className="text-sm text-white/65">{t('upload.lyrics_kind_media_note')}</p>
      ) : (<>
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
            {...err('youtube')}
          />
        </div>
        <MediaLinkProblem id={`${id.youtube}-problem`} messageKey={linkErrors.youtube} />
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
            {...err('spotify')}
          />
        </div>
        <MediaLinkProblem id={`${id.spotify}-problem`} messageKey={linkErrors.spotify} />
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
              {...err('suno')}
            />
          </div>
          <MediaLinkProblem id={`${id.suno}-problem`} messageKey={linkErrors.suno} />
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
              aria-describedby={linkErrors.sunoEmbed ? `${id.sunoEmbed}-problem ${id.sunoEmbedHelp}` : id.sunoEmbedHelp}
              aria-invalid={linkErrors.sunoEmbed ? true : undefined}
              className={`${inputClass} pr-9`}
              dir="ltr"
            />
          </div>
          <MediaLinkProblem id={`${id.sunoEmbed}-problem`} messageKey={linkErrors.sunoEmbed} />
          <p id={id.sunoEmbedHelp} className="text-xs text-white/65 mt-1">
            {t('upload.suno_embed_help_below')}
          </p>
        </div>
      </div>
      </>)}

      {step2Block && <p id={id.step2Hint} className="text-xs text-white/65">{t(step2Block)}</p>}
      <div className="flex gap-3">
        <button type="button" onClick={() => setStep(1)} className="btn-ghost flex-1">{t('upload.back_btn')}</button>
        <button
          type="button"
          onClick={() => setStep(3)}
          disabled={!!step2Block}
          aria-describedby={step2Block ? id.step2Hint : undefined}
          className="btn-cyan flex-1"
        >
          {t('upload.next_btn')}
        </button>
      </div>
    </div>
  )
}
