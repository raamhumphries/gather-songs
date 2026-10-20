/**
 * src/test/map-page-client.render.test.tsx  (v0.11.105 — C-13 behaviour lock)
 *
 * Written BEFORE splitting `src/c/map/MapPageClient.tsx` (567 lines) and
 * run unchanged after. The /map page's team state, against a recording
 * fake Supabase (CreatorMap and TeamCard are faked so their props can be
 * driven directly):
 *   - guests: the explainer + sign-up prompt, no team handlers for the map;
 *   - empty state, "new team" (default name, palette colour, position);
 *   - rename / recolor / delete — optimistic, re-fetched on error;
 *   - add / remove a member, create-team-and-add from the map;
 *   - the re-fetch maps joined rows (expertise tags → strings);
 *   - server props resync when signed in.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import type { CreatorTeamWithMembers } from '@/t/database'
import type { MapTeamHandlers } from '@/c/map/MapPageClient'

interface Call { table: string; op: string; payload?: unknown; filters: [string, unknown][] }

const mocks = vi.hoisted(() => ({
  calls: [] as Call[],
  results: {} as Record<string, { data?: unknown; error?: { message: string } | null }>,
  handlers: null as MapTeamHandlers | null,
}))

vi.mock('@/lib/sb/client', () => ({
  createClient: () => ({
    from: (table: string) => {
      const call: Call = { table, op: '', filters: [] }
      mocks.calls.push(call)
      const result = () => mocks.results[`${table}:${call.op}`] ?? { data: null, error: null }
      const builder: Record<string, unknown> = {
        select: () => { if (!call.op) call.op = 'select'; return builder },
        insert: (p: unknown) => { call.op = 'insert'; call.payload = p; return builder },
        update: (p: unknown) => { call.op = 'update'; call.payload = p; return builder },
        delete: () => { call.op = 'delete'; return builder },
        eq: (c: string, v: unknown) => { call.filters.push([c, v]); return builder },
        order: () => builder,
        single: () => Promise.resolve(result()),
        then: (resolve: (v: unknown) => unknown) => Promise.resolve(result()).then(resolve),
      }
      return builder
    },
  }),
}))
vi.mock('@/i18n/I18nProvider', () => ({ useTranslation: () => ({ t: (k: string) => k, locale: 'he' }) }))
vi.mock('@/c/ui/GuestPrompt', () => ({ GuestPrompt: ({ action }: { action: string }) => <div data-testid="guest-prompt">{action}</div> }))
vi.mock('@/c/map/CreatorMap', () => ({
  CreatorMap: (p: { teamHandlers: MapTeamHandlers | null }) => { mocks.handlers = p.teamHandlers; return <div data-testid="creator-map" /> },
}))
vi.mock('@/c/map/TeamCard', () => ({
  TeamCard: (p: {
    team: CreatorTeamWithMembers
    onRenameTeam: (id: string, n: string) => Promise<void>
    onRecolorTeam: (id: string, c: string) => Promise<void>
    onDeleteTeam: (id: string) => Promise<void>
    onRemoveMember: (id: string, c: string) => Promise<void>
  }) => (
    <div data-testid={`team-${p.team.id}`} data-color={p.team.color ?? ''}>
      <span>{p.team.name}</span>
      <span data-testid={`members-${p.team.id}`}>{p.team.members.map((m) => m.creator_id + ':' + (m.profile?.expertise_tags ?? []).join('|')).join(',')}</span>
      <button onClick={() => void p.onRenameTeam(p.team.id, '  שם חדש  ')}>rename</button>
      <button onClick={() => void p.onRenameTeam(p.team.id, '   ')}>rename-empty</button>
      <button onClick={() => void p.onRecolorTeam(p.team.id, 'lime')}>recolor</button>
      <button onClick={() => void p.onDeleteTeam(p.team.id)}>delete</button>
      <button onClick={() => void p.onRemoveMember(p.team.id, 'c1')}>remove-c1</button>
    </div>
  ),
}))

import { MapPageClient } from '@/c/map/MapPageClient'

const team = (id: string, extra: Partial<CreatorTeamWithMembers> = {}): CreatorTeamWithMembers => ({
  id, owner_id: 'u1', name: `צוות ${id}`, color: 'cyan', position: 0,
  created_at: '2026-01-01', updated_at: '2026-01-01', members: [], ...extra,
})

function setup(initialTeams: CreatorTeamWithMembers[] = [], auth = true) {
  const props = {
    creators: [], currentUserMapLocation: null,
    currentUserId: auth ? 'u1' : null, isAuthenticated: auth, initialTeams,
  }
  const view = render(<MapPageClient {...props} />)
  return { ...view, props }
}

const flush = () => act(async () => { await Promise.resolve(); await Promise.resolve(); await Promise.resolve() })
const callsOf = (table: string, op: string) => mocks.calls.filter((c) => c.table === table && c.op === op)

beforeEach(() => {
  mocks.calls = []
  mocks.results = {}
  mocks.handlers = null
})

describe('guests', () => {
  it('explainer + prompt; the map gets no team handlers', () => {
    setup([], false)
    expect(screen.getByText('mappage.guest_intro')).toBeTruthy()
    expect(screen.getByTestId('guest-prompt').textContent).toBe('mappage.guest_cta')
    expect(mocks.handlers).toBeNull()
  })
})

describe('creating teams', () => {
  it('empty state → first team with the default name, first colour, position 0', async () => {
    mocks.results['creator_teams:insert'] = { data: team('t1', { name: 'mappage.team_default_first' }), error: null }
    setup()
    expect(screen.getByText('mappage.empty_title')).toBeTruthy()
    fireEvent.click(screen.getByText('mappage.empty_create_btn'))
    await flush()
    expect(callsOf('creator_teams', 'insert')[0].payload).toEqual({ owner_id: 'u1', name: 'mappage.team_default_first', color: 'cyan', position: 0 })
    expect(screen.getByTestId('team-t1')).toBeTruthy()
    expect(mocks.handlers?.teams.map((t) => t.id)).toEqual(['t1'])
  })

  it('next team: numbered name, next colour, max position + 1', async () => {
    mocks.results['creator_teams:insert'] = { data: team('t3'), error: null }
    setup([team('t1', { position: 0 }), team('t2', { position: 4 })])
    fireEvent.click(screen.getByLabelText('mappage.teams_new_btn'))
    await flush()
    expect(callsOf('creator_teams', 'insert')[0].payload).toEqual({ owner_id: 'u1', name: 'mappage.team_default_n', color: 'lime', position: 5 })
  })

  it('insert failure → the error is shown, nothing appended', async () => {
    mocks.results['creator_teams:insert'] = { data: null, error: { message: 'quota' } }
    setup()
    fireEvent.click(screen.getByText('mappage.empty_create_btn'))
    await flush()
    expect(screen.getByRole('alert').textContent).toBe('quota')
    expect(screen.queryByTestId(/^team-/)).toBeNull()
  })
})

describe('editing teams', () => {
  it('rename: trimmed, optimistic; blank is ignored', async () => {
    setup([team('t1')])
    fireEvent.click(screen.getByText('rename-empty'))
    await flush()
    expect(callsOf('creator_teams', 'update')).toHaveLength(0)
    fireEvent.click(screen.getByText('rename'))
    expect(screen.getByText('שם חדש')).toBeTruthy()
    await flush()
    const upd = callsOf('creator_teams', 'update')[0]
    expect(upd.payload).toEqual({ name: 'שם חדש' })
    expect(upd.filters).toEqual([['id', 't1']])
  })

  it('a failed update shows the error and re-fetches', async () => {
    mocks.results['creator_teams:update'] = { error: { message: 'denied' } }
    mocks.results['creator_teams:select'] = { data: [], error: null }
    setup([team('t1')])
    fireEvent.click(screen.getByText('recolor'))
    expect(screen.getByTestId('team-t1').getAttribute('data-color')).toBe('lime')
    await flush()
    expect(callsOf('creator_teams', 'update')[0].payload).toEqual({ color: 'lime' })
    expect(screen.getByRole('alert').textContent).toBe('denied')
    expect(callsOf('creator_teams', 'select').length).toBeGreaterThan(0)
  })

  it('delete is optimistic', async () => {
    setup([team('t1'), team('t2')])
    fireEvent.click(screen.getAllByText('delete')[0])
    expect(screen.queryByTestId('team-t1')).toBeNull()
    await flush()
    expect(callsOf('creator_teams', 'delete')[0].filters).toEqual([['id', 't1']])
  })
})

describe('members', () => {
  it('add from the map: insert + re-fetch that maps joined rows; already-in is a no-op', async () => {
    mocks.results['creator_teams:select'] = {
      data: [{
        ...team('t1'),
        members: [{ creator_id: 'c9', added_at: 'x', note: null, profile: { id: 'c9', username: 'dana', display_name: null, avatar_url: null, city: 'חיפה', expertise_tags: [{ tag: 'שירה' }, { tag: 'גיטרה' }] } }],
      }],
      error: null,
    }
    setup([team('t1', { members: [{ creator_id: 'c1', added_at: 'x', note: null, profile: null }] })])
    await act(async () => { await mocks.handlers!.addCreatorToTeam('t1', 'c1') })
    expect(callsOf('creator_team_members', 'insert')).toHaveLength(0)
    await act(async () => { await mocks.handlers!.addCreatorToTeam('t1', 'c9') })
    expect(callsOf('creator_team_members', 'insert')[0].payload).toEqual({ team_id: 't1', creator_id: 'c9' })
    expect(screen.getByTestId('members-t1').textContent).toBe('c9:שירה|גיטרה')
  })

  it('remove a member: optimistic, filtered by team + creator', async () => {
    setup([team('t1', { members: [{ creator_id: 'c1', added_at: 'x', note: null, profile: null }, { creator_id: 'c2', added_at: 'x', note: null, profile: null }] })])
    fireEvent.click(screen.getByText('remove-c1'))
    expect(screen.getByTestId('members-t1').textContent).toBe('c2:')
    await flush()
    expect(callsOf('creator_team_members', 'delete')[0].filters).toEqual([['team_id', 't1'], ['creator_id', 'c1']])
  })

  it('create a team and add from the map', async () => {
    mocks.results['creator_teams:insert'] = { data: { id: 'new' }, error: null }
    mocks.results['creator_teams:select'] = { data: [], error: null }
    setup([team('t1', { position: 2 })])
    await act(async () => { await mocks.handlers!.createTeamAndAddCreator('  הלהקה  ', 'c5') })
    expect(callsOf('creator_teams', 'insert')[0].payload).toEqual({ owner_id: 'u1', name: 'הלהקה', color: 'violet', position: 3 })
    expect(callsOf('creator_team_members', 'insert')[0].payload).toEqual({ team_id: 'new', creator_id: 'c5' })
    expect(callsOf('creator_teams', 'select').length).toBeGreaterThan(0)
  })
})

describe('server props', () => {
  it('new initialTeams replace the list when signed in', () => {
    const { rerender, props } = setup([team('t1')])
    rerender(<MapPageClient {...props} initialTeams={[team('t7')]} />)
    expect(screen.getByTestId('team-t7')).toBeTruthy()
    expect(screen.queryByTestId('team-t1')).toBeNull()
  })
})
