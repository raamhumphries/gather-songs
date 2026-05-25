'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Upload, Link, Music2, X, Plus } from 'lucide-react'
import { createClient } from '@/lib/sb/client'
import { GENRES, SONG_TYPE_LABELS, READINESS_LABELS, CONTRACT_LABELS } from '@/lib/constants'
import type { SongType, ReadinessType, ContractType } from '@/t/database'
import { generateStoragePath } from '@/lib/utils'
import { cn } from '@/lib/utils'

interface UploadSongFormProps {
  userId: string
}

export function UploadSongForm({ userId }: UploadSongFormProps) {
  const router = useRouter()
  const supabase = createClient()

  const [step, setStep] = useState(1)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const [form, setForm] = useState({
    title: '',
    description: '',
    song_type: 'complete_song' as SongType,
    genre: '',
    readiness: 'draft' as ReadinessType,
    contract_type: 'A' as ContractType,
    youtube_url: '',
    spotify_url: '',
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
    
    // Validate file size (50MB)
    if (file.size > 50 * 1024 * 1024) {
      setError('קובץ האודיו גדול מדי (מקסימום 50MB)')
      return
    }
    
    // Validate file type
    if (!file.type.startsWith('audio/')) {
      setError('יש להעלות קובץ אודיו בלבד')
      return
    }
    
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
      console.log('Starting upload process...')
      
      // Step 0: Ensure profile exists (fallback if trigger didn't run)
      console.log('Checking if profile exists...')
      const { data: existingProfile } = await supabase
        .from('profiles')
        .select('id')
        .eq('id', userId)
        .maybeSingle()
      
      if (!existingProfile) {
        console.log('Profile not found, creating one automatically...')
        const { error: profileError } = await supabase
          .from('profiles')
          .upsert({
            id: userId,
            username: `user_${userId.substring(0, 8)}`
          } as never, {
            onConflict: 'id',
            ignoreDuplicates: true
          })
        
        if (profileError) {
          console.error('Profile creation failed:', profileError)
          
          const errorMessage = 
            profileError instanceof Error 
              ? profileError.message 
              : typeof profileError === 'object' && profileError !== null && 'message' in profileError
                ? String((profileError as any).message)
                : String(profileError)
          
          throw new Error(`נכשל ביצירת פרופיל משתמש: ${errorMessage}. אנא נסה להתחבר מחדש.`)
        }
        console.log('Profile created successfully')
      } else {
        console.log('Profile exists')
      }
      
      // Step 1: Upload cover if provided
      let cover_url = null
      if (coverFile) {
        console.log('Uploading cover image...')
        const path = generateStoragePath(userId, `tmp_${Date.now()}`, coverFile.name)
        console.log('Cover path:', path)
        
        const { error: uploadError, data: uploadData } = await supabase.storage
          .from('song-covers')
          .upload(path, coverFile, { upsert: true })
        
        if (uploadError) {
          console.error('Cover upload error:', uploadError)
          
          const errorMessage = 
            uploadError instanceof Error 
              ? uploadError.message 
              : typeof uploadError === 'object' && uploadError !== null && 'message' in uploadError
                ? String((uploadError as any).message)
                : String(uploadError)
          
          throw new Error(`שגיאה בהעלאת תמונת הכיסוי: ${errorMessage}`)
        }
        
        console.log('Cover uploaded successfully:', uploadData)
        const { data: urlData } = supabase.storage.from('song-covers').getPublicUrl(path)
        cover_url = urlData.publicUrl
        console.log('Cover URL:', cover_url)
      }

      // Step 2: Create song record
      console.log('Creating song record...')
      const songData = {
        ...form,
        owner_id: userId,
        cover_url,
      }
      console.log('Song data:', songData)

      const { data: song, error: songError } = await supabase
        .from('songs')
        .insert(songData as never)
        .select()
        .single() as { data: { id: string } | null; error: unknown }
      
      if (songError) {
        console.error('Song creation error:', songError)
        
        // Safe error message extraction with type narrowing
        const errorMessage = 
          songError instanceof Error 
            ? songError.message 
            : typeof songError === 'object' && songError !== null && 'message' in songError
              ? String((songError as any).message)
              : String(songError)
        
        throw new Error(`שגיאה ביצירת השיר: ${errorMessage}`)
      }
      
      if (!song || !song.id) {
        console.error('Song creation failed - no song returned')
        throw new Error('נכשל ביצירת השיר - לא התקבל מזהה שיר')
      }
      
      console.log('Song created successfully:', song.id)

      // Step 3: Upload audio file if provided
      if (audioFile) {
        console.log('Uploading audio file...')
        const path = generateStoragePath(userId, song.id, audioFile.name)
        console.log('Audio path:', path)
        
        const { error: audioError, data: audioData } = await supabase.storage
          .from('song-files')
          .upload(path, audioFile, { upsert: true })
        
        if (audioError) {
          console.error('Audio upload error:', audioError)
          
          const errorMessage = 
            audioError instanceof Error 
              ? audioError.message 
              : typeof audioError === 'object' && audioError !== null && 'message' in audioError
                ? String((audioError as any).message)
                : String(audioError)
          
          // Don't throw - song is already created, just log the error
          console.warn('שגיאה בהעלאת קובץ האודיו:', errorMessage)
        } else {
          console.log('Audio uploaded successfully:', audioData)
          
          // Create song_file record
          const { error: fileRecordError } = await supabase.from('song_files').insert({
            song_id: song.id,
            owner_id: userId,
            file_path: path,
            file_name: audioFile.name,
            file_type: audioFile.type,
            file_size_bytes: audioFile.size,
            is_primary: true,
          } as never)
          
          if (fileRecordError) {
            console.error('File record creation error:', fileRecordError)
          } else {
            console.log('File record created successfully')
          }
        }
      }

      // Step 4: Add tags if provided
      if (tags.length > 0) {
        console.log('Adding tags...')
        const { error: tagsError } = await supabase
          .from('song_tags')
          .insert(tags.map((tag) => ({ song_id: song.id, tag })) as never)
        
        if (tagsError) {
          console.error('Tags creation error:', tagsError)
          // Don't throw - song is already created
        } else {
          console.log('Tags added successfully')
        }
      }

      console.log('Upload process completed successfully')
      console.log('✅ Redirecting to song page with ID:', song.id)
      console.log('✅ Full URL:', `/songs/${song.id}`)
      router.push(`/songs/${song.id}`)
      
    } catch (e: unknown) {
      console.error('Upload failed:', e)
      if (e instanceof Error) {
        setError(e.message)
      } else {
        setError('אירעה שגיאה לא צפויה. אנא נסה שוב.')
      }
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
                  : 'bg-white/5 border-white/10 text-white/30'
              )}
            >
              {s}
            </button>
          </div>
        ))}
        <div className={cn('h-px w-12', step > 2 ? 'bg-cyan-400' : 'bg-white/10')} />
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-4 text-red-400 text-sm">
          <p className="font-semibold mb-1">שגיאה:</p>
          <p>{error}</p>
        </div>
      )}

      {/* Step 1: Basic Info */}
      {step === 1 && (
        <div className="glass rounded-2xl p-6 space-y-4">
          <h2 className="text-lg font-semibold text-white">פרטי השיר</h2>

          <div>
            <label className="block text-sm text-white/60 mb-1">שם השיר *</label>
            <input value={form.title} onChange={(e) => set('title', e.target.value)} placeholder="שם השיר..." className={inputClass} />
          </div>

          <div>
            <label className="block text-sm text-white/60 mb-1">תיאור</label>
            <textarea value={form.description} onChange={(e) => set('description', e.target.value)} rows={3} placeholder="ספר על השיר..." className={`${inputClass} resize-none`} />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-white/60 mb-1">סוג שיר</label>
              <select value={form.song_type} onChange={(e) => set('song_type', e.target.value)} className={inputClass}>
                {Object.entries(SONG_TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm text-white/60 mb-1">ז'אנר</label>
              <select value={form.genre} onChange={(e) => set('genre', e.target.value)} className={inputClass}>
                <option value="">בחר ז'אנר</option>
                {GENRES.map((g) => <option key={g} value={g}>{g}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-white/60 mb-1">שלב הפקה</label>
              <select value={form.readiness} onChange={(e) => set('readiness', e.target.value)} className={inputClass}>
                {Object.entries(READINESS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm text-white/60 mb-1">סוג חוזה</label>
              <select value={form.contract_type} onChange={(e) => set('contract_type', e.target.value)} className={inputClass}>
                {Object.entries(CONTRACT_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
          </div>

          {/* Tags */}
          <div>
            <label className="block text-sm text-white/60 mb-1">תגיות</label>
            <div className="flex gap-2 mb-2">
              <input value={tagInput} onChange={(e) => setTagInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addTag())} placeholder="הוסף תגית..." className="input-glass flex-1" />
              <button onClick={addTag} className="btn-ghost p-2"><Plus className="w-4 h-4" /></button>
            </div>
            <div className="flex flex-wrap gap-2">
              {tags.map((t) => (
                <span key={t} className="badge flex items-center gap-1">
                  {t}
                  <button onClick={() => setTags(tags.filter((x) => x !== t))}><X className="w-3 h-3" /></button>
                </span>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <label className="relative inline-flex items-center cursor-pointer">
              <input type="checkbox" checked={form.is_public} onChange={(e) => set('is_public', e.target.checked)} className="sr-only peer" />
              <div className="w-10 h-5 bg-white/10 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-5 peer-checked:bg-cyan-500 after:content-[''] after:absolute after:top-0.5 after:right-0.5 after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all" />
            </label>
            <span className="text-sm text-white/60">{form.is_public ? 'שיר ציבורי' : 'שיר פרטי'}</span>
          </div>

          <button onClick={() => setStep(2)} disabled={!form.title.trim()} className="btn-cyan w-full">הבא →</button>
        </div>
      )}

      {/* Step 2: Media */}
      {step === 2 && (
        <div className="glass rounded-2xl p-6 space-y-4">
          <h2 className="text-lg font-semibold text-white">מדיה</h2>

          {/* Cover */}
          <div>
            <label className="block text-sm text-white/60 mb-2">תמונת כריכה</label>
            <label className={cn('flex flex-col items-center justify-center border-2 border-dashed rounded-xl cursor-pointer transition-colors', coverPreview ? 'border-cyan-400/50 bg-cyan-400/5' : 'border-white/10 bg-white/5 hover:border-white/30')}>
              {coverPreview ? (
                <img src={coverPreview} alt="preview" className="w-full h-40 object-cover rounded-xl" />
              ) : (
                <div className="py-8 text-center">
                  <Upload className="w-8 h-8 text-white/30 mx-auto mb-2" />
                  <p className="text-sm text-white/40">העלה תמונה (JPG, PNG, עד 5MB)</p>
                </div>
              )}
              <input type="file" accept="image/*" onChange={handleCover} className="hidden" />
            </label>
          </div>

          {/* Audio file */}
          <div>
            <label className="block text-sm text-white/60 mb-2">קובץ אודיו</label>
            <label className={cn('flex items-center gap-3 p-4 border-2 border-dashed rounded-xl cursor-pointer transition-colors', audioFile ? 'border-cyan-400/50 bg-cyan-400/5' : 'border-white/10 bg-white/5 hover:border-white/30')}>
              <Music2 className={cn('w-5 h-5 flex-shrink-0', audioFile ? 'text-cyan-400' : 'text-white/30')} />
              <span className="text-sm text-white/60 truncate">{audioFile ? audioFile.name : 'העלה MP3, WAV, FLAC (עד 50MB)'}</span>
              <input type="file" accept="audio/*" onChange={handleAudio} className="hidden" />
            </label>
          </div>

          {/* Or links */}
          <div className="relative flex items-center gap-4">
            <div className="flex-1 h-px bg-white/10" />
            <span className="text-xs text-white/30">או לינקים</span>
            <div className="flex-1 h-px bg-white/10" />
          </div>

          <div>
            <label className="block text-sm text-white/60 mb-1">YouTube</label>
            <div className="relative">
              <Link className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
              <input value={form.youtube_url} onChange={(e) => set('youtube_url', e.target.value)} placeholder="https://youtube.com/watch?v=..." className={`${inputClass} pr-9`} />
            </div>
          </div>

          <div>
            <label className="block text-sm text-white/60 mb-1">Spotify</label>
            <div className="relative">
              <Link className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
              <input value={form.spotify_url} onChange={(e) => set('spotify_url', e.target.value)} placeholder="https://open.spotify.com/track/..." className={`${inputClass} pr-9`} />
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
