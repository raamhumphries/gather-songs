'use client'

import { useId, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Megaphone, MessageCircle } from 'lucide-react'
import { createClient } from '@/lib/sb/client'
import { localizeRole } from '@/lib/constants'
import { localePath } from '@/lib/seo'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/i18n/I18nProvider'
import {
  OPEN_CALL_MAX_ROLES, OPEN_CALL_NOTE_MAX, OPEN_CALL_ROLE_GROUPS,
  openCallUpdate, toggleRole, type OpenCall,
} from '@/lib/openCall'

/**
 * src/c/sng/page/SongOpenCall.tsx  (v0.11.118 — the operator's pick #7)
 *
 * The open call under the player on the song page:
 *   - visitors see who the owner is looking for, the note, and a message
 *     button (sign in first for guests);
 *   - the owner posts one (up to 3 roles from visible choices + an
 *     optional note), edits or removes it, and gets links to partner
 *     search for each role.
 * Saved straight to the song (owner-only RLS). The page renders this only
 * once m025 has added the columns.
 */

interface SongOpenCallProps {
  songId: string
  ownerId: string
  call: OpenCall | null
  isOwner: boolean
  isAuthenticated: boolean
}

export function SongOpenCall({ songId, ownerId, call: initial, isOwner, isAuthenticated }: SongOpenCallProps) {
  const { t, locale } = useTranslation()
  const router = useRouter()
  const id = useId()
  const [call, setCall] = useState<OpenCall | null>(initial)
  const [editing, setEditing] = useState(false)
  const [roles, setRoles] = useState<string[]>(initial?.roles ?? [])
  const [note, setNote] = useState(initial?.note ?? '')
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'removed' | 'error'>('idle')

  if (!call && !isOwner) return null

  const startEdit = () => {
    setRoles(call?.roles ?? [])
    setNote(call?.note ?? '')
    setState('idle')
    setEditing(true)
  }

  const write = async (nextRoles: string[], nextNote: string) => {
    setState('saving')
    const update = openCallUpdate(nextRoles, nextNote)
    const { error } = await createClient().from('songs').update(update as never).eq('id', songId).eq('owner_id', ownerId)
    if (error) { setState('error'); return }
    setCall(update.open_call_roles ? { roles: update.open_call_roles, note: update.open_call_note, since: update.open_call_at } : null)
    setEditing(false)
    setState(update.open_call_roles ? 'saved' : 'removed')
    router.refresh()
  }

  const messageHref = isAuthenticated
    ? localePath(`/inbox?to=${ownerId}`, locale)
    : localePath(`/?auth=login&reason=contact&to=${ownerId}`, locale)

  if (editing) {
    return (
      <form
        onSubmit={(e) => { e.preventDefault(); if (roles.length) void write(roles, note) }}
        aria-labelledby={`${id}-h`}
        className="rounded-2xl p-4 space-y-4 bg-amber-400/[0.06] border border-amber-300/30"
      >
        <h2 id={`${id}-h`} className="font-bold text-white flex items-center gap-2">
          <Megaphone className="w-4 h-4 text-amber-200" aria-hidden="true" />
          {t('open_call.heading')}
        </h2>

        <fieldset aria-describedby={`${id}-count`} className="space-y-3">
          <legend className="text-sm text-white/85 mb-1">{t('open_call.roles_legend')}</legend>
          {OPEN_CALL_ROLE_GROUPS.map((group) => (
            <div key={group.key}>
              <p className="text-xs text-white/55 mb-1.5">{t(`open_call.group_${group.key}`)}</p>
              <div className="flex flex-wrap gap-2">
                {group.roles.map((role) => {
                  const on = roles.includes(role)
                  const full = !on && roles.length >= OPEN_CALL_MAX_ROLES
                  return (
                    <button
                      key={role}
                      type="button"
                      aria-pressed={on}
                      disabled={full}
                      onClick={() => setRoles((r) => toggleRole(r, role))}
                      className={cn(
                        'min-h-[36px] px-3 rounded-full border text-sm transition-colors',
                        on ? 'bg-amber-300/20 border-amber-300/60 text-white font-semibold'
                          : 'bg-white/[0.04] border-white/10 text-white/75 hover:text-white',
                        full && 'opacity-40 cursor-not-allowed hover:text-white/75',
                      )}
                    >
                      {localizeRole(role, locale)}
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
          <p id={`${id}-count`} className="text-xs text-white/60" aria-live="polite">
            {t('open_call.roles_count').replace('{count}', String(roles.length))}
          </p>
        </fieldset>

        <div>
          <label htmlFor={`${id}-note`} className="block text-sm text-white/85 mb-1">{t('open_call.note_label')}</label>
          <textarea
            id={`${id}-note`}
            value={note}
            maxLength={OPEN_CALL_NOTE_MAX}
            rows={2}
            dir="auto"
            onChange={(e) => setNote(e.target.value.slice(0, OPEN_CALL_NOTE_MAX))}
            aria-describedby={`${id}-left`}
            placeholder={t('open_call.note_placeholder')}
            className="w-full rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2 text-sm text-white placeholder-white/40 focus:outline-none focus-visible:border-amber-300/60"
          />
          <p id={`${id}-left`} className="text-[11px] text-white/50">
            {t('builder.chars_left').replace('{count}', String(OPEN_CALL_NOTE_MAX - note.length))}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={!roles.length || state === 'saving'} className="btn-cyan text-sm min-h-[40px]">
            {t('open_call.save')}
          </button>
          <button type="button" onClick={() => { setEditing(false); setState('idle') }} className="btn-ghost text-sm min-h-[40px]">
            {t('common.cancel')}
          </button>
        </div>
        {state === 'error' && <p role="alert" className="text-xs text-red-300">{t('open_call.error')}</p>}
      </form>
    )
  }

  const status = (
    <p role="status" className="text-xs text-lime-200 min-h-[1em]">
      {state === 'saved' ? t('open_call.saved') : state === 'removed' ? t('open_call.removed') : ''}
    </p>
  )

  if (!call) {
    // The owner, no call yet: a short invitation to post one.
    return (
      <section aria-labelledby={`${id}-h`} className="rounded-2xl p-4 space-y-2 bg-white/[0.03] border border-dashed border-amber-300/30">
        <h2 id={`${id}-h`} className="font-semibold text-white flex items-center gap-2 text-sm">
          <Megaphone className="w-4 h-4 text-amber-200" aria-hidden="true" />
          {t('open_call.heading')}
        </h2>
        <p className="text-sm text-white/65">{t('open_call.owner_prompt')}</p>
        <button type="button" onClick={startEdit} className="btn-ghost text-sm min-h-[40px]">{t('open_call.publish')}</button>
        {status}
        {state === 'error' && <p role="alert" className="text-xs text-red-300">{t('open_call.error')}</p>}
      </section>
    )
  }

  return (
    <section aria-labelledby={`${id}-h`} className="rounded-2xl p-4 space-y-3 bg-amber-400/[0.06] border border-amber-300/30">
      <h2 id={`${id}-h`} className="font-bold text-white flex items-center gap-2">
        <Megaphone className="w-4 h-4 text-amber-200" aria-hidden="true" />
        {t('open_call.heading')}
      </h2>
      <div>
        <p className="text-xs text-white/60 mb-1.5">{t('open_call.looking_for')}</p>
        <ul className="flex flex-wrap gap-2">
          {call.roles.map((role) => (
            <li key={role}>
              {isOwner ? (
                <Link
                  href={localePath(`/net?expertise=${encodeURIComponent(role)}`, locale)}
                  className="inline-flex items-center min-h-[32px] px-3 rounded-full bg-amber-300/15 border border-amber-300/40 text-sm text-amber-50 hover:bg-amber-300/25"
                >
                  {localizeRole(role, locale)}
                </Link>
              ) : (
                <span className="inline-flex items-center min-h-[32px] px-3 rounded-full bg-amber-300/15 border border-amber-300/40 text-sm text-amber-50">
                  {localizeRole(role, locale)}
                </span>
              )}
            </li>
          ))}
        </ul>
        {isOwner && <p className="text-xs text-white/55 mt-1.5">{t('open_call.find_people')}</p>}
      </div>
      {call.note && <p className="text-sm text-white/75 whitespace-pre-line" dir="auto">{call.note}</p>}

      {isOwner ? (
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={startEdit} className="btn-ghost text-sm min-h-[40px]">{t('open_call.edit')}</button>
          <button type="button" onClick={() => void write([], '')} disabled={state === 'saving'} className="btn-ghost text-sm min-h-[40px]">
            {t('open_call.remove')}
          </button>
        </div>
      ) : (
        <Link href={messageHref} className="flex items-center justify-center gap-2 min-h-[44px] rounded-xl bg-amber-300/20 text-amber-50 font-semibold hover:bg-amber-300/30 transition-colors text-sm">
          <MessageCircle className="w-4 h-4" aria-hidden="true" />
          {isAuthenticated ? t('open_call.cta') : t('profile.contact_signin')}
        </Link>
      )}
      {status}
      {state === 'error' && <p role="alert" className="text-xs text-red-300">{t('open_call.error')}</p>}
    </section>
  )
}
