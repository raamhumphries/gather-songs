'use client'

import { useId, useState } from 'react'
import { Plus, Trash2, Loader2 } from 'lucide-react'
import { useTranslation } from '@/i18n/I18nProvider'
import { FILE_LIMITS } from '@/lib/constants'
import { VERSION_KINDS, VERSION_LIMITS, type CreditDraft, type VersionDraft } from '@/lib/songVersions'
import { useMediaLinkChecks } from '@/lib/useMediaLinkChecks'
import { MediaLinkProblem } from '@/c/sng/MediaLinkProblem'

/**
 * src/c/sng/versions/VersionForm.tsx  (v0.11.93 — song page S-2)
 *
 * Add / edit one version: name, kind (radio chips), recording date,
 * a few words about it, where to listen (none / one of the song's
 * uploaded files / a new upload, plus YouTube, Spotify and Suno links),
 * and credits — a name and/or a platform @username, with a role.
 *
 * The draft lives here; the manager validates and writes on submit.
 * v0.11.95 — each link is checked as it is typed (`useMediaLinkChecks`):
 * one that won't play says what to do under the field and blocks saving.
 */

export interface SongFileOption {
  id: string
  file_name: string
  is_primary: boolean
}

interface VersionFormProps {
  initial: VersionDraft
  files: SongFileOption[]
  busy: boolean
  error: string
  onSubmit: (draft: VersionDraft, upload: File | null) => void
  onCancel: () => void
}

export function VersionForm({ initial, files, busy, error, onSubmit, onCancel }: VersionFormProps) {
  const { t } = useTranslation()
  const id = useId()
  const [draft, setDraft] = useState<VersionDraft>(initial)
  const [upload, setUpload] = useState<File | null>(null)

  const set = <K extends keyof VersionDraft>(key: K, value: VersionDraft[K]) => setDraft((d) => ({ ...d, [key]: value }))
  const setCredit = (index: number, patch: Partial<CreditDraft>) =>
    setDraft((d) => ({ ...d, credits: d.credits.map((c, i) => (i === index ? { ...c, ...patch } : c)) }))

  const label = 'block text-sm text-white/80 mb-1'
  const input = 'input-glass w-full'
  const fileMode = draft.file.mode
  const links = useMediaLinkChecks(draft)
  const saveBlock = links.blocked ? 'links.fix_before_next' : links.checking ? 'links.youtube_checking' : null

  return (
    <form
      className="glass rounded-2xl p-5 space-y-5"
      onSubmit={(e) => { e.preventDefault(); onSubmit(draft, fileMode === 'upload' ? upload : null) }}
      aria-busy={busy}
    >
      <div>
        <label htmlFor={`${id}-title`} className={label}>{t('versions.field_title')}</label>
        <input
          id={`${id}-title`}
          className={input}
          value={draft.title}
          maxLength={VERSION_LIMITS.title}
          onChange={(e) => set('title', e.target.value)}
          placeholder={t('versions.field_title_ph')}
          required
        />
      </div>

      <fieldset>
        <legend className={label}>{t('versions.field_kind')}</legend>
        <div className="flex flex-wrap gap-2">
          {VERSION_KINDS.map((kind) => (
            <label
              key={kind}
              className={`cursor-pointer min-h-[40px] px-3 inline-flex items-center rounded-full text-sm border transition-colors ${
                draft.kind === kind ? 'bg-cyan-400/15 border-cyan-400/50 text-white font-semibold' : 'border-white/15 text-white/70 hover:text-white'
              }`}
            >
              <input type="radio" name={`${id}-kind`} value={kind} checked={draft.kind === kind} onChange={() => set('kind', kind)} className="sr-only" />
              {t(`songpage.kind_${kind}`)}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor={`${id}-date`} className={label}>{t('versions.field_date')}</label>
          <input id={`${id}-date`} type="date" className={input} value={draft.recordedOn} onChange={(e) => set('recordedOn', e.target.value)} />
        </div>
      </div>

      <div>
        <label htmlFor={`${id}-about`} className={label}>{t('versions.field_about')}</label>
        <textarea
          id={`${id}-about`}
          className={`${input} resize-y min-h-[88px]`}
          value={draft.about}
          maxLength={VERSION_LIMITS.about}
          onChange={(e) => set('about', e.target.value)}
          placeholder={t('versions.field_about_ph')}
        />
      </div>

      <fieldset className="space-y-2">
        <legend className={label}>{t('versions.field_audio')}</legend>
        <label className="flex items-center gap-2 text-sm text-white/80">
          <input type="radio" name={`${id}-file`} checked={fileMode === 'none'} onChange={() => set('file', { mode: 'none' })} />
          {t('versions.audio_none')}
        </label>
        {files.map((f) => (
          <label key={f.id} className="flex items-center gap-2 text-sm text-white/80">
            <input
              type="radio"
              name={`${id}-file`}
              checked={draft.file.mode === 'existing' && draft.file.fileId === f.id}
              onChange={() => set('file', { mode: 'existing', fileId: f.id })}
            />
            <span dir="auto" className="truncate">{f.file_name}</span>
            {f.is_primary && <span className="text-xs text-white/55">({t('versions.audio_primary')})</span>}
          </label>
        ))}
        <label className="flex items-center gap-2 text-sm text-white/80">
          <input type="radio" name={`${id}-file`} checked={fileMode === 'upload'} onChange={() => set('file', { mode: 'upload' })} />
          {t('versions.audio_upload').replace('{mb}', String(FILE_LIMITS.AUDIO_MAX_MB))}
        </label>
        {fileMode === 'upload' && (
          <input
            type="file"
            accept="audio/*"
            aria-label={t('versions.audio_upload').replace('{mb}', String(FILE_LIMITS.AUDIO_MAX_MB))}
            onChange={(e) => setUpload(e.target.files?.[0] ?? null)}
            className="block text-sm text-white/80"
          />
        )}
      </fieldset>

      <div className="grid sm:grid-cols-2 gap-4">
        {([
          ['youtube', 'versions.field_youtube'],
          ['spotify', 'versions.field_spotify'],
          ['suno', 'versions.field_suno'],
          ['sunoEmbed', 'versions.field_suno_embed'],
        ] as const).map(([key, labelKey]) => (
          <div key={key}>
            <label htmlFor={`${id}-${key}`} className={label}>{t(labelKey)}</label>
            <input
              id={`${id}-${key}`}
              dir="ltr"
              className={input}
              value={draft[key]}
              onChange={(e) => set(key, e.target.value)}
              aria-invalid={links.errors[key] ? true : undefined}
              aria-describedby={links.errors[key] ? `${id}-${key}-problem` : undefined}
            />
            <MediaLinkProblem id={`${id}-${key}-problem`} messageKey={links.errors[key]} />
          </div>
        ))}
      </div>

      <fieldset className="space-y-3">
        <legend className={label}>{t('versions.field_credits')}</legend>
        <p className="text-xs text-white/55">{t('versions.credits_help')}</p>
        {draft.credits.map((c, i) => (
          <div key={i} className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_1fr_auto] gap-2 items-end">
            <div>
              <label htmlFor={`${id}-c${i}-name`} className="block text-xs text-white/60 mb-1">{t('versions.credit_name')}</label>
              <input id={`${id}-c${i}-name`} className={input} value={c.name} maxLength={VERSION_LIMITS.name} onChange={(e) => setCredit(i, { name: e.target.value })} />
            </div>
            <div>
              <label htmlFor={`${id}-c${i}-user`} className="block text-xs text-white/60 mb-1">{t('versions.credit_username')}</label>
              <input id={`${id}-c${i}-user`} dir="ltr" className={input} value={c.username} placeholder="@" onChange={(e) => setCredit(i, { username: e.target.value })} />
            </div>
            <div>
              <label htmlFor={`${id}-c${i}-role`} className="block text-xs text-white/60 mb-1">{t('versions.credit_role')}</label>
              <input id={`${id}-c${i}-role`} className={input} value={c.role} maxLength={VERSION_LIMITS.role} onChange={(e) => setCredit(i, { role: e.target.value })} />
            </div>
            <button
              type="button"
              onClick={() => set('credits', draft.credits.filter((_, j) => j !== i))}
              aria-label={t('versions.credit_remove')}
              className="btn-ghost p-2 min-h-[44px] min-w-[44px] flex items-center justify-center"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        ))}
        {draft.credits.length < VERSION_LIMITS.credits && (
          <button
            type="button"
            onClick={() => set('credits', [...draft.credits, { name: '', role: '', username: '' }])}
            className="btn-ghost inline-flex items-center gap-2 text-sm min-h-[44px]"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            {t('versions.credit_add')}
          </button>
        )}
      </fieldset>

      {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
      {saveBlock && <p id={`${id}-save-hint`} className="text-xs text-white/65">{t(saveBlock)}</p>}

      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          disabled={busy || !!saveBlock}
          aria-describedby={saveBlock ? `${id}-save-hint` : undefined}
          className="btn-cyan inline-flex items-center gap-2 min-h-[44px] px-5 rounded-xl">
          {busy && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
          {t('versions.save')}
        </button>
        <button type="button" onClick={onCancel} disabled={busy} className="btn-ghost min-h-[44px] px-5 rounded-xl">
          {t('common.cancel')}
        </button>
      </div>
    </form>
  )
}
