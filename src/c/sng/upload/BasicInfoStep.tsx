'use client'

import { BehindHint } from '@/c/sng/behind/BehindHint'
import { X, Plus } from 'lucide-react'
import {
  GENRES,
  SONG_TYPE_LABELS,
  READINESS_LABELS,
  LYRICS_LANG_OPTIONS,
  localizeGenre,
  localizeSongType,
  localizeReadiness,
  localizeLyricsLang,
} from '@/lib/constants'
import { ContractTypePicker } from '@/c/deals/ContractTypePicker'
import type { SongType, ReadinessType } from '@/t/database'
import { useTranslation } from '@/i18n/I18nProvider'
import { INPUT_CLASS as inputClass, type UploadFieldIds } from './form'
import type { UploadSongState } from './useUploadSong'
import { KindChooser } from './KindChooser'
import { LyricsSourcePicker } from './LyricsSourcePicker'

/**
 * src/c/sng/upload/BasicInfoStep.tsx  (v0.11.93)
 *
 * Step 1 of `<UploadSongForm>`: title, description, lyrics + lyrics
 * language, type / genre / readiness / contract, tags and the public
 * toggle. Split out of `UploadSongForm.tsx` in v0.11.93 (status-board
 * C-6). Markup moved verbatim; the tag-remove handler is now the
 * hook's `removeTag`.
 *
 * v0.11.95 — starts with "what are you uploading?" (`KindChooser`).
 * Lyrics only: the lyrics are required and the type is fixed. A
 * version of someone's lyrics: the lyrics fields give way to
 * `LyricsSourcePicker`. "Next" says why it is disabled.
 *
 * Behaviour lock: `src/test/upload-song-form.render.test.tsx`.
 */

interface BasicInfoStepProps {
  id: UploadFieldIds
  upload: UploadSongState
}

export function BasicInfoStep({ id, upload }: BasicInfoStepProps) {
  const { t, locale } = useTranslation()
  const { form, set, error, tags, tagInput, setTagInput, addTag, removeTag, setStep, kind, step1Block } = upload
  const ownLyrics = kind !== 'lyrics_version'
  const songTypes = (Object.keys(SONG_TYPE_LABELS) as SongType[]).filter((k) => k !== 'lyrics_only')
  const { contractDefault } = upload
  const contractHint = !contractDefault.supported
    ? t('rights.upload_hint_plain')
    : contractDefault.value === null
      ? t('rights.upload_hint_no_default')
      : form.contract_type === contractDefault.value
        ? t('rights.upload_hint_default')
        : t('rights.upload_hint_own')

  return (
    <div className="glass rounded-2xl p-6 space-y-4">
      <h2 className="text-lg font-semibold text-white">{t('upload.step1_heading')}</h2>

      <KindChooser upload={upload} name={`${id.title}-kind`} />

      <div>
        <label htmlFor={id.title} className="block text-sm text-white/65 mb-1">
          {t('upload.field_title_short')} <span aria-hidden="true">*</span>
          <span className="sr-only">{t('upload.required_marker')}</span>
        </label>
        <input
          id={id.title}
          value={form.title}
          onChange={(e) => set('title', e.target.value)}
          placeholder={t('upload.field_title_ph')}
          required
          aria-required="true"
          aria-invalid={!!error && !form.title.trim()}
          className={inputClass}
        />
      </div>

      <div>
        <label htmlFor={id.description} className="block text-sm text-white/65 mb-1">{t('upload.field_description_short')}</label>
        <textarea
          id={id.description}
          value={form.description}
          onChange={(e) => set('description', e.target.value)}
          rows={3}
          placeholder={t('upload.field_description_ph')}
          className={`${inputClass} resize-none`}
        />
      </div>

      {kind === 'lyrics_version' && <LyricsSourcePicker id={id} upload={upload} />}

      {ownLyrics && (<>
      <div>
        <label htmlFor={id.lyrics} className="block text-sm text-white/65 mb-1">
          {t('upload.field_lyrics_short')}
          {kind === 'lyrics' && (<> <span aria-hidden="true">*</span><span className="sr-only">{t('upload.required_marker')}</span></>)}
        </label>
        <textarea
          id={id.lyrics}
          value={form.lyrics}
          onChange={(e) => set('lyrics', e.target.value)}
          rows={6}
          placeholder={t('upload.field_lyrics_ph')}
          aria-describedby={id.lyricsHelp}
          aria-required={kind === 'lyrics' ? 'true' : undefined}
          className={`${inputClass} resize-none`}
          dir="rtl"
        />
        <p id={id.lyricsHelp} className="text-xs text-white/65 mt-1">
          {t('upload.lyrics_help_full')}
        </p>
        {/* v0.11.142 — "Behind the song" waits after publishing (shown once m033 ran). */}
        <BehindHint />
      </div>

      {/*
        Lyrics language picker — v0.11.63.

        Drives `lyrics_lang` on the row, which drives
        `<pre lang={…}>` on the song detail page so screen-reader
        voices pronounce the lyric in the correct language. Empty
        value ("not specified") is stored as NULL — the lyric
        block then inherits the page's `<html lang>`, same as
        v0.11.62 behaviour.

        The list is curated (he/en/ar/ru/es/fr/yi/la/mul) — see
        LYRICS_LANG_OPTIONS in `src/lib/constants.ts`. Adding a
        language is a one-line edit there; no DB migration
        needed because the column accepts any ≤16-char string.
      */}
      <div>
        <label htmlFor={id.lyricsLang} className="block text-sm text-white/65 mb-1">
          {t('upload.field_lyrics_lang')}
        </label>
        <select
          id={id.lyricsLang}
          value={form.lyrics_lang}
          onChange={(e) => set('lyrics_lang', e.target.value)}
          aria-describedby={id.lyricsLangHelp}
          className={inputClass}
        >
          <option value="">{t('upload.lyrics_lang_unspecified')}</option>
          {LYRICS_LANG_OPTIONS.map((code) => (
            <option key={code} value={code}>
              {localizeLyricsLang(code, locale)}
            </option>
          ))}
        </select>
        <p id={id.lyricsLangHelp} className="text-xs text-white/65 mt-1">
          {t('upload.lyrics_lang_help')}
        </p>
      </div>
      </>)}

      <div className="grid grid-cols-2 gap-4">
        {kind !== 'lyrics' && (
        <div>
          <label htmlFor={id.songType} className="block text-sm text-white/65 mb-1">{t('upload.field_song_type_short')}</label>
          <select id={id.songType} value={form.song_type} onChange={(e) => set('song_type', e.target.value)} className={inputClass}>
            {songTypes.map((k) => <option key={k} value={k}>{localizeSongType(k, locale)}</option>)}
          </select>
        </div>
        )}
        <div>
          <label htmlFor={id.genre} className="block text-sm text-white/65 mb-1">{t('upload.field_genre_short')}</label>
          <select id={id.genre} value={form.genre} onChange={(e) => set('genre', e.target.value)} className={inputClass}>
            <option value="">{t('upload.genre_pick')}</option>
            {GENRES.map((g) => <option key={g} value={g}>{localizeGenre(g, locale)}</option>)}
          </select>
        </div>
      </div>

      <div>
        <label htmlFor={id.readiness} className="block text-sm text-white/65 mb-1">{t('upload.field_readiness_short')}</label>
        <select id={id.readiness} value={form.readiness} onChange={(e) => set('readiness', e.target.value)} className={inputClass}>
          {(Object.keys(READINESS_LABELS) as ReadinessType[]).map((k) => <option key={k} value={k}>{localizeReadiness(k, locale)}</option>)}
        </select>
      </div>

      {/* v0.11.125 (R-1) — visible choices + "?" instead of a drop-down;
          the person's default is filled in and marked. */}
      <ContractTypePicker
        legend={t('upload.field_contract_short')}
        value={form.contract_type}
        onChange={(v) => v && set('contract_type', v)}
        defaultType={contractDefault.value}
        hint={contractHint}
      />

      {/* Tags */}
      <div>
        <label htmlFor={id.tagInput} className="block text-sm text-white/65 mb-1">{t('upload.field_tags_short')}</label>
        <div className="flex gap-2 mb-2">
          <input
            id={id.tagInput}
            value={tagInput}
            onChange={(e) => setTagInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addTag())}
            placeholder={t('upload.tag_add_ph')}
            className="input-glass flex-1"
          />
          <button
            type="button"
            onClick={addTag}
            aria-label={t('upload.tag_add_aria')}
            className="btn-ghost p-2"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
        <div className="flex flex-wrap gap-2" role="list" aria-label={t('upload.tags_selected_aria')}>
          {tags.map((tag) => (
            <span key={tag} className="badge flex items-center gap-1" role="listitem">
              {tag}
              <button
                type="button"
                onClick={() => removeTag(tag)}
                aria-label={t('upload.tag_remove_aria').replace('{tag}', tag)}
                className="p-1 -m-1 rounded inline-flex items-center justify-center"
              >
                <X className="w-3 h-3" aria-hidden="true" />
              </button>
            </span>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-3">
        <label htmlFor={id.isPublic} className="relative inline-flex items-center cursor-pointer">
          <input
            id={id.isPublic}
            type="checkbox"
            checked={form.is_public}
            onChange={(e) => set('is_public', e.target.checked)}
            className="sr-only peer"
            aria-label={form.is_public ? t('upload.toggle_public') : t('upload.toggle_private')}
          />
          {/*
            v0.11.58 — toggle switch is now direction-aware.
            Previously the thumb used `after:right-0.5` (start
            edge in RTL — top-right of the track when off) AND
            `peer-checked:after:translate-x-5` (a +20px PHYSICAL
            translate-x). That positive translate would move the
            thumb 20px to the screen-right regardless of page
            direction, which means in RTL the on-state thumb
            rendered OFF the track to the right (the track is
            only 40px wide and the thumb already sat with its
            right edge 2px in from the right). The bug was
            visible-by-careful-inspection in production; users
            noticed the on-state was "missing" the thumb.

            Fix: use the logical `after:start-0.5` for the off
            position (= right-0.5 in RTL, left-0.5 in LTR) and
            add an `rtl:` variant that flips the translate
            direction. Net behaviour:
              • LTR off → thumb at left edge.
              • LTR on  → thumb slides right (translate-x +5).
              • RTL off → thumb at right edge.
              • RTL on  → thumb slides left (translate-x -5).
            Both directions now slide the thumb TOWARD the
            track's trailing edge when checked, which is the
            universal on-state convention.
          */}
          <div className="w-10 h-5 bg-white/10 rounded-full peer peer-checked:after:translate-x-5 rtl:peer-checked:after:-translate-x-5 peer-checked:bg-cyan-500 peer-focus-visible:ring-2 peer-focus-visible:ring-cyan-400 peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-[#06060A] after:content-[''] after:absolute after:top-0.5 after:start-0.5 after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all" />
        </label>
        <span className="text-sm text-white/65" aria-hidden="true">{form.is_public ? t('upload.toggle_public') : t('upload.toggle_private')}</span>
      </div>

      {step1Block && <p id={id.step1Hint} className="text-xs text-white/65">{t(step1Block)}</p>}
      <button
        type="button"
        onClick={() => setStep(2)}
        disabled={!!step1Block}
        aria-describedby={step1Block ? id.step1Hint : undefined}
        className="btn-cyan w-full"
      >
        {t('upload.next_btn')}
      </button>
    </div>
  )
}
