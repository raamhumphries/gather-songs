'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { X, Plus, Trash2 } from 'lucide-react'
import { createClient } from '@/lib/sb/client'
import { GENRES, SONG_TYPE_LABELS, READINESS_LABELS, CONTRACT_LABELS } from '@/lib/constants'
import type { SongType, ReadinessType, ContractType } from '@/t/database'

interface EditSongFormProps {
  song: {
    id: string
    title: string
    description?: string
    lyrics?: string
    song_type: SongType
    genre?: string
    readiness: ReadinessType
    contract_type: ContractType
    youtube_url?: string
    spotify_url?: string
    suno_url?: string
    is_public: boolean
  }
  tags: string[]
}

export function EditSongForm({ song: initialSong, tags: initialTags }: EditSongFormProps) {
  const router = useRouter()
  const supabase = createClient()

  const [form, setForm] = useState(initialSong)
  const [tags, setTags] = useState<string[]>(initialTags)
  const [tagInput, setTagInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [deleting, setDeleting] = useState(false)

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const set = (k: string, v: any) => setForm((f) => ({ ...f, [k]: v } as typeof f))

  const addTag = () => {
    const t = tagInput.trim()
    if (t && !tags.includes(t) && tags.length < 10) { setTags([...tags, t]); setTagInput('') }
  }

  async function save() {
    setLoading(true); setError('')
    try {
      const { error: err } = await supabase.from('songs').update({
        title: form.title, description: form.description, lyrics: form.lyrics, song_type: form.song_type,
        genre: form.genre, readiness: form.readiness, contract_type: form.contract_type,
        youtube_url: form.youtube_url, spotify_url: form.spotify_url, suno_url: form.suno_url, is_public: form.is_public,
      } as never).eq('id', form.id)
      if (err) throw err

      await supabase.from('song_tags').delete().eq('song_id', form.id)
      if (tags.length > 0) await supabase.from('song_tags').insert(tags.map((tag) => ({ song_id: form.id, tag })) as never)

      router.push(`/songs/${form.id}`)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'שגיאה בשמירה')
    } finally { setLoading(false) }
  }

  async function deleteSong() {
    if (!confirm('האם אתה בטוח שברצונך למחוק את השיר?')) return
    setDeleting(true)
    await supabase.from('songs').delete().eq('id', form.id)
    router.push('/mine')
  }

  const inputClass = 'input-glass w-full'

  return (
    <div className="glass rounded-2xl p-6 space-y-4">
      {error && <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-3 text-red-400 text-sm">{error}</div>}

      <div>
        <label className="block text-sm text-white/60 mb-1">שם השיר *</label>
        <input value={form.title} onChange={(e) => set('title', e.target.value)} className={inputClass} />
      </div>
      <div>
        <label className="block text-sm text-white/60 mb-1">תיאור</label>
        <textarea value={form.description || ''} onChange={(e) => set('description', e.target.value)} rows={3} className={`${inputClass} resize-none`} />
      </div>
      <div>
        <label className="block text-sm text-white/60 mb-1">מילות השיר</label>
        <textarea value={form.lyrics || ''} onChange={(e) => set('lyrics', e.target.value)} rows={6} placeholder="מילות השיר (לא חובה)..." className={`${inputClass} resize-none`} dir="rtl" />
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
          <select value={form.genre || ''} onChange={(e) => set('genre', e.target.value)} className={inputClass}>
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
      <div>
        <label className="block text-sm text-white/60 mb-1">YouTube URL</label>
        <input value={form.youtube_url || ''} onChange={(e) => set('youtube_url', e.target.value)} className={inputClass} />
      </div>
      <div>
        <label className="block text-sm text-white/60 mb-1">Spotify URL</label>
        <input value={form.spotify_url || ''} onChange={(e) => set('spotify_url', e.target.value)} className={inputClass} />
      </div>
      <div>
        <label className="block text-sm text-white/60 mb-1">Suno URL</label>
        <input value={form.suno_url || ''} onChange={(e) => set('suno_url', e.target.value)} placeholder="https://suno.com/song/..." className={inputClass} dir="ltr" />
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
            <span key={t} className="badge flex items-center gap-1">{t}
              <button onClick={() => setTags(tags.filter((x) => x !== t))}><X className="w-3 h-3" /></button>
            </span>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-3">
        <label className="relative inline-flex items-center cursor-pointer">
          <input type="checkbox" checked={form.is_public} onChange={(e) => set('is_public', e.target.checked)} className="sr-only peer" />
          <div className="w-10 h-5 bg-white/10 rounded-full peer peer-checked:bg-cyan-500 after:content-[''] after:absolute after:top-0.5 after:right-0.5 after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:after:translate-x-5" />
        </label>
        <span className="text-sm text-white/60">{form.is_public ? 'שיר ציבורי' : 'שיר פרטי'}</span>
      </div>

      <div className="flex gap-3 pt-2">
        <button onClick={deleteSong} disabled={deleting} className="flex items-center gap-2 px-4 py-2 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 hover:bg-red-500/20 transition-colors text-sm">
          <Trash2 className="w-4 h-4" />
          מחק שיר
        </button>
        <button onClick={() => router.back()} className="btn-ghost flex-1">ביטול</button>
        <button onClick={save} disabled={loading} className="btn-cyan flex-1">
          {loading ? 'שומר...' : 'שמור שינויים'}
        </button>
      </div>
    </div>
  )
}
