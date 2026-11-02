/**
 * src/test/messages-client.render.test.tsx  (v0.11.106 — C-14 behaviour lock)
 *
 * Written BEFORE splitting `src/c/msg/MessagesClient.tsx` (505 lines) and
 * run unchanged after. The direct-message inbox, against a fake Supabase
 * (realtime channel + messages / profiles):
 *   - conversations grouped by the other person, newest first, unread
 *     counts; empty state; nothing selected → placeholder;
 *   - a draft recipient (from "send a message") sits on top, selected;
 *   - opening a thread: oldest first, mine vs theirs, unread → read
 *     (optimistic + one update);
 *   - sending: Enter / button, trimmed, appended, draft cleared; errors;
 *   - realtime: incoming rows get their sender profile, de-duplicated;
 *     the channel is removed on unmount.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, act, within } from '@testing-library/react'
import type { ConversationMessage, ConversationProfile } from '@/c/msg/MessagesClient'

const mocks = vi.hoisted(() => ({
  channelName: '' as string,
  filter: null as Record<string, string> | null,
  onInsert: null as null | ((p: { new: unknown }) => Promise<void>),
  removed: 0,
  updates: [] as { payload: unknown; ids: unknown }[],
  inserts: [] as unknown[],
  insertResult: { data: null as unknown, error: null as unknown },
  profile: null as unknown,
}))

vi.mock('@/lib/sb/client', () => ({
  createClient: () => ({
    channel: (name: string) => {
      mocks.channelName = name
      const ch = {
        on: (_e: string, filter: Record<string, string>, cb: (p: { new: unknown }) => Promise<void>) => {
          mocks.filter = filter
          mocks.onInsert = cb
          return ch
        },
        subscribe: () => ch,
      }
      return ch
    },
    removeChannel: () => { mocks.removed++ },
    from: (table: string) => {
      if (table === 'profiles') {
        const b = { select: () => b, eq: () => b, maybeSingle: () => Promise.resolve({ data: mocks.profile }) }
        return b
      }
      return {
        update: (payload: unknown) => ({
          in: (_c: string, ids: unknown) => { mocks.updates.push({ payload, ids }); return Promise.resolve({ error: null }) },
        }),
        insert: (payload: unknown) => {
          mocks.inserts.push(payload)
          return { select: () => ({ single: () => Promise.resolve(mocks.insertResult) }) }
        },
      }
    },
  }),
}))
vi.mock('@/i18n/I18nProvider', () => ({ useTranslation: () => ({ t: (k: string) => k, locale: 'he' }) }))
vi.mock('@/lib/utils', async (orig) => ({ ...(await orig<typeof import('@/lib/utils')>()), formatRelativeDate: (d: string) => `at:${d}` }))

import { MessagesClient } from '@/c/msg/MessagesClient'

const me: ConversationProfile = { id: 'me', username: 'me', display_name: 'אני', avatar_url: null }
const dana: ConversationProfile = { id: 'dana', username: 'dana', display_name: 'דנה', avatar_url: null }
const ron: ConversationProfile = { id: 'ron', username: 'ron', display_name: null, avatar_url: 'https://x/r.png' }
const msg = (id: string, from: ConversationProfile, to: ConversationProfile, at: string, extra: Partial<ConversationMessage> = {}): ConversationMessage => ({
  id, content: `text-${id}`, created_at: at, sender_id: from.id, recipient_id: to.id,
  is_read: true, sender: from, recipient: to, ...extra,
})

const history = [
  msg('m1', dana, me, '2026-10-01T10:00:00Z', { is_read: false }),
  msg('m2', me, dana, '2026-10-01T11:00:00Z'),
  msg('m3', dana, me, '2026-10-01T12:00:00Z', { is_read: false }),
  msg('m4', ron, me, '2026-10-02T09:00:00Z'),
]

function setup(messages = history, initialRecipient: ConversationProfile | null = null) {
  return render(<MessagesClient messages={messages} currentUserId="me" initialRecipient={initialRecipient} />)
}

const sidebar = () => screen.getByText('inbox.sidebar_header').parentElement!
const rows = () => within(sidebar()).getAllByRole('button')

beforeEach(() => {
  mocks.onInsert = null
  mocks.removed = 0
  mocks.updates = []
  mocks.inserts = []
  mocks.insertResult = { data: null, error: null }
  mocks.profile = null
  Element.prototype.scrollIntoView = vi.fn()
})

describe('conversation list', () => {
  it('one row per person, newest first, last message and unread count', () => {
    setup()
    const list = rows()
    // The initial-letter avatar adds a letter for people with no photo.
    expect(list.map((r) => r.textContent)).toEqual(['rontext-m4', 'דדנהtext-m32'])
    expect(screen.getByText('inbox.no_thread_selected_title')).toBeTruthy()
  })

  it('no messages → the empty hint', () => {
    setup([])
    expect(screen.getByText(/inbox\.no_conversations/)).toBeTruthy()
  })

  it('a draft recipient sits on top, selected, with an empty thread', () => {
    const shira: ConversationProfile = { id: 'shira', username: 'shira', display_name: 'שירה', avatar_url: null }
    setup(history, shira)
    expect(rows()[0].textContent).toBe('ששירהinbox.draft_indicator')
    expect(screen.getByText(/inbox\.thread_empty_with/)).toBeTruthy()
    expect(screen.getByText('@shira').closest('a')?.getAttribute('href')).toBe('/pro/shira')
  })
})

describe('a thread', () => {
  it('opens oldest first and marks the unread incoming messages read', () => {
    setup()
    fireEvent.click(rows()[1])
    const pane = screen.getByLabelText('inbox.composer_aria').closest('section')!
    const bubbles = within(pane).getAllByText(/^text-m/).map((n) => n.textContent)
    expect(bubbles).toEqual(['text-m1', 'text-m2', 'text-m3'])
    expect(mocks.updates).toHaveLength(1)
    expect(mocks.updates[0].ids).toEqual(['m1', 'm3'])
    expect(mocks.updates[0].payload).toMatchObject({ is_read: true })
    expect(rows()[1].textContent).toBe('דדנהtext-m3')
    expect(screen.getByText('@dana').closest('a')?.getAttribute('href')).toBe('/pro/dana')
  })

  it('a fully-read thread writes nothing', () => {
    setup()
    fireEvent.click(rows()[0])
    expect(mocks.updates).toHaveLength(0)
  })
})

describe('sending', () => {
  it('Enter sends the trimmed text, appends it, clears the box and the draft', async () => {
    const shira: ConversationProfile = { id: 'shira', username: 'shira', display_name: 'שירה', avatar_url: null }
    mocks.insertResult = { data: msg('m9', me, shira, '2026-10-03T08:00:00Z', { content: 'שלום' }), error: null }
    setup(history, shira)
    const box = screen.getByLabelText('inbox.composer_aria') as HTMLInputElement
    fireEvent.change(box, { target: { value: '  שלום  ' } })
    await act(async () => { fireEvent.keyDown(box, { key: 'Enter' }) })
    expect(mocks.inserts).toEqual([{ sender_id: 'me', recipient_id: 'shira', content: 'שלום' }])
    expect(box.value).toBe('')
    expect(rows()[0].textContent).toBe('ששירהשלום')
  })

  // v0.11.126 — "request a quote" opens the inbox with a draft (several lines).
  it('a draft from the quote form fills the box, keeps its lines, and Shift+Enter adds one', async () => {
    const shira: ConversationProfile = { id: 'shira', username: 'shira', display_name: 'שירה', avatar_url: null }
    render(<MessagesClient messages={history} currentUserId="me" initialRecipient={shira} initialText={'היי!\nמתי: גמיש'} />)
    const box = screen.getByLabelText('inbox.composer_aria') as HTMLTextAreaElement
    expect(box.tagName).toBe('TEXTAREA')
    expect(box.value).toBe('היי!\nמתי: גמיש')
    fireEvent.keyDown(box, { key: 'Enter', shiftKey: true })
    expect(mocks.inserts).toEqual([])
  })

  it('blank text sends nothing; a failure shows the error', async () => {
    mocks.insertResult = { data: null, error: { message: 'x' } }
    setup()
    fireEvent.click(rows()[0])
    const box = screen.getByLabelText('inbox.composer_aria')
    expect((screen.getByLabelText('inbox.send_btn') as HTMLButtonElement).disabled).toBe(true)
    fireEvent.keyDown(box, { key: 'Enter' })
    expect(mocks.inserts).toHaveLength(0)
    fireEvent.change(box, { target: { value: 'hi' } })
    await act(async () => { fireEvent.click(screen.getByLabelText('inbox.send_btn')) })
    expect(screen.getByRole('alert').textContent).toBe('inbox.send_error')
  })
})

describe('realtime', () => {
  it('subscribes to my incoming messages; a new one appears with its sender; duplicates are ignored', async () => {
    const { unmount } = setup()
    expect(mocks.channelName).toBe('inbox:me')
    expect(mocks.filter).toMatchObject({ event: 'INSERT', table: 'messages', filter: 'recipient_id=eq.me' })
    const avi: ConversationProfile = { id: 'avi', username: 'avi', display_name: 'אבי', avatar_url: null }
    mocks.profile = avi
    const row = { id: 'm20', content: 'היי', created_at: '2026-10-05T00:00:00Z', sender_id: 'avi', recipient_id: 'me', is_read: false }
    await act(async () => { await mocks.onInsert!({ new: row }) })
    await act(async () => { await mocks.onInsert!({ new: row }) })
    expect(rows()[0].textContent).toBe('אאביהיי1')
    expect(rows()).toHaveLength(3)
    unmount()
    expect(mocks.removed).toBe(1)
  })

  it('an unknown sender (no profile) is skipped', async () => {
    setup()
    await act(async () => { await mocks.onInsert!({ new: { id: 'm21', sender_id: 'ghost', recipient_id: 'me', content: '?', created_at: '2026-10-06T00:00:00Z' } }) })
    expect(rows()).toHaveLength(2)
  })
})
