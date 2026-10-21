/**
 * src/test/agreement-approval.test.tsx  (v0.11.121 — contract builder K-3, m027 / OT-14)
 *
 * The partner approves the agreement saved on the song: the rules (an
 * answer counts only for the agreement as it is now), reading the partner
 * and their answer, the owner's partner picker, and the approval box for
 * the partner and for the owner.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'

const db = vi.hoisted(() => ({
  calls: [] as Array<[string, string, ...unknown[]]>,
  error: null as unknown,
  profile: null as unknown,
  refresh: vi.fn(),
}))

vi.mock('@/i18n/I18nProvider', () => ({ useTranslation: () => ({ t: (k: string) => k, locale: 'he' }) }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: db.refresh, push: vi.fn() }) }))
vi.mock('@/lib/sb/client', () => ({
  createClient: () => ({
    from: (table: string) => {
      const b: Record<string, unknown> = {}
      const chain = (op: string, ...a: unknown[]) => { db.calls.push([table, op, ...a]); return b }
      b.update = (p: unknown) => chain('update', p)
      b.upsert = (p: unknown, o: unknown) => { db.calls.push([table, 'upsert', p, o]); return Promise.resolve({ error: db.error }) }
      b.delete = () => chain('delete')
      b.select = (c: string) => chain('select', c)
      b.eq = (c: string, v: unknown) => chain('eq', c, v)
      b.maybeSingle = async () => ({ data: db.profile, error: null })
      b.then = (resolve: (v: unknown) => void) => resolve({ error: db.error })
      return b
    },
  }),
}))

import {
  getAgreementParty, responseIsCurrent, responseRow, sameInstant, RESPONSE_COMMENT_MAX, type AgreementResponse,
} from '@/lib/songAgreement'
import { PartnerPicker } from '@/c/deals/PartnerPicker'
import { AgreementApproval } from '@/c/deals/AgreementApproval'

const SONG = 's1'
const AT = '2026-10-21T10:00:00.000Z'
beforeEach(() => { db.calls = []; db.error = null; db.profile = null; db.refresh.mockReset() })

describe('the rules', () => {
  it('the same moment in two spellings counts as the same version', () => {
    expect(sameInstant('2026-10-21T10:00:00+00:00', AT)).toBe(true)
    expect(sameInstant(AT, '2026-10-21T10:00:01.000Z')).toBe(false)
    expect(sameInstant(null, AT)).toBe(false)
  })

  it('an answer counts only for the agreement as it is now (an edit cancels it)', () => {
    const r: AgreementResponse = { status: 'approved', comment: null, agreementAt: AT, updatedAt: null }
    expect(responseIsCurrent(r, '2026-10-21T10:00:00+00:00')).toBe(true)
    expect(responseIsCurrent(r, '2026-10-22T09:00:00Z')).toBe(false)
    expect(responseIsCurrent(null, AT)).toBe(false)
  })

  it('the row: trimmed, capped note; empty note → null; the version answered', () => {
    expect(responseRow(SONG, 'p', AT, 'approved')).toEqual({ song_id: SONG, user_id: 'p', status: 'approved', comment: null, agreement_at: AT })
    expect(responseRow(SONG, 'p', AT, 'comment', '  שינוי בסעיף 3 ').comment).toBe('שינוי בסעיף 3')
    expect(responseRow(SONG, 'p', AT, 'comment', 'א'.repeat(RESPONSE_COMMENT_MAX + 9)).comment).toHaveLength(RESPONSE_COMMENT_MAX)
  })
})

describe('getAgreementParty', () => {
  function server(partnerId: string | null | 'error', response: unknown = null) {
    return {
      from: (table: string) => {
        const b: Record<string, unknown> = {}
        b.select = () => b
        b.eq = () => b
        b.maybeSingle = async () => {
          if (table === 'songs') return partnerId === 'error' ? { data: null, error: { code: '42703' } } : { data: { agreement_partner_id: partnerId }, error: null }
          if (table === 'profiles') return { data: { id: 'p', username: 'noa', display_name: 'נועה' }, error: null }
          return { data: response, error: null }
        }
        return b
      },
    } as never
  }

  it('before m027: not supported', async () => {
    expect((await getAgreementParty(server('error'), SONG)).supported).toBe(false)
  })
  it('no partner yet', async () => {
    expect(await getAgreementParty(server(null), SONG)).toEqual({ supported: true, partner: null, response: null })
  })
  it('the partner and their answer', async () => {
    const res = await getAgreementParty(server('p', { status: 'comment', comment: ' הערה ', agreement_at: AT, updated_at: AT }), SONG)
    expect(res.partner).toEqual({ id: 'p', name: 'נועה', username: 'noa' })
    expect(res.response).toEqual({ status: 'comment', comment: 'הערה', agreementAt: AT, updatedAt: AT })
  })
})

describe('<PartnerPicker> (the owner, in the builder)', () => {
  const base = { songId: SONG, ownerId: 'o', isPublic: true, hasSavedAgreement: true, team: [{ id: 'p', name: 'נועה', username: 'noa' }, { id: 'o', name: 'אני', username: 'me' }] }

  it('picks from the song\'s team (never the owner) and saves it on the song', async () => {
    const onChange = vi.fn()
    render(<PartnerPicker {...base} partner={null} onChange={onChange} />)
    expect(screen.queryByRole('button', { name: 'אני' })).toBeNull()
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'נועה' })) })
    expect(db.calls).toContainEqual(['songs', 'update', { agreement_partner_id: 'p' }])
    expect(db.calls).toContainEqual(['songs', 'eq', 'owner_id', 'o'])
    expect(onChange).toHaveBeenCalledWith({ id: 'p', name: 'נועה', username: 'noa' })
  })

  it('by @username; unknown or the owner themself is refused', async () => {
    const onChange = vi.fn()
    render(<PartnerPicker {...base} team={[]} partner={null} onChange={onChange} />)
    const input = screen.getByLabelText('partner.by_username')
    fireEvent.change(input, { target: { value: '@nobody' } })
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'partner.pick' })) })
    expect(screen.getByRole('alert').textContent).toBe('partner.not_found')
    db.profile = { id: 'o', username: 'me', display_name: null }
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'partner.pick' })) })
    expect(screen.getByRole('alert').textContent).toBe('partner.self')
    db.profile = { id: 'x', username: 'dan', display_name: 'דן' }
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'partner.pick' })) })
    expect(db.calls).toContainEqual(['profiles', 'eq', 'username', 'nobody'])
    expect(onChange).toHaveBeenCalledWith({ id: 'x', name: 'דן', username: 'dan' })
  })

  it('removes the partner; says when they hear about it; warns on a private song', async () => {
    const onChange = vi.fn()
    const { rerender } = render(<PartnerPicker {...base} partner={{ id: 'p', name: 'נועה', username: 'noa' }} onChange={onChange} />)
    expect(screen.getByText('partner.notified')).toBeTruthy()
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'partner.remove' })) })
    expect(db.calls).toContainEqual(['songs', 'update', { agreement_partner_id: null }])
    expect(onChange).toHaveBeenCalledWith(null)
    rerender(<PartnerPicker {...base} hasSavedAgreement={false} isPublic={false} partner={{ id: 'p', name: 'נועה', username: 'noa' }} onChange={onChange} />)
    expect(screen.getByText('partner.after_save')).toBeTruthy()
    expect(screen.getByText('partner.private_song')).toBeTruthy()
  })
})

describe('<AgreementApproval> on the song page', () => {
  const partner = { id: 'p', name: 'נועה', username: 'noa' }

  it('the partner approves (with a note) — for this version of the agreement', async () => {
    render(<AgreementApproval songId={SONG} agreementAt={AT} partner={partner} response={null} viewer="partner" viewerId="p" />)
    expect(screen.getByText('approval.asked')).toBeTruthy()
    fireEvent.change(screen.getByLabelText('approval.note_label'), { target: { value: 'מעולה' } })
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'approval.approve' })) })
    const [table, op, row, opts] = db.calls.find((c) => c[1] === 'upsert')!
    expect([table, op, opts]).toEqual(['song_agreement_responses', 'upsert', { onConflict: 'song_id,user_id' }])
    expect(row).toEqual({ song_id: SONG, user_id: 'p', status: 'approved', comment: 'מעולה', agreement_at: AT })
    expect(screen.getByRole('status').textContent).toContain('approval.approved_you')
    expect(screen.queryByRole('button', { name: 'approval.approve' })).toBeNull()
    expect(db.refresh).toHaveBeenCalled()
  })

  it('a comment needs text; then the partner can withdraw', async () => {
    render(<AgreementApproval songId={SONG} agreementAt={AT} partner={partner} response={null} viewer="partner" viewerId="p" />)
    const send = screen.getByRole('button', { name: 'approval.send_comment' }) as HTMLButtonElement
    expect(send.disabled).toBe(true)
    fireEvent.change(screen.getByLabelText('approval.note_label'), { target: { value: 'סעיף 3' } })
    await act(async () => { fireEvent.click(send) })
    expect(screen.getByRole('status').textContent).toContain('approval.commented_you')
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'approval.withdraw' })) })
    expect(db.calls).toContainEqual(['song_agreement_responses', 'delete'])
    expect(screen.getByRole('status').textContent).toBe('approval.asked')
  })

  it('the owner: waiting / approved / stale after an edit / no partner yet; no buttons', () => {
    const approved: AgreementResponse = { status: 'approved', comment: null, agreementAt: AT, updatedAt: AT }
    const { rerender } = render(<AgreementApproval songId={SONG} agreementAt={AT} partner={partner} response={null} viewer="owner" viewerId="o" />)
    expect(screen.getByRole('status').textContent).toBe('approval.waiting')
    rerender(<AgreementApproval songId={SONG} agreementAt={AT} partner={partner} response={approved} viewer="owner" viewerId="o" />)
    expect(screen.getByRole('status').textContent).toContain('approval.approved')
    rerender(<AgreementApproval songId={SONG} agreementAt="2026-10-22T08:00:00.000Z" partner={partner} response={approved} viewer="owner" viewerId="o" />)
    expect(screen.getByRole('status').textContent).toBe('approval.stale')
    expect(screen.queryByRole('button')).toBeNull()
    rerender(<AgreementApproval songId={SONG} agreementAt={AT} partner={null} response={null} viewer="owner" viewerId="o" />)
    expect(screen.getByText('approval.no_partner')).toBeTruthy()
  })

  it('a failed answer says so', async () => {
    db.error = { message: 'rls' }
    render(<AgreementApproval songId={SONG} agreementAt={AT} partner={partner} response={null} viewer="partner" viewerId="p" />)
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'approval.approve' })) })
    expect(screen.getByRole('alert').textContent).toBe('builder.song_error')
  })
})
