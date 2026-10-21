/**
 * src/test/open-call.test.tsx  (v0.11.118 — #7, m025 / OT-12)
 *
 * An open call on a song: the pure rules, reading it safely before and
 * after the migration, the owner's editor and the visitor's view on the
 * song page, the /songs filter, the card line and "open calls for you".
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'

const mocks = vi.hoisted(() => ({
  update: vi.fn(),
  error: null as unknown,
  push: vi.fn(),
  refresh: vi.fn(),
  params: new URLSearchParams(),
}))
vi.mock('@/lib/sb/client', () => ({
  createClient: () => ({
    from: (table: string) => ({
      update: (payload: unknown) => ({
        eq: (_c: string, id: string) => ({
          eq: async (_c2: string, owner: string) => { mocks.update(table, payload, id, owner); return { error: mocks.error } },
        }),
      }),
    }),
  }),
}))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mocks.push, refresh: mocks.refresh }),
  useSearchParams: () => mocks.params,
}))
vi.mock('@/i18n/I18nProvider', () => ({ useTranslation: () => ({ t: (k: string) => k, locale: 'he' }) }))

import {
  OPEN_CALL_MAX_ROLES, OPEN_CALL_NOTE_MAX, OPEN_CALL_ROLES,
  getOpenCallsFor, getSongOpenCall, matchedRoles, openCallSupported, openCallUpdate, pgArray, readOpenCall, toggleRole,
} from '@/lib/openCall'
import { EXPERTISE_TAGS } from '@/lib/constants'
import { SongOpenCall } from '@/c/sng/page/SongOpenCall'
import { SongFilters } from '@/c/sng/SongFilters'
import { DashOpenCalls } from '@/c/dash/DashOpenCalls'
import { SongCard } from '@/c/sng/SongCard'
import type { SongWithProfile } from '@/t/database'

function fake(result: { data: unknown; error: unknown }) {
  const calls: Array<[string, ...unknown[]]> = []
  const b: Record<string, unknown> = {}
  for (const m of ['select', 'eq', 'neq', 'overlaps', 'order', 'limit', 'maybeSingle']) {
    b[m] = (...args: unknown[]) => { calls.push([m, ...args]); return b }
  }
  b.then = (resolve: (v: unknown) => void) => resolve(result)
  return { client: { from: () => b } as never, calls }
}

describe('the rules', () => {
  it('offers only roles from the expertise list (so they match profiles and /net)', () => {
    expect(OPEN_CALL_ROLES.length).toBeGreaterThan(10)
    for (const r of OPEN_CALL_ROLES) expect(EXPERTISE_TAGS).toContain(r)
  })

  it('readOpenCall: nothing before m025 or without roles; trims, caps at 3', () => {
    expect(readOpenCall(null)).toBeNull()
    expect(readOpenCall({})).toBeNull()
    expect(readOpenCall({ open_call_roles: [] })).toBeNull()
    expect(readOpenCall({ open_call_roles: ['גיטריסט/ית', ' ', 'מתופף/ת', 'בסיסט/ית', 'כנר/ית'], open_call_note: '  ', open_call_at: '2026-10-21' }))
      .toEqual({ roles: ['גיטריסט/ית', 'מתופף/ת', 'בסיסט/ית'], note: null, since: '2026-10-21' })
  })

  it(`toggleRole: picks, unpicks, ignores a ${OPEN_CALL_MAX_ROLES + 1}th`, () => {
    let r: string[] = []
    r = toggleRole(r, 'a'); r = toggleRole(r, 'b'); r = toggleRole(r, 'c')
    expect(toggleRole(r, 'd')).toEqual(['a', 'b', 'c'])
    expect(toggleRole(r, 'b')).toEqual(['a', 'c'])
  })

  it('openCallUpdate: publishes with a trimmed note and the time; no roles removes it all', () => {
    const now = new Date('2026-10-21T08:00:00Z')
    expect(openCallUpdate(['גיטריסט/ית'], '  ערב  ', now))
      .toEqual({ open_call_roles: ['גיטריסט/ית'], open_call_note: 'ערב', open_call_at: '2026-10-21T08:00:00.000Z' })
    expect(openCallUpdate(['גיטריסט/ית'], '   ', now).open_call_note).toBeNull()
    expect(openCallUpdate(['x'], 'א'.repeat(OPEN_CALL_NOTE_MAX + 5), now).open_call_note).toHaveLength(OPEN_CALL_NOTE_MAX)
    expect(openCallUpdate([], 'note', now)).toEqual({ open_call_roles: null, open_call_note: null, open_call_at: null })
  })

  it('matchedRoles: the call\'s roles I do, in the call\'s order', () => {
    expect(matchedRoles({ roles: ['מתופף/ת', 'גיטריסט/ית'], note: null, since: null }, ['גיטריסט/ית', 'מתופף/ת', 'DJ']))
      .toEqual(['מתופף/ת', 'גיטריסט/ית'])
  })

  it('pgArray quotes every role (spaces, "/" and an apostrophe)', () => {
    expect(pgArray(['מפיק/ה מוזיקלי/ת', "ווקאל קואצ'", 'a"b'])).toBe('{"מפיק/ה מוזיקלי/ת","ווקאל קואצ\'","a\\"b"}')
  })
})

describe('reading it, before and after m025', () => {
  it('before m025 (the column is missing): not supported', async () => {
    const { client } = fake({ data: null, error: { code: '42703' } })
    expect(await openCallSupported(client)).toBe(false)
    expect(await getSongOpenCall(client, 's1')).toEqual({ supported: false, call: null })
    expect(await getOpenCallsFor(client, 'me', ['גיטריסט/ית'])).toBeNull()
  })

  it('after m025: the song\'s call', async () => {
    const { client } = fake({ data: { open_call_roles: ['כנר/ית'], open_call_note: 'מיתרים', open_call_at: null }, error: null })
    expect(await getSongOpenCall(client, 's1')).toEqual({ supported: true, call: { roles: ['כנר/ית'], note: 'מיתרים', since: null } })
  })

  it('open calls for me: other people\'s public songs overlapping my roles, newest first', async () => {
    const { client, calls } = fake({
      data: [
        { id: 's1', title: 'שיר', cover_url: null, open_call_roles: ['מתופף/ת', 'גיטריסט/ית'], open_call_note: null, open_call_at: '2026-10-21', profiles: { username: 'dana', display_name: 'דנה' } },
        { id: 's2', title: 'ריק', cover_url: null, open_call_roles: null, profiles: null },
      ],
      error: null,
    })
    const res = await getOpenCallsFor(client, 'me', ['גיטריסט/ית'])
    expect(res).toEqual([{ id: 's1', title: 'שיר', coverUrl: null, ownerName: 'דנה', ownerUsername: 'dana', call: { roles: ['מתופף/ת', 'גיטריסט/ית'], note: null, since: '2026-10-21' }, matched: ['גיטריסט/ית'] }])
    expect(calls).toContainEqual(['eq', 'is_public', true])
    expect(calls).toContainEqual(['neq', 'owner_id', 'me'])
    expect(calls).toContainEqual(['overlaps', 'open_call_roles', '{"גיטריסט/ית"}'])
    expect(calls).toContainEqual(['order', 'open_call_at', { ascending: false }])
  })

  it('no roles of my own: nothing to match (but the feature is there)', async () => {
    const { client, calls } = fake({ data: [], error: null })
    expect(await getOpenCallsFor(client, 'me', [])).toEqual([])
    expect(calls.some(([m]) => m === 'overlaps')).toBe(false)
  })
})

describe('<SongOpenCall> on the song page', () => {
  beforeEach(() => { mocks.update.mockReset(); mocks.refresh.mockReset(); mocks.error = null })
  const call = { roles: ['גיטריסט/ית', 'מתופף/ת'], note: 'רוק, הקלטה בבית', since: null }

  it('a visitor with no call sees nothing', () => {
    const { container } = render(<SongOpenCall songId="s1" ownerId="o" call={null} isOwner={false} isAuthenticated />)
    expect(container.innerHTML).toBe('')
  })

  it('a visitor sees the roles, the note and a message button (sign in first for guests)', () => {
    const { rerender } = render(<SongOpenCall songId="s1" ownerId="o" call={call} isOwner={false} isAuthenticated />)
    expect(screen.getByRole('heading', { name: 'open_call.heading' })).toBeTruthy()
    expect(screen.getByText('גיטריסט/ית')).toBeTruthy()
    expect(screen.getByText('רוק, הקלטה בבית')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'open_call.cta' }).getAttribute('href')).toBe('/inbox?to=o')
    rerender(<SongOpenCall songId="s1" ownerId="o" call={call} isOwner={false} isAuthenticated={false} />)
    expect(screen.getByRole('link', { name: 'profile.contact_signin' }).getAttribute('href')).toBe('/?auth=login&reason=contact&to=o')
  })

  it('the owner posts a call: up to 3 roles, a note, saved on the song', async () => {
    render(<SongOpenCall songId="s1" ownerId="o" call={null} isOwner isAuthenticated />)
    fireEvent.click(screen.getByRole('button', { name: 'open_call.publish' }))
    const submit = screen.getByRole('button', { name: 'open_call.save' }) as HTMLButtonElement
    expect(submit.disabled).toBe(true)
    for (const r of ['זמר/זמרת', 'גיטריסט/ית', 'מתופף/ת']) fireEvent.click(screen.getByRole('button', { name: r }))
    expect(screen.getByRole('button', { name: 'זמר/זמרת' }).getAttribute('aria-pressed')).toBe('true')
    expect((screen.getByRole('button', { name: 'בסיסט/ית' }) as HTMLButtonElement).disabled).toBe(true)
    fireEvent.change(screen.getByLabelText('open_call.note_label'), { target: { value: ' בלדה ' } })
    await act(async () => { fireEvent.click(submit) })
    const [table, payload, id, owner] = mocks.update.mock.calls[0]
    expect([table, id, owner]).toEqual(['songs', 's1', 'o'])
    expect(payload).toMatchObject({ open_call_roles: ['זמר/זמרת', 'גיטריסט/ית', 'מתופף/ת'], open_call_note: 'בלדה' })
    expect(screen.getByRole('status').textContent).toBe('open_call.saved')
    expect(mocks.refresh).toHaveBeenCalled()
    // Now shown, with links to partner search for each role.
    expect(screen.getByRole('link', { name: 'גיטריסט/ית' }).getAttribute('href')).toBe(`/net?expertise=${encodeURIComponent('גיטריסט/ית')}`)
  })

  it('the owner removes the call', async () => {
    render(<SongOpenCall songId="s1" ownerId="o" call={call} isOwner isAuthenticated />)
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'open_call.remove' })) })
    expect(mocks.update.mock.calls[0][1]).toEqual({ open_call_roles: null, open_call_note: null, open_call_at: null })
    expect(screen.getByRole('status').textContent).toBe('open_call.removed')
    expect(screen.getByRole('button', { name: 'open_call.publish' })).toBeTruthy()
  })

  it('a failed save says so and keeps the editor', async () => {
    mocks.error = { message: 'x' }
    render(<SongOpenCall songId="s1" ownerId="o" call={call} isOwner isAuthenticated />)
    fireEvent.click(screen.getByRole('button', { name: 'open_call.edit' }))
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'open_call.save' })) })
    expect(screen.getByRole('alert').textContent).toBe('open_call.error')
    expect(screen.getByRole('button', { name: 'open_call.save' })).toBeTruthy()
  })
})

describe('/songs filter and "open calls for you"', () => {
  beforeEach(() => { mocks.push.mockReset(); mocks.params = new URLSearchParams() })

  it('the filter is offered only after m025, and toggles ?call=1', () => {
    const { rerender } = render(<SongFilters />)
    expect(screen.queryByRole('button', { name: 'songs.filter_open_call' })).toBeNull()
    mocks.params = new URLSearchParams('genre=רוק')
    rerender(<SongFilters openCallSupported />)
    fireEvent.click(screen.getByRole('button', { name: 'songs.filter_open_call' }))
    expect(mocks.push).toHaveBeenCalledWith(`/songs?genre=${encodeURIComponent('רוק')}&call=1`, { scroll: false })
  })

  it('DashOpenCalls: nothing when empty; otherwise the song, its owner and my matching roles first', () => {
    const t = (k: string) => k
    const { container, rerender } = render(<DashOpenCalls calls={[]} locale="he" t={t} />)
    expect(container.innerHTML).toBe('')
    rerender(<DashOpenCalls calls={[{ id: 's1', title: 'שיר', coverUrl: null, ownerName: 'דנה', ownerUsername: 'dana', call: { roles: ['מתופף/ת', 'גיטריסט/ית'], note: null, since: null }, matched: ['גיטריסט/ית'] }]} locale="he" t={t} />)
    expect(screen.getByRole('link', { name: 'שיר' }).getAttribute('href')).toBe('/songs/s1')
    expect(screen.getByText('גיטריסט/ית').className).toContain('font-semibold')
    expect(screen.getByText('מתופף/ת').className).not.toContain('font-semibold')
  })

  it('the song card says who the song is looking for (and nothing before m025)', () => {
    const song = {
      id: 's1', owner_id: 'o', title: 'שיר', description: null, song_type: 'complete_song', readiness: 'demo', genre: null,
      duration_seconds: null, lyrics: null, lyrics_lang: null, contract_type: 'A', youtube_url: null, spotify_url: null,
      suno_url: null, suno_embed_url: null, cover_url: null, is_public: true, play_count: 0, average_rating: null, rating_count: 0,
      created_at: '2026-10-21', updated_at: '2026-10-21', profiles: { id: 'o', username: 'dana', display_name: 'דנה', avatar_url: null },
      song_tags: [], song_files: [],
    } as unknown as SongWithProfile
    const { rerender } = render(<SongCard song={song} />)
    expect(screen.queryByText(/open_call\.card_looking/)).toBeNull()
    rerender(<SongCard song={{ ...song, open_call_roles: ['גיטריסט/ית'] }} />)
    expect(screen.getByText('open_call.card_looking')).toBeTruthy()
  })
})
