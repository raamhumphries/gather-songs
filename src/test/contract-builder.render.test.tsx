/**
 * src/test/contract-builder.render.test.tsx  (v0.11.111 — K-1)
 *
 * The contract builder on /deals, with `t` returning the key:
 *   - switches are real switches, choices are radio groups (no dropdowns,
 *     no typed values outside notes / own terms);
 *   - the type and summary follow the answers live; dependent questions
 *     appear only when relevant; warnings show on risky combinations;
 *   - notes and own terms land in the summary; the draft survives a
 *     reload (localStorage) and "start over" asks first;
 *   - copy puts the plain-text summary on the clipboard.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, within, act } from '@testing-library/react'

vi.mock('@/i18n/I18nProvider', () => ({ useTranslation: () => ({ t: (k: string) => k, locale: 'he' }) }))

import { ContractBuilder, DRAFT_KEY } from '@/c/deals/ContractBuilder'
import { CONTRACT_LABELS } from '@/lib/constants'

const summary = () => screen.getByRole('heading', { name: 'builder.summary_heading' }).closest('section') as HTMLElement
const type = () => within(summary()).getByText(/^(שותפות|רישיון|העברת|יצירה)/).textContent
const pick = (question: string, option: string) =>
  fireEvent.click(within(screen.getByRole('radiogroup', { name: question })).getByRole('radio', { name: option }))
const flip = (question: string) => fireEvent.click(screen.getByRole('switch', { name: question }))

beforeEach(() => localStorage.clear())

describe('questions', () => {
  it('only switches and radio groups; no select and no text box until asked', () => {
    const { container } = render(<ContractBuilder />)
    expect(container.querySelector('select')).toBeNull()
    expect(container.querySelector('input[type="text"], input:not([type])')).toBeNull()
    expect(screen.getAllByRole('switch').length).toBeGreaterThan(5)
    expect(screen.getByRole('radiogroup', { name: 'builder.q.ownership' })).toBeTruthy()
    // Only the general background note is open from the start.
    expect(container.querySelectorAll('textarea')).toHaveLength(1)
  })

  it('the type follows the answers', () => {
    render(<ContractBuilder />)
    expect(type()).toBe(CONTRACT_LABELS.A)
    pick('builder.q.split', 'builder.opt.split.p70')
    expect(type()).toBe(CONTRACT_LABELS.B)
    pick('builder.q.ownership', 'builder.opt.ownership.mine')
    expect(type()).toBe(CONTRACT_LABELS.C)
    expect(screen.queryByRole('radiogroup', { name: 'builder.q.split' })).toBeNull()
    flip('builder.q.commercial')
    expect(type()).toBe(CONTRACT_LABELS.E)
    pick('builder.q.ownership', 'builder.opt.ownership.transfer')
    expect(type()).toBe(CONTRACT_LABELS.D)
    expect(within(summary()).getByText('builder.warn.transfer_irreversible')).toBeTruthy()
    expect(within(summary()).getByText('builder.warn.transfer_no_upfront')).toBeTruthy()
  })

  it('a switch shows its state; dependent questions appear', () => {
    render(<ContractBuilder />)
    const limit = screen.getByRole('switch', { name: 'builder.q.timeLimited' })
    expect(limit.getAttribute('aria-checked')).toBe('false')
    expect(screen.queryByRole('radiogroup', { name: 'builder.q.duration' })).toBeNull()
    fireEvent.click(limit)
    expect(limit.getAttribute('aria-checked')).toBe('true')
    pick('builder.q.duration', 'builder.opt.duration.y5')
    expect(within(summary()).getByText('builder.clause.timeLimited.on')).toBeTruthy()
  })
})

describe('notes and own terms', () => {
  it('a note goes under its clause; own terms get their own section and the marker', () => {
    render(<ContractBuilder />)
    fireEvent.click(screen.getByRole('button', { name: /builder\.note_add.*builder\.q\.credit/ }))
    fireEvent.change(screen.getByLabelText('builder.note_label'), { target: { value: 'מילים ולחן — נועה' } })
    expect(within(summary()).getByText('↳ מילים ולחן — נועה')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'builder.term_add' }))
    fireEvent.change(screen.getByLabelText('builder.term_title'), { target: { value: 'הופעות' } })
    fireEvent.change(screen.getByLabelText('builder.term_details'), { target: { value: 'רק בתיאום' } })
    expect(within(summary()).getByText('builder.custom_marker')).toBeTruthy()
    expect(within(summary()).getByText('builder.custom_heading')).toBeTruthy()
    expect(within(summary()).getByText('הופעות')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'builder.term_remove: הופעות' }))
    expect(within(summary()).queryByText('builder.custom_heading')).toBeNull()
  })
})

describe('the draft', () => {
  it('is kept in the browser and comes back after a reload, notes open', () => {
    const { unmount } = render(<ContractBuilder />)
    pick('builder.q.ownership', 'builder.opt.ownership.mine')
    fireEvent.click(screen.getByRole('button', { name: /builder\.note_add.*builder\.q\.mediation/ }))
    fireEvent.change(screen.getByLabelText('builder.note_label'), { target: { value: 'גישור בתל אביב' } })
    expect(JSON.parse(localStorage.getItem(DRAFT_KEY)!).answers.ownership).toBe('mine')
    unmount()
    render(<ContractBuilder />)
    expect(type()).toBe(CONTRACT_LABELS.C)
    expect((screen.getByLabelText('builder.note_label') as HTMLTextAreaElement).value).toBe('גישור בתל אביב')
  })

  it('"start over" asks first', () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
    render(<ContractBuilder />)
    pick('builder.q.ownership', 'builder.opt.ownership.transfer')
    fireEvent.click(screen.getByRole('button', { name: 'builder.reset' }))
    expect(type()).toBe(CONTRACT_LABELS.D)
    fireEvent.click(screen.getByRole('button', { name: 'builder.reset' }))
    expect(type()).toBe(CONTRACT_LABELS.A)
    expect(confirm).toHaveBeenCalledTimes(2)
    confirm.mockRestore()
  })

  it('copy puts the plain-text summary on the clipboard', async () => {
    const writeText = vi.fn(async (_text: string) => {})
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    render(<ContractBuilder />)
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'builder.copy' })) })
    const text = writeText.mock.calls[0][0] as string
    expect(text.split('\n')[0]).toBe(`builder.summary_type: ${CONTRACT_LABELS.A}`)
    expect(text).toContain('• builder.clause.ownership.shared_equal')
    expect(text.trim().endsWith('builder.disclaimer')).toBe(true)
    expect(screen.getByRole('status').textContent).toBe('builder.copied')
  })
})

// v0.11.115 — starting from a song (the song page's "build an agreement").
describe('starting from a song', () => {
  const preset = { type: 'C' as const, songTitle: 'הים' }

  it('no saved draft → starts on the song\'s type, with the song in the background note', () => {
    render(<ContractBuilder preset={preset} />)
    expect(type()).toBe(CONTRACT_LABELS.C)
    expect((screen.getByLabelText('builder.general_note') as HTMLTextAreaElement).value).toBe('builder.for_song')
    expect(screen.queryByRole('button', { name: 'builder.preset_start' })).toBeNull()
  })

  it('a saved draft → asks first; "start new" switches, "keep" keeps it', () => {
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ answers: { ownership: 'transfer' }, notes: {}, generalNote: '', terms: [] }))
    const { unmount } = render(<ContractBuilder preset={preset} />)
    expect(type()).toBe(CONTRACT_LABELS.D)
    fireEvent.click(screen.getByRole('button', { name: 'builder.preset_keep' }))
    expect(type()).toBe(CONTRACT_LABELS.D)
    expect(screen.queryByRole('button', { name: 'builder.preset_start' })).toBeNull()
    unmount()
    render(<ContractBuilder preset={preset} />)
    fireEvent.click(screen.getByRole('button', { name: 'builder.preset_start' }))
    expect(type()).toBe(CONTRACT_LABELS.C)
  })
})
