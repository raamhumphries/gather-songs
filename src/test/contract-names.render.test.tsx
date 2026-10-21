/**
 * src/test/contract-names.render.test.tsx  (v0.11.110 — K-0, §0.11.110-A)
 *
 * Contract types get names that say what happens to the song, with no
 * letters, and the same name everywhere. Before, the song cards / upload
 * form and the /deals guide gave the same letter two meanings.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, within } from '@testing-library/react'

const mocks = vi.hoisted(() => ({ locale: 'he' as 'he' | 'en' }))

vi.mock('@/i18n/I18nProvider', () => ({
  useTranslation: () => ({ t: (k: string) => k, locale: mocks.locale }),
}))
vi.mock('@/i18n/serverT', () => ({
  getServerT: async () => ({ t: (k: string) => k, locale: mocks.locale }),
}))
vi.mock('next/image', () => ({ default: () => null }))
// v0.11.115 — /deals reads a song's title for "build an agreement for this song".
const db = vi.hoisted(() => ({ title: 'הים' as string | null, asked: [] as string[] }))
vi.mock('@/lib/sb/server', () => ({
  createClient: async () => ({
    from: () => {
      const b: Record<string, unknown> = {}
      b.select = () => b
      b.eq = (_c: string, v: string) => { db.asked.push(v); return b }
      b.maybeSingle = async () => ({ data: db.title ? { title: db.title, owner_id: 'someone' } : null })
      return b
    },
    // v0.11.120 — /deals checks whether the visitor owns the song (a guest here).
    auth: { getUser: async () => ({ data: { user: null } }) },
  }),
}))

import {
  CONTRACT_LABELS, CONTRACT_LABELS_EN, CONTRACT_SHORT_LABELS, CONTRACT_SHORT_LABELS_EN,
  CONTRACT_DESCRIPTIONS, CONTRACT_DESCRIPTIONS_EN,
} from '@/lib/constants'
import { ContractHint } from '@/c/sng/ContractHint'
import { ContractNamesNotice, CONTRACT_NOTICE_KEY } from '@/c/sng/ContractNamesNotice'
import { KeepListening } from '@/c/sng/page/KeepListening'
import { SongSidePanel } from '@/c/sng/page/SongSidePanel'
import ContractsPage from '@/app/deals/page'

const TYPES = ['A', 'B', 'C', 'D', 'E'] as const

beforeEach(() => {
  mocks.locale = 'he'
  localStorage.clear()
})

describe('the names', () => {
  it('five different names in each language, no letters, a sentence for each', () => {
    for (const map of [CONTRACT_LABELS, CONTRACT_LABELS_EN, CONTRACT_SHORT_LABELS, CONTRACT_SHORT_LABELS_EN]) {
      const names = TYPES.map((k) => map[k])
      expect(new Set(names).size).toBe(5)
      for (const n of names) expect(n).not.toMatch(/\b[A-E]\b|חוזה|Contract/)
    }
    expect(CONTRACT_LABELS.A).toBe('שותפות שווה')
    expect(CONTRACT_LABELS.D).toBe('העברת זכויות')
    for (const k of TYPES) {
      expect(CONTRACT_DESCRIPTIONS[k].length).toBeGreaterThan(10)
      expect(CONTRACT_DESCRIPTIONS_EN[k].length).toBeGreaterThan(10)
    }
  })
})

describe('/deals uses the same names', () => {
  it('one card per type, named like the song cards, with an anchor and no letter badge', async () => {
    const { container } = render(await ContractsPage())
    const headings = Array.from(container.querySelectorAll('section[id^="contract-"] h2')).map((h) => h.textContent)
    expect(headings).toEqual(TYPES.map((k) => CONTRACT_LABELS[k]))
    for (const k of TYPES) {
      const card = container.querySelector(`#contract-${k.toLowerCase()}`) as HTMLElement
      expect(card).toBeTruthy()
      expect(within(card).getByText(CONTRACT_DESCRIPTIONS[k])).toBeTruthy()
    }
    expect(container.textContent).not.toMatch(/deals\.badge_prefix|deals\.[a-e]_label/)
  })

  it('English', async () => {
    mocks.locale = 'en'
    const { container } = render(await ContractsPage())
    expect(container.querySelector('#contract-c h2')?.textContent).toBe('Usage license')
  })
})

describe('the forms explain the chosen type', () => {
  it('the sentence and a link to its card', () => {
    render(<ContractHint id="h" value="C" />)
    expect(screen.getByText(new RegExp(CONTRACT_DESCRIPTIONS.C.slice(0, 10)))).toBeTruthy()
    expect(screen.getByRole('link', { name: 'songpage.collab_what_contract' }).getAttribute('href')).toBe('/deals#contract-c')
  })
})

describe('song page links', () => {
  const t = (k: string) => k
  const base = {
    creator: { id: 'o', username: 'noa', displayName: 'נועה', avatarUrl: null, bio: null },
    team: [], versionTitle: null, versionAbout: null, description: null, tags: [],
    contractLabel: CONTRACT_LABELS.B, readinessLabel: 'דמו', more: [], similar: [],
    isOwner: false, isAuthenticated: true, locale: 'en' as const, t,
  }

  it('"what does it mean?" opens the type\'s card', () => {
    render(<SongSidePanel {...base} contractType="B" />)
    expect(screen.getByRole('link', { name: 'songpage.collab_what_contract' }).getAttribute('href')).toBe('/en/deals#contract-b')
  })

  it('"build an agreement for this song" opens the builder on its type', () => {
    render(<SongSidePanel {...base} contractType="C" songId="11111111-2222-3333-4444-555555555555" />)
    expect(screen.getByRole('link', { name: 'songpage.build_agreement' }).getAttribute('href'))
      .toBe('/en/deals?type=c&song=11111111-2222-3333-4444-555555555555#builder')
  })

  it('"similar" listening keeps the genre', () => {
    const song = { id: 's', title: 'x', coverUrl: null, byline: null }
    render(<KeepListening more={[]} similar={[song]} creatorName="נועה" creatorUsername="noa" genre="רוק" />)
    expect(screen.getByRole('link', { name: 'songs.listening_mode' }).getAttribute('href')).toBe(`/songs?genre=${encodeURIComponent('רוק')}&listen=1`)
  })
})

describe('the one-time notice for song owners', () => {
  const before = Date.UTC(2026, 9, 21)

  it('shows once; closing it remembers', () => {
    const { unmount } = render(<ContractNamesNotice now={before} />)
    expect(screen.getByRole('note').textContent).toContain('dash.contract_names_notice')
    expect(screen.getByRole('link', { name: 'dash.contract_names_mine' }).getAttribute('href')).toBe('/mine')
    fireEvent.click(screen.getByRole('button', { name: 'common.close' }))
    expect(screen.queryByRole('note')).toBeNull()
    expect(localStorage.getItem(CONTRACT_NOTICE_KEY)).toBe('1')
    unmount()
    render(<ContractNamesNotice now={before} />)
    expect(screen.queryByRole('note')).toBeNull()
  })

  it('not after the end of 2026', () => {
    render(<ContractNamesNotice now={Date.UTC(2027, 0, 2)} />)
    expect(screen.queryByRole('note')).toBeNull()
  })
})

describe('/deals?type=…&song=… (v0.11.115)', () => {
  it('passes the type and the song title (from the database) to the builder', async () => {
    db.asked = []
    const id = '11111111-2222-3333-4444-555555555555'
    render(await ContractsPage({ searchParams: Promise.resolve({ type: 'c', song: id }) }))
    expect(db.asked).toEqual([id])
    expect(screen.getByRole('heading', { level: 2, name: 'builder.title' })).toBeTruthy()
    // The builder starts on "usage license" with the song in the note.
    expect((screen.getByLabelText('builder.general_note') as HTMLTextAreaElement).value).toBe('builder.for_song')
  })

  it('a bad song id is not looked up; a bad type means no preset', async () => {
    db.asked = []
    render(await ContractsPage({ searchParams: Promise.resolve({ type: 'z', song: 'drop table' }) }))
    expect(db.asked).toEqual([])
    expect((screen.getByLabelText('builder.general_note') as HTMLTextAreaElement).value).toBe('')
  })
})
