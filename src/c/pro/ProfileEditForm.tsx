'use client'

import { useState, useId } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/sb/client'
import { EXPERTISE_TAGS, LOOKING_FOR_TAGS, localizeRole } from '@/lib/constants'
import { generateAvatarPath } from '@/lib/utils'
import { geocodeIsrael } from '@/lib/geo'
import { useTranslation } from '@/i18n/I18nProvider'
import { localePath } from '@/lib/seo'
import { SOCIAL_LINKS, safeExternalUrl, coverStoragePath, type SocialLinkKey } from '@/lib/profile'
import { TAGLINE_MAX } from '@/lib/profileExtras'
import { reportSaveError } from '@/lib/saveError'
import { ProfileImageFields } from './ProfileImageFields'
import { cleanImageAlt } from '@/lib/imageAlt'
import { RoleDetailsEditor } from './RoleDetailsEditor'
import { ServicesEditor } from './ServicesEditor'
import { servicesToSave, type Service } from '@/lib/services'
import { ContractTypePicker } from '@/c/deals/ContractTypePicker'
import { ChangeReasonPicker } from '@/c/deals/ChangeReasonPicker'
import { PROFILE_REASONS, needsReason, saveDefaultContract, type RightsReason } from '@/lib/rightsRecord'
import type { ContractType } from '@/t/database'
import { profileLayout } from '@/lib/profileRoles'
import { STORAGE_FULL_KEY, checkStorageRoom, uploadBytes } from '@/lib/storageRoom'
import { shrinkImage } from '@/lib/imageShrink'
import { detailsToSave, type RoleDetails } from '@/lib/roleDetails'

/** Soft cap for the "about" text (the column itself is unbounded TEXT). */
export const BIO_MAX_LENGTH = 2000

interface ProfileEditFormProps {
  profile: {
    id: string
    username: string
    display_name?: string
    bio?: string
    city?: string
    avatar_url?: string
    cover_url?: string
    /** v0.11.149 (m037) — the photo's / banner's description. */
    avatar_alt?: string
    cover_alt?: string
    tagline?: string
    open_to_collab?: boolean
  } & Partial<Record<SocialLinkKey, string>>
  expertiseTags: string[]
  lookingForTags: string[]
  /** v0.11.89 — false until m019 adds `profiles.cover_url` (OT-6): the
   *  banner field is then shown as "available after the update". */
  coverSupported: boolean
  /** v0.11.116 — false until m024 (OT-11) adds `tagline` / `open_to_collab`. */
  extrasSupported?: boolean
  /** v0.11.124 — false until m028 (OT-15) adds `primary_role` / `role_details`. */
  detailsSupported?: boolean
  primaryRole?: string | null
  roleDetails?: RoleDetails
  /** v0.11.126 — the services (m028's `services` column; P-3). */
  servicesSupported?: boolean
  services?: Service[]
  /** v0.11.125 — false until m029 (OT-16) adds `default_contract_type`. */
  contractSupported?: boolean
  defaultContract?: ContractType | null
  /** v0.11.149 (A11Y-1) — false until m037 (OT-28) adds the image descriptions. */
  altSupported?: boolean
}

export function ProfileEditForm({
  profile, expertiseTags: initExpertise, lookingForTags: initLooking, coverSupported, extrasSupported = false,
  detailsSupported = false, primaryRole: initPrimary = null, roleDetails: initDetails = {},
  contractSupported = false, defaultContract: savedDefault = null,
  servicesSupported = false, services: initServices = [], altSupported = false,
}: ProfileEditFormProps) {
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
  // v0.11.89 — the five link columns existed since the schema but had no
  // fields here (and were never shown on the profile).
  const [links, setLinks] = useState<Record<SocialLinkKey, string>>(
    Object.fromEntries(SOCIAL_LINKS.map(({ key }) => [key, profile[key] || ''])) as Record<SocialLinkKey, string>,
  )
  const [expertiseTags, setExpertiseTags] = useState<string[]>(initExpertise)
  const [lookingForTags, setLookingForTags] = useState<string[]>(initLooking)
  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const [avatarPreview, setAvatarPreview] = useState<string | null>(profile.avatar_url || null)
  const [coverFile, setCoverFile] = useState<File | null>(null)
  const [coverPreview, setCoverPreview] = useState<string | null>(profile.cover_url || null)
  // v0.11.149 (A11Y-1, m037) — what the photo and the banner show, for screen readers.
  const [avatarAlt, setAvatarAlt] = useState(profile.avatar_alt || '')
  const [coverAlt, setCoverAlt] = useState(profile.cover_alt || '')
  // v0.11.116 (m024) — the short "about me" line and the open switch.
  const [tagline, setTagline] = useState(profile.tagline || '')
  const [openToCollab, setOpenToCollab] = useState(profile.open_to_collab === true)
  const [primaryRole, setPrimaryRole] = useState<string | null>(initPrimary)
  const [roleDetails, setRoleDetails] = useState<RoleDetails>(initDetails)
  const [services, setServices] = useState<Service[]>(initServices)
  // v0.11.125 (m029) — the default contract type; a change asks why.
  const [defaultContract, setDefaultContract] = useState<ContractType | null>(savedDefault)
  const [reason, setReason] = useState<RightsReason | null>(null)
  const [reasonNote, setReasonNote] = useState('')
  const [reasonMissing, setReasonMissing] = useState(false)
  const contractChanged = contractSupported && defaultContract !== savedDefault
  const askReason = contractSupported && needsReason(savedDefault, defaultContract)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  // Stable ids — see UploadSongForm for the same pattern.
  const baseId = useId()
  const id = {
    displayName: `${baseId}-display-name`,
    bio: `${baseId}-bio`,
    bioCount: `${baseId}-bio-count`,
    tagline: `${baseId}-tagline`,
    taglineHelp: `${baseId}-tagline-help`,
    open: `${baseId}-open`,
    city: `${baseId}-city`,
    cityHelp: `${baseId}-city-help`,
    linksHelp: `${baseId}-links-help`,
    error: `${baseId}-error`,
    link: (key: string) => `${baseId}-${key}`,
  }

  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }))

  const toggleTag = (tag: string, list: string[], setList: (v: string[]) => void, max = 8) => {
    if (list.includes(tag)) setList(list.filter((t) => t !== tag))
    else if (list.length < max) setList([...list, tag])
  }

  async function uploadImage(path: string, file: File): Promise<string> {
    const { error: uploadErr } = await supabase.storage.from('avatars').upload(path, file, { upsert: true })
    if (uploadErr) throw uploadErr
    return supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl
  }

  async function save() {
    setError('')

    // Links: empty → null; anything else must be a real http(s) URL.
    const linkValues: Partial<Record<SocialLinkKey, string | null>> = {}
    for (const { key, labelKey } of SOCIAL_LINKS) {
      const raw = links[key].trim()
      if (!raw) { linkValues[key] = null; continue }
      const safe = safeExternalUrl(raw)
      if (!safe) {
        setError(t('profile_edit.link_invalid').replace('{field}', t(labelKey)))
        return
      }
      linkValues[key] = safe
    }

    if (askReason && !reason) {
      setReasonMissing(true)
      setError(t('rights.reason_missing'))
      return
    }

    setLoading(true)
    // v0.11.137 (IMG-1) — shrunk in the browser first (avatar ≤ 512 px JPEG,
    // banner ≤ 1600 px WebP); anything that can't be shrunk is sent as picked.
    const avatar = avatarFile ? await shrinkImage(avatarFile, 'avatar') : null
    const banner = coverSupported && coverFile ? await shrinkImage(coverFile, 'banner') : null
    // v0.11.135 (m032) — no room for the new images: say so, save nothing.
    const bytes = uploadBytes(avatar, banner)
    if ((await checkStorageRoom(supabase, bytes)) === 'full') {
      setError(t(STORAGE_FULL_KEY))
      setLoading(false)
      return
    }
    try {
      let avatar_url = avatarPreview ? profile.avatar_url ?? null : null
      if (avatar) avatar_url = await uploadImage(generateAvatarPath(profile.id, avatar.name), avatar)

      const update: Record<string, unknown> = { ...form, avatar_url, ...linkValues }
      if (coverSupported) {
        let cover_url = coverPreview ? profile.cover_url ?? null : null
        if (banner) cover_url = await uploadImage(coverStoragePath(profile.id, banner.name), banner)
        update.cover_url = cover_url
      }
      if (altSupported) {
        // A removed image takes its description with it.
        update.avatar_alt = avatar_url ? cleanImageAlt(avatarAlt) : null
        if (coverSupported) update.cover_alt = update.cover_url ? cleanImageAlt(coverAlt) : null
      }
      if (extrasSupported) {
        update.tagline = tagline.trim() || null
        update.open_to_collab = openToCollab
      }
      if (detailsSupported) {
        // Only a main role that's still ticked, and only the details asked
        // for the ticked roles (src/lib/roleDetails.ts).
        const layout = profileLayout(expertiseTags, primaryRole)
        update.primary_role = primaryRole && layout.roles.includes(primaryRole) ? primaryRole : null
        update.role_details = detailsToSave(roleDetails, layout.kinds)
        if (servicesSupported) update.services = servicesToSave(services, layout.kinds)
      }

      const { error: profileErr } = await supabase
        .from('profiles')
        .update(update as never)
        .eq('id', profile.id)
      if (profileErr) throw profileErr

      // The record row is written by the database, with the reason.
      if (contractChanged) {
        await saveDefaultContract(supabase, defaultContract, { reason: askReason ? reason : null, note: askReason ? reasonNote : '' })
      }

      // Auto-place the creator on the map from their city. Geocoding the
      // city to coordinates + enabling show_on_map means "fill in your city
      // → appear on the creator map" works without any extra step. We only
      // touch map fields when a city is present, so a manually-placed pin
      // isn't wiped when the city field is left empty.
      //
      // v0.11.74 — show_on_map lives on `profiles` but map_lat/lng/label
      // live on `profile_private`. The RPC `update_my_map_location` does
      // both updates inside a PL/pgSQL function so they commit or roll
      // back as one unit.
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
      router.refresh()
    } catch (e: unknown) {
      // v0.11.89 — the code travels with the message; details to Sentry.
      setError(reportSaveError(t('profile_edit.error_save_fallback'), e, {
        route: 'pro/edit', userId: profile.id,
      }))
    } finally { setLoading(false) }
  }

  // v0.11.139 (QA-1) — a render function, not a component declared inside
  // this one (that made a new component type each render → remounts).
  const renderTagPicker = ({ tags, selected, onToggle, label }: { tags: string[]; selected: string[]; onToggle: (t: string) => void; label: string }) => (
    <div>
      <p className="text-sm text-white/60 mb-2">{label}</p>
      <div className="flex flex-wrap gap-2">
        {tags.map((tag) => (
          <button
            key={tag}
            type="button"
            onClick={() => onToggle(tag)}
            aria-pressed={selected.includes(tag)}
            className={`px-3 py-1 rounded-full text-xs border transition-all ${selected.includes(tag) ? 'bg-cyan-400/20 border-cyan-400/50 text-cyan-300' : 'bg-white/5 border-white/10 text-white/50 hover:border-white/30'}`}
          >
            {/* DISPLAY value is localized; the stored `tag` stays the Hebrew
                canonical (see `localizeRole` in lib/constants.ts). */}
            {localizeRole(tag, locale)}
          </button>
        ))}
      </div>
    </div>
  )

  const initial = (form.display_name || profile.username)?.[0]?.toUpperCase()

  return (
    <div className="glass rounded-2xl p-6 space-y-6">
      {/* Images — v0.11.149: their own component (with the descriptions, A11Y-1). */}
      <ProfileImageFields
        coverSupported={coverSupported}
        altSupported={altSupported}
        disabled={loading}
        initial={initial}
        previews={{ cover: coverPreview, avatar: avatarPreview }}
        alts={{ cover: coverAlt, avatar: avatarAlt }}
        onPick={(which, file) => {
          if (which === 'cover') { setCoverFile(file); setCoverPreview(URL.createObjectURL(file)) }
          else { setAvatarFile(file); setAvatarPreview(URL.createObjectURL(file)) }
        }}
        // A removed image takes its description with it — the next picture starts blank.
        onRemove={(which) => {
          if (which === 'cover') { setCoverFile(null); setCoverPreview(null); setCoverAlt('') }
          else { setAvatarFile(null); setAvatarPreview(null); setAvatarAlt('') }
        }}
        onAlt={(which, value) => (which === 'cover' ? setCoverAlt(value) : setAvatarAlt(value))}
      />

      <div>
        <label htmlFor={id.displayName} className="block text-sm text-white/65 mb-1">{t('profile_edit.field_display_name')}</label>
        <input
          id={id.displayName}
          value={form.display_name}
          onChange={(e) => set('display_name', e.target.value)}
          className="input-glass w-full"
        />
      </div>

      {/* v0.11.116 — "קצת עליי" (U-7) + "open to collaborate" (m024). */}
      {extrasSupported ? (
        <>
          <div>
            <label htmlFor={id.tagline} className="block text-sm text-white/65 mb-1">{t('profile_edit.field_tagline')}</label>
            <input
              id={id.tagline}
              value={tagline}
              onChange={(e) => setTagline(e.target.value.slice(0, TAGLINE_MAX))}
              maxLength={TAGLINE_MAX}
              dir="auto"
              aria-describedby={id.taglineHelp}
              className="input-glass w-full"
              placeholder={t('profile_edit.field_tagline_placeholder')}
            />
            <p id={id.taglineHelp} className="text-xs text-white/55 mt-1 flex justify-between gap-2">
              <span>{t('profile_edit.field_tagline_help')}</span>
              <span dir="ltr">{tagline.length}/{TAGLINE_MAX}</span>
            </p>
          </div>
          <div className="flex items-center justify-between gap-3 rounded-xl bg-white/[0.03] border border-white/10 p-3">
            <span id={id.open} className="text-sm text-white/85">
              {t('profile_edit.field_open_to_collab')}
              <span className="block text-xs text-white/55">{t('profile_edit.field_open_to_collab_help')}</span>
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={openToCollab}
              aria-labelledby={id.open}
              onClick={() => setOpenToCollab((v) => !v)}
              className={`relative inline-flex h-7 w-12 flex-none items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${openToCollab ? 'bg-lime-400/30 border-lime-400/70' : 'bg-white/[0.06] border-white/15'}`}
            >
              <span aria-hidden="true" className={`inline-block h-5 w-5 rounded-full transition-transform ${openToCollab ? 'bg-lime-200 translate-x-[1.45rem] rtl:-translate-x-[1.45rem]' : 'bg-white/60 translate-x-1 rtl:-translate-x-1'}`} />
            </button>
          </div>
        </>
      ) : (
        <div className="rounded-xl bg-white/[0.03] border border-white/10 p-3">
          <p className="text-sm text-white mb-1">{t('profile_edit.field_tagline')}</p>
          <p className="text-xs text-white/60">{t('profile_edit.extras_unavailable')}</p>
        </div>
      )}

      <div>
        <label htmlFor={id.bio} className="block text-sm text-white/65 mb-1">{t('profile_edit.field_bio')}</label>
        <textarea
          id={id.bio}
          value={form.bio}
          onChange={(e) => set('bio', e.target.value.slice(0, BIO_MAX_LENGTH))}
          rows={7}
          maxLength={BIO_MAX_LENGTH}
          dir="auto"
          aria-describedby={id.bioCount}
          className="input-glass w-full resize-y leading-relaxed"
          placeholder={t('profile_edit.field_bio_placeholder')}
        />
        <p id={id.bioCount} className="text-xs text-white/50 mt-1 text-end" dir="ltr">
          {t('profile_edit.bio_counter').replace('{n}', String(form.bio.length)).replace('{max}', String(BIO_MAX_LENGTH))}
        </p>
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

      <fieldset className="space-y-3" aria-describedby={id.linksHelp}>
        <legend className="text-sm text-white mb-1">{t('profile_edit.links_heading')}</legend>
        <p id={id.linksHelp} className="text-xs text-white/60">{t('profile_edit.links_help')}</p>
        {SOCIAL_LINKS.map(({ key, labelKey }) => (
          <div key={key} className="grid grid-cols-1 sm:grid-cols-[8rem_1fr] sm:items-center gap-1 sm:gap-3">
            <label htmlFor={id.link(key)} className="text-sm text-white/65">{t(labelKey)}</label>
            <input
              id={id.link(key)}
              type="url"
              inputMode="url"
              dir="ltr"
              value={links[key]}
              onChange={(e) => setLinks((l) => ({ ...l, [key]: e.target.value }))}
              placeholder="https://"
              className="input-glass w-full"
            />
          </div>
        ))}
      </fieldset>

      {renderTagPicker({
        label: t('profile_edit.expertise_label'),
        tags: EXPERTISE_TAGS,
        selected: expertiseTags,
        onToggle: (t) => toggleTag(t, expertiseTags, setExpertiseTags),
      })}

      {/* v0.11.124 — the main role + professional details (m028 / OT-15). */}
      <RoleDetailsEditor
        supported={detailsSupported}
        expertiseTags={expertiseTags}
        primaryRole={primaryRole}
        onPrimaryRole={setPrimaryRole}
        details={roleDetails}
        onDetails={setRoleDetails}
      />

      {/* v0.11.126 — the services (P-3). */}
      <ServicesEditor
        supported={detailsSupported && servicesSupported}
        expertiseTags={expertiseTags}
        primaryRole={primaryRole}
        services={services}
        onServices={setServices}
      />

      {renderTagPicker({
        label: t('profile_edit.looking_for_label'),
        tags: LOOKING_FOR_TAGS,
        selected: lookingForTags,
        onToggle: (t) => toggleTag(t, lookingForTags, setLookingForTags, 6),
      })}

      {/* v0.11.125 — the default contract type (m029 / OT-16). */}
      {contractSupported && (
        <div id="contract-default" className="scroll-mt-24 space-y-3">
          <ContractTypePicker
            legend={t('rights.default_legend')}
            value={defaultContract}
            onChange={(v) => { setDefaultContract(v); setReasonMissing(false) }}
            allowNone
            hint={t('rights.default_hint')}
          />
          {askReason && (
            <ChangeReasonPicker
              reasons={PROFILE_REASONS}
              value={reason}
              onChange={(r) => { setReason(r); setReasonMissing(false) }}
              note={reasonNote}
              onNote={setReasonNote}
              noteHelpKey="rights.note_help_profile"
              missing={reasonMissing}
            />
          )}
        </div>
      )}

      {/* v0.11.89 — the error sits next to the buttons (it used to be at
          the very top of a long form, out of view after "Save"). */}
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

      <div className="flex gap-3 pt-2">
        <button type="button" onClick={() => router.back()} className="btn-ghost flex-1">{t('profile_edit.cancel_btn')}</button>
        <button type="button" onClick={save} disabled={loading} className="btn-cyan flex-1">
          {loading ? t('profile_edit.submitting') : t('profile_edit.submit_btn')}
        </button>
      </div>
    </div>
  )
}
