'use client'

import { useState, useId } from 'react'
import { useRouter } from 'next/navigation'
import { Upload, Link, Music2, X, Plus } from 'lucide-react'
import { createClient } from '@/lib/sb/client'
import { GENRES, SONG_TYPE_LABELS, READINESS_LABELS, CONTRACT_LABELS, FILE_LIMITS } from '@/lib/constants'
import type { SongType, ReadinessType, ContractType } from '@/t/database'
import { generateStoragePath, normalizeSunoEmbedInput } from '@/lib/utils'
import { cn } from '@/lib/utils'
import { HelpTooltip } from '@/c/ui/HelpTooltip'

interface UploadSongFormProps {
  userId: string
}

export function UploadSongForm({ userId }: UploadSongFormProps) {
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
    sunoEmbedHelp: `${baseId}-suno-embed-help`,
    error: `${baseId}-error`,
  }

  const [form, setForm] = useState({
    title: '',
    description: '',
    lyrics: '',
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
      setError('קובץ התמונה גדול מדי (מקסימום 5MB)')
      return
    }
    
    // Validate file type
    if (!file.type.startsWith('image/')) {
      setError('יש להעלות קובץ תמונה בלבד')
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
      setError(`קובץ האודיו גדול מדי (מקסימום ${FILE_LIMITS.AUDIO_MAX_MB}MB)`)
      return
    }

    // Validate file type
    if (!file.type.startsWith('audio/')) {
      setError('יש להעלות קובץ אודיו בלבד')
      return
    }

    setError('')
    setAudioFile(file)
  }

  async function submit() {
    if (!form.title.trim()) {
      setError('שם השיר הוא שדה חובה')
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
          throw new Error(`נכשל ביצירת פרופיל משתמש: ${profileError.message}. אנא נסה להתחבר מחדש.`)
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
          throw new Error(`שגיאה בהעלאת תמונת הכיסוי: ${uploadError.message}`)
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
      const songData = {
        ...form,
        suno_url: sunoUrlTrimmed,
        suno_embed_url: sunoEmbedNormalized,
        owner_id: userId,
        cover_url,
      }
      const { data: song, error: songError } = (await supabase
        .from('songs')
        .insert(songData as never)
        .select()
        .single()) as { data: { id: string } | null; error: { message: string } | null }

      if (songError) {
        throw new Error(`שגיאה ביצירת השיר: ${songError.message}`)
      }
      if (!song?.id) {
        throw new Error('נכשל ביצירת השיר — לא התקבל מזהה שיר')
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

      router.push(`/songs/${song.id}`)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'אירעה שגיאה לא צפויה. אנא נסה שוב.')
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
          <p className="font-semibold mb-1">שגיאה:</p>
          <p>{error}</p>
        </div>
      )}

      {/* Step 1: Basic Info */}
      {step === 1 && (
        <div className="glass rounded-2xl p-6 space-y-4">
          <h2 className="text-lg font-semibold text-white">פרטי השיר</h2>

          <div>
            <label htmlFor={id.title} className="block text-sm text-white/65 mb-1">
              שם השיר <span aria-hidden="true">*</span>
              <span className="sr-only">(חובה)</span>
            </label>
            <input
              id={id.title}
              value={form.title}
              onChange={(e) => set('title', e.target.value)}
              placeholder="שם השיר..."
              required
              aria-required="true"
              aria-invalid={!!error && !form.title.trim()}
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor={id.description} className="block text-sm text-white/65 mb-1">תיאור</label>
            <textarea
              id={id.description}
              value={form.description}
              onChange={(e) => set('description', e.target.value)}
              rows={3}
              placeholder="ספר על השיר..."
              className={`${inputClass} resize-none`}
            />
          </div>

          <div>
            <label htmlFor={id.lyrics} className="block text-sm text-white/65 mb-1">מילות השיר</label>
            <textarea
              id={id.lyrics}
              value={form.lyrics}
              onChange={(e) => set('lyrics', e.target.value)}
              rows={6}
              placeholder="כתוב או הדבק כאן את מילות השיר (לא חובה)..."
              aria-describedby={id.lyricsHelp}
              className={`${inputClass} resize-none`}
              dir="rtl"
            />
            <p id={id.lyricsHelp} className="text-xs text-white/65 mt-1">
              המילים יוצגו בעמוד השיר. אפשר להשאיר ריק עבור מנגינה בלבד.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor={id.songType} className="block text-sm text-white/65 mb-1">סוג שיר</label>
              <select id={id.songType} value={form.song_type} onChange={(e) => set('song_type', e.target.value)} className={inputClass}>
                {Object.entries(SONG_TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor={id.genre} className="block text-sm text-white/65 mb-1">ז&apos;אנר</label>
              <select id={id.genre} value={form.genre} onChange={(e) => set('genre', e.target.value)} className={inputClass}>
                <option value="">בחר ז&apos;אנר</option>
                {GENRES.map((g) => <option key={g} value={g}>{g}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor={id.readiness} className="block text-sm text-white/65 mb-1">שלב הפקה</label>
              <select id={id.readiness} value={form.readiness} onChange={(e) => set('readiness', e.target.value)} className={inputClass}>
                {Object.entries(READINESS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor={id.contract} className="block text-sm text-white/65 mb-1">סוג חוזה</label>
              <select id={id.contract} value={form.contract_type} onChange={(e) => set('contract_type', e.target.value)} className={inputClass}>
                {Object.entries(CONTRACT_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
          </div>

          {/* Tags */}
          <div>
            <label htmlFor={id.tagInput} className="block text-sm text-white/65 mb-1">תגיות</label>
            <div className="flex gap-2 mb-2">
              <input
                id={id.tagInput}
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addTag())}
                placeholder="הוסף תגית..."
                className="input-glass flex-1"
              />
              <button
                type="button"
                onClick={addTag}
                aria-label="הוסף תגית"
                className="btn-ghost p-2"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <div className="flex flex-wrap gap-2" role="list" aria-label="תגיות שנבחרו">
              {tags.map((t) => (
                <span key={t} className="badge flex items-center gap-1" role="listitem">
                  {t}
                  <button
                    type="button"
                    onClick={() => setTags(tags.filter((x) => x !== t))}
                    aria-label={`הסר את התגית ${t}`}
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
                aria-label={form.is_public ? 'שיר ציבורי' : 'שיר פרטי'}
              />
              <div className="w-10 h-5 bg-white/10 rounded-full peer peer-checked:after:translate-x-5 peer-checked:bg-cyan-500 peer-focus-visible:ring-2 peer-focus-visible:ring-cyan-400 peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-[#06060A] after:content-[''] after:absolute after:top-0.5 after:right-0.5 after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all" />
            </label>
            <span className="text-sm text-white/65" aria-hidden="true">{form.is_public ? 'שיר ציבורי' : 'שיר פרטי'}</span>
          </div>

          <button onClick={() => setStep(2)} disabled={!form.title.trim()} className="btn-cyan w-full">הבא →</button>
        </div>
      )}

      {/* Step 2: Media */}
      {step === 2 && (
        <div className="glass rounded-2xl p-6 space-y-4">
          <h2 className="text-lg font-semibold text-white">מדיה</h2>

          {/* Cover — the visible label intentionally wraps the dropzone:
              clicking anywhere in the dotted-border area opens the file
              picker. The actual <input type="file"> is sr-only (not
              `hidden`) so it remains in the focus order for keyboard
              users; Tab lands on it and Space/Enter opens the picker. */}
          <div>
            <label htmlFor={id.cover} className="block text-sm text-white/65 mb-2">תמונת כריכה</label>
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
                  <p className="text-sm text-white/65">העלה תמונה (JPG, PNG, עד 5MB)</p>
                </div>
              )}
              <input
                id={id.cover}
                type="file"
                accept="image/*"
                onChange={handleCover}
                className="sr-only"
                aria-label="העלאת תמונת כריכה (JPG או PNG, עד 5MB)"
              />
            </label>
          </div>

          {/* Audio file */}
          <div>
            <label htmlFor={id.audio} className="block text-sm text-white/65 mb-2">קובץ אודיו</label>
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
                {audioFile ? audioFile.name : `העלה MP3, WAV, FLAC (עד ${FILE_LIMITS.AUDIO_MAX_MB}MB)`}
              </span>
              <input
                id={id.audio}
                type="file"
                accept="audio/*"
                onChange={handleAudio}
                className="sr-only"
                aria-label={`העלאת קובץ אודיו (MP3, WAV, FLAC, עד ${FILE_LIMITS.AUDIO_MAX_MB}MB)`}
              />
            </label>
          </div>

          {/* Or links */}
          <div className="relative flex items-center gap-4">
            <div className="flex-1 h-px bg-white/10" />
            <span className="text-xs text-white/65">או לינקים</span>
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
                label="הסבר על השדות של Suno"
                text={
                  'Suno מספקת לכל שיר שני קישורים שונים:\n' +
                  '• קישור לעמוד השיר — לכפתור "פתח ב-Suno".\n' +
                  '• קישור Embed — לנגן המוטמע בעמוד השיר אצלנו.\n' +
                  'מומלץ להזין את שניהם.'
                }
              />
            </div>

            <div>
              <label htmlFor={id.suno} className="flex items-center gap-1.5 text-sm text-white/65 mb-1">
                <span>קישור לעמוד השיר ב-<span lang="en">Suno</span></span>
                <HelpTooltip
                  label="הסבר — קישור לעמוד השיר ב-Suno"
                  text={
                    'הקישור שמופיע בשורת הכתובת כשפתוח עמוד השיר באתר Suno.\n' +
                    'משמש לכפתור "פתח את עמוד השיר ב-Suno" שמופיע מתחת לנגן בעמוד השיר אצלנו.\n\n' +
                    'הערה: לחיצה על הלוגו של Suno בתוך הנגן עצמו מובילה תמיד לעמוד הראשי של Suno (זו ההתנהגות שלהם — אי אפשר לשנותה מבחוץ). הכפתור שמתחת לנגן הוא זה שמוביל לעמוד השיר הספציפי שלך.\n\n' +
                    'דוגמה:\nhttps://suno.com/song/abcd1234-5678-…'
                  }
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
                <span>קישור Embed של <span lang="en">Suno</span></span>
                <HelpTooltip
                  label="הסבר — קישור Embed של Suno"
                  text={
                    'הקישור המיועד להטמעת הנגן בעמוד אחר. ב-Suno: פותחים את השיר → Share → Embed, ומעתיקים את כתובת ה-iframe (או את כל קוד ה-iframe — נחלץ אוטומטית).\n' +
                    'משמש לנגן המוטמע בעמוד השיר אצלנו (לא לקישור).\n\n' +
                    'דוגמה:\nhttps://suno.com/embed/abcd1234-5678-…'
                  }
                />
              </label>
              <div className="relative">
                <Link className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/65" aria-hidden="true" />
                <input
                  id={id.sunoEmbed}
                  value={form.suno_embed_url}
                  onChange={(e) => set('suno_embed_url', e.target.value)}
                  placeholder="https://suno.com/embed/... או הדבק/י את כל ה-<iframe …>"
                  aria-describedby={id.sunoEmbedHelp}
                  className={`${inputClass} pr-9`}
                  dir="ltr"
                />
              </div>
              <p id={id.sunoEmbedHelp} className="text-xs text-white/65 mt-1">
                ניתן להדביק כאן את כתובת ה-Embed או את כל קוד ה-iframe — אנחנו נחלץ את הכתובת לבד.
              </p>
            </div>
          </div>

          <div className="flex gap-3">
            <button onClick={() => setStep(1)} className="btn-ghost flex-1">← חזור</button>
            <button onClick={() => setStep(3)} className="btn-cyan flex-1">הבא →</button>
          </div>
        </div>
      )}

      {/* Step 3: Review */}
      {step === 3 && (
        <div className="glass rounded-2xl p-6 space-y-4">
          <h2 className="text-lg font-semibold text-white">סקירה וסיום</h2>

          <div className="space-y-2 text-sm">
            <div className="flex justify-between py-2 border-b border-white/5">
              <span className="text-white/50">שם</span>
              <span className="text-white">{form.title}</span>
            </div>
            <div className="flex justify-between py-2 border-b border-white/5">
              <span className="text-white/50">סוג</span>
              <span className="text-white">{SONG_TYPE_LABELS[form.song_type] || form.song_type}</span>
            </div>
            <div className="flex justify-between py-2 border-b border-white/5">
              <span className="text-white/50">ז'אנר</span>
              <span className="text-white">{form.genre || '—'}</span>
            </div>
            <div className="flex justify-between py-2 border-b border-white/5">
              <span className="text-white/50">שלב הפקה</span>
              <span className="text-white">{READINESS_LABELS[form.readiness] || form.readiness}</span>
            </div>
            <div className="flex justify-between py-2 border-b border-white/5">
              <span className="text-white/50">חוזה</span>
              <span className="text-white">{CONTRACT_LABELS[form.contract_type] || form.contract_type}</span>
            </div>
            <div className="flex justify-between py-2 border-b border-white/5">
              <span className="text-white/50">קובץ אודיו</span>
              <span className="text-white">{audioFile ? '✓ ' + audioFile.name : '—'}</span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-white/50">פרסום</span>
              <span className="text-white">{form.is_public ? 'ציבורי' : 'פרטי'}</span>
            </div>
          </div>

          <div className="flex gap-3">
            <button onClick={() => setStep(2)} className="btn-ghost flex-1">← חזור</button>
            <button onClick={submit} disabled={loading} className="btn-cyan flex-1">
              {loading ? 'מעלה...' : '🎵 פרסם שיר'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
