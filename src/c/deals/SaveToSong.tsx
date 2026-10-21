'use client'

import { useId, useState } from 'react'
import Link from 'next/link'
import { Save, Trash2 } from 'lucide-react'
import { createClient } from '@/lib/sb/client'
import { localePath } from '@/lib/seo'
import { formatAbsoluteDateTimeIL } from '@/lib/utils'
import { useTranslation } from '@/i18n/I18nProvider'
import type { ContractDraft } from '@/lib/contractBuilder'
import { AGREEMENT_REMOVE, agreementUpdate, sameDraft, type AgreementPartner } from '@/lib/songAgreement'
import type { BuilderSong } from './ContractBuilder'
import { PartnerPicker } from './PartnerPicker'

/**
 * src/c/deals/SaveToSong.tsx  (v0.11.120 — contract builder K-2)
 *
 * Above the builder when the visitor owns the song (`/deals?song=…`):
 * whether the agreement on the song is saved, has unsaved changes or was
 * never saved; "save on the song" (also sets the song's contract type to
 * the agreement's), "remove from the song" and a link to the song page.
 * Saved straight to the song — only its owner can (RLS).
 */

interface SaveToSongProps {
  song: BuilderSong
  draft: ContractDraft
  /** What is on the song now (null: nothing). */
  saved: ContractDraft | null
  onSaved: (saved: ContractDraft | null) => void
}

export function SaveToSong({ song, draft, saved, onSaved }: SaveToSongProps) {
  const { t, locale } = useTranslation()
  const id = useId()
  const [savedAt, setSavedAt] = useState<string | null>(song.savedAt)
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'removed' | 'error'>('idle')
  const [partner, setPartner] = useState<AgreementPartner | null>(song.partner ?? null)
  const dirty = !sameDraft(draft, saved)

  const write = async (payload: Record<string, unknown>, next: ContractDraft | null, at: string | null) => {
    setState('saving')
    const { error } = await createClient().from('songs').update(payload as never).eq('id', song.id).eq('owner_id', song.ownerId)
    if (error) { setState('error'); return }
    onSaved(next)
    setSavedAt(at)
    setState(next ? 'saved' : 'removed')
  }

  const save = () => {
    const update = agreementUpdate(draft)
    void write(update, draft, update.agreement_updated_at)
  }
  const remove = () => {
    if (!window.confirm(t('builder.song_remove_confirm'))) return
    void write({ ...AGREEMENT_REMOVE }, null, null)
  }

  const status = !saved
    ? t('builder.song_not_saved')
    : dirty
      ? t('builder.song_unsaved')
      : t('builder.song_saved_at').replace('{date}', savedAt ? formatAbsoluteDateTimeIL(savedAt, locale) : '')

  return (
    <section aria-labelledby={`${id}-h`} className="mb-5 rounded-2xl border border-violet-400/40 bg-violet-500/[0.08] p-4 space-y-3 print:hidden">
      <div>
        <h3 id={`${id}-h`} className="font-semibold text-white">{t('builder.song_heading').replace('{title}', song.title)}</h3>
        <p className="text-xs text-white/65 mt-0.5">{t('builder.song_help')}</p>
      </div>
      <p className={dirty ? 'text-sm text-amber-200' : 'text-sm text-lime-200'}>{status}</p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={save}
          disabled={state === 'saving' || (!!saved && !dirty)}
          className="btn-cyan inline-flex items-center gap-1.5 text-sm min-h-[40px] disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Save className="w-4 h-4" aria-hidden="true" />
          {t('builder.song_save')}
        </button>
        {saved && (
          <button type="button" onClick={remove} disabled={state === 'saving'} className="btn-ghost inline-flex items-center gap-1.5 text-sm min-h-[40px]">
            <Trash2 className="w-4 h-4" aria-hidden="true" />
            {t('builder.song_remove')}
          </button>
        )}
        <Link href={localePath(`/songs/${song.id}?tab=agreement`, locale)} className="btn-ghost inline-flex items-center text-sm min-h-[40px]">
          {t('builder.song_open')}
        </Link>
      </div>
      <p role="status" className="text-xs text-lime-200 min-h-[1em]">
        {state === 'saved' ? t(partner ? 'builder.song_saved_partner' : 'builder.song_saved') : state === 'removed' ? t('builder.song_removed') : ''}
      </p>
      {state === 'error' && <p role="alert" className="text-xs text-red-300">{t('builder.song_error')}</p>}

      {/* v0.11.121 (K-3) — the partner who approves it (m027). */}
      {song.partySupported && (
        <PartnerPicker
          songId={song.id}
          ownerId={song.ownerId}
          isPublic={song.isPublic ?? true}
          hasSavedAgreement={!!saved}
          team={song.team ?? []}
          partner={partner}
          onChange={setPartner}
        />
      )}
    </section>
  )
}
