/**
 * src/test/contract-builder.test.ts  (v0.11.111 — K-1)
 *
 * The contract builder's rules (src/lib/contractBuilder.ts), from
 * docs/design/contract-builder.md §3: which type the answers make,
 * which questions show, the warnings, the summary clauses, and reading a
 * saved draft back.
 */
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  DEFAULT_ANSWERS, EMPTY_DRAFT, QUESTIONS, NOTE_MAX,
  contractClauses, contractWarnings, deriveContractType, isVisible, notesForClause, parseDraft,
  type ContractAnswers, type Ownership, type Split,
} from '@/lib/contractBuilder'

const a = (patch: Partial<ContractAnswers> = {}): ContractAnswers => ({ ...DEFAULT_ANSWERS, ...patch })

describe('the type (§3.3 — first matching rule wins)', () => {
  it('starts as an equal partnership', () => {
    expect(deriveContractType(DEFAULT_ANSWERS)).toBe('A')
  })

  const ownerships: Ownership[] = ['mine', 'shared', 'transfer']
  const splits: Split[] = ['p50', 'p60', 'p70', 'p80', 'p90']
  for (const ownership of ownerships) {
    for (const commercial of [true, false]) {
      for (const split of splits) {
        const expected =
          ownership === 'transfer' ? 'D'
            : !commercial ? 'E'
              : ownership === 'mine' ? 'C'
                : split === 'p50' ? 'A' : 'B'
        it(`${ownership} · commercial ${commercial} · ${split} → ${expected}`, () => {
          expect(deriveContractType(a({ ownership, commercial, split }))).toBe(expected)
        })
      }
    }
  }

  it('other answers never change the type', () => {
    const flipped = a({ credit: false, exclusive: true, modify: true, timeLimited: true, territory: 'israel', upfront: true, acum: false, firstRefusal: true, proceedAlone: true, mediation: false, master: 'funder' })
    expect(deriveContractType(flipped)).toBe('A')
  })
})

describe('which questions show', () => {
  const shown = (x: ContractAnswers) => QUESTIONS.filter((q) => isVisible(q, x)).map((q) => q.id)
  it('the split only with shared ownership', () => {
    expect(shown(a())).toContain('split')
    expect(shown(a({ ownership: 'mine' }))).not.toContain('split')
    expect(shown(a({ ownership: 'transfer' }))).not.toContain('split')
  })
  it('the duration only with a time limit; the wait only with "go on alone"', () => {
    expect(shown(a())).not.toContain('duration')
    expect(shown(a({ timeLimited: true }))).toContain('duration')
    expect(shown(a())).not.toContain('proceedAfter')
    expect(shown(a({ proceedAlone: true }))).toContain('proceedAfter')
  })
  it('only switches and visible choices; every choice has a default among its options', () => {
    for (const q of QUESTIONS) {
      expect(['toggle', 'choice']).toContain(q.kind)
      if (q.kind === 'choice') expect(q.options).toContain(DEFAULT_ANSWERS[q.id])
      else expect(typeof DEFAULT_ANSWERS[q.id]).toBe('boolean')
    }
  })
})

describe('warnings', () => {
  it('none by default', () => expect(contractWarnings(a())).toEqual([]))
  it('a transfer is irreversible; without payment, say so', () => {
    expect(contractWarnings(a({ ownership: 'transfer' }))).toEqual(['transfer_irreversible', 'transfer_no_upfront'])
    expect(contractWarnings(a({ ownership: 'transfer', upfront: true }))).toEqual(['transfer_irreversible'])
  })
  it('exclusive with no time limit', () => {
    expect(contractWarnings(a({ exclusive: true }))).toEqual(['exclusive_forever'])
    expect(contractWarnings(a({ exclusive: true, timeLimited: true }))).toEqual([])
  })
})

describe('the summary clauses', () => {
  it('one per main question; sub-questions folded into their parent', () => {
    const c = contractClauses(a())
    expect(c.map((x) => x.id)).not.toContain('split')
    expect(c[0]).toEqual({ id: 'ownership', key: 'builder.clause.ownership.shared_equal', option: 'builder.opt.split.p50' })
    expect(contractClauses(a({ split: 'p70' }))[0].key).toBe('builder.clause.ownership.shared_split')
    expect(contractClauses(a({ timeLimited: true, duration: 'y5' })).find((x) => x.id === 'timeLimited'))
      .toEqual({ id: 'timeLimited', key: 'builder.clause.timeLimited.on', option: 'builder.opt.duration.y5' })
    expect(contractClauses(a({ credit: false })).find((x) => x.id === 'credit')?.key).toBe('builder.clause.credit.off')
  })

  it('a sub-question note goes under its parent clause', () => {
    const c = contractClauses(a())[0]
    expect(notesForClause(c, { ownership: ' א ', split: 'ב', credit: 'ג' })).toEqual(['א', 'ב'])
  })

  it('every key any combination can produce has a Hebrew and an English text', () => {
    const csv = readFileSync(join(process.cwd(), 'src/i18n/translations.csv'), 'utf8')
    const keys = new Set(csv.split('\n').map((l) => l.split(',')[0]))
    const combos: ContractAnswers[] = []
    for (const ownership of ['mine', 'shared', 'transfer'] as const)
      for (const split of ['p50', 'p60', 'p70', 'p80', 'p90'] as const)
        for (const on of [true, false])
          combos.push(a({ ownership, split, commercial: on, credit: on, exclusive: on, modify: on, timeLimited: on, upfront: on, acum: on, firstRefusal: on, proceedAlone: on, mediation: on, territory: on ? 'world' : 'israel', master: on ? 'same' : 'funder' }))
    const needed = new Set<string>()
    for (const x of combos) for (const c of contractClauses(x)) { needed.add(c.key); if (c.option) needed.add(c.option) }
    for (const q of QUESTIONS) {
      needed.add(`builder.q.${q.id}`)
      if (q.kind === 'choice') for (const o of q.options) needed.add(`builder.opt.${q.id}.${o}`)
    }
    for (const w of ['transfer_irreversible', 'transfer_no_upfront', 'exclusive_forever']) needed.add(`builder.warn.${w}`)
    const missing = [...needed].filter((k) => !keys.has(k))
    expect(missing).toEqual([])
  })
})

describe('reading a saved draft', () => {
  it('nothing or broken → the empty draft', () => {
    expect(parseDraft(null)).toEqual(EMPTY_DRAFT)
    expect(parseDraft('{oops')).toEqual(EMPTY_DRAFT)
    expect(parseDraft('42')).toEqual(EMPTY_DRAFT)
  })
  it('keeps known values, drops the rest, trims long text', () => {
    const d = parseDraft(JSON.stringify({
      answers: { ownership: 'mine', commercial: 'yes', split: 'p99', exclusive: true, hack: 1 },
      notes: { credit: 'x'.repeat(NOTE_MAX + 50), nope: 'y' },
      generalNote: 'רקע',
      terms: [{ id: 'a', title: 'תנאי', details: 'פירוט' }, null, { title: 5 }],
    }))
    expect(d.answers).toEqual({ ...DEFAULT_ANSWERS, ownership: 'mine', exclusive: true })
    expect(d.notes.credit).toHaveLength(NOTE_MAX)
    expect(Object.keys(d.notes)).toEqual(['credit'])
    expect(d.generalNote).toBe('רקע')
    expect(d.terms).toEqual([{ id: 'a', title: 'תנאי', details: 'פירוט' }, { id: 't1', title: '', details: '' }])
  })
})

// v0.11.115 — "build an agreement for this song": a preset per type.
import { presetForType, isEmptyDraft } from '@/lib/contractBuilder'

describe('presets per type', () => {
  it('each preset gives back its own type', () => {
    for (const type of ['A', 'B', 'C', 'D', 'E'] as const) expect(deriveContractType(presetForType(type))).toBe(type)
  })
  it('a rights transfer preset comes with an upfront payment (no warning about it)', () => {
    expect(contractWarnings(presetForType('D'))).toEqual(['transfer_irreversible'])
  })
  it('isEmptyDraft', () => {
    expect(isEmptyDraft(EMPTY_DRAFT)).toBe(true)
    expect(isEmptyDraft({ ...EMPTY_DRAFT, generalNote: 'x' })).toBe(false)
  })
})
