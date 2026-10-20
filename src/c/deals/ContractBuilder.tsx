'use client'

import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from '@/i18n/I18nProvider'
import {
  EMPTY_DRAFT, QUESTIONS, isVisible, parseDraft,
  type ContractAnswers, type ContractDraft, type CustomTerm, type QuestionId,
} from '@/lib/contractBuilder'
import { BuilderQuestion } from './BuilderQuestion'
import { BuilderTerms } from './BuilderTerms'
import { BuilderSummary } from './BuilderSummary'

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

export function ContractBuilder() {
  const { t } = useTranslation()
  const [draft, setDraft] = useState<ContractDraft>(EMPTY_DRAFT)
  const [loaded, setLoaded] = useState(false)
  // Remounts the questions after a load or a reset, so each "+ note" box
  // opens exactly when its question has a note.
  const [round, setRound] = useState(0)

  // Load once after mount (the server render has no access to storage).
  useEffect(() => {
    let raw: string | null = null
    try { raw = localStorage.getItem(DRAFT_KEY) } catch { /* blocked storage */ }
    setDraft(parseDraft(raw))
    setLoaded(true)
  }, [])

  useEffect(() => {
    if (!loaded) return
    try { localStorage.setItem(DRAFT_KEY, JSON.stringify(draft)) } catch { /* */ }
  }, [draft, loaded])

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
      <p className="text-white/60 text-sm mb-5 max-w-2xl">{t('builder.intro')}</p>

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
