'use client'

import { useState, useId } from 'react'
import { useRouter } from 'next/navigation'
import { Upload, Link, Music2, X, Plus } from 'lucide-react'
import { createClient } from '@/lib/sb/client'
import {
  GENRES,
  SONG_TYPE_LABELS,
  READINESS_LABELS,
  CONTRACT_LABELS,
  FILE_LIMITS,
  LYRICS_LANG_OPTIONS,
  localizeGenre,
  localizeSongType,
  localizeReadiness,
  localizeContractLabel,
  localizeLyricsLang,
} from '@/lib/constants'
import type { SongType, ReadinessType, ContractType } from '@/t/database'
import { generateStoragePath, normalizeSunoEmbedInput } from '@/lib/utils'
import { cn } from '@/lib/utils'
import { HelpTooltip } from '@/c/ui/HelpTooltip'
import { useTranslation } from '@/i18n/I18nProvider'
import { localePath } from '@/lib/seo'

interface UploadSongFormProps {
  userId: string
}

export function UploadSongForm({ userId }: UploadSongFormProps) {
  // v0.11.58 — all visible strings + every aria-label + Suno help body
  // routed through the dictionary. The select options for song_type /
  // readiness / contract / genre render via `localize*()` helpers so
  // they swap between Hebrew and English without changing the underlying
  // VALUE that goes into Supabase (the option `value=` attribute stays
  // the canonical enum code or Hebrew genre string).
  const { t, locale } = useTranslation()
  const router = useRouter()
  const supabase = createClient()

  const [step, setStep] = useState(1)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  // Stable ids for label↔input pairing across the multi-step form.
  // All step-1 / step-2 / step-3 inputs derive their id from this
  // base so screen readers can announce each label correctly.
  const baseId = useId()
  const id = {
    title: `${baseId}-title`,
    description: `${baseId}-description`,
    lyrics: `${baseId}-lyrics`,
    lyricsLang: `${baseId}-lyrics-lang`,
    songType: `${baseId}-song-type`,
    genre: `${baseId}-genre`,
    readiness: `${baseId}-readiness`,
    contract: `${baseId}-contract`,
    tagInput: `${baseId}-tag-input`,
    cover: `${baseId}-cover`,
    audio: `${baseId}-audio`,
    youtube: `${baseId}-youtube`,
    spotify: `${baseId}-spotify`,
    suno: `${baseId}-suno`,
    sunoEmbed: `${baseId}-suno-embed`,
    isPublic: `${baseId}-is-public`,
    lyricsHelp: `${baseId}-lyrics-help`,
    lyricsLangHelp: `${baseId}-lyrics-lang-help`,
    sunoEmbedHelp: `${baseId}-suno-embed-help`,
    error: `${baseId}-error`,
  }

  const [form, setForm] = useState({
    title: '',
    description: '',
    lyrics: '',
    // v0.11.63 — empty string represents "language unknown" in
    // the form. We coerce to NULL on insert so the DB stores
    // either a real BCP-47 tag or NULL (never the empty string).
    lyrics_lang: '',
    song_type: 'complete_song' as SongType,
    genre: '',
    readiness: 'draft' as ReadinessType,
    contract_type: 'A' as ContractType,
    youtube_url: '',
    spotify_url: '',
    // 0.11.50 — Suno is now two separate URLs. See the form
    // section below for the help tooltips that explain why.
    suno_url: '',
    suno_embed_url: '',
    is_public: true,
  })
  const [tags, setTags] = useState<string[]>([])
  const [tagInput, setTagInput] = useState('')
  const [audioFile, setAudioFile] = useState<File | null>(null)
  const [coverFile, setCoverFile] = useState<File | null>(null)
  const [coverPreview, setCoverPreview] = useState<string | null>(null)

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const set = (k: string, v: any) => setForm((f) => ({ ...f, [k]: v } as typeof f))

  const addTag = () => {
    const t = tagInput.trim()
    if (t && !tags.includes(t) && tags.length < 10) {
      setTags([...tags, t])
      setTagInput('')
    }
  }

  const handleCover = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    
    // Validate file size (5MB)
    if (file.size > 5 * 1024 * 1024) {
      setError(t('upload.err_cover_too_big'))
      return
    }
    
    // Validate file type
    if (!file.type.startsWith('image/')) {
      setError(t('upload.err_cover_not_image'))
      return
    }
    
    setCoverFile(file)
    setCoverPreview(URL.createObjectURL(file))
  }

  const handleAudio = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    // Validate file size (20MB per platform rules)
    if (file.size > FILE_LIMITS.AUDIO_MAX_BYTES) {
      setError(t('upload.err_audio_too_big').replace('{mb}', String(FILE_LIMITS.AUDIO_MAX_MB)))
      return
    }

    // Validate file type
    if (!file.type.startsWith('audio/')) {
      setError(t('upload.err_audio_not_audio'))
      return
    }

    setError('')
    setAudioFile(file)
  }

  async function submit() {
    if (!form.title.trim()) {
      setError(t('upload.err_title_required'))
      return
    }

    setLoading(true)
    setError('')

    try {
      // Step 0: Ensure a profile row exists (defensive fallback).
      const { data: existingProfile } = await supabase
        .from('profiles')
        .select('id')
        .eq('id', userId)
        .maybeSingle()

      if (!existingProfile) {
        const { error: profileError } = await supabase
          .from('profiles')
          .upsert({ id: userId, username: `user_${userId.substring(0, 8)}` } as never, {
            onConflict: 'id',
            ignoreDuplicates: true,
          })
        if (profileError) {
          throw new Error(t('upload.err_profile_create').replace('{message}', profileError.message))
        }
      }

      // Step 1: Upload cover if provided.
      let cover_url: string | null = null
      if (coverFile) {
        const path = generateStoragePath(userId, `tmp_${Date.now()}`, coverFile.name)
        const { error: uploadError } = await supabase.storage
          .from('song-covers')
          .upload(path, coverFile, { upsert: true })
        if (uploadError) {
          throw new Error(t('upload.err_cover_upload').replace('{message}', uploadError.message))
        }
        const { data: urlData } = supabase.storage.from('song-covers').getPublicUrl(path)
        cover_url = urlData.publicUrl
      }

      // Step 2: Create the song record (form already includes lyrics).
      // 0.11.50 — `suno_embed_url` may have been pasted as an entire
      // `<iframe …>` HTML snippet from Suno's Share → Embed dialog.
      // Normalise it down to just the iframe src before storing so the
      // page-side iframe renderer doesn't have to special-case it.
      // Empty Suno fields are stored as NULL so the helpers downstream
      // can use simple truthy checks (avoids the "" vs null trap).
      const sunoUrlTrimmed = form.suno_url.trim() || null
      const sunoEmbedNormalized = normalizeSunoEmbedInput(form.suno_embed_url) || null
      // v0.11.63 — coerce empty-string lyrics_lang to NULL so the
      // DB stores either a real BCP-47 tag or NULL, never "".
      const lyricsLangNormalized = form.lyrics_lang.trim() || null
      const songData = {
        ...form,
        suno_url: sunoUrlTrimmed,
        suno_embed_url: sunoEmbedNormalized,
        lyrics_lang: lyricsLangNormalized,
        owner_id: userId,
        cover_url,
      }
      const { data: song, error: songError } = (await supabase
        .from('songs')
        .insert(songData as never)
        .select()
        .single()) as { data: { id: string } | null; error: { message: string } | null }

      if (songError) {
        throw new Error(t('upload.err_song_create').replace('{message}', songError.message))
      }
      if (!song?.id) {
        throw new Error(t('upload.err_song_no_id'))
      }

      // Step 3: Upload audio file if provided (non-fatal if it fails).
      if (audioFile) {
        const path = generateStoragePath(userId, song.id, audioFile.name)
        const { error: audioError } = await supabase.storage
          .from('song-files')
          .upload(path, audioFile, { upsert: true })
        if (!audioError) {
          await supabase.from('song_files').insert({
            song_id: song.id,
            owner_id: userId,
            file_path: path,
            file_name: audioFile.name,
            file_type: audioFile.type,
            file_size_bytes: audioFile.size,
            is_primary: true,
          } as never)
        }
      }

      // Step 4: Add tags if provided (non-fatal).
      if (tags.length > 0) {
        await supabase
          .from('song_tags')
          .insert(tags.map((tag) => ({ song_id: song.id, tag })) as never)
      }

      router.push(localePath(`/songs/${song.id}`, locale))
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : t('upload.err_unexpected'))
    } finally {
      setLoading(false)
    }
  }

  const inputClass = 'input-glass w-full'

  return (
    <div className="max-w-2xl mx-auto space-y-8">
      {/* Step indicator */}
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
      {step === 1 && (
        <div className="glass rounded-2xl p-6 space-y-4">
          <h2 className="text-lg font-semibold text-white">{t('upload.step1_heading')}</h2>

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

          <div>
            <label htmlFor={id.lyrics} className="block text-sm text-white/65 mb-1">{t('upload.field_lyrics_short')}</label>
            <textarea
              id={id.lyrics}
              value={form.lyrics}
              onChange={(e) => set('lyrics', e.target.value)}
              rows={6}
              placeholder={t('upload.field_lyrics_ph')}
              aria-describedby={id.lyricsHelp}
              className={`${inputClass} resize-none`}
              dir="rtl"
            />
            <p id={id.lyricsHelp} className="text-xs text-white/65 mt-1">
              {t('upload.lyrics_help_full')}
            </p>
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

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor={id.songType} className="block text-sm text-white/65 mb-1">{t('upload.field_song_type_short')}</label>
              <select id={id.songType} value={form.song_type} onChange={(e) => set('song_type', e.target.value)} className={inputClass}>
                {(Object.keys(SONG_TYPE_LABELS) as SongType[]).map((k) => <option key={k} value={k}>{localizeSongType(k, locale)}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor={id.genre} className="block text-sm text-white/65 mb-1">{t('upload.field_genre_short')}</label>
              <select id={id.genre} value={form.genre} onChange={(e) => set('genre', e.target.value)} className={inputClass}>
                <option value="">{t('upload.genre_pick')}</option>
                {GENRES.map((g) => <option key={g} value={g}>{localizeGenre(g, locale)}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor={id.readiness} className="block text-sm text-white/65 mb-1">{t('upload.field_readiness_short')}</label>
              <select id={id.readiness} value={form.readiness} onChange={(e) => set('readiness', e.target.value)} className={inputClass}>
                {(Object.keys(READINESS_LABELS) as ReadinessType[]).map((k) => <option key={k} value={k}>{localizeReadiness(k, locale)}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor={id.contract} className="block text-sm text-white/65 mb-1">{t('upload.field_contract_short')}</label>
              <select id={id.contract} value={form.contract_type} onChange={(e) => set('contract_type', e.target.value)} className={inputClass}>
                {(Object.keys(CONTRACT_LABELS) as ContractType[]).map((k) => <option key={k} value={k}>{localizeContractLabel(k, locale)}</option>)}
              </select>
            </div>
          </div>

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
                    onClick={() => setTags(tags.filter((x) => x !== tag))}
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

          <button onClick={() => setStep(2)} disabled={!form.title.trim()} className="btn-cyan w-full">{t('upload.next_btn')}</button>
        </div>
      )}

      {/* Step 2: Media */}
      {step === 2 && (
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
            <button onClick={() => setStep(1)} className="btn-ghost flex-1">{t('upload.back_btn')}</button>
            <button onClick={() => setStep(3)} className="btn-cyan flex-1">{t('upload.next_btn')}</button>
          </div>
        </div>
      )}

      {/* Step 3: Review */}
      {step === 3 && (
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
      )}
    </div>
  )
}
