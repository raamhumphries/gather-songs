import { FILE_LIMITS } from '@/lib/constants'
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

/**
 * v0.11.95 — what is being uploaded, so each kind of member gets the
 * form they need: a writer (lyrics only — no audio asked), a song with a
 * recording, or a producer / musician's version of lyrics another
 * member published (m023; offered only once it has run).
 */
export type UploadKind = 'song' | 'lyrics' | 'lyrics_version'

/** The stored link columns, already checked by `src/lib/mediaLinks.ts`. */
export interface UploadLinks {
  youtube_url: string | null
  spotify_url: string | null
  suno_url: string | null
  suno_embed_url: string | null
}

export const NO_LINKS: UploadLinks = { youtube_url: null, spotify_url: null, suno_url: null, suno_embed_url: null }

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
    lyricsSource: `${baseId}-lyrics-source`,
    lyricsSourceHelp: `${baseId}-lyrics-source-help`,
    step1Hint: `${baseId}-step1-hint`,
    step2Hint: `${baseId}-step2-hint`,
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

/**
 * The row inserted into `songs` (form already includes lyrics).
 *
 * v0.11.95 — the links come in already checked and canonical (see
 * `checkMediaLinks`; a Suno embed is derived from the page link when
 * the embed field was empty). Title is trimmed. By kind:
 *   - lyrics:         no links (the form doesn't ask for any);
 *   - lyrics_version: no own lyrics — they come from the source song,
 *                     whose id is stored in `lyrics_source_song_id`.
 * The column is only sent when set, so the payload is unchanged for a
 * database without m023.
 */
export function buildSongInsert(
  form: UploadForm,
  userId: string,
  cover_url: string | null,
  opts: { kind: UploadKind; links: UploadLinks; lyricsSourceId: string | null } = {
    kind: 'song',
    links: NO_LINKS,
    lyricsSourceId: null,
  },
) {
  const isVersion = opts.kind === 'lyrics_version' && !!opts.lyricsSourceId
  // v0.11.63 — coerce empty-string lyrics_lang to NULL so the
  // DB stores either a real BCP-47 tag or NULL, never "".
  const lyricsLangNormalized = isVersion ? null : form.lyrics_lang.trim() || null
  const links = opts.kind === 'lyrics' ? NO_LINKS : opts.links
  return {
    ...form,
    title: form.title.trim(),
    lyrics: isVersion ? '' : form.lyrics,
    song_type: opts.kind === 'lyrics' ? 'lyrics_only' : form.song_type,
    ...links,
    lyrics_lang: lyricsLangNormalized,
    owner_id: userId,
    cover_url,
    ...(isVersion ? { lyrics_source_song_id: opts.lyricsSourceId } : {}),
  }
}
