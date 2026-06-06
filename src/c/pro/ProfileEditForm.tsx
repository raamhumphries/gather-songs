'use client'

import { useState, useId } from 'react'
import { useRouter } from 'next/navigation'
import { X, Plus, Upload } from 'lucide-react'
import { createClient } from '@/lib/sb/client'
import { EXPERTISE_TAGS, LOOKING_FOR_TAGS, localizeRole } from '@/lib/constants'
import { generateAvatarPath } from '@/lib/utils'
import { geocodeIsrael } from '@/lib/geo'
import { useTranslation } from '@/i18n/I18nProvider'
import { localePath } from '@/lib/seo'

interface ProfileEditFormProps {
  profile: {
    id: string
    username: string
    display_name?: string
    bio?: string
    city?: string
    avatar_url?: string
  }
  expertiseTags: string[]
  lookingForTags: string[]
}

export function ProfileEditForm({ profile, expertiseTags: initExpertise, lookingForTags: initLooking }: ProfileEditFormProps) {
  // v0.11.58 — every visible string + every aria-label routed through
  // the dictionary; `locale` flows into `localizeRole()` so tag pickers
  // render Hebrew tags in Hebrew UI and the English aliases in English
  // UI WITHOUT changing what the form actually persists (which is still
  // the Hebrew canonical, by design — see `lib/constants.ts` localize
  // helpers and the v0.11.58 design note about not migrating storage).
  const { t, locale } = useTranslation()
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

  // Stable ids — see UploadSongForm for the same pattern. Lets every
  // <label htmlFor> point at a real input id without colliding when
  // multiple ProfileEditForms render on the same page (e.g. an admin
  // tooling page in the future).
  const baseId = useId()
  const id = {
    avatar: `${baseId}-avatar`,
    displayName: `${baseId}-display-name`,
    bio: `${baseId}-bio`,
    city: `${baseId}-city`,
    cityHelp: `${baseId}-city-help`,
    error: `${baseId}-error`,
  }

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
      //
      // v0.11.74 — show_on_map lives on `profiles` but map_lat/lng/label
      // live on `profile_private`. The RPC `update_my_map_location` does
      // both updates inside a PL/pgSQL function so they commit or roll
      // back as one unit. A failed RPC leaves the city update from the
      // step above in place — acceptable degradation (the user has a
      // city, just no map pin), and no data corruption across tables.
      const cityText = form.city.trim()
      if (cityText) {
        const geo = await geocodeIsrael(cityText)
        if (geo) {
          await supabase.rpc('update_my_map_location', {
            p_show_on_map: true,
            p_map_lat: geo.lat,
            p_map_lng: geo.lng,
            p_map_location_label: geo.city || cityText,
          } as never)
        }
      }

      await supabase.from('profile_expertise_tags').delete().eq('profile_id', profile.id)
      if (expertiseTags.length > 0)
        await supabase.from('profile_expertise_tags').insert(expertiseTags.map((tag) => ({ profile_id: profile.id, tag })) as never)

      await supabase.from('profile_looking_for_tags').delete().eq('profile_id', profile.id)
      if (lookingForTags.length > 0)
        await supabase.from('profile_looking_for_tags').insert(lookingForTags.map((tag) => ({ profile_id: profile.id, tag })) as never)

      router.push(localePath(`/pro/${profile.username}`, locale))
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : t('profile_edit.error_save_fallback'))
    } finally { setLoading(false) }
  }

  const TagPicker = ({ tags, selected, onToggle, label }: { tags: string[]; selected: string[]; onToggle: (t: string) => void; label: string }) => (
    <div>
      <p className="text-sm text-white/60 mb-2">{label}</p>
      <div className="flex flex-wrap gap-2">
        {tags.map((tag) => (
          <button
            key={tag}
            onClick={() => onToggle(tag)}
            className={`px-3 py-1 rounded-full text-xs border transition-all ${selected.includes(tag) ? 'bg-cyan-400/20 border-cyan-400/50 text-cyan-300' : 'bg-white/5 border-white/10 text-white/50 hover:border-white/30'}`}
          >
            {/* v0.11.58 — DISPLAY value is the localized form
                (`localizeRole('מפיק/ה מוזיקלי/ת', 'en') === 'Music producer'`),
                but the underlying `tag` we pass to `onToggle` stays
                the Hebrew canonical so the DB column remains stable.
                See `lib/constants.ts` `localizeRole` + the explanation
                in the section banner of that file. */}
            {localizeRole(tag, locale)}
          </button>
        ))}
      </div>
    </div>
  )

  return (
    <div className="glass rounded-2xl p-6 space-y-5">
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

      {/* Avatar */}
      <div className="flex items-center gap-4">
        <label htmlFor={id.avatar} className="cursor-pointer group relative">
          {avatarPreview ? (
            <img src={avatarPreview} alt="" className="w-16 h-16 rounded-2xl object-cover" />
          ) : (
            <div
              className="w-16 h-16 rounded-2xl bg-gradient-to-br from-cyan-400 to-violet-500 flex items-center justify-center text-xl font-bold text-white"
              aria-hidden="true"
            >
              {(form.display_name || profile.username)?.[0]?.toUpperCase()}
            </div>
          )}
          <div
            className="absolute inset-0 rounded-2xl bg-black/50 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity flex items-center justify-center"
            aria-hidden="true"
          >
            <Upload className="w-5 h-5 text-white" />
          </div>
          <input
            id={id.avatar}
            type="file"
            accept="image/*"
            onChange={handleAvatar}
            className="sr-only"
            aria-label={t('profile_edit.avatar_aria')}
          />
        </label>
        <div>
          <p className="text-sm text-white">{t('profile_edit.field_avatar')}</p>
          <p className="text-xs text-white/65">{t('profile_edit.avatar_hint')}</p>
        </div>
      </div>

      <div>
        <label htmlFor={id.displayName} className="block text-sm text-white/65 mb-1">{t('profile_edit.field_display_name')}</label>
        <input
          id={id.displayName}
          value={form.display_name}
          onChange={(e) => set('display_name', e.target.value)}
          className="input-glass w-full"
        />
      </div>

      <div>
        <label htmlFor={id.bio} className="block text-sm text-white/65 mb-1">{t('profile_edit.field_bio')}</label>
        <textarea
          id={id.bio}
          value={form.bio}
          onChange={(e) => set('bio', e.target.value)}
          rows={3}
          className="input-glass w-full resize-none"
          placeholder={t('profile_edit.field_bio_placeholder')}
        />
      </div>

      <div>
        <label htmlFor={id.city} className="block text-sm text-white/65 mb-1">{t('profile_edit.field_city')}</label>
        <input
          id={id.city}
          value={form.city}
          onChange={(e) => set('city', e.target.value)}
          className="input-glass w-full"
          placeholder={t('profile_edit.field_city_placeholder')}
          aria-describedby={id.cityHelp}
        />
        <p id={id.cityHelp} className="text-xs text-white/65 mt-1">
          {t('profile_edit.field_city_help')}
        </p>
      </div>

      <TagPicker
        label={t('profile_edit.expertise_label')}
        tags={EXPERTISE_TAGS}
        selected={expertiseTags}
        onToggle={(t) => toggleTag(t, expertiseTags, setExpertiseTags)}
      />

      <TagPicker
        label={t('profile_edit.looking_for_label')}
        tags={LOOKING_FOR_TAGS}
        selected={lookingForTags}
        onToggle={(t) => toggleTag(t, lookingForTags, setLookingForTags, 6)}
      />

      <div className="flex gap-3 pt-2">
        <button onClick={() => router.back()} className="btn-ghost flex-1">{t('profile_edit.cancel_btn')}</button>
        <button onClick={save} disabled={loading} className="btn-cyan flex-1">
          {loading ? t('profile_edit.submitting') : t('profile_edit.submit_btn')}
        </button>
      </div>
    </div>
  )
}
