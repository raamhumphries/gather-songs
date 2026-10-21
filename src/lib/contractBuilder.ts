/**
 * src/lib/contractBuilder.ts  (v0.11.111 — K-1)
 *
 * The contract builder's model, kept pure so every rule has a unit test
 * (`src/test/contract-builder.test.ts`). Design:
 * `docs/design/contract-builder.md` §3.
 *
 *   - only two kinds of question: a switch (on / off) and a visible
 *     multiple choice — no dropdowns, no typed values (the operator's rule);
 *   - some questions show only when another answer makes them relevant;
 *   - the contract type is derived from the answers by an ordered rule
 *     list (§3.3), and maps onto the five named types (K-0);
 *   - free text lives only in notes and the creator's own terms.
 *
 * Nothing here is saved to the database (that is K-2); the draft stays in
 * the visitor's browser.
 */
import type { ContractType } from '@/t/database'

export type Ownership = 'mine' | 'shared' | 'transfer'
export type Split = 'p50' | 'p60' | 'p70' | 'p80' | 'p90'
export type Master = 'same' | 'funder' | 'shared'
export type Duration = 'y1' | 'y3' | 'y5' | 'y10'
export type Territory = 'israel' | 'world'
export type ProceedAfter = 'd14' | 'd30' | 'd60' | 'd90'

export interface ContractAnswers {
  ownership: Ownership
  commercial: boolean
  split: Split
  master: Master
  credit: boolean
  exclusive: boolean
  modify: boolean
  timeLimited: boolean
  duration: Duration
  territory: Territory
  upfront: boolean
  acum: boolean
  firstRefusal: boolean
  proceedAlone: boolean
  proceedAfter: ProceedAfter
  mediation: boolean
}

export type QuestionId = keyof ContractAnswers

interface ToggleQuestion { id: QuestionId; kind: 'toggle' }
interface ChoiceQuestion { id: QuestionId; kind: 'choice'; options: readonly string[] }
export type Question = (ToggleQuestion | ChoiceQuestion) & {
  /** Shown only when this returns true. */
  showIf?: (a: ContractAnswers) => boolean
  /** Indented under the question it depends on. */
  sub?: boolean
}

/** The questionnaire, in order (§3.1). */
export const QUESTIONS: readonly Question[] = [
  { id: 'ownership', kind: 'choice', options: ['mine', 'shared', 'transfer'] },
  { id: 'commercial', kind: 'toggle' },
  { id: 'split', kind: 'choice', options: ['p50', 'p60', 'p70', 'p80', 'p90'], showIf: (a) => a.ownership === 'shared', sub: true },
  { id: 'master', kind: 'choice', options: ['same', 'funder', 'shared'] },
  { id: 'credit', kind: 'toggle' },
  { id: 'exclusive', kind: 'toggle' },
  { id: 'modify', kind: 'toggle' },
  { id: 'timeLimited', kind: 'toggle' },
  { id: 'duration', kind: 'choice', options: ['y1', 'y3', 'y5', 'y10'], showIf: (a) => a.timeLimited, sub: true },
  { id: 'territory', kind: 'choice', options: ['israel', 'world'] },
  { id: 'upfront', kind: 'toggle' },
  { id: 'acum', kind: 'toggle' },
  { id: 'firstRefusal', kind: 'toggle' },
  { id: 'proceedAlone', kind: 'toggle' },
  { id: 'proceedAfter', kind: 'choice', options: ['d14', 'd30', 'd60', 'd90'], showIf: (a) => a.proceedAlone, sub: true },
  { id: 'mediation', kind: 'toggle' },
]

/** Starts as an equal partnership. */
export const DEFAULT_ANSWERS: ContractAnswers = {
  ownership: 'shared',
  commercial: true,
  split: 'p50',
  master: 'same',
  credit: true,
  exclusive: false,
  modify: false,
  timeLimited: false,
  duration: 'y3',
  territory: 'world',
  upfront: false,
  acum: true,
  firstRefusal: false,
  proceedAlone: false,
  proceedAfter: 'd30',
  mediation: true,
}

export const NOTE_MAX = 300
export const GENERAL_NOTE_MAX = 1000
export const TERM_TITLE_MAX = 80
export const TERM_DETAILS_MAX = 1000
/** v0.11.120 — keeps a saved agreement well under m026's size check. */
export const TERMS_MAX = 20

export interface CustomTerm { id: string; title: string; details: string }

export interface ContractDraft {
  answers: ContractAnswers
  notes: Partial<Record<QuestionId, string>>
  generalNote: string
  terms: CustomTerm[]
}

export const EMPTY_DRAFT: ContractDraft = { answers: DEFAULT_ANSWERS, notes: {}, generalNote: '', terms: [] }

export function isVisible(q: Question, a: ContractAnswers): boolean {
  return q.showIf ? q.showIf(a) : true
}

/**
 * §3.3 — ordered rules, the first that matches wins:
 *   ownership passes to the partner        → rights transfer   (D)
 *   no commercial use                      → free collaboration (E)
 *   ownership stays with me                → usage license      (C)
 *   shared ownership, 50/50                → equal partnership  (A)
 *   shared ownership, any other split      → split partnership  (B)
 */
export function deriveContractType(a: ContractAnswers): ContractType {
  if (a.ownership === 'transfer') return 'D'
  if (!a.commercial) return 'E'
  if (a.ownership === 'mine') return 'C'
  return a.split === 'p50' ? 'A' : 'B'
}

/**
 * v0.11.115 — a starting point for each type, so "build an agreement for
 * this song" opens the builder already on the song's type. Every preset
 * derives back to its own type (tested).
 */
export function presetForType(type: ContractType): ContractAnswers {
  switch (type) {
    case 'A': return { ...DEFAULT_ANSWERS, ownership: 'shared', commercial: true, split: 'p50' }
    case 'B': return { ...DEFAULT_ANSWERS, ownership: 'shared', commercial: true, split: 'p70' }
    case 'C': return { ...DEFAULT_ANSWERS, ownership: 'mine', commercial: true, timeLimited: true }
    case 'D': return { ...DEFAULT_ANSWERS, ownership: 'transfer', commercial: true, upfront: true }
    case 'E': return { ...DEFAULT_ANSWERS, ownership: 'shared', commercial: false }
  }
}

/** True when nothing in the draft was changed from the empty one. */
export function isEmptyDraft(d: ContractDraft): boolean {
  return JSON.stringify(d) === JSON.stringify(EMPTY_DRAFT)
}

export type WarningId = 'transfer_irreversible' | 'transfer_no_upfront' | 'exclusive_forever'

/** Risky combinations the summary points out (§3.4). */
export function contractWarnings(a: ContractAnswers): WarningId[] {
  const w: WarningId[] = []
  if (a.ownership === 'transfer') w.push('transfer_irreversible')
  if (a.ownership === 'transfer' && !a.upfront) w.push('transfer_no_upfront')
  if (a.exclusive && !a.timeLimited) w.push('exclusive_forever')
  return w
}

/**
 * One clause per visible question, as an i18n key (+ the key of the
 * option to fill in). The component turns them into text.
 *   choice → `builder.clause.<id>.<value>`
 *   switch → `builder.clause.<id>.on` / `.off`
 * Questions that only refine another one are folded into it: the split
 * into ownership, the duration into the time limit, the wait into
 * "go on alone".
 */
export interface Clause { id: QuestionId; key: string; option?: string }

export function contractClauses(a: ContractAnswers): Clause[] {
  const out: Clause[] = []
  for (const q of QUESTIONS) {
    if (!isVisible(q, a) || q.sub) continue
    const value = a[q.id]
    if (q.id === 'ownership' && a.ownership === 'shared') {
      out.push({ id: q.id, key: a.split === 'p50' ? 'builder.clause.ownership.shared_equal' : 'builder.clause.ownership.shared_split', option: `builder.opt.split.${a.split}` })
    } else if (q.id === 'timeLimited' && a.timeLimited) {
      out.push({ id: q.id, key: 'builder.clause.timeLimited.on', option: `builder.opt.duration.${a.duration}` })
    } else if (q.id === 'proceedAlone' && a.proceedAlone) {
      out.push({ id: q.id, key: 'builder.clause.proceedAlone.on', option: `builder.opt.proceedAfter.${a.proceedAfter}` })
    } else if (q.kind === 'toggle') {
      out.push({ id: q.id, key: `builder.clause.${q.id}.${value ? 'on' : 'off'}` })
    } else {
      out.push({ id: q.id, key: `builder.clause.${q.id}.${value}` })
    }
  }
  return out
}

/** A clause as a sentence, with its option filled in. */
export function clauseText(c: Clause, t: (key: string) => string): string {
  const text = t(c.key)
  return c.option ? text.replace('{option}', t(c.option)) : text
}

/** Which question's note belongs under a clause (a folded sub-question's note goes with its parent). */
export function notesForClause(c: Clause, notes: ContractDraft['notes']): string[] {
  const ids: QuestionId[] = [c.id]
  if (c.id === 'ownership') ids.push('split')
  if (c.id === 'timeLimited') ids.push('duration')
  if (c.id === 'proceedAlone') ids.push('proceedAfter')
  return ids.map((id) => notes[id]?.trim() ?? '').filter(Boolean)
}

/**
 * Reads a saved draft back, keeping only known questions and allowed
 * values (anything else falls back to the default). Never throws.
 */
export function parseDraft(raw: string | null): ContractDraft {
  if (!raw) return EMPTY_DRAFT
  let data: unknown
  try { data = JSON.parse(raw) } catch { return EMPTY_DRAFT }
  if (!data || typeof data !== 'object') return EMPTY_DRAFT
  const d = data as Record<string, unknown>
  const src = (d.answers && typeof d.answers === 'object' ? d.answers : {}) as Record<string, unknown>
  const answers = { ...DEFAULT_ANSWERS } as Record<string, unknown>
  for (const q of QUESTIONS) {
    const v = src[q.id]
    if (q.kind === 'toggle' ? typeof v === 'boolean' : typeof v === 'string' && q.options.includes(v)) answers[q.id] = v
  }
  const notes: ContractDraft['notes'] = {}
  if (d.notes && typeof d.notes === 'object') {
    for (const q of QUESTIONS) {
      const v = (d.notes as Record<string, unknown>)[q.id]
      if (typeof v === 'string' && v) notes[q.id] = v.slice(0, NOTE_MAX)
    }
  }
  const generalNote = typeof d.generalNote === 'string' ? d.generalNote.slice(0, GENERAL_NOTE_MAX) : ''
  const terms: CustomTerm[] = Array.isArray(d.terms)
    ? d.terms
        .filter((x): x is Record<string, unknown> => !!x && typeof x === 'object')
        .map((x, i) => ({
          id: typeof x.id === 'string' && x.id ? x.id : `t${i}`,
          title: typeof x.title === 'string' ? x.title.slice(0, TERM_TITLE_MAX) : '',
          details: typeof x.details === 'string' ? x.details.slice(0, TERM_DETAILS_MAX) : '',
        }))
        .slice(0, TERMS_MAX)
    : []
  return { answers: answers as unknown as ContractAnswers, notes, generalNote, terms }
}
