'use client'

import { useEffect, useId, useState } from 'react'
import { useRouter } from 'next/navigation'
import { CheckCircle2, Clock, MessageSquare } from 'lucide-react'
import { createClient } from '@/lib/sb/client'
import { formatAbsoluteDateIL } from '@/lib/utils'
import { useTranslation } from '@/i18n/I18nProvider'
import {
  RESPONSE_COMMENT_MAX, responseIsCurrent, responseRow,
  type AgreementPartner, type AgreementResponse,
} from '@/lib/songAgreement'

/**
 * src/c/deals/AgreementApproval.tsx  (v0.11.121 — contract builder K-3)
 *
 * Under the saved agreement on the song page, for the two sides only:
 *   - the partner approves (with an optional note) or sends a comment,
 *     and can withdraw;
 *   - the owner sees where it stands: approved, a comment, an approval of
 *     an earlier version (an edit cancels it — m027 compares
 *     `agreement_at` with the song's `agreement_updated_at`), or waiting.
 * Everyone else sees nothing (and RLS gives them nothing to see).
 */

interface AgreementApprovalProps {
  songId: string
  /** The saved agreement's `agreement_updated_at`. */
  agreementAt: string
  partner: AgreementPartner | null
  response: AgreementResponse | null
  viewer: 'owner' | 'partner'
  viewerId: string
}

export function AgreementApproval({ songId, agreementAt, partner, response: initial, viewer, viewerId }: AgreementApprovalProps) {
  const { t, locale } = useTranslation()
  const router = useRouter()
  const id = useId()
  const [response, setResponse] = useState<AgreementResponse | null>(initial)
  // A refresh (router.refresh after an answer) brings the server's answer.
  useEffect(() => { setResponse(initial) }, [initial])
  const [note, setNote] = useState('')
  const [state, setState] = useState<'idle' | 'saving' | 'error'>('idle')
  const current = responseIsCurrent(response, agreementAt)
  const name = partner?.name || partner?.username || t('partner.unknown')

  const answer = async (status: 'approved' | 'comment') => {
    setState('saving')
    const row = responseRow(songId, viewerId, agreementAt, status, note)
    const { error } = await createClient().from('song_agreement_responses').upsert(row as never, { onConflict: 'song_id,user_id' })
    if (error) { setState('error'); return }
    setResponse({ status, comment: row.comment, agreementAt, updatedAt: new Date().toISOString() })
    setNote('')
    setState('idle')
    router.refresh()
  }

  const withdraw = async () => {
    setState('saving')
    const { error } = await createClient().from('song_agreement_responses').delete().eq('song_id', songId).eq('user_id', viewerId)
    if (error) { setState('error'); return }
    setResponse(null)
    setState('idle')
    router.refresh()
  }

  const when = response?.updatedAt ? formatAbsoluteDateIL(response.updatedAt, locale) : ''

  const statusLine = !response
    ? { icon: Clock, cls: 'text-white/70', text: viewer === 'owner' ? t('approval.waiting').replace('{name}', name) : t('approval.asked') }
    : !current
      ? { icon: Clock, cls: 'text-amber-200', text: viewer === 'owner' ? t('approval.stale').replace('{name}', name) : t('approval.stale_you') }
      : response.status === 'approved'
        ? { icon: CheckCircle2, cls: 'text-lime-200', text: (viewer === 'owner' ? t('approval.approved').replace('{name}', name) : t('approval.approved_you')).replace('{date}', when) }
        : { icon: MessageSquare, cls: 'text-cyan-200', text: (viewer === 'owner' ? t('approval.commented').replace('{name}', name) : t('approval.commented_you')).replace('{date}', when) }
  const Icon = statusLine.icon

  return (
    <section aria-labelledby={`${id}-h`} className="glass rounded-2xl p-5 space-y-3 border border-lime-400/25">
      <h2 id={`${id}-h`} className="font-bold text-white">{t('approval.heading')}</h2>

      {viewer === 'owner' && !partner ? (
        <p className="text-sm text-white/70">{t('approval.no_partner')}</p>
      ) : (
        <p className={`flex items-start gap-2 text-sm ${statusLine.cls}`} role="status">
          <Icon className="w-4 h-4 flex-none mt-0.5" aria-hidden="true" />
          {statusLine.text}
        </p>
      )}
      {response?.comment && current && (
        <blockquote className="text-sm text-white/80 whitespace-pre-line border-s-2 border-white/20 ps-3" dir="auto">{response.comment}</blockquote>
      )}

      {viewer === 'partner' && (
        <div className="space-y-2">
          {!(current && response?.status === 'approved') && (
            <>
              <label htmlFor={`${id}-note`} className="block text-xs text-white/60">{t('approval.note_label')}</label>
              <textarea
                id={`${id}-note`}
                value={note}
                rows={2}
                dir="auto"
                maxLength={RESPONSE_COMMENT_MAX}
                onChange={(e) => setNote(e.target.value.slice(0, RESPONSE_COMMENT_MAX))}
                className="w-full rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2 text-sm text-white focus:outline-none focus-visible:border-lime-300/60"
              />
            </>
          )}
          <div className="flex flex-wrap gap-2">
            {!(current && response?.status === 'approved') && (
              <>
                <button type="button" onClick={() => void answer('approved')} disabled={state === 'saving'} className="btn-cyan text-sm min-h-[40px]">
                  {t('approval.approve')}
                </button>
                <button type="button" onClick={() => void answer('comment')} disabled={state === 'saving' || !note.trim()} className="btn-ghost text-sm min-h-[40px]">
                  {t('approval.send_comment')}
                </button>
              </>
            )}
            {response && (
              <button type="button" onClick={() => void withdraw()} disabled={state === 'saving'} className="btn-ghost text-sm min-h-[40px]">
                {t('approval.withdraw')}
              </button>
            )}
          </div>
        </div>
      )}
      {state === 'error' && <p role="alert" className="text-xs text-red-300">{t('builder.song_error')}</p>}
      <p className="text-xs text-white/50">{t('approval.not_binding')}</p>
    </section>
  )
}
