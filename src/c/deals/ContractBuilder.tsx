'use client'

import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from '@/i18n/I18nProvider'
import {
  EMPTY_DRAFT, QUESTIONS, isEmptyDraft, isVisible, parseDraft, presetForType,
  type ContractAnswers, type ContractDraft, type CustomTerm, type QuestionId,
} from '@/lib/contractBuilder'
import { localizeContractLabel } from '@/lib/constants'
import type { ContractType } from '@/t/database'
import { BuilderQuestion } from './BuilderQuestion'
import { BuilderTerms } from './BuilderTerms'
import { BuilderSummary } from './BuilderSummary'
import { SaveToSong } from './SaveToSong'
import { sameDraft, type AgreementPartner } from '@/lib/songAgreement'
import type { TeamCandidate } from './PartnerPicker'

/**
 * src/c/deals/ContractBuilder.tsx  (v0.11.111 — K-1)
 *
 * The contract builder on /deals: questions on one side, a summary that
 * updates live on the other (stacked on phones). The draft is kept in
 * this browser only (localStorage) — saving it on a song is K-2.
 * Rules and texts: src/lib/contractBuilder.ts; design:
 * docs/design/contract-builder.md §3.
 */

export const DRAFT_KEY = 'gs_contract_builder_draft_v1'

/** v0.11.115 — "build an agreement for this song" (from the song page). */
export interface BuilderPreset {
  type: ContractType
  songTitle: string | null
}

/**
 * v0.11.120 (K-2) — the visitor owns this song and m026 has run: the
 * agreement can be saved on it. The draft for a song is kept under its
 * own key, so it never mixes with the general draft.
 */
export interface BuilderSong {
  id: string
  ownerId: string
  title: string
  saved: ContractDraft | null
  savedAt: string | null
  /** v0.11.121 (K-3, m027) — picking the partner who approves it. */
  isPublic?: boolean
  team?: TeamCandidate[]
  partySupported?: boolean
  partner?: AgreementPartner | null
}

export function ContractBuilder({ preset = null, song = null }: { preset?: BuilderPreset | null; song?: BuilderSong | null }) {
  const storageKey = song ? `${DRAFT_KEY}:${song.id}` : DRAFT_KEY
  const { t, locale } = useTranslation()
  const [draft, setDraft] = useState<ContractDraft>(EMPTY_DRAFT)
  const [loaded, setLoaded] = useState(false)
  // Remounts the questions after a load or a reset, so each "+ note" box
  // opens exactly when its question has a note.
  const [round, setRound] = useState(0)

  // v0.11.115 — a saved draft and a song preset: ask before replacing.
  const [offerPreset, setOfferPreset] = useState(false)
  // v0.11.120 — what is saved on the owner's song (null: nothing yet).
  const [savedOnSong, setSavedOnSong] = useState<ContractDraft | null>(song?.saved ?? null)

  const fromPreset = useCallback((p: BuilderPreset): ContractDraft => ({
    ...EMPTY_DRAFT,
    answers: presetForType(p.type),
    generalNote: p.songTitle ? t('builder.for_song').replace('{title}', p.songTitle) : '',
  }), [t])

  // Load once after mount (the server render has no access to storage).
  // A song preset starts the draft only when nothing was saved yet.
  // v0.11.120 — for the owner's song: this browser's unsaved draft for it,
  // else the agreement saved on the song, else the preset.
  useEffect(() => {
    let raw: string | null = null
    try { raw = localStorage.getItem(storageKey) } catch { /* blocked storage */ }
    const saved = parseDraft(raw)
    if (song) {
      setDraft(!isEmptyDraft(saved) ? saved : song.saved ?? (preset ? fromPreset(preset) : EMPTY_DRAFT))
    } else if (preset && isEmptyDraft(saved)) setDraft(fromPreset(preset))
    else {
      setDraft(saved)
      if (preset) setOfferPreset(true)
    }
    setLoaded(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on mount
  }, [])

  const applyPreset = () => {
    if (!preset) return
    setDraft(fromPreset(preset))
    setRound((r) => r + 1)
    setOfferPreset(false)
  }

  useEffect(() => {
    if (!loaded) return
    try {
      // v0.11.120 — a song's draft is kept only while it differs from what
      // is saved on the song, so a newer save (another device) wins.
      if (song && sameDraft(draft, savedOnSong)) localStorage.removeItem(storageKey)
      else localStorage.setItem(storageKey, JSON.stringify(draft))
    } catch { /* */ }
  }, [draft, loaded, storageKey, song, savedOnSong])

  const answer = useCallback((id: QuestionId, value: string | boolean) => {
    setDraft((d) => ({ ...d, answers: { ...d.answers, [id]: value } as ContractAnswers }))
  }, [])
  const note = useCallback((id: QuestionId, text: string) => {
    setDraft((d) => ({ ...d, notes: { ...d.notes, [id]: text } }))
  }, [])
  const addTerm = useCallback(() => {
    setDraft((d) => ({ ...d, terms: [...d.terms, { id: `t${Date.now().toString(36)}${d.terms.length}`, title: '', details: '' }] }))
  }, [])
  const changeTerm = useCallback((id: string, patch: Partial<Omit<CustomTerm, 'id'>>) => {
    setDraft((d) => ({ ...d, terms: d.terms.map((x) => (x.id === id ? { ...x, ...patch } : x)) }))
  }, [])
  const removeTerm = useCallback((id: string) => {
    setDraft((d) => ({ ...d, terms: d.terms.filter((x) => x.id !== id) }))
  }, [])
  const reset = useCallback(() => {
    if (!window.confirm(t('builder.reset_confirm'))) return
    setDraft(EMPTY_DRAFT)
    setRound((r) => r + 1)
  }, [t])

  return (
    <section id="builder" aria-labelledby="builder-heading" className="scroll-mt-24">
      <h2 id="builder-heading" className="text-2xl font-bold text-white mb-1">{t('builder.title')}</h2>
      <p className="text-white/60 text-sm mb-5 max-w-2xl">{t(song ? 'builder.intro_song' : 'builder.intro')}</p>

      {song && loaded && (
        <SaveToSong song={song} draft={draft} saved={savedOnSong} onSaved={setSavedOnSong} />
      )}

      {offerPreset && preset && (
        <div role="status" className="mb-5 rounded-2xl border border-cyan-400/40 bg-cyan-400/10 p-4 text-sm text-white/85 flex flex-wrap items-center gap-3">
          <p className="flex-1 min-w-[12rem]">
            {t('builder.preset_offer')
              .replace('{title}', preset.songTitle ?? t('builder.this_song'))
              .replace('{type}', localizeContractLabel(preset.type, locale))}
          </p>
          <button type="button" onClick={applyPreset} className="btn-cyan text-sm min-h-[40px]">{t('builder.preset_start')}</button>
          <button type="button" onClick={() => setOfferPreset(false)} className="btn-ghost text-sm min-h-[40px]">{t('builder.preset_keep')}</button>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] items-start">
        <div key={`${loaded}-${round}`} className="glass rounded-2xl px-4 sm:px-5 pb-4 print:hidden" role="group" aria-label={t('builder.questions_aria')}>
          {QUESTIONS.filter((q) => isVisible(q, draft.answers)).map((q) => (
            <BuilderQuestion
              key={q.id}
              question={q}
              answers={draft.answers}
              onAnswer={answer}
              note={draft.notes[q.id] ?? ''}
              onNote={note}
            />
          ))}
          <BuilderTerms terms={draft.terms} onAdd={addTerm} onChange={changeTerm} onRemove={removeTerm} />
        </div>

        <div className="lg:sticky lg:top-24">
          <BuilderSummary
            draft={draft}
            onGeneralNote={(text) => setDraft((d) => ({ ...d, generalNote: text }))}
            onReset={reset}
          />
        </div>
      </div>
    </section>
  )
}
