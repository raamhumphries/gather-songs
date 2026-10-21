'use client'

import { useId, useState } from 'react'
import { UserCheck, X } from 'lucide-react'
import { createClient } from '@/lib/sb/client'
import { useTranslation } from '@/i18n/I18nProvider'
import { partnerName, type AgreementPartner } from '@/lib/songAgreement'

/**
 * src/c/deals/PartnerPicker.tsx  (v0.11.121 — contract builder K-3)
 *
 * In the owner's "agreement on the song" box: who the partner is (one,
 * for now). Picked from the song's team (visible choices) or by
 * @username; saved straight to the song (`agreement_partner_id`, owner
 * only). The partner is notified by the database (m027) once there is a
 * saved agreement, and approves or comments on the song page.
 */

export interface TeamCandidate { id: string; name: string; username: string }

interface PartnerPickerProps {
  songId: string
  ownerId: string
  isPublic: boolean
  hasSavedAgreement: boolean
  team: TeamCandidate[]
  partner: AgreementPartner | null
  onChange: (partner: AgreementPartner | null) => void
}

export function PartnerPicker({ songId, ownerId, isPublic, hasSavedAgreement, team, partner, onChange }: PartnerPickerProps) {
  const { t } = useTranslation()
  const id = useId()
  const [handle, setHandle] = useState('')
  const [state, setState] = useState<'idle' | 'saving' | 'error' | 'not_found' | 'self'>('idle')

  const save = async (next: AgreementPartner | null) => {
    setState('saving')
    const { error } = await createClient()
      .from('songs')
      .update({ agreement_partner_id: next?.id ?? null } as never)
      .eq('id', songId)
      .eq('owner_id', ownerId)
    if (error) { setState('error'); return }
    onChange(next)
    setHandle('')
    setState('idle')
  }

  const byHandle = async (e: React.FormEvent) => {
    e.preventDefault()
    const username = handle.trim().replace(/^@/, '')
    if (!username) return
    setState('saving')
    const { data } = await createClient().from('profiles').select('id, username, display_name').eq('username', username).maybeSingle()
    const p = data as { id: string; username: string | null; display_name: string | null } | null
    if (!p) { setState('not_found'); return }
    if (p.id === ownerId) { setState('self'); return }
    void save({ id: p.id, name: partnerName(p), username: p.username })
  }

  const candidates = team.filter((m) => m.id !== ownerId && m.id !== partner?.id)

  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3 space-y-2" aria-labelledby={`${id}-h`} role="group">
      <h4 id={`${id}-h`} className="text-sm font-semibold text-white flex items-center gap-2">
        <UserCheck className="w-4 h-4 text-lime-300" aria-hidden="true" />
        {t('partner.heading')}
      </h4>

      {partner ? (
        <div className="flex flex-wrap items-center gap-2 text-sm text-white/85">
          <span>{partner.name || t('partner.unknown')}</span>
          {partner.username && <span className="text-white/55" dir="ltr">@{partner.username}</span>}
          <button type="button" onClick={() => void save(null)} disabled={state === 'saving'} className="btn-ghost inline-flex items-center gap-1 text-xs min-h-[36px]">
            <X className="w-3.5 h-3.5" aria-hidden="true" />
            {t('partner.remove')}
          </button>
        </div>
      ) : (
        <p className="text-xs text-white/60">{t('partner.none')}</p>
      )}

      {candidates.length > 0 && (
        <div>
          <p className="text-xs text-white/55 mb-1">{t('partner.from_team')}</p>
          <div className="flex flex-wrap gap-2">
            {candidates.map((m) => (
              <button
                key={m.id}
                type="button"
                disabled={state === 'saving'}
                onClick={() => void save({ id: m.id, name: m.name, username: m.username })}
                className="min-h-[36px] px-3 rounded-full border border-white/10 bg-white/[0.04] text-sm text-white/80 hover:text-white"
              >
                {m.name}
              </button>
            ))}
          </div>
        </div>
      )}

      <form onSubmit={byHandle} className="flex flex-wrap items-center gap-2">
        <label htmlFor={`${id}-u`} className="text-xs text-white/55">{t('partner.by_username')}</label>
        <input
          id={`${id}-u`}
          value={handle}
          onChange={(e) => { setHandle(e.target.value.slice(0, 40)); if (state !== 'saving') setState('idle') }}
          dir="ltr"
          placeholder="@username"
          className="input-glass flex-1 min-w-[8rem] text-sm"
        />
        <button type="submit" disabled={!handle.trim() || state === 'saving'} className="btn-ghost text-sm min-h-[36px]">
          {t('partner.pick')}
        </button>
      </form>

      {state === 'not_found' && <p role="alert" className="text-xs text-red-300">{t('partner.not_found')}</p>}
      {state === 'self' && <p role="alert" className="text-xs text-red-300">{t('partner.self')}</p>}
      {state === 'error' && <p role="alert" className="text-xs text-red-300">{t('builder.song_error')}</p>}

      {partner && (
        <p className="text-xs text-white/60">
          {hasSavedAgreement ? t('partner.notified') : t('partner.after_save')}
        </p>
      )}
      {partner && !isPublic && <p className="text-xs text-amber-200">{t('partner.private_song')}</p>}
    </div>
  )
}
