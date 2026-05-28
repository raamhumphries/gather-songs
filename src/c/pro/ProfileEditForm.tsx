'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { X, Plus, Upload } from 'lucide-react'
import { createClient } from '@/lib/sb/client'
import { EXPERTISE_TAGS, LOOKING_FOR_TAGS } from '@/lib/constants'
import { generateAvatarPath } from '@/lib/utils'
import { geocodeIsrael } from '@/lib/geo'

interface ProfileEditFormProps {
  profile: {
    id: string
    username: string
    display_name?: string
    bio?: string
    city?: string
    map_lat?: number
    map_lng?: number
    avatar_url?: string
  }
  expertiseTags: string[]
  lookingForTags: string[]
}

export function ProfileEditForm({ profile, expertiseTags: initExpertise, lookingForTags: initLooking }: ProfileEditFormProps) {
  const router = useRouter()
  const supabase = createClient()

  const [form, setForm] = useState({
    display_name: profile.display_name || '',
    bio: profile.bio || '',
    city: profile.city || '',
  })
  const [expertiseTags, setExpertiseTags] = useState<string[]>(initExpertise)
  const [lookingForTags, setLookingForTags] = useState<string[]>(initLooking)
  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const [avatarPreview, setAvatarPreview] = useState<string | null>(profile.avatar_url || null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }))

  const toggleTag = (tag: string, list: string[], setList: (v: string[]) => void, max = 8) => {
    if (list.includes(tag)) setList(list.filter((t) => t !== tag))
    else if (list.length < max) setList([...list, tag])
  }

  const handleAvatar = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setAvatarFile(file)
    setAvatarPreview(URL.createObjectURL(file))
  }

  async function save() {
    setLoading(true); setError('')
    try {
      let avatar_url = profile.avatar_url

      if (avatarFile) {
        const path = generateAvatarPath(profile.id, avatarFile.name)
        const { error: uploadErr } = await supabase.storage.from('avatars').upload(path, avatarFile, { upsert: true })
        if (uploadErr) throw uploadErr
        const { data } = supabase.storage.from('avatars').getPublicUrl(path)
        avatar_url = data.publicUrl
      }

      const { error: profileErr } = await supabase
        .from('profiles')
        .update({ ...form, avatar_url } as never)
        .eq('id', profile.id)
      if (profileErr) throw profileErr

      // Auto-place the creator on the map from their city. Geocoding the
      // city to coordinates + enabling show_on_map means "fill in your city
      // → appear on the creator map" works without any extra step. We only
      // touch map fields when a city is present, so a manually-placed pin
      // isn't wiped when the city field is left empty.
      const cityText = form.city.trim()
      if (cityText) {
        const geo = await geocodeIsrael(cityText)
        if (geo) {
          await supabase
            .from('profiles')
            .update({
              map_lat: geo.lat,
              map_lng: geo.lng,
              map_location_label: geo.city || cityText,
              show_on_map: true,
            } as never)
            .eq('id', profile.id)
        }
      }

      await supabase.from('profile_expertise_tags').delete().eq('profile_id', profile.id)
      if (expertiseTags.length > 0)
        await supabase.from('profile_expertise_tags').insert(expertiseTags.map((tag) => ({ profile_id: profile.id, tag })) as never)

      await supabase.from('profile_looking_for_tags').delete().eq('profile_id', profile.id)
      if (lookingForTags.length > 0)
        await supabase.from('profile_looking_for_tags').insert(lookingForTags.map((tag) => ({ profile_id: profile.id, tag })) as never)

      router.push(`/pro/${profile.username}`)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'שגיאה בשמירה')
    } finally { setLoading(false) }
  }

  const TagPicker = ({ tags, selected, onToggle, label }: { tags: string[]; selected: string[]; onToggle: (t: string) => void; label: string }) => (
    <div>
      <p className="text-sm text-white/60 mb-2">{label}</p>
      <div className="flex flex-wrap gap-2">
        {tags.map((t) => (
          <button
            key={t}
            onClick={() => onToggle(t)}
            className={`px-3 py-1 rounded-full text-xs border transition-all ${selected.includes(t) ? 'bg-cyan-400/20 border-cyan-400/50 text-cyan-300' : 'bg-white/5 border-white/10 text-white/50 hover:border-white/30'}`}
          >
            {t}
          </button>
        ))}
      </div>
    </div>
  )

  return (
    <div className="glass rounded-2xl p-6 space-y-5">
      {error && <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-3 text-red-400 text-sm">{error}</div>}

      {/* Avatar */}
      <div className="flex items-center gap-4">
        <label className="cursor-pointer group relative">
          {avatarPreview ? (
            <img src={avatarPreview} alt="avatar" className="w-16 h-16 rounded-2xl object-cover" />
          ) : (
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-cyan-400 to-violet-500 flex items-center justify-center text-xl font-bold text-white">
              {(form.display_name || profile.username)?.[0]?.toUpperCase()}
            </div>
          )}
          <div className="absolute inset-0 rounded-2xl bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
            <Upload className="w-5 h-5 text-white" />
          </div>
          <input type="file" accept="image/*" onChange={handleAvatar} className="hidden" />
        </label>
        <div>
          <p className="text-sm text-white">תמונת פרופיל</p>
          <p className="text-xs text-white/40">לחץ לשינוי</p>
        </div>
      </div>

      <div>
        <label className="block text-sm text-white/60 mb-1">שם תצוגה</label>
        <input value={form.display_name} onChange={(e) => set('display_name', e.target.value)} className="input-glass w-full" />
      </div>

      <div>
        <label className="block text-sm text-white/60 mb-1">ביוגרפיה</label>
        <textarea value={form.bio} onChange={(e) => set('bio', e.target.value)} rows={3} className="input-glass w-full resize-none" placeholder="ספר על עצמך..." />
      </div>

      <div>
        <label className="block text-sm text-white/60 mb-1">עיר</label>
        <input value={form.city} onChange={(e) => set('city', e.target.value)} className="input-glass w-full" placeholder="תל אביב, ירושלים..." />
        <p className="text-[11px] text-white/40 mt-1">
          מילוי העיר יעלה אותך אוטומטית למפת היוצרים לפי מיקומה המשוער. ניתן גם לדקור מיקום מדויק ישירות במפה.
        </p>
      </div>

      <TagPicker
        label="המומחיות שלי (עד 8)"
        tags={EXPERTISE_TAGS}
        selected={expertiseTags}
        onToggle={(t) => toggleTag(t, expertiseTags, setExpertiseTags)}
      />

      <TagPicker
        label="מחפש שיתוף עם (עד 6)"
        tags={LOOKING_FOR_TAGS}
        selected={lookingForTags}
        onToggle={(t) => toggleTag(t, lookingForTags, setLookingForTags, 6)}
      />

      <div className="flex gap-3 pt-2">
        <button onClick={() => router.back()} className="btn-ghost flex-1">ביטול</button>
        <button onClick={save} disabled={loading} className="btn-cyan flex-1">
          {loading ? 'שומר...' : 'שמור פרופיל'}
        </button>
      </div>
    </div>
  )
}
