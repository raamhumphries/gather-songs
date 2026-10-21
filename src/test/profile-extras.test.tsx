/**
 * src/test/profile-extras.test.tsx  (v0.11.116, m024 / OT-11)
 *
 * The two new profile fields: reading them safely before and after the
 * migration, the completeness meter, and the dashboard "about me" box.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'

const mocks = vi.hoisted(() => ({ update: vi.fn(), error: null as unknown }))
vi.mock('@/lib/sb/client', () => ({
  createClient: () => ({
    from: () => ({ update: (payload: unknown) => ({ eq: async (_c: string, id: string) => { mocks.update(payload, id); return { error: mocks.error } } }) }),
  }),
}))
vi.mock('@/i18n/I18nProvider', () => ({ useTranslation: () => ({ t: (k: string) => k, locale: 'he' }) }))

import { getProfileExtras, getOpenToCollabIds, TAGLINE_MAX } from '@/lib/profileExtras'
import { profileCompleteness } from '@/lib/profile'
import { TaglinePrompt } from '@/c/dash/TaglinePrompt'

function fake(result: { data: unknown; error: unknown }) {
  const calls: string[] = []
  const b: Record<string, unknown> = {}
  b.select = (c: string) => { calls.push(`select ${c}`); return b }
  b.in = () => { calls.push('in'); return b }
  b.eq = () => { calls.push('eq'); return b }
  b.limit = () => { calls.push('limit'); return b }
  b.then = (resolve: (v: unknown) => void) => resolve(result)
  return { client: { from: () => b } as never, calls }
}

describe('getProfileExtras / getOpenToCollabIds', () => {
  it('before m024 (the query errors): not supported, nothing read', async () => {
    const { client } = fake({ data: null, error: { code: '42703' } })
    expect(await getProfileExtras(client, ['a'])).toEqual({ supported: false, byId: new Map() })
    expect(await getOpenToCollabIds(client)).toBeNull()
  })

  it('after m024: trimmed line, open flag, ids', async () => {
    const { client } = fake({ data: [{ id: 'a', tagline: '  שורה  ', open_to_collab: true }, { id: 'b', tagline: ' ', open_to_collab: null }], error: null })
    const ex = await getProfileExtras(client, ['a', 'b'])
    expect(ex.supported).toBe(true)
    expect(ex.byId.get('a')).toEqual({ tagline: 'שורה', openToCollab: true })
    expect(ex.byId.get('b')).toEqual({ tagline: null, openToCollab: false })
    expect(await getOpenToCollabIds(client)).toEqual(['a', 'b'])
  })

  it('no ids: only checks the columns exist', async () => {
    const { client, calls } = fake({ data: [], error: null })
    expect((await getProfileExtras(client, [])).supported).toBe(true)
    expect(calls).toContain('limit')
    expect(calls).not.toContain('in')
  })
})

describe('completeness counts the line only once supported', () => {
  const base = { avatar_url: 'x', cover_url: null, bio: 'x'.repeat(50), city: 'חיפה', expertiseCount: 1, linkCount: 1, coverSupported: false }
  it('not supported → unchanged', () => {
    expect(profileCompleteness(base)).toEqual({ percent: 100, missing: [] })
  })
  it('supported and empty → missing, before the long About', () => {
    expect(profileCompleteness({ ...base, bio: '', taglineSupported: true, tagline: null }).missing).toEqual(['tagline', 'bio'])
  })
  it('supported and written → done', () => {
    expect(profileCompleteness({ ...base, taglineSupported: true, tagline: 'שורה' }).percent).toBe(100)
  })
})

describe('<TaglinePrompt> on the dashboard', () => {
  beforeEach(() => { mocks.update.mockReset(); mocks.error = null })

  it('saves the trimmed line to my profile, then confirms', async () => {
    render(<TaglinePrompt userId="me" username="noa" />)
    const save = screen.getByRole('button', { name: 'dash.tagline_save' }) as HTMLButtonElement
    expect(save.disabled).toBe(true)
    fireEvent.change(screen.getByLabelText(/dash\.tagline_title/), { target: { value: '  זמרת מחיפה ' } })
    await act(async () => { fireEvent.click(save) })
    expect(mocks.update).toHaveBeenCalledWith({ tagline: 'זמרת מחיפה' }, 'me')
    expect(screen.getByRole('status').textContent).toContain('dash.tagline_saved')
    expect(screen.getByRole('link', { name: 'dash.tagline_see_profile' }).getAttribute('href')).toBe('/pro/noa')
  })

  it('a failed save says so and keeps the box', async () => {
    mocks.error = { message: 'x' }
    render(<TaglinePrompt userId="me" username="noa" />)
    fireEvent.change(screen.getByLabelText(/dash\.tagline_title/), { target: { value: 'שורה' } })
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'dash.tagline_save' })) })
    expect(screen.getByRole('alert').textContent).toBe('dash.tagline_error')
  })

  it(`caps the line at ${TAGLINE_MAX} characters`, () => {
    render(<TaglinePrompt userId="me" username="noa" />)
    const input = screen.getByLabelText(/dash\.tagline_title/) as HTMLInputElement
    fireEvent.change(input, { target: { value: 'א'.repeat(TAGLINE_MAX + 20) } })
    expect(input.value).toHaveLength(TAGLINE_MAX)
  })
})
