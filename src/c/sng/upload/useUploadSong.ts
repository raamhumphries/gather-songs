'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/sb/client'
import { generateStoragePath } from '@/lib/utils'
import { useTranslation } from '@/i18n/I18nProvider'
import { localePath } from '@/lib/seo'
import { captureMonitoredError } from '@/lib/monitoring'
import {
  INITIAL_UPLOAD_FORM,
  audioFileError,
  buildSongInsert,
  coverFileError,
  type UploadForm,
} from './form'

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
 * Behaviour lock: `src/test/upload-song-form.render.test.tsx`.
 */

/** A part of the upload that failed after the song row was created. */
export type UploadSaveWarning = 'audio' | 'tags'

export function useUploadSong(userId: string) {
  const { t, locale } = useTranslation()
  const router = useRouter()
  const supabase = createClient()

  const [step, setStep] = useState(1)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const [form, setForm] = useState<UploadForm>(INITIAL_UPLOAD_FORM)
  const [tags, setTags] = useState<string[]>([])
  const [tagInput, setTagInput] = useState('')
  const [audioFile, setAudioFile] = useState<File | null>(null)
  const [coverFile, setCoverFile] = useState<File | null>(null)
  const [coverPreview, setCoverPreview] = useState<string | null>(null)
  // Set when the song row exists but audio / tags failed (see submit()).
  const [savedSongId, setSavedSongId] = useState<string | null>(null)
  const [saveWarnings, setSaveWarnings] = useState<UploadSaveWarning[]>([])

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
      let cover_url: string | null = null
      if (coverFile) {
        const path = generateStoragePath(userId, `tmp_${Date.now()}`, coverFile.name)
        const { error: uploadError } = await supabase.storage
          .from('song-covers')
          .upload(path, coverFile, { upsert: true })
        if (uploadError) {
          throw new Error(t('upload.err_cover_upload').replace('{message}', uploadError.message))
        }
        coverPath = path
        const { data: urlData } = supabase.storage.from('song-covers').getPublicUrl(path)
        cover_url = urlData.publicUrl
      }

      // Step 2: Create the song record (form already includes lyrics).
      // Suno / lyrics_lang normalisation: see `buildSongInsert`.
      const songData = buildSongInsert(form, userId, cover_url)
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

      // The song exists now: the cover is no longer an orphan.
      coverPath = null
      const warnings: UploadSaveWarning[] = []

      // Step 3: Upload audio file if provided (non-fatal if it fails).
      if (audioFile) {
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
    handleAudio,
    submit,
    savedSongId,
    saveWarnings,
  }
}

export type UploadSongState = ReturnType<typeof useUploadSong>
