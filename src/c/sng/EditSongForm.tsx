'use client'

import { useState, useId } from 'react'
import { useRouter } from 'next/navigation'
import { X, Plus, Trash2 } from 'lucide-react'
import { createClient } from '@/lib/sb/client'
import { GENRES, SONG_TYPE_LABELS, READINESS_LABELS, CONTRACT_LABELS } from '@/lib/constants'
import { normalizeSunoEmbedInput } from '@/lib/utils'
import { HelpTooltip } from '@/c/ui/HelpTooltip'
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
    suno_embed_url?: string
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

  const baseId = useId()
  const id = {
    title: `${baseId}-title`,
    description: `${baseId}-description`,
    lyrics: `${baseId}-lyrics`,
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

  const addTag = () => {
    const t = tagInput.trim()
    if (t && !tags.includes(t) && tags.length < 10) { setTags([...tags, t]); setTagInput('') }
  }

  async function save() {
    setLoading(true); setError('')
    try {
      // v0.11.50: Suno is now a two-URL model. We normalize the embed input on save,
      // because users may paste either a bare URL or a full <iframe ... src="..."> snippet.
      const sunoUrlTrimmed = (form.suno_url || '').trim() || null
      const sunoEmbedNormalized = normalizeSunoEmbedInput(form.suno_embed_url || '') || null

      const { error: err } = await supabase.from('songs').update({
        title: form.title, description: form.description, lyrics: form.lyrics, song_type: form.song_type,
        genre: form.genre, readiness: form.readiness, contract_type: form.contract_type,
        youtube_url: form.youtube_url, spotify_url: form.spotify_url,
        suno_url: sunoUrlTrimmed, suno_embed_url: sunoEmbedNormalized,
        is_public: form.is_public,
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
          שם השיר <span aria-hidden="true">*</span>
          <span className="sr-only">(חובה)</span>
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
        <label htmlFor={id.description} className="block text-sm text-white/65 mb-1">תיאור</label>
        <textarea
          id={id.description}
          value={form.description || ''}
          onChange={(e) => set('description', e.target.value)}
          rows={3}
          className={`${inputClass} resize-none`}
        />
      </div>
      <div>
        <label htmlFor={id.lyrics} className="block text-sm text-white/65 mb-1">מילות השיר</label>
        <textarea
          id={id.lyrics}
          value={form.lyrics || ''}
          onChange={(e) => set('lyrics', e.target.value)}
          rows={6}
          placeholder="מילות השיר (לא חובה)..."
          className={`${inputClass} resize-none`}
          dir="rtl"
        />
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
          <select id={id.genre} value={form.genre || ''} onChange={(e) => set('genre', e.target.value)} className={inputClass}>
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
      <div>
        <label htmlFor={id.youtube} className="block text-sm text-white/65 mb-1">
          <span lang="en">YouTube</span> URL
        </label>
        <input id={id.youtube} value={form.youtube_url || ''} onChange={(e) => set('youtube_url', e.target.value)} className={inputClass} dir="ltr" />
      </div>
      <div>
        <label htmlFor={id.spotify} className="block text-sm text-white/65 mb-1">
          <span lang="en">Spotify</span> URL
        </label>
        <input id={id.spotify} value={form.spotify_url || ''} onChange={(e) => set('spotify_url', e.target.value)} className={inputClass} dir="ltr" />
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
            label="הסבר על שדות Suno"
            text={
              'Suno מספקת לכל שיר שני קישורים שונים, ושניהם נחוצים:\n' +
              '• קישור לעמוד השיר — לכפתור "פתח ב-Suno".\n' +
              '• קישור Embed — לנגן המוטמע באתר.\n\n' +
              'אם חסר אחד מהם, המערכת תנסה לגזור אותו אוטומטית — אך מומלץ להזין את שניהם.'
            }
          />
        </div>

        <div>
          <label htmlFor={id.suno} className="flex items-center gap-1.5 text-sm text-white/65 mb-1">
            <span>קישור לעמוד השיר ב-<span lang="en">Suno</span></span>
            <HelpTooltip
              label="הסבר — קישור לעמוד השיר ב-Suno"
              text={
                'הקישור שמופיע בשורת הכתובת בדפדפן כשפתוח עמוד השיר באתר Suno.\n' +
                'משמש לכפתור "פתח את עמוד השיר ב-Suno" שמופיע מתחת לנגן בעמוד השיר אצלנו.\n\n' +
                'הערה: לחיצה על הלוגו של Suno בתוך הנגן עצמו מובילה תמיד לעמוד הראשי של Suno (זו ההתנהגות שלהם — אי אפשר לשנותה מבחוץ). הכפתור שמתחת לנגן הוא זה שמוביל לעמוד השיר הספציפי שלך.\n\n' +
                'דוגמה:\nhttps://suno.com/song/abcd1234-5678-…'
              }
            />
          </label>
          <input
            id={id.suno}
            value={form.suno_url || ''}
            onChange={(e) => set('suno_url', e.target.value)}
            placeholder="https://suno.com/song/..."
            className={inputClass}
            dir="ltr"
          />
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
          <input
            id={id.sunoEmbed}
            value={form.suno_embed_url || ''}
            onChange={(e) => set('suno_embed_url', e.target.value)}
            placeholder='https://suno.com/embed/...  או   <iframe src="..."></iframe>'
            aria-describedby={id.sunoEmbedHelp}
            className={inputClass}
            dir="ltr"
          />
          <p id={id.sunoEmbedHelp} className="text-xs text-white/65 mt-1">
            ניתן להדביק כאן את כתובת ה-Embed או את כל קוד ה-iframe — אנחנו נחלץ את הכתובת לבד.
          </p>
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
          <div className="w-10 h-5 bg-white/10 rounded-full peer peer-checked:bg-cyan-500 peer-focus-visible:ring-2 peer-focus-visible:ring-cyan-400 peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-[#06060A] after:content-[''] after:absolute after:top-0.5 after:right-0.5 after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:after:translate-x-5" />
        </label>
        <span className="text-sm text-white/65" aria-hidden="true">{form.is_public ? 'שיר ציבורי' : 'שיר פרטי'}</span>
      </div>

      <div className="flex gap-3 pt-2">
        <button
          type="button"
          onClick={deleteSong}
          disabled={deleting}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 hover:bg-red-500/20 transition-colors text-sm"
        >
          <Trash2 className="w-4 h-4" aria-hidden="true" />
          מחק שיר
        </button>
        <button type="button" onClick={() => router.back()} className="btn-ghost flex-1">ביטול</button>
        <button type="button" onClick={save} disabled={loading} className="btn-cyan flex-1">
          {loading ? 'שומר...' : 'שמור שינויים'}
        </button>
      </div>
    </div>
  )
}
