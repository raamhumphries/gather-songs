/**
 * src/test/rights-record.render.test.tsx  (v0.11.125 — rights record R-0 / R-1)
 *
 * Pins what the operator decided on 2026-11-02 (docs/design/rights-record.md):
 *   - the contract type is chosen from visible choices with a "?" that
 *     explains the five types and links to the questionnaire;
 *   - a person's default is set in the profile editor; changing a value
 *     that was already set asks why (visible reasons + optional note),
 *     and the change goes through the database function that records it;
 *   - a song's type change does the same, and the song's history shows
 *     for its owner — notes included;
 *   - before m029 everything saves as it did;
 *   - m029 keeps the record append-only (no write grants, the writer
 *     function closed to the site, a guard trigger).
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { render, screen, fireEvent, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

const mocks = vi.hoisted(() => ({
  updates: [] as { table: string; payload: Record<string, unknown> }[],
  rpcs: [] as { fn: string; args: Record<string, unknown> }[],
  push: vi.fn(),
}))

vi.mock('@/lib/sb/client', () => ({
  createClient: () => ({
    from: (table: string) => ({
      update: (payload: Record<string, unknown>) => ({ eq: async () => { mocks.updates.push({ table, payload }); return { error: null } } }),
      delete: () => ({ eq: async () => ({ error: null }) }),
      insert: async () => ({ error: null }),
    }),
    rpc: async (fn: string, args: Record<string, unknown>) => { mocks.rpcs.push({ fn, args }); return { error: null } },
    storage: { from: () => ({ upload: async () => ({ error: null }), getPublicUrl: () => ({ data: { publicUrl: 'x' } }) }) },
  }),
}))
vi.mock('@/lib/geo', () => ({ geocodeIsrael: async () => null }))
vi.mock('@/lib/monitoring', () => ({ captureMonitoredError: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: mocks.push, refresh: vi.fn(), back: vi.fn() }) }))
vi.mock('@/i18n/I18nProvider', () => ({
  useTranslation: () => ({ t: (key: string) => key, locale: 'he' }),
}))

import { ProfileEditForm } from '@/c/pro/ProfileEditForm'
import { EditSongForm } from '@/c/sng/EditSongForm'
import { ContractTypePicker } from '@/c/deals/ContractTypePicker'
import { describeChange } from '@/c/deals/ContractHistory'
import { needsReason, toChange, type ContractChange } from '@/lib/rightsRecord'

const PROFILE = { id: 'p1', username: 'noa', display_name: 'נועה', bio: '', city: '' }
const save = (name: string) => userEvent.click(screen.getByRole('button', { name }))
const group = (name: RegExp) => screen.getByRole('group', { name })
const choose = (g: HTMLElement, value: string) =>
  fireEvent.click((within(g).getAllByRole('radio') as HTMLInputElement[]).find((r) => r.value === value)!)

beforeEach(() => {
  mocks.updates = []
  mocks.rpcs = []
  mocks.push.mockReset()
})

describe('the contract type picker and its "?"', () => {
  it('five visible choices, the default marked, and a window that explains them', async () => {
    const onChange = vi.fn()
    render(<ContractTypePicker legend="L" value="C" onChange={onChange} defaultType="C" hint="H" />)
    const g = group(/^L/)
    expect((within(g).getAllByRole('radio') as HTMLInputElement[]).map((r) => r.value)).toEqual(['A', 'B', 'C', 'D', 'E'])
    expect(within(g).getByText('rights.your_default').closest('label')?.textContent).toContain('רישיון שימוש')
    choose(g, 'E')
    expect(onChange).toHaveBeenCalledWith('E')

    await userEvent.click(screen.getByRole('button', { name: 'rights.help_open' }))
    const dialog = screen.getByRole('dialog', { name: 'rights.help_title' })
    const more = within(dialog).getAllByRole('link', { name: 'rights.help_more' }).map((a) => a.getAttribute('href'))
    expect(more).toEqual(['/deals#contract-a', '/deals#contract-b', '/deals#contract-c', '/deals#contract-d', '/deals#contract-e'])
    const helpMe = within(dialog).getByRole('link', { name: 'rights.help_choose' })
    expect(helpMe.getAttribute('href')).toBe('/deals#builder')
    expect(helpMe.getAttribute('target')).toBe('_blank')
    await userEvent.click(within(dialog).getByRole('button', { name: 'common.close' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('the profile default may be "not chosen yet"', () => {
    const onChange = vi.fn()
    render(<ContractTypePicker legend="L" value={null} onChange={onChange} allowNone />)
    const radios = within(group(/^L/)).getAllByRole('radio') as HTMLInputElement[]
    expect(radios).toHaveLength(6)
    expect(radios[5].checked).toBe(true)
  })
})

describe('<ProfileEditForm> — the default contract type (m029)', () => {
  const renderForm = (props: Record<string, unknown>) =>
    render(<ProfileEditForm profile={PROFILE as never} expertiseTags={[]} lookingForTags={[]} coverSupported={false} {...props} />)

  it('before m029: not shown, nothing recorded', async () => {
    renderForm({})
    expect(screen.queryByRole('group', { name: /rights\.default_legend/ })).toBeNull()
    await save('profile_edit.submit_btn')
    expect(mocks.rpcs.filter((r) => r.fn === 'set_my_default_contract')).toEqual([])
  })

  it('choosing for the first time needs no reason', async () => {
    renderForm({ contractSupported: true, defaultContract: null })
    choose(group(/rights\.default_legend/), 'B')
    expect(screen.queryByRole('group', { name: /rights\.reason_legend/ })).toBeNull()
    await save('profile_edit.submit_btn')
    expect(mocks.rpcs).toContainEqual({ fn: 'set_my_default_contract', args: { p_type: 'B', p_reason: null, p_note: null } })
  })

  it('a change asks why; without a reason nothing is saved', async () => {
    renderForm({ contractSupported: true, defaultContract: 'A' })
    choose(group(/rights\.default_legend/), 'C')
    const reasons = group(/rights\.reason_legend/)
    expect((within(reasons).getAllByRole('radio') as HTMLInputElement[]).map((r) => r.value)).toEqual(['direction', 'mistake', 'other'])
    await save('profile_edit.submit_btn')
    expect(mocks.updates).toEqual([])
    expect(screen.getAllByRole('alert').map((a) => a.textContent)).toContain('rights.reason_missing')

    choose(group(/rights\.reason_legend/), 'direction')
    await userEvent.type(screen.getByLabelText('rights.note_label'), '  עברתי לעבוד עם להקה  ')
    await save('profile_edit.submit_btn')
    expect(mocks.rpcs).toContainEqual({
      fn: 'set_my_default_contract',
      args: { p_type: 'C', p_reason: 'direction', p_note: 'עברתי לעבוד עם להקה' },
    })
    expect(mocks.updates[0].payload).not.toHaveProperty('default_contract_type')
  })

  it('an unchanged default is not sent again', async () => {
    renderForm({ contractSupported: true, defaultContract: 'A' })
    await save('profile_edit.submit_btn')
    expect(mocks.rpcs.filter((r) => r.fn === 'set_my_default_contract')).toEqual([])
  })
})

describe('<EditSongForm> — the song type (m029)', () => {
  const SONG = { id: 's1', title: 'שיר', song_type: 'complete_song', readiness: 'draft', contract_type: 'A', is_public: true } as const
  const HISTORY: ContractChange[] = [
    toChange({ id: 3, kind: 'song_type_set', created_at: '2026-11-02T10:00:00Z', from_type: 'B', to_type: 'A', source: 'chosen', reason: 'agreed', note: 'סיכמנו בטלפון', row_hash: 'c'.repeat(64) }),
    toChange({ id: 1, kind: 'song_created', created_at: '2026-11-01T10:00:00Z', from_type: null, to_type: 'B', source: 'default', reason: null, note: null, row_hash: 'a'.repeat(64) }),
  ]

  it('before m029: the type is saved with the song, as before', async () => {
    render(<EditSongForm song={SONG as never} tags={[]} />)
    choose(group(/edit\.field_contract/), 'D')
    expect(screen.queryByRole('group', { name: /rights\.reason_legend/ })).toBeNull()
    await save('edit.submit_btn')
    await waitFor(() => expect(mocks.updates[0]?.payload).toMatchObject({ contract_type: 'D' }))
    expect(mocks.rpcs).toEqual([])
  })

  it('after m029: a change needs a reason and goes through the recording function', async () => {
    render(<EditSongForm song={SONG as never} tags={[]} rights={{ defaultType: 'B', history: HISTORY }} />)
    // The owner's history, with their own note.
    const history = screen.getByText('rights.song_history').closest('details') as HTMLElement
    expect(history.textContent).toContain('rights.ev.changed')
    expect(history.textContent).toContain('rights.reason.agreed')
    expect(history.textContent).toContain('סיכמנו בטלפון')
    expect(history.textContent).toContain('rights.ev.created_default')

    choose(group(/edit\.field_contract/), 'E')
    await save('edit.submit_btn')
    expect(mocks.updates).toEqual([])

    choose(group(/rights\.reason_legend/), 'song_changed')
    await save('edit.submit_btn')
    await waitFor(() => expect(mocks.rpcs).toHaveLength(1))
    expect(mocks.updates[0].payload).not.toHaveProperty('contract_type')
    expect(mocks.rpcs[0]).toEqual({ fn: 'set_song_contract_type', args: { p_song: 's1', p_type: 'E', p_reason: 'song_changed', p_note: null } })
  })

  it('after m029: no type change → no reason asked, nothing recorded', async () => {
    render(<EditSongForm song={SONG as never} tags={[]} rights={{ defaultType: null, history: [] }} />)
    await save('edit.submit_btn')
    await waitFor(() => expect(mocks.updates).toHaveLength(1))
    expect(mocks.rpcs).toEqual([])
  })
})

describe('rights record helpers', () => {
  it('a reason is asked only when a set value changes', () => {
    expect(needsReason(null, 'A')).toBe(false)
    expect(needsReason('A', 'A')).toBe(false)
    expect(needsReason('A', 'B')).toBe(true)
    expect(needsReason('A', null)).toBe(true)
  })

  it('unknown codes from the database are dropped, not shown', () => {
    const c = toChange({ id: 1, created_at: 'x', from_type: 'Z', to_type: 'B', reason: 'because', row_hash: 'h' })
    expect(c).toMatchObject({ kind: 'default_set', from: null, to: 'B', reason: null, note: null })
  })

  it('each kind of row reads as one line', () => {
    const t = (k: string) => `${k}[{from}>{to}]`
    const row = (kind: ContractChange['kind'], from: string | null, to: string | null, source: string | null = null) =>
      describeChange(toChange({ id: 1, kind, created_at: 'x', from_type: from, to_type: to, source, reason: null, row_hash: 'h' }), 'he', t)
    expect(row('default_set', null, 'A')).toBe('rights.ev.default_first[>שותפות שווה]')
    expect(row('default_set', 'A', null)).toBe('rights.ev.default_cleared[שותפות שווה>]')
    expect(row('song_type_set', 'A', 'C')).toBe('rights.ev.changed[שותפות שווה>רישיון שימוש]')
    expect(row('song_created', null, 'B', 'chosen')).toBe('rights.ev.created_chosen[>שותפות לפי אחוזים]')
    expect(row('song_baseline', null, 'E', 'baseline')).toBe('rights.ev.baseline[>יצירה חופשית]')
    expect(row('song_deleted', 'D', null)).toBe('rights.ev.deleted[העברת זכויות>]')
  })
})

describe('m029 keeps the record append-only', () => {
  const sql = readFileSync(path.resolve(__dirname, '../../db/m029_rights_record.sql'), 'utf8').replace(/--.*$/gm, '')

  it('nobody gets a write grant on rights_log', () => {
    expect(sql).not.toMatch(/GRANT\s+[^;]*\b(INSERT|UPDATE|DELETE|ALL)\b[^;]*\bON\s+(TABLE\s+)?public\.rights_log\b/i)
    for (const role of ['PUBLIC', 'anon', 'authenticated', 'service_role']) {
      expect(sql).toMatch(new RegExp(`REVOKE ALL ON public\\.rights_log FROM ${role};`))
    }
  })

  it('the writer function is closed to the site', () => {
    for (const role of ['PUBLIC', 'anon', 'authenticated']) {
      expect(sql).toMatch(new RegExp(`REVOKE ALL ON FUNCTION public\\.rights_log_append\\([^)]*\\) FROM ${role};`))
    }
    expect(sql).not.toMatch(/GRANT[^;]*rights_log_append/i)
  })

  it('a guard trigger refuses UPDATE / DELETE / TRUNCATE', () => {
    expect(sql).toMatch(/BEFORE UPDATE OR DELETE ON public\.rights_log/)
    expect(sql).toMatch(/BEFORE TRUNCATE ON public\.rights_log/)
  })

  it('rows survive their song and person (no foreign keys)', () => {
    const table = sql.slice(sql.indexOf('CREATE TABLE IF NOT EXISTS public.rights_log'), sql.indexOf('CREATE INDEX IF NOT EXISTS idx_rights_log_profile'))
    expect(table).not.toMatch(/REFERENCES/i)
  })
})

// R-0 (operator, 2026-11-02): _"לא יהיה עורך דין לכן אל תגיד הגנה משפטית
// אמיתית. הכיוון הוא עזרה בשמירה על זכויות"_ — the site never promises
// protection or proven ownership.
describe('R-0: no promise of legal protection in the copy', () => {
  const csv = readFileSync(path.resolve(__dirname, '../i18n/translations.csv'), 'utf8')
  const lines = csv.split('\n')

  it.each(['בעלות ברורה', 'הגנה על זכויות יוצרים', 'קביל', 'מחייב משפטית', 'clear ownership', 'copyright-protected', 'legally binding'])(
    'translations.csv never says "%s"',
    (phrase) => {
      expect(lines.filter((l) => l.includes(phrase))).toEqual([])
    },
  )

  it('"legal protection" appears only as "not legal protection"', () => {
    for (const l of lines.filter((x) => x.includes('הגנה משפטית'))) expect(l).toContain('לא הגנה משפטית')
    for (const l of lines.filter((x) => x.includes('legal protection'))) expect(l).toContain('not legal protection')
  })
})
