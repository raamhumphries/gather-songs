/**
 * src/test/song-agreement.test.tsx  (v0.11.120 — contract builder K-2, m026 / OT-13)
 *
 * The agreement saved on a song: the stored shape and reading it back,
 * the owner's "save on the song" in the builder (and nobody else's), the
 * read-only view on the song page, opening its tab from a link, and the
 * side panel's links.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'

const db = vi.hoisted(() => ({
  user: null as { id: string } | null,
  owner: 'owner-1',
  supported: true,
  agreement: null as unknown,
  updatedAt: null as string | null,
  update: vi.fn(),
  updateError: null as unknown,
}))

vi.mock('@/i18n/I18nProvider', () => ({ useTranslation: () => ({ t: (k: string) => k, locale: 'he' }) }))
vi.mock('@/i18n/serverT', () => ({ getServerT: async () => ({ t: (k: string) => k, locale: 'he' }) }))
vi.mock('next/image', () => ({ default: () => null }))
vi.mock('@/lib/sb/server', () => ({
  createClient: async () => ({
    from: () => {
      let cols = ''
      const b: Record<string, unknown> = {}
      b.select = (c: string) => { cols = c; return b }
      b.eq = () => b
      // v0.11.121 — the team lookup (/deals) ends with .order(); none here.
      b.order = async () => ({ data: [], error: null })
      b.maybeSingle = async () => {
        if (cols === 'agreement_partner_id') return { data: { agreement_partner_id: null }, error: null }
        if (cols.includes('agreement')) {
          return db.supported
            ? { data: { agreement: db.agreement, agreement_updated_at: db.updatedAt }, error: null }
            : { data: null, error: { code: '42703' } }
        }
        return { data: { title: 'הים', owner_id: db.owner }, error: null }
      }
      return b
    },
    auth: { getUser: async () => ({ data: { user: db.user } }) },
  }),
}))
vi.mock('@/lib/sb/client', () => ({
  createClient: () => ({
    from: (table: string) => ({
      update: (payload: unknown) => ({
        eq: (_c: string, id: string) => ({
          eq: async (_c2: string, owner: string) => { db.update(table, payload, id, owner); return { error: db.updateError } },
        }),
      }),
    }),
  }),
}))

import { DEFAULT_ANSWERS, EMPTY_DRAFT, TERMS_MAX, parseDraft, type ContractDraft } from '@/lib/contractBuilder'
import { AGREEMENT_REMOVE, agreementUpdate, getSongAgreement, readAgreement, sameDraft, serializeAgreement } from '@/lib/songAgreement'
import ContractsPage from '@/app/deals/page'
import { AgreementView } from '@/c/deals/AgreementView'
import { SongTabs } from '@/c/sng/page/SongTabs'
import { SongSidePanel } from '@/c/sng/page/SongSidePanel'

const SONG = '11111111-2222-3333-4444-555555555555'
const t = (k: string) => k
const draft = (over: Partial<ContractDraft> = {}): ContractDraft => ({ ...EMPTY_DRAFT, ...over })

beforeEach(() => {
  db.user = null; db.owner = 'owner-1'; db.supported = true; db.agreement = null; db.updatedAt = null
  db.update.mockReset(); db.updateError = null
  localStorage.clear()
})

describe('the stored agreement', () => {
  it('round-trips through the song, with a version number', () => {
    const d = draft({ answers: { ...DEFAULT_ANSWERS, ownership: 'mine' }, generalNote: 'רקע', terms: [{ id: 't1', title: 'קרדיט', details: '' }] })
    const stored = serializeAgreement(d)
    expect(stored.v).toBe(1)
    expect(readAgreement(JSON.parse(JSON.stringify(stored)))).toEqual(d)
  })

  it('nothing, junk or an array reads as no agreement / safe defaults', () => {
    expect(readAgreement(null)).toBeNull()
    expect(readAgreement('x')).toBeNull()
    expect(readAgreement([1])).toBeNull()
    expect(readAgreement({ answers: { ownership: 'hack' } })?.answers.ownership).toBe(DEFAULT_ANSWERS.ownership)
  })

  it('saving also sets the song\'s contract type from the answers', () => {
    const u = agreementUpdate(draft({ answers: { ...DEFAULT_ANSWERS, ownership: 'transfer' } }), new Date('2026-10-21T10:00:00Z'))
    expect(u.contract_type).toBe('D')
    expect(u.agreement_updated_at).toBe('2026-10-21T10:00:00.000Z')
    expect(AGREEMENT_REMOVE).toEqual({ agreement: null, agreement_updated_at: null })
  })

  it('sameDraft compares what is said, not object identity', () => {
    expect(sameDraft(draft(), draft())).toBe(true)
    expect(sameDraft(draft(), draft({ generalNote: 'x' }))).toBe(false)
    expect(sameDraft(null, null)).toBe(true)
    expect(sameDraft(draft(), null)).toBe(false)
  })

  it(`own terms are capped at ${TERMS_MAX} (fits m026's size check)`, () => {
    const terms = Array.from({ length: TERMS_MAX + 5 }, (_, i) => ({ id: `t${i}`, title: 'x', details: '' }))
    expect(parseDraft(JSON.stringify({ terms })).terms).toHaveLength(TERMS_MAX)
  })

  it('getSongAgreement: not supported before m026; the saved one after', async () => {
    const { createClient } = await import('@/lib/sb/server')
    const supabase = await createClient()
    db.supported = false
    expect(await getSongAgreement(supabase, SONG)).toEqual({ supported: false, agreement: null, updatedAt: null })
    db.supported = true; db.agreement = serializeAgreement(draft({ generalNote: 'רקע' })); db.updatedAt = '2026-10-21'
    const res = await getSongAgreement(supabase, SONG)
    expect(res.agreement?.generalNote).toBe('רקע')
    expect(res.updatedAt).toBe('2026-10-21')
  })
})

describe('/deals?song=… — saving on the song', () => {
  const open = async (params: Record<string, string>) => {
    render(await ContractsPage({ searchParams: Promise.resolve(params) }))
    await act(async () => {})
  }

  it('a guest or someone else: no save box', async () => {
    await open({ song: SONG })
    expect(screen.queryByRole('button', { name: 'builder.song_save' })).toBeNull()
    db.user = { id: 'someone-else' }
    await open({ song: SONG })
    expect(screen.queryByRole('button', { name: 'builder.song_save' })).toBeNull()
  })

  it('the owner before m026: no save box', async () => {
    db.user = { id: 'owner-1' }; db.supported = false
    await open({ song: SONG })
    expect(screen.queryByRole('button', { name: 'builder.song_save' })).toBeNull()
  })

  it('the owner saves the agreement on the song; then it reads as saved', async () => {
    db.user = { id: 'owner-1' }
    await open({ song: SONG, type: 'b' })
    expect(screen.getByText('builder.song_not_saved')).toBeTruthy()
    expect(screen.getByText('builder.intro_song')).toBeTruthy()
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'builder.song_save' })) })
    const [table, payload, id, owner] = db.update.mock.calls[0]
    expect([table, id, owner]).toEqual(['songs', SONG, 'owner-1'])
    expect(payload).toMatchObject({ contract_type: 'B', agreement: { v: 1 } })
    expect(screen.getByText('builder.song_saved').getAttribute('role')).toBe('status')
    expect((screen.getByRole('button', { name: 'builder.song_save' }) as HTMLButtonElement).disabled).toBe(true)
    expect(screen.getByRole('link', { name: 'builder.song_open' }).getAttribute('href')).toBe(`/songs/${SONG}?tab=agreement`)
  })

  it('opens on the saved agreement; a change shows as unsaved; a failed save says so', async () => {
    db.user = { id: 'owner-1' }
    db.agreement = serializeAgreement(draft({ generalNote: 'נשמר' })); db.updatedAt = '2026-10-21T10:00:00Z'
    await open({ song: SONG })
    const note = screen.getByLabelText('builder.general_note') as HTMLTextAreaElement
    expect(note.value).toBe('נשמר')
    expect(screen.getByText(/builder\.song_saved_at/)).toBeTruthy()
    fireEvent.change(note, { target: { value: 'שונה' } })
    expect(screen.getByText('builder.song_unsaved')).toBeTruthy()
    db.updateError = { message: 'x' }
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'builder.song_save' })) })
    expect(screen.getByRole('alert').textContent).toBe('builder.song_error')
  })

  it('the owner removes it (after confirming)', async () => {
    db.user = { id: 'owner-1' }
    db.agreement = serializeAgreement(draft()); db.updatedAt = '2026-10-21'
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    await open({ song: SONG })
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'builder.song_remove' })) })
    expect(db.update.mock.calls[0][1]).toEqual({ agreement: null, agreement_updated_at: null })
    expect(screen.getByText('builder.song_not_saved')).toBeTruthy()
  })
})

describe('on the song page', () => {
  const saved = draft({
    answers: { ...DEFAULT_ANSWERS, ownership: 'transfer' },
    generalNote: 'רקע להסכם',
    notes: { credit: 'שם מלא' },
    terms: [{ id: 't1', title: 'הופעה ראשונה', details: 'בתל אביב' }],
  })

  it('the agreement, read-only: type, note, clauses with notes, own terms, warnings, date', () => {
    render(<AgreementView draft={saved} updatedAt="2026-10-21T10:00:00Z" songId={SONG} isOwner={false} locale="he" t={t} />)
    expect(screen.getByRole('heading', { name: 'agreement.heading' })).toBeTruthy()
    expect(screen.getByText('רקע להסכם')).toBeTruthy()
    expect(screen.getByText('↳ שם מלא')).toBeTruthy()
    expect(screen.getByText('הופעה ראשונה')).toBeTruthy()
    expect(screen.getByText('builder.warn.transfer_irreversible')).toBeTruthy()
    expect(screen.getByText('agreement.saved_on')).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'agreement.edit' })).toBeNull()
    expect(screen.queryByRole('textbox')).toBeNull()
  })

  it('the owner gets "edit" back to the builder for this song', () => {
    render(<AgreementView draft={saved} updatedAt={null} songId={SONG} isOwner locale="he" t={t} />)
    expect(screen.getByRole('link', { name: 'agreement.edit' }).getAttribute('href')).toBe(`/deals?song=${SONG}#builder`)
  })

  it('?tab=agreement opens that tab; an unknown tab falls back to the first', () => {
    const tabs = [{ id: 'lyrics', label: 'L', content: <p>lyrics</p> }, { id: 'agreement', label: 'A', content: <p>agreement</p> }]
    const { rerender } = render(<SongTabs tabs={tabs} ariaLabel="tabs" initialTab="agreement" />)
    expect(screen.getByRole('tab', { name: 'A' }).getAttribute('aria-selected')).toBe('true')
    rerender(<SongTabs key="x" tabs={tabs} ariaLabel="tabs" initialTab="nope" />)
    expect(screen.getByRole('tab', { name: 'L' }).getAttribute('aria-selected')).toBe('true')
  })

  describe('side panel links', () => {
    const base = {
      creator: { id: 'o', username: 'dana', displayName: 'דנה', avatarUrl: null, bio: null },
      team: [], versionTitle: null, versionAbout: null, description: null, tags: [], contractLabel: 'x', contractType: 'A' as const,
      songId: SONG, readinessLabel: 'r', more: [], similar: [], isAuthenticated: true, locale: 'he' as const, t,
    }
    it('saved: visitors read it, the owner edits it', () => {
      const { rerender } = render(<SongSidePanel {...base} isOwner={false} agreementSupported hasAgreement />)
      expect(screen.getByRole('link', { name: 'songpage.view_agreement' }).getAttribute('href')).toBe(`/songs/${SONG}?tab=agreement`)
      rerender(<SongSidePanel {...base} isOwner agreementSupported hasAgreement />)
      expect(screen.getByRole('link', { name: 'songpage.edit_agreement' }).getAttribute('href')).toBe(`/deals?song=${SONG}#builder`)
    })
    it('not saved: "build" (and "save on the song" for the owner after m026)', () => {
      const { rerender } = render(<SongSidePanel {...base} isOwner={false} />)
      expect(screen.getByRole('link', { name: 'songpage.build_agreement' })).toBeTruthy()
      rerender(<SongSidePanel {...base} isOwner agreementSupported />)
      expect(screen.getByRole('link', { name: 'songpage.build_save_agreement' }).getAttribute('href')).toBe(`/deals?type=a&song=${SONG}#builder`)
    })
  })
})
