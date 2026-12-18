/**
 * src/test/cover-picker.test.tsx  (v0.11.133 — CV-2)
 *
 * The owner picks the generated cover (m031 / OT-18):
 *   - reading / writing the choice, and the "column missing" fallback that
 *     keeps every page working before m031;
 *   - the picker: nine styles, the automatic one marked, "another
 *     variation", "back to automatic", the uploaded-image note — and no
 *     colour control;
 *   - the edit form shows it only after m031 and saves the choice with the
 *     song (the edit page itself is owner-only; RLS lets only the owner
 *     update `songs`);
 *   - every place that shows a cover uses the owner's choice.
 * The upload form's part is in upload-song-form.render.test.tsx.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'

const mocks = vi.hoisted(() => ({
  updates: [] as { table: string; payload: Record<string, unknown> }[],
}))
vi.mock('@/lib/sb/client', () => ({
  createClient: () => ({
    from: (table: string) => ({
      update: (payload: Record<string, unknown>) => ({ eq: async () => { mocks.updates.push({ table, payload }); return { error: null } } }),
      delete: () => ({ eq: async () => ({ error: null }) }),
      insert: async () => ({ error: null }),
    }),
    rpc: async () => ({ error: null }),
  }),
}))
vi.mock('@/lib/monitoring', () => ({ captureMonitoredError: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }), useSearchParams: () => new URLSearchParams() }))
vi.mock('@/i18n/I18nProvider', () => ({ useTranslation: () => ({ t: (k: string) => k, locale: 'he' }) }))

import {
  AUTO_COVER, COVER_STYLE_KEYS, coverAutoStyle, coverChoiceSupported, coverChoiceUpdate, coverDataUri,
  isMissingCoverColumn, readCoverChoice, withCoverColumns, type CoverChoice,
} from '@/lib/covers'
import { CoverPicker } from '@/c/sng/CoverPicker'
import { EditSongForm } from '@/c/sng/EditSongForm'
import { SongCard } from '@/c/sng/SongCard'
import { ProfileCredits } from '@/c/pro/ProfileCredits'
import type { SongWithProfile } from '@/t/database'

const ID = '7f3a9c21-0b4e-4a6c-9d2f-1e8b3c5a7d90'
const MISSING = { code: '42703', message: 'column songs.cover_style does not exist' }

beforeEach(() => { mocks.updates = [] })

describe('the choice', () => {
  it('reads safely: missing / unknown / negative → automatic', () => {
    expect(readCoverChoice(null)).toEqual(AUTO_COVER)
    expect(readCoverChoice({})).toEqual(AUTO_COVER)
    expect(readCoverChoice({ cover_style: 'purple', cover_variant: 3 })).toEqual({ style: null, variant: 3 })
    expect(readCoverChoice({ cover_style: 'vu', cover_variant: -4 })).toEqual({ style: 'vu', variant: 0 })
    expect(readCoverChoice({ cover_style: 'vu', cover_variant: 2.7 })).toEqual({ style: 'vu', variant: 2 })
  })

  it('writes automatic as NULL / 0 (a variant without a style is dropped)', () => {
    expect(coverChoiceUpdate(AUTO_COVER)).toEqual({ cover_style: null, cover_variant: 0 })
    expect(coverChoiceUpdate({ style: null, variant: 5 })).toEqual({ cover_style: null, cover_variant: 0 })
    expect(coverChoiceUpdate({ style: 'piano', variant: 2 })).toEqual({ cover_style: 'piano', cover_variant: 2 })
  })

  it('recognises PostgREST\'s "no such column" for these columns only', () => {
    expect(isMissingCoverColumn(MISSING)).toBe(true)
    expect(isMissingCoverColumn({ code: '42703', message: 'column songs_1.cover_variant does not exist' })).toBe(true)
    expect(isMissingCoverColumn({ code: '42703', message: 'column songs.other does not exist' })).toBe(false)
    expect(isMissingCoverColumn({ code: '42501', message: 'permission denied' })).toBe(false)
    expect(isMissingCoverColumn(null)).toBe(false)
  })

  it('withCoverColumns: asks with the columns, retries without them only before m031', async () => {
    const asked: string[] = []
    const ok = await withCoverColumns(async (extra) => { asked.push(extra); return { data: 1, error: null } })
    expect(asked).toEqual([', cover_style, cover_variant'])
    expect(ok.data).toBe(1)

    asked.length = 0
    const old = await withCoverColumns(async (extra) => { asked.push(extra); return extra ? { data: null, error: MISSING } : { data: 2, error: null } })
    expect(asked).toEqual([', cover_style, cover_variant', ''])
    expect(old.data).toBe(2)

    asked.length = 0
    const other = await withCoverColumns(async (extra) => { asked.push(extra); return { data: null, error: { code: '42501', message: 'nope' } } })
    expect(asked).toHaveLength(1)
    expect(other.error).toEqual({ code: '42501', message: 'nope' })
  })

  it('coverChoiceSupported probes the columns', async () => {
    const client = (error: unknown) => ({ from: () => ({ select: () => ({ limit: async () => ({ error }) }) }) })
    expect(await coverChoiceSupported(client(null))).toBe(true)
    expect(await coverChoiceSupported(client(MISSING))).toBe(false)
    expect(await coverChoiceSupported({ from: () => { throw new Error('x') } })).toBe(false)
  })
})

describe('<CoverPicker>', () => {
  function Harness({ start = AUTO_COVER, hasImage = false, onChange = vi.fn() }: { start?: CoverChoice; hasImage?: boolean; onChange?: (c: CoverChoice) => void }) {
    return <CoverPicker songId={ID} genre="רוק" value={start} onChange={onChange} hasImage={hasImage} />
  }
  const radios = () => screen.getAllByRole('radio')

  it('nine styles, the automatic one checked and tagged; no colour control', () => {
    const { container } = render(<Harness />)
    expect(radios()).toHaveLength(COVER_STYLE_KEYS.length)
    const auto = coverAutoStyle(ID)
    const checked = radios().filter((r) => r.getAttribute('aria-checked') === 'true')
    expect(checked).toHaveLength(1)
    expect(checked[0].textContent).toContain(`cover.style.${auto}`)
    expect(checked[0].textContent).toContain('cover.auto_tag')
    expect(screen.getByText('cover.status_auto')).toBeTruthy()
    expect(container.querySelector('input[type="color"], select')).toBeNull()
    expect((screen.getByRole('button', { name: 'cover.reset' }) as HTMLButtonElement).disabled).toBe(true)
    // the preview is the song's own automatic cover
    expect(container.querySelector('img[data-song-cover]')?.getAttribute('src')).toBe(coverDataUri({ id: ID, genre: 'רוק', style: null, variant: 0 }))
  })

  it('picking a style, another variation, back to automatic', () => {
    const onChange = vi.fn()
    const auto = coverAutoStyle(ID)
    const other = COVER_STYLE_KEYS.find((s) => s !== auto)!
    const { rerender } = render(<Harness onChange={onChange} />)
    fireEvent.click(screen.getByRole('radio', { name: new RegExp(`cover\\.style\\.${other}`) }))
    expect(onChange).toHaveBeenLastCalledWith({ style: other, variant: 0 })

    // from automatic, "another variation" first fixes the automatic style
    fireEvent.click(screen.getByRole('button', { name: 'cover.shuffle_aria' }))
    expect(onChange).toHaveBeenLastCalledWith({ style: auto, variant: 1 })

    rerender(<Harness onChange={onChange} start={{ style: other, variant: 2 }} />)
    expect(screen.getByText('cover.status_variant')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'cover.shuffle_aria' }))
    expect(onChange).toHaveBeenLastCalledWith({ style: other, variant: 3 })
    fireEvent.click(screen.getByRole('button', { name: 'cover.reset' }))
    expect(onChange).toHaveBeenLastCalledWith(AUTO_COVER)
  })

  it('an uploaded image wins — the picker says so', () => {
    render(<Harness hasImage />)
    expect(screen.getByText('cover.uploaded_note')).toBeTruthy()
  })
})

describe('<EditSongForm> (the owner\'s page)', () => {
  const SONG = { id: ID, title: 'שיר', genre: 'רוק', song_type: 'complete_song', readiness: 'draft', contract_type: 'A', is_public: true } as const

  it('before m031: no picker, nothing about covers saved', async () => {
    render(<EditSongForm song={SONG as never} tags={[]} />)
    expect(screen.queryByText('cover.picker_title')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'edit.submit_btn' }))
    await waitFor(() => expect(mocks.updates).toHaveLength(1))
    expect(mocks.updates[0].payload).not.toHaveProperty('cover_style')
    expect(mocks.updates[0].payload).not.toHaveProperty('cover_variant')
  })

  it('after m031: the choice is saved with the song', async () => {
    render(<EditSongForm song={SONG as never} tags={[]} cover={{ choice: { style: 'staff', variant: 0 }, hasImage: false }} />)
    expect(screen.getByText('cover.picker_title')).toBeTruthy()
    fireEvent.click(screen.getByRole('radio', { name: /cover\.style\.ripples/ }))
    fireEvent.click(screen.getByRole('button', { name: 'cover.shuffle_aria' }))
    fireEvent.click(screen.getByRole('button', { name: 'edit.submit_btn' }))
    await waitFor(() => expect(mocks.updates).toHaveLength(1))
    expect(mocks.updates[0].payload).toMatchObject({ cover_style: 'ripples', cover_variant: 1 })
  })
})

describe('<EditSongForm> cover description (v0.11.149, A11Y-1 / m037)', () => {
  const SONG = { id: ID, title: 'שיר', genre: 'רוק', song_type: 'complete_song', readiness: 'draft', contract_type: 'A', is_public: true } as const

  it('before m037 or without an uploaded cover (no coverAlt): no field, the update never names cover_alt', async () => {
    render(<EditSongForm song={SONG as never} tags={[]} />)
    expect(screen.queryByLabelText('image_alt.label_song_cover')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'edit.submit_btn' }))
    await waitFor(() => expect(mocks.updates).toHaveLength(1))
    expect(mocks.updates[0].payload).not.toHaveProperty('cover_alt')
  })

  it('after m037, with an uploaded cover: a field named for the song cover; saved cleaned, empty → null', async () => {
    const { unmount } = render(<EditSongForm song={SONG as never} tags={[]} coverAlt="" />)
    fireEvent.change(screen.getByLabelText('image_alt.label_song_cover'), { target: { value: '  להקה   על במה ' } })
    fireEvent.click(screen.getByRole('button', { name: 'edit.submit_btn' }))
    await waitFor(() => expect(mocks.updates).toHaveLength(1))
    expect(mocks.updates[0].payload).toMatchObject({ cover_alt: 'להקה על במה' })
    unmount()
    mocks.updates = []
    render(<EditSongForm song={SONG as never} tags={[]} coverAlt="ישן" />)
    fireEvent.change(screen.getByLabelText('image_alt.label_song_cover'), { target: { value: '   ' } })
    fireEvent.click(screen.getByRole('button', { name: 'edit.submit_btn' }))
    await waitFor(() => expect(mocks.updates).toHaveLength(1))
    expect(mocks.updates[0].payload).toMatchObject({ cover_alt: null })
  })
})

describe('every cover follows the owner\'s choice', () => {
  it('song card and profile credits', () => {
    const song = {
      id: ID, owner_id: 'o', title: 'שיר', description: null, song_type: 'complete_song', readiness: 'demo', genre: 'פופ',
      duration_seconds: null, lyrics: null, lyrics_lang: null, contract_type: 'A', youtube_url: null, spotify_url: null,
      suno_url: null, suno_embed_url: null, cover_url: null, cover_style: 'piano', cover_variant: 4, is_public: true, play_count: 0,
      average_rating: null, rating_count: 0, created_at: '2026-11-21', updated_at: '2026-11-21',
      profiles: { id: 'o', username: 'dana', display_name: 'דנה', avatar_url: null }, song_tags: [], song_files: [],
    } as unknown as SongWithProfile
    const a = render(<SongCard song={song} />)
    expect(a.container.querySelector('img[data-song-cover]')?.getAttribute('src')).toBe(coverDataUri({ id: ID, genre: 'פופ', style: 'piano', variant: 4 }))
    a.unmount()

    const credit = { songId: ID, title: 'שיר', coverUrl: null, genre: 'פופ', coverStyle: 'vu', coverVariant: 1, ownerName: 'דנה', ownerUsername: 'dana', roles: [], createdAt: '2026-11-01' }
    const b = render(<ProfileCredits credits={[credit]} locale="he" t={(k) => k} />)
    expect(b.container.querySelector('img[data-song-cover]')?.getAttribute('src')).toBe(coverDataUri({ id: ID, genre: 'פופ', style: 'vu', variant: 1 }))
  })
})
