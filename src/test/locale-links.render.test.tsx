/**
 * src/test/locale-links.render.test.tsx  (v0.11.106 — §0.11.106-A)
 *
 * Internal links written as raw `<a href>` (not `LLink`) must still
 * follow the visitor's language (Convention #20). Found while splitting
 * MessagesClient (C-14): the inbox's "@username" profile link, the
 * map's guest "join" button, the guest "+ team" link and the attachment
 * sign-in prompt all pointed at the Hebrew pages for English visitors.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { localePath } from '@/lib/seo'

const mocks = vi.hoisted(() => ({ locale: 'en' as 'he' | 'en' }))

vi.mock('@/i18n/I18nProvider', () => ({
  useTranslation: () => ({ t: (k: string) => k, dir: 'ltr', locale: mocks.locale }),
}))
vi.mock('@/lib/sb/client', () => ({
  createClient: () => ({
    channel: () => { const ch = { on: () => ch, subscribe: () => ch }; return ch },
    removeChannel: () => {},
    from: () => ({ update: () => ({ in: () => Promise.resolve({ error: null }) }) }),
  }),
}))

import { MessagesClient } from '@/c/msg/MessagesClient'
import { MapSelfControls } from '@/c/map/MapSelfControls'

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn()
})

describe('§0.11.106-A — raw links follow the language', () => {
  it('the auth-modal host keeps its query in English', () => {
    expect(localePath('/?auth=login&reason=team', 'en')).toBe('/en?auth=login&reason=team')
    expect(localePath('/?auth=login&reason=team', 'he')).toBe('/?auth=login&reason=team')
  })

  it('inbox: the "@username" link opens the English profile', () => {
    mocks.locale = 'en'
    const dana = { id: 'dana', username: 'dana', display_name: 'Dana', avatar_url: null }
    render(<MessagesClient messages={[]} currentUserId="me" initialRecipient={dana} />)
    expect(screen.getByText('@dana').closest('a')?.getAttribute('href')).toBe('/en/pro/dana')
  })

  it('map: the guest "join" button opens the English sign-up', () => {
    mocks.locale = 'en'
    render(<MapSelfControls usedCategories={[]} canPlace={false} isOnMap={false} removing={false} onPlaceWithKeyboard={() => {}} onRemoveFromMap={() => {}} />)
    expect(screen.getByRole('link', { name: 'map.guest_join_btn' }).getAttribute('href')).toBe('/en?auth=register&reason=map')
  })

  it('Hebrew stays un-prefixed', () => {
    mocks.locale = 'he'
    render(<MapSelfControls usedCategories={[]} canPlace={false} isOnMap={false} removing={false} onPlaceWithKeyboard={() => {}} onRemoveFromMap={() => {}} />)
    expect(screen.getByRole('link', { name: 'map.guest_join_btn' }).getAttribute('href')).toBe('/?auth=register&reason=map')
  })
})
