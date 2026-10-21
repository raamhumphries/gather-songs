/**
 * src/test/map-open-call.test.tsx  (v0.11.119)
 *
 * The open call on the map (m025, no new migration): creators grouped by
 * their songs' open calls, the "only creators with an open call" filter,
 * the popup section, and role names in the page language on the map and
 * in partner search (§0.11.119-A).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'

const i18n = vi.hoisted(() => ({ locale: 'he' as 'he' | 'en' }))
const nav = vi.hoisted(() => ({ push: vi.fn(), params: new URLSearchParams() }))
vi.mock('@/i18n/I18nProvider', () => ({ useTranslation: () => ({ t: (k: string) => k, dir: 'rtl', locale: i18n.locale }) }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: nav.push }), useSearchParams: () => nav.params }))

import { getOpenCallsByOwner } from '@/lib/openCall'
import { filterCreators } from '@/c/map/filterCreators'
import { buildPopupHtml } from '@/c/map/markerStyles'
import { MapFilters } from '@/c/map/MapFilters'
import { PartnerFilters } from '@/c/net/PartnerFilters'
import type { MapCreator } from '@/t/database'

beforeEach(() => { i18n.locale = 'he' })

function fake(result: { data: unknown; error: unknown }) {
  const calls: Array<[string, ...unknown[]]> = []
  const b: Record<string, unknown> = {}
  for (const m of ['select', 'eq', 'not', 'order', 'limit']) b[m] = (...a: unknown[]) => { calls.push([m, ...a]); return b }
  b.then = (resolve: (v: unknown) => void) => resolve(result)
  return { client: { from: () => b } as never, calls }
}

const creator = (id: string, extra: Partial<MapCreator> = {}): MapCreator => ({
  id, username: `u${id}`, display_name: `Name ${id}`, avatar_url: null, bio: null, city: null,
  map_lat: 32, map_lng: 35, map_location_label: null, expertise_tags: [], looking_for_tags: [], ...extra,
})
const noDistance = { source: 'none', center: null, radiusKm: 10 }

describe('getOpenCallsByOwner', () => {
  it('before m025: null (the map offers nothing new)', async () => {
    expect(await getOpenCallsByOwner(fake({ data: null, error: { code: '42703' } }).client)).toBeNull()
  })

  it('after m025: public songs with a call, grouped by owner, newest first', async () => {
    const { client, calls } = fake({
      data: [
        { id: 's1', title: 'א', owner_id: 'o1', open_call_roles: ['גיטריסט/ית'] },
        { id: 's2', title: 'ב', owner_id: 'o2', open_call_roles: ['מתופף/ת'] },
        { id: 's3', title: 'ג', owner_id: 'o1', open_call_roles: ['כנר/ית'] },
        { id: 's4', title: 'ד', owner_id: 'o3', open_call_roles: [] },
      ],
      error: null,
    })
    const by = await getOpenCallsByOwner(client)
    expect(by?.get('o1')).toEqual([{ songId: 's1', title: 'א', roles: ['גיטריסט/ית'] }, { songId: 's3', title: 'ג', roles: ['כנר/ית'] }])
    expect(by?.get('o2')).toHaveLength(1)
    expect(by?.has('o3')).toBe(false)
    expect(calls).toContainEqual(['eq', 'is_public', true])
    expect(calls).toContainEqual(['not', 'open_call_roles', 'is', null])
    expect(calls).toContainEqual(['order', 'open_call_at', { ascending: false }])
  })
})

describe('filterCreators — only creators with an open call', () => {
  const list = [creator('1', { open_calls: [{ songId: 's', title: 't', roles: ['DJ'] }] }), creator('2'), creator('3', { open_calls: [] })]
  it('off: everyone (the same array)', () => {
    expect(filterCreators(list, [], [], noDistance)).toBe(list)
  })
  it('on: only those with a call', () => {
    expect(filterCreators(list, [], [], noDistance, true).map((c) => c.id)).toEqual(['1'])
  })
})

describe('the popup', () => {
  const labels = {
    expertise: 'E', lookingFor: 'L', profile: 'P', sendMessage: 'S', signInToContact: 'I', signInToContactTooltip: 'T', openCall: 'Open calls',
  }
  const c = creator('1', {
    expertise_tags: ['גיטריסט/ית'],
    open_calls: [{ songId: 's1', title: 'Song <b>', roles: ['מתופף/ת', 'כנר/ית'] }],
  })

  it('lists the open calls with a link to each song (escaped), in English on /en', () => {
    const html = buildPopupHtml(c, true, 'me', 'ltr', labels, 'en')
    expect(html).toContain('Open calls')
    expect(html).toContain('href="/en/songs/s1"')
    expect(html).toContain('Song &lt;b&gt;')
    expect(html).toContain('Drummer')
    // §0.11.119-A — expertise in English too.
    expect(html).toContain('Guitarist')
    expect(html).not.toContain('גיטריסט/ית')
  })

  it('no calls: no section', () => {
    expect(buildPopupHtml(creator('2'), true, 'me', 'rtl', labels, 'he')).not.toContain('Open calls')
  })
})

describe('the map filter panel', () => {
  const base = {
    availableExpertiseTags: ['גיטריסט/ית'], availableLookingForTags: [], selectedExpertise: [], selectedLookingFor: [],
    onExpertiseChange: () => {}, onLookingForChange: () => {}, onClearFilters: () => {}, filteredCount: 1, totalCount: 2,
    currentUserMapLocation: null, distance: { source: 'none' as const, center: null, radiusKm: 10 },
    onDistanceSourceChange: () => {}, onDistanceRadiusChange: () => {}, onStartPickingCenter: () => {}, isPickingCenter: false,
  }

  it('the toggle is offered only after m025', () => {
    const { rerender } = render(<MapFilters {...base} />)
    fireEvent.click(screen.getByRole('button', { name: /map.filters_title/ }))
    expect(screen.queryByRole('button', { name: 'map.filters_open_call' })).toBeNull()
    const on = vi.fn()
    rerender(<MapFilters {...base} openCallSupported onlyOpenCall={false} onOnlyOpenCallChange={on} />)
    const b = screen.getByRole('button', { name: 'map.filters_open_call' })
    expect(b.getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(b)
    expect(on).toHaveBeenCalledWith(true)
  })

  it('counts as an active filter on the button', () => {
    render(<MapFilters {...base} openCallSupported onlyOpenCall onOnlyOpenCallChange={() => {}} />)
    expect(screen.getByRole('button', { name: /map.filters_title/ }).textContent).toContain('1')
  })

  it('§0.11.119-A — role chips in English on /en', () => {
    i18n.locale = 'en'
    render(<MapFilters {...base} />)
    fireEvent.click(screen.getByRole('button', { name: /map.filters_title/ }))
    expect(screen.getByRole('button', { name: 'Guitarist' })).toBeTruthy()
  })
})

describe('§0.11.119-A — partner search roles in the page language', () => {
  it('English labels on /en, the Hebrew value in the URL', () => {
    i18n.locale = 'en'
    render(<PartnerFilters />)
    fireEvent.click(screen.getByRole('button', { name: 'Guitarist' }))
    expect(nav.push).toHaveBeenCalledWith(`/en/net?expertise=${encodeURIComponent('גיטריסט/ית')}`, { scroll: false })
  })
})
