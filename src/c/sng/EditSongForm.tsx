'use client'

import { useState, useId } from 'react'
import { useRouter } from 'next/navigation'
import { X, Plus, Trash2 } from 'lucide-react'
import { createClient } from '@/lib/sb/client'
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
import { mediaLinkValue } from '@/lib/mediaLinks'
import { useMediaLinkChecks } from '@/lib/useMediaLinkChecks'
import { MediaLinkProblem } from '@/c/sng/MediaLinkProblem'
import { HelpTooltip } from '@/c/ui/HelpTooltip'
import { useTranslation } from '@/i18n/I18nProvider'
import { localePath } from '@/lib/seo'
import { ContractTypePicker } from '@/c/deals/ContractTypePicker'
import { ChangeReasonPicker } from '@/c/deals/ChangeReasonPicker'
import { ContractHistory } from '@/c/deals/ContractHistory'
import { RecordDownload } from '@/c/deals/RecordDownload'
import { SONG_REASONS, needsReason, saveSongContract, type ContractChange, type RightsReason } from '@/lib/rightsRecord'
import type { SongType, ReadinessType, ContractType } from '@/t/database'
import { CoverPicker } from '@/c/sng/CoverPicker'
import { ImageAltInput } from '@/c/ui/ImageAltInput'
import { cleanImageAlt } from '@/lib/imageAlt'
import { AUTO_COVER, coverChoiceUpdate, type CoverChoice } from '@/lib/covers'
import { BehindHint } from '@/c/sng/behind/BehindHint'

interface EditSongFormProps {
  song: {
    id: string
    title: string
    description?: string
    lyrics?: string
    // v0.11.63 — BCP-47 language tag for the lyric body. Optional
    // (NULL on the row → undefined on the form). Saved back to the
    // DB via the `lyrics_lang` column, applied as `<pre lang={…}>`
    // by SongLyrics so SR voices pronounce correctly.
    lyrics_lang?: string
    song_type: SongType
    genre?: string
    readiness: ReadinessType
    contract_type: ContractType
    youtube_url?: string
    spotify_url?: string
    suno_url?: string
    suno_embed_url?: string
    is_public: boolean
  }
  tags: string[]
  /**
   * v0.11.125 (m029 / OT-16) — the rights record: once it exists, a type
   * change goes through `set_song_contract_type` with a reason, and the
   * owner sees the song's history. Absent → saved as before.
   */
  rights?: { defaultType: ContractType | null; history: ContractChange[] }
  /** v0.11.133 (CV-2, m031 / OT-18) — the generated-cover choice; absent before m031. */
  cover?: { choice: CoverChoice; hasImage: boolean }
  /** v0.11.149 (A11Y-1, m037 / OT-28) — the uploaded cover's description; absent before m037 or without an uploaded cover. */
  coverAlt?: string
  /** v0.11.142 — the "Behind the song" page, once m033 (OT-22) ran. */
  behindHref?: string
}

export function EditSongForm({ song: initialSong, tags: initialTags, rights, cover, coverAlt: initialCoverAlt, behindHref }: EditSongFormProps) {
  // v0.11.58 — all visible strings + every aria-label + Hebrew error
  // fallbacks routed through the dictionary. `locale` flows into the
  // `localize*()` helpers so the select-option labels render in the
  // active language while the underlying VALUE (Hebrew canonical for
  // genres; canonical enum codes for type/readiness/contract) stays
  // stable, matching the DB persisted form.
  const { t, locale } = useTranslation()
  const router = useRouter()
  const supabase = createClient()

  const [form, setForm] = useState(initialSong)
  const [coverChoice, setCoverChoice] = useState<CoverChoice>(cover?.choice ?? AUTO_COVER)
  const [coverAlt, setCoverAlt] = useState(initialCoverAlt ?? '')
  const [tags, setTags] = useState<string[]>(initialTags)
  const [tagInput, setTagInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [reason, setReason] = useState<RightsReason | null>(null)
  const [reasonNote, setReasonNote] = useState('')
  const [reasonMissing, setReasonMissing] = useState(false)
  const askReason = !!rights && needsReason(initialSong.contract_type, form.contract_type)

  const baseId = useId()
  const id = {
    title: `${baseId}-title`,
    description: `${baseId}-description`,
    lyrics: `${baseId}-lyrics`,
    lyricsLang: `${baseId}-lyrics-lang`,
    lyricsLangHelp: `${baseId}-lyrics-lang-help`,
    songType: `${baseId}-song-type`,
    genre: `${baseId}-genre`,
    readiness: `${baseId}-readiness`,
    contract: `${baseId}-contract`,
    youtube: `${baseId}-youtube`,
    spotify: `${baseId}-spotify`,
    suno: `${baseId}-suno`,
    sunoEmbed: `${baseId}-suno-embed`,
    sunoEmbedHelp: `${baseId}-suno-embed-help`,
    tagInput: `${baseId}-tag-input`,
    isPublic: `${baseId}-is-public`,
    error: `${baseId}-error`,
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const set = (k: string, v: any) => setForm((f) => ({ ...f, [k]: v } as typeof f))

  // v0.11.95 — links that won't play can't be saved (same check as upload).
  const links = useMediaLinkChecks({
    youtube: form.youtube_url || '',
    spotify: form.spotify_url || '',
    suno: form.suno_url || '',
    sunoEmbed: form.suno_embed_url || '',
  })
  const linkProps = (key: 'youtube' | 'spotify' | 'suno') => ({
    'aria-invalid': links.errors[key] ? true : undefined,
    'aria-describedby': links.errors[key] ? `${id[key]}-problem` : undefined,
  })
  const saveBlock = links.blocked ? 'links.fix_before_next' : links.checking ? 'links.youtube_checking' : null

  const addTag = () => {
    const t = tagInput.trim()
    if (t && !tags.includes(t) && tags.length < 10) { setTags([...tags, t]); setTagInput('') }
  }

  async function save() {
    if (askReason && !reason) {
      setReasonMissing(true)
      setError(t('rights.reason_missing'))
      return
    }
    setLoading(true); setError('')
    try {
      // v0.11.95 — links are saved in their checked, canonical form (the
      // Suno embed is extracted from an <iframe> snippet, or derived from
      // the page link) — see `checkMediaLinks`.
      const r = links.checks.results
      // v0.11.63 — coerce empty-string lyrics_lang to NULL so the DB
      // stores either a real BCP-47 tag or NULL (never the empty
      // string). Matches the column CHECK in m017.
      const lyricsLangNormalized = (form.lyrics_lang || '').trim() || null

      const { error: err } = await supabase.from('songs').update({
        title: form.title, description: form.description, lyrics: form.lyrics, lyrics_lang: lyricsLangNormalized, song_type: form.song_type,
        genre: form.genre, readiness: form.readiness,
        // v0.11.125 — with the rights record the type changes only through
        // its RPC below (so the record gets the reason).
        ...(rights ? {} : { contract_type: form.contract_type }),
        youtube_url: mediaLinkValue(r.youtube), spotify_url: mediaLinkValue(r.spotify),
        suno_url: mediaLinkValue(r.suno), suno_embed_url: mediaLinkValue(r.sunoEmbed),
        is_public: form.is_public,
        ...(cover ? coverChoiceUpdate(coverChoice) : {}),
        ...(initialCoverAlt !== undefined ? { cover_alt: cleanImageAlt(coverAlt) } : {}),
      } as never).eq('id', form.id)
      if (err) throw err

      if (askReason) await saveSongContract(supabase, form.id, form.contract_type, { reason, note: reasonNote })

      await supabase.from('song_tags').delete().eq('song_id', form.id)
      if (tags.length > 0) await supabase.from('song_tags').insert(tags.map((tag) => ({ song_id: form.id, tag })) as never)

      router.push(localePath(`/songs/${form.id}`, locale))
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : t('edit.error_save_fb'))
    } finally { setLoading(false) }
  }

  async function deleteSong() {
    if (!confirm(t('edit.confirm_delete_simple'))) return
    setDeleting(true)
    await supabase.from('songs').delete().eq('id', form.id)
    router.push(localePath('/mine', locale))
  }

  const inputClass = 'input-glass w-full'

  return (
    <div className="glass rounded-2xl p-6 space-y-4">
      {error && (
        <div
          id={id.error}
          role="alert"
          aria-live="assertive"
          className="bg-red-500/10 border border-red-500/30 rounded-xl p-3 text-red-400 text-sm"
        >
          {error}
        </div>
      )}

      <div>
        <label htmlFor={id.title} className="block text-sm text-white/65 mb-1">
          {t('edit.field_title')} <span aria-hidden="true">*</span>
          <span className="sr-only">{t('edit.required_marker')}</span>
        </label>
        <input
          id={id.title}
          value={form.title}
          onChange={(e) => set('title', e.target.value)}
          className={inputClass}
          required
          aria-required="true"
        />
      </div>
      <div>
        <label htmlFor={id.description} className="block text-sm text-white/65 mb-1">{t('edit.field_description')}</label>
        <textarea
          id={id.description}
          value={form.description || ''}
          onChange={(e) => set('description', e.target.value)}
          rows={3}
          className={`${inputClass} resize-none`}
        />
      </div>
      <div>
        <label htmlFor={id.lyrics} className="block text-sm text-white/65 mb-1">{t('edit.field_lyrics')}</label>
        <textarea
          id={id.lyrics}
          value={form.lyrics || ''}
          onChange={(e) => set('lyrics', e.target.value)}
          rows={6}
          placeholder={t('edit.field_lyrics_placeholder')}
          className={`${inputClass} resize-none`}
          dir="rtl"
        />
        {behindHref && <BehindHint href={behindHref} />}
      </div>
      {/*
        Lyrics language picker — v0.11.63.

        See UploadSongForm for the rationale comment. The Edit-side
        equivalent: same options, same NULL coercion on save, value
        prefilled from `initialSong.lyrics_lang` via `useState`.
      */}
      <div>
        <label htmlFor={id.lyricsLang} className="block text-sm text-white/65 mb-1">
          {t('edit.field_lyrics_lang')}
        </label>
        <select
          id={id.lyricsLang}
          value={form.lyrics_lang || ''}
          onChange={(e) => set('lyrics_lang', e.target.value)}
          aria-describedby={id.lyricsLangHelp}
          className={inputClass}
        >
          <option value="">{t('edit.lyrics_lang_unspecified')}</option>
          {LYRICS_LANG_OPTIONS.map((code) => (
            <option key={code} value={code}>
              {localizeLyricsLang(code, locale)}
            </option>
          ))}
        </select>
        <p id={id.lyricsLangHelp} className="text-xs text-white/65 mt-1">
          {t('edit.lyrics_lang_help')}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor={id.songType} className="block text-sm text-white/65 mb-1">{t('edit.field_song_type')}</label>
          <select id={id.songType} value={form.song_type} onChange={(e) => set('song_type', e.target.value)} className={inputClass}>
            {(Object.keys(SONG_TYPE_LABELS) as SongType[]).map((k) => <option key={k} value={k}>{localizeSongType(k, locale)}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor={id.genre} className="block text-sm text-white/65 mb-1">{t('edit.field_genre')}</label>
          <select id={id.genre} value={form.genre || ''} onChange={(e) => set('genre', e.target.value)} className={inputClass}>
            <option value="">{t('edit.genre_pick')}</option>
            {GENRES.map((g) => <option key={g} value={g}>{localizeGenre(g, locale)}</option>)}
          </select>
        </div>
      </div>
      {cover && (
        <CoverPicker songId={form.id} genre={form.genre || null} value={coverChoice} onChange={setCoverChoice} hasImage={cover.hasImage} />
      )}
      {/* v0.11.149 (A11Y-1) — what the uploaded cover shows, for screen readers. */}
      {initialCoverAlt !== undefined && (
        <ImageAltInput value={coverAlt} onChange={setCoverAlt} disabled={loading} label={t('image_alt.label_song_cover')} />
      )}
      <div>
        <label htmlFor={id.readiness} className="block text-sm text-white/65 mb-1">{t('edit.field_readiness')}</label>
        <select id={id.readiness} value={form.readiness} onChange={(e) => set('readiness', e.target.value)} className={inputClass}>
          {(Object.keys(READINESS_LABELS) as ReadinessType[]).map((k) => <option key={k} value={k}>{localizeReadiness(k, locale)}</option>)}
        </select>
      </div>
      {/* v0.11.125 (R-1) — visible choices + "?"; a change asks why. */}
      <ContractTypePicker
        legend={t('edit.field_contract')}
        value={form.contract_type}
        onChange={(v) => { if (v) set('contract_type', v); setReasonMissing(false) }}
        defaultType={rights?.defaultType ?? null}
        hint={rights ? t('rights.edit_hint') : null}
      />
      {askReason && (
        <ChangeReasonPicker
          reasons={SONG_REASONS}
          value={reason}
          onChange={(r) => { setReason(r); setReasonMissing(false) }}
          note={reasonNote}
          onNote={setReasonNote}
          noteHelpKey="rights.note_help_song"
          missing={reasonMissing}
        />
      )}
      {rights && rights.history.length > 0 && (
        <details>
          <summary className="cursor-pointer text-sm text-cyan-300 hover:text-cyan-100">
            {t('rights.song_history').replace('{count}', String(rights.history.length))}
          </summary>
          <div className="mt-3 space-y-3">
            <ContractHistory entries={rights.history} locale={locale} t={t} showNotes />
            <RecordDownload scope={{ songId: form.id }} />
          </div>
        </details>
      )}
      <div>
        <label htmlFor={id.youtube} className="block text-sm text-white/65 mb-1">
          <span lang="en">YouTube</span> URL
        </label>
        <input id={id.youtube} value={form.youtube_url || ''} onChange={(e) => set('youtube_url', e.target.value)} className={inputClass} dir="ltr" {...linkProps('youtube')} />
        <MediaLinkProblem id={`${id.youtube}-problem`} messageKey={links.errors.youtube} />
      </div>
      <div>
        <label htmlFor={id.spotify} className="block text-sm text-white/65 mb-1">
          <span lang="en">Spotify</span> URL
        </label>
        <input id={id.spotify} value={form.spotify_url || ''} onChange={(e) => set('spotify_url', e.target.value)} className={inputClass} dir="ltr" {...linkProps('spotify')} />
        <MediaLinkProblem id={`${id.spotify}-problem`} messageKey={links.errors.spotify} />
      </div>

      {/* v0.11.50: Suno now has TWO separate fields. Suno's "Share -> Embed" dialog gives
          an iframe snippet whose src can be played in our SongPlayer, while the song-page URL
          is needed for the "open in Suno" link. Older single-field entries continue to work
          because the helpers fall back: getSunoEmbedSrc() can derive an embed from a page URL,
          and getSunoPageUrl() can derive a page URL from an embed. The two-field model is the
          clean, reliable path going forward. */}
      <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-4 space-y-3">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold text-white/80" lang="en">Suno</h3>
          <HelpTooltip
            label={t('edit.suno_explain_aria')}
            text={
              t('edit.suno_explain_body')
            }
          />
        </div>

        <div>
          <label htmlFor={id.suno} className="flex items-center gap-1.5 text-sm text-white/65 mb-1">
            <span>{t('edit.suno_page_field')}<span lang="en">Suno</span></span>
            <HelpTooltip
              label={t('edit.suno_page_help_aria')}
              text={t('edit.suno_page_help_body')}
            />
          </label>
          <input
            id={id.suno}
            value={form.suno_url || ''}
            onChange={(e) => set('suno_url', e.target.value)}
            placeholder="https://suno.com/song/..."
            className={inputClass}
            dir="ltr"
            {...linkProps('suno')}
          />
          <MediaLinkProblem id={`${id.suno}-problem`} messageKey={links.errors.suno} />
        </div>

        <div>
          <label htmlFor={id.sunoEmbed} className="flex items-center gap-1.5 text-sm text-white/65 mb-1">
            <span>{t('edit.suno_embed_field')}<span lang="en">Suno</span></span>
            <HelpTooltip
              label={t('edit.suno_embed_help_aria')}
              text={t('edit.suno_embed_help_body')}
            />
          </label>
          <input
            id={id.sunoEmbed}
            value={form.suno_embed_url || ''}
            onChange={(e) => set('suno_embed_url', e.target.value)}
            placeholder={t('edit.suno_embed_placeholder')}
            aria-describedby={links.errors.sunoEmbed ? `${id.sunoEmbed}-problem ${id.sunoEmbedHelp}` : id.sunoEmbedHelp}
            aria-invalid={links.errors.sunoEmbed ? true : undefined}
            className={inputClass}
            dir="ltr"
          />
          <MediaLinkProblem id={`${id.sunoEmbed}-problem`} messageKey={links.errors.sunoEmbed} />
          <p id={id.sunoEmbedHelp} className="text-xs text-white/65 mt-1">
            {t('edit.suno_embed_help_below')}
          </p>
        </div>
      </div>

      {/* Tags */}
      <div>
        <label htmlFor={id.tagInput} className="block text-sm text-white/65 mb-1">{t('edit.field_tags')}</label>
        <div className="flex gap-2 mb-2">
          <input
            id={id.tagInput}
            value={tagInput}
            onChange={(e) => setTagInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addTag())}
            placeholder={t('edit.tag_add_placeholder')}
            className="input-glass flex-1"
          />
          <button
            type="button"
            onClick={addTag}
            aria-label={t('edit.tag_add_aria')}
            className="btn-ghost p-2"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
        <div className="flex flex-wrap gap-2" role="list" aria-label={t('edit.tags_selected_aria')}>
          {tags.map((tag) => (
            <span key={tag} className="badge flex items-center gap-1" role="listitem">
              {tag}
              <button
                type="button"
                onClick={() => setTags(tags.filter((x) => x !== tag))}
                aria-label={t('edit.tag_remove_aria').replace('{tag}', tag)}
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
            aria-label={form.is_public ? t('edit.toggle_public') : t('edit.toggle_private')}
          />
          {/* v0.11.58 — see the matching comment in UploadSongForm.tsx
              for the rationale. `after:right-0.5` + a positive
              `translate-x-5` were physical and broke the on-state in
              RTL (thumb slid off-screen). Now uses logical `start-0.5`
              and adds `rtl:-translate-x-5` so the thumb always
              slides toward the track's trailing edge when checked. */}
          <div className="w-10 h-5 bg-white/10 rounded-full peer peer-checked:bg-cyan-500 peer-focus-visible:ring-2 peer-focus-visible:ring-cyan-400 peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-[#06060A] after:content-[''] after:absolute after:top-0.5 after:start-0.5 after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:after:translate-x-5 rtl:peer-checked:after:-translate-x-5" />
        </label>
        <span className="text-sm text-white/65" aria-hidden="true">{form.is_public ? t('edit.toggle_public') : t('edit.toggle_private')}</span>
      </div>

      {saveBlock && <p id={`${baseId}-save-hint`} className="text-xs text-white/65">{t(saveBlock)}</p>}
      <div className="flex gap-3 pt-2">
        <button
          type="button"
          onClick={deleteSong}
          disabled={deleting}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 hover:bg-red-500/20 transition-colors text-sm"
        >
          <Trash2 className="w-4 h-4" aria-hidden="true" />
          {t('edit.delete_btn')}
        </button>
        <button type="button" onClick={() => router.back()} className="btn-ghost flex-1">{t('edit.cancel_btn')}</button>
        <button
          type="button"
          onClick={save}
          disabled={loading || !!saveBlock}
          aria-describedby={saveBlock ? `${baseId}-save-hint` : undefined}
          className="btn-cyan flex-1"
        >
          {loading ? t('edit.submitting') : t('edit.submit_btn')}
        </button>
      </div>
    </div>
  )
}
