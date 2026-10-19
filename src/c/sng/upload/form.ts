import { FILE_LIMITS } from '@/lib/constants'
import { normalizeSunoEmbedInput } from '@/lib/utils'
import type { SongType, ReadinessType, ContractType } from '@/t/database'

/**
 * src/c/sng/upload/form.ts  (v0.11.93)
 *
 * Form shape, field ids, file validation and the `songs` insert
 * payload for `<UploadSongForm>`. Split out of `UploadSongForm.tsx` in
 * v0.11.93 (status-board C-6: the component had reached 730 lines).
 * Logic moved verbatim; comments travel with their code.
 *
 * Behaviour lock: `src/test/upload-song-form.render.test.tsx`.
 */

export interface UploadForm {
  title: string
  description: string
  lyrics: string
  lyrics_lang: string
  song_type: SongType
  genre: string
  readiness: ReadinessType
  contract_type: ContractType
  youtube_url: string
  spotify_url: string
  suno_url: string
  suno_embed_url: string
  is_public: boolean
}

export const INITIAL_UPLOAD_FORM: UploadForm = {
  title: '',
  description: '',
  lyrics: '',
  // v0.11.63 — empty string represents "language unknown" in
  // the form. We coerce to NULL on insert so the DB stores
  // either a real BCP-47 tag or NULL (never the empty string).
  lyrics_lang: '',
  song_type: 'complete_song',
  genre: '',
  readiness: 'draft',
  contract_type: 'A',
  youtube_url: '',
  spotify_url: '',
  // 0.11.50 — Suno is now two separate URLs. See the form
  // section in `MediaStep.tsx` for the help tooltips that explain why.
  suno_url: '',
  suno_embed_url: '',
  is_public: true,
}

export const INPUT_CLASS = 'input-glass w-full'

// Stable ids for label↔input pairing across the multi-step form.
// All step-1 / step-2 / step-3 inputs derive their id from this
// base so screen readers can announce each label correctly.
export function uploadFieldIds(baseId: string) {
  return {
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
}

export type UploadFieldIds = ReturnType<typeof uploadFieldIds>

/** Translated error for an invalid cover image, or null when it is OK. */
export function coverFileError(file: File, t: (key: string) => string): string | null {
  // Validate file size (5MB)
  if (file.size > 5 * 1024 * 1024) {
    return t('upload.err_cover_too_big')
  }

  // Validate file type
  if (!file.type.startsWith('image/')) {
    return t('upload.err_cover_not_image')
  }

  return null
}

/** Translated error for an invalid audio file, or null when it is OK. */
export function audioFileError(file: File, t: (key: string) => string): string | null {
  // Validate file size (20MB per platform rules)
  if (file.size > FILE_LIMITS.AUDIO_MAX_BYTES) {
    return t('upload.err_audio_too_big').replace('{mb}', String(FILE_LIMITS.AUDIO_MAX_MB))
  }

  // Validate file type
  if (!file.type.startsWith('audio/')) {
    return t('upload.err_audio_not_audio')
  }

  return null
}

/** The row inserted into `songs` (form already includes lyrics). */
export function buildSongInsert(form: UploadForm, userId: string, cover_url: string | null) {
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
  // v0.11.95 (U-5b) — title and the YouTube / Spotify links are trimmed
  // too; an empty link is stored as NULL like the Suno fields.
  return {
    ...form,
    title: form.title.trim(),
    youtube_url: form.youtube_url.trim() || null,
    spotify_url: form.spotify_url.trim() || null,
    suno_url: sunoUrlTrimmed,
    suno_embed_url: sunoEmbedNormalized,
    lyrics_lang: lyricsLangNormalized,
    owner_id: userId,
    cover_url,
  }
}
