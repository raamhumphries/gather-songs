'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/sb/client'
import { generateStoragePath } from '@/lib/utils'
import { useTranslation } from '@/i18n/I18nProvider'
import { localePath } from '@/lib/seo'
import { captureMonitoredError } from '@/lib/monitoring'
import { mediaLinkValue } from '@/lib/mediaLinks'
import { useMediaLinkChecks } from '@/lib/useMediaLinkChecks'
import { probeLyricsSourceSupport, type LyricsSourceSong } from '@/lib/lyricsSource'
import { requestStamp, type ContractDefault } from '@/lib/rightsRecord'
import { AUTO_COVER, coverChoiceUpdate, type CoverChoice } from '@/lib/covers'
import { STORAGE_FULL_KEY, checkStorageRoom, uploadBytes } from '@/lib/storageRoom'
import { shrinkImage } from '@/lib/imageShrink'
import {
  INITIAL_UPLOAD_FORM,
  audioFileError,
  buildSongInsert,
  coverFileError,
  type UploadForm,
  type UploadKind,
  type UploadLinks,
} from './form'
import { cleanImageAlt } from '@/lib/imageAlt'

/**
 * src/c/sng/upload/useUploadSong.ts  (v0.11.93)
 *
 * State + Supabase/storage writes for `<UploadSongForm>`. Split out of
 * the component in v0.11.93 (status-board C-6: it had reached 730
 * lines). The handlers and `submit()` moved verbatim (same queries,
 * same payloads, same storage paths, same order of state updates);
 * validation and the `songs` payload live in `./form`.
 *
 * What this hook owns: the current step, loading / error, the form
 * fields, tags + tag input, the chosen audio / cover files and the
 * cover preview URL.
 * What it does NOT own: any markup — the step sections render from
 * what this returns.
 *
 * v0.11.95 (U-5b) — fixes the six issues the split surfaced: a valid
 * cover clears a stale cover error · the preview URL is revoked · the
 * file inputs are reset so the same file can be re-picked · a cover
 * uploaded before a failed song insert is removed again · audio / tag
 * failures after the song exists no longer pass silently — they are
 * reported to monitoring and listed in `saveWarnings`, and the form
 * stays put with a link to the saved song (no redirect, no second
 * submit) · the unreachable "title required" check is gone (step 1's
 * "next" is disabled without a title). Trimming lives in `buildSongInsert`.
 *
 * v0.11.95 — what is being uploaded (`kind`): lyrics only (no audio
 * asked, lyrics required), a song with a recording (at least one
 * playable source required), or a version of another member's lyrics
 * (`lyricsSource` required, offered only when m023 has run — probed on
 * mount). Every link goes through `useMediaLinkChecks`: a link that
 * won't play blocks step 2 with a message saying how to fix it, and the
 * canonical link is what gets stored.
 *
 * Behaviour lock: `src/test/upload-song-form.render.test.tsx`.
 */

/** A part of the upload that failed after the song row was created. */
export type UploadSaveWarning = 'audio' | 'tags'

/**
 * v0.11.125 — `contractDefault`: the person's default contract type
 * (m029 / OT-16). A new song starts with it; the database records
 * whether the song kept it or got a type of its own.
 */
/**
 * v0.11.133 (CV-2) — `coverPicker`: m031 is there (the page probed it).
 * The new song's id is made in the browser after mount, so the cover the
 * owner picks in the preview is exactly the one saved; the insert carries
 * that id + the choice only when the picker is on.
 *
 * v0.11.149 (A11Y-1) — `altSupported`: m037 is there; the uploaded cover's
 * description goes into the insert (`cover_alt`), and only then.
 */
export function useUploadSong(userId: string, contractDefault?: ContractDefault, coverPicker = false, altSupported = false) {
  const { t, locale } = useTranslation()
  const router = useRouter()
  const supabase = useMemo(() => createClient(), [])

  const [step, setStep] = useState(1)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const [form, setForm] = useState<UploadForm>({
    ...INITIAL_UPLOAD_FORM,
    contract_type: contractDefault?.value ?? INITIAL_UPLOAD_FORM.contract_type,
  })
  const [tags, setTags] = useState<string[]>([])
  const [tagInput, setTagInput] = useState('')
  const [audioFile, setAudioFile] = useState<File | null>(null)
  const [coverFile, setCoverFile] = useState<File | null>(null)
  const [coverPreview, setCoverPreview] = useState<string | null>(null)
  const [coverAlt, setCoverAlt] = useState('')
  const [draftId, setDraftId] = useState<string | null>(null)
  const [coverChoice, setCoverChoice] = useState<CoverChoice>(AUTO_COVER)
  useEffect(() => {
    if (coverPicker && typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') setDraftId(crypto.randomUUID())
  }, [coverPicker])
  // Set when the song row exists but audio / tags failed (see submit()).
  const [savedSongId, setSavedSongId] = useState<string | null>(null)
  const [saveWarnings, setSaveWarnings] = useState<UploadSaveWarning[]>([])
  const [kind, setKindState] = useState<UploadKind>('song')
  const [lyricsSource, setLyricsSource] = useState<LyricsSourceSong | null>(null)
  // m023 (OT-10) — until it runs, "a version to someone's lyrics" is hidden.
  const [lyricsSourceSupported, setLyricsSourceSupported] = useState(false)

  useEffect(() => {
    let cancelled = false
    void probeLyricsSourceSupport(supabase).then((ok) => {
      if (!cancelled) setLyricsSourceSupported(ok)
    })
    return () => {
      cancelled = true
    }
  }, [supabase])

  const links = useMediaLinkChecks({
    youtube: form.youtube_url,
    spotify: form.spotify_url,
    suno: form.suno_url,
    sunoEmbed: form.suno_embed_url,
  })
  const linkValues: UploadLinks = {
    youtube_url: mediaLinkValue(links.checks.results.youtube),
    spotify_url: mediaLinkValue(links.checks.results.spotify),
    suno_url: mediaLinkValue(links.checks.results.suno),
    suno_embed_url: mediaLinkValue(links.checks.results.sunoEmbed),
  }
  const hasPlayable = !!audioFile || !!(linkValues.youtube_url || linkValues.spotify_url || linkValues.suno_embed_url)

  /** Why step 1 can't continue yet (translation key), or null. */
  const step1Block: string | null = !form.title.trim()
    ? 'upload.need_title'
    : kind === 'lyrics' && !form.lyrics.trim()
    ? 'upload.need_lyrics'
    : kind === 'lyrics_version' && !lyricsSource
    ? 'upload.need_lyrics_source'
    : null

  /** Why step 2 can't continue yet (translation key), or null. */
  const step2Block: string | null =
    kind === 'lyrics'
      ? null
      : links.blocked
      ? 'links.fix_before_next'
      : links.checking
      ? 'links.youtube_checking'
      : !hasPlayable
      ? 'upload.need_source'
      : null

  const setKind = (next: UploadKind) => {
    setKindState(next)
    setForm((f) => ({
      ...f,
      song_type: next === 'lyrics' ? 'lyrics_only' : f.song_type === 'lyrics_only' ? 'complete_song' : f.song_type,
    }))
  }

  // Revoke the preview's object URL when it is replaced or on unmount.
  useEffect(() => {
    return () => {
      if (coverPreview) URL.revokeObjectURL(coverPreview)
    }
  }, [coverPreview])

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const set = (k: string, v: any) => setForm((f) => ({ ...f, [k]: v } as typeof f))

  const addTag = () => {
    const t = tagInput.trim()
    if (t && !tags.includes(t) && tags.length < 10) {
      setTags([...tags, t])
      setTagInput('')
    }
  }

  const removeTag = (tag: string) => setTags(tags.filter((x) => x !== tag))

  const handleCover = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    // Reset so picking the same file again still fires `change`.
    e.target.value = ''
    if (!file) return

    const invalid = coverFileError(file, t)
    if (invalid) {
      setError(invalid)
      return
    }

    setError('')
    setCoverFile(file)
    setCoverPreview(URL.createObjectURL(file))
  }

  const handleAudio = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    const invalid = audioFileError(file, t)
    if (invalid) {
      setError(invalid)
      return
    }

    setError('')
    setAudioFile(file)
  }

  const report = (err: unknown, part: string) =>
    captureMonitoredError(err, { route: 'upload-song', userId, extra: { part } })

  async function submit() {
    // Step 1's "next" is disabled without a title, so no title check here.
    if (savedSongId) return
    setLoading(true)
    setError('')

    // v0.11.137 (IMG-1) — the cover is shrunk in the browser first (≤ 1200 px
    // JPEG); anything that can't be shrunk is sent as picked.
    const cover = coverFile ? await shrinkImage(coverFile, 'songCover') : null

    // v0.11.135 (m032) — no room for these files: say so, write nothing.
    // Lyrics-only uploads never send audio, so it doesn't count then.
    const bytes = uploadBytes(cover, kind !== 'lyrics' && audioFile)
    if ((await checkStorageRoom(supabase, bytes)) === 'full') {
      setError(t(STORAGE_FULL_KEY))
      setLoading(false)
      return
    }

    let coverPath: string | null = null
    try {
      // Step 0: Ensure a profile row exists (defensive fallback).
      const { data: existingProfile, error: lookupError } = await supabase
        .from('profiles')
        .select('id')
        .eq('id', userId)
        .maybeSingle()
      // A failed lookup falls through to the upsert below (which is a
      // no-op when the row exists) — but it is no longer silent.
      if (lookupError) report(lookupError, 'profile-lookup')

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
      // (Lyrics-only uploads never send audio, even one picked earlier.)
      let cover_url: string | null = null
      if (cover) {
        const path = generateStoragePath(userId, `tmp_${Date.now()}`, cover.name)
        const { error: uploadError } = await supabase.storage
          .from('song-covers')
          .upload(path, cover, { upsert: true })
        if (uploadError) {
          throw new Error(t('upload.err_cover_upload').replace('{message}', uploadError.message))
        }
        coverPath = path
        const { data: urlData } = supabase.storage.from('song-covers').getPublicUrl(path)
        cover_url = urlData.publicUrl
      }

      // Step 2: Create the song record (form already includes lyrics).
      // Suno / lyrics_lang normalisation: see `buildSongInsert`.
      const songData = buildSongInsert(form, userId, cover_url, {
        kind,
        links: linkValues,
        lyricsSourceId: kind === 'lyrics_version' ? lyricsSource?.id ?? null : null,
      })
      const withChoice = coverPicker && draftId ? { ...songData, id: draftId, ...coverChoiceUpdate(coverChoice) } : songData
      const withCover = altSupported && cover_url ? { ...withChoice, cover_alt: cleanImageAlt(coverAlt) } : withChoice
      const { data: song, error: songError } = (await supabase
        .from('songs')
        .insert(withCover as never)
        .select()
        .single()) as { data: { id: string } | null; error: { message: string } | null }

      if (songError) {
        throw new Error(t('upload.err_song_create').replace('{message}', songError.message))
      }
      if (!song?.id) {
        throw new Error(t('upload.err_song_no_id'))
      }

      // The song exists now: the cover is no longer an orphan.
      coverPath = null
      // v0.11.130 (R-2) — its record row gets an outside timestamp.
      if (contractDefault?.supported) requestStamp()
      const warnings: UploadSaveWarning[] = []

      // Step 3: Upload audio file if provided (non-fatal if it fails).
      if (audioFile && kind !== 'lyrics') {
        const path = generateStoragePath(userId, song.id, audioFile.name)
        const { error: audioError } = await supabase.storage
          .from('song-files')
          .upload(path, audioFile, { upsert: true })
        if (audioError) {
          report(audioError, 'audio-upload')
          warnings.push('audio')
        } else {
          const { error: fileRowError } = await supabase.from('song_files').insert({
            song_id: song.id,
            owner_id: userId,
            file_path: path,
            file_name: audioFile.name,
            file_type: audioFile.type,
            file_size_bytes: audioFile.size,
            is_primary: true,
          } as never)
          if (fileRowError) {
            report(fileRowError, 'audio-row')
            warnings.push('audio')
          }
        }
      }

      // Step 4: Add tags if provided (non-fatal).
      if (tags.length > 0) {
        const { error: tagsError } = await supabase
          .from('song_tags')
          .insert(tags.map((tag) => ({ song_id: song.id, tag })) as never)
        if (tagsError) {
          report(tagsError, 'tags')
          warnings.push('tags')
        }
      }

      if (warnings.length > 0) {
        // Stay on step 3: the song is saved, but say what is missing.
        setSavedSongId(song.id)
        setSaveWarnings(warnings)
        return
      }
      router.push(localePath(`/songs/${song.id}`, locale))
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : t('upload.err_unexpected'))
      // Remove a cover uploaded for a song that was never created.
      if (coverPath) {
        try {
          const { error: removeError } = await supabase.storage.from('song-covers').remove([coverPath])
          if (removeError) report(removeError, 'cover-cleanup')
        } catch (removeErr) {
          report(removeErr, 'cover-cleanup')
        }
      }
    } finally {
      setLoading(false)
    }
  }

  return {
    step,
    setStep,
    loading,
    error,
    form,
    set,
    tags,
    tagInput,
    setTagInput,
    addTag,
    removeTag,
    audioFile,
    coverPreview,
    handleCover,
    coverAlt: altSupported ? { value: coverAlt, onChange: setCoverAlt } : null,
    coverPicker: coverPicker && !!draftId ? { songId: draftId as string, value: coverChoice, onChange: setCoverChoice } : null,
    handleAudio,
    submit,
    savedSongId,
    saveWarnings,
    kind,
    setKind,
    lyricsSource,
    setLyricsSource,
    lyricsSourceSupported,
    contractDefault: contractDefault ?? { supported: false, value: null },
    linkErrors: links.errors,
    step1Block,
    step2Block,
  }
}

export type UploadSongState = ReturnType<typeof useUploadSong>
