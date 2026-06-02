'use client'

/**
 * MessagesClient — direct-message inbox.
 *
 * Responsibilities (rewritten in 0.11.31):
 *  1. Render the list of conversations (people the user has talked to).
 *  2. Allow opening / starting a thread with any creator passed in via
 *     `initialRecipient` — this is how the "שלח הודעה" buttons from the map
 *     and from the partner-search page work. Even when no message exists yet
 *     the recipient appears in the sidebar as a draft so the user can type.
 *  3. Send messages (with `as never` cast — see project convention).
 *  4. Subscribe to Supabase Realtime so new INCOMING messages append live.
 *  5. Mark incoming messages as read when their thread is open.
 *
 * Bug history (before 0.11.31): the inbox page received `?to=USER_ID` from
 * the CreatorMap popup, but neither the page nor this component honoured the
 * parameter. Clicking "שלח הודעה" landed the user on an empty inbox with no
 * way to start a conversation. Fixed by:
 *   - inbox/page.tsx now resolves `?to=…` to a profile.
 *   - MessagesClient accepts `initialRecipient`, slots it into the sidebar
 *     even with no prior messages, and pre-selects the thread.
 */

import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { Send, MessageSquare, Loader2 } from 'lucide-react'
import { createClient } from '@/lib/sb/client'
import { DirectionalIcon } from '@/c/ui/DirectionalIcon'
import { formatRelativeDate } from '@/lib/utils'
import { useTranslation } from '@/i18n/I18nProvider'

export interface ConversationProfile {
  id: string
  username: string
  display_name: string | null
  avatar_url: string | null
}

export interface ConversationMessage {
  id: string
  content: string
  created_at: string
  sender_id: string
  recipient_id: string
  is_read?: boolean
  read_at?: string | null
  sender: ConversationProfile
  recipient: ConversationProfile
}

interface MessagesClientProps {
  messages: ConversationMessage[]
  currentUserId: string
  /** Optional recipient to pre-select / start a draft conversation with. */
  initialRecipient?: ConversationProfile | null
}

export function MessagesClient({
  messages: initialMessages,
  currentUserId,
  initialRecipient = null,
}: MessagesClientProps) {
  // v0.11.58 — every visible string + composer placeholder + aria-label
  // routed through the dictionary. `locale` flows to `formatRelativeDate`
  // so message timestamps read in the user's language.
  const { t, locale } = useTranslation()
  const [messages, setMessages] = useState<ConversationMessage[]>(initialMessages)
  // The "draft" recipient sits in the sidebar even before any messages have
  // been exchanged — that's how a brand-new "שלח הודעה" click becomes a
  // usable thread.
  const [draftRecipient, setDraftRecipient] = useState<ConversationProfile | null>(initialRecipient)
  const [selected, setSelected] = useState<string | null>(initialRecipient?.id ?? null)
  const [content, setContent] = useState('')
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState<string | null>(null)
  const supabase = useMemo(() => createClient(), [])
  const bottomRef = useRef<HTMLDivElement>(null)
  // Mobile uses a 2-pane layout (sidebar OR chat); desktop shows both.
  // `mobileShowChat` toggles which pane is visible on narrow screens.
  const [mobileShowChat, setMobileShowChat] = useState(!!initialRecipient)

  // If the page re-renders with a different initialRecipient (e.g. the user
  // clicked another "שלח הודעה" link before fully navigating away), reset.
  useEffect(() => {
    if (initialRecipient) {
      setDraftRecipient(initialRecipient)
      setSelected(initialRecipient.id)
      setMobileShowChat(true)
    }
  }, [initialRecipient])

  // ────────────────────────────────────────────────────────────
  // Realtime — append incoming messages live so an open thread feels alive.
  // We subscribe only to messages where the current user is the recipient,
  // because outgoing messages are added to state locally after the insert.
  // ────────────────────────────────────────────────────────────
  useEffect(() => {
    const channel = supabase
      .channel(`inbox:${currentUserId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `recipient_id=eq.${currentUserId}`,
        },
        async (payload) => {
          const row = payload.new as ConversationMessage
          // The realtime payload doesn't include the joined profile data —
          // fetch the sender profile so we can render it in the sidebar.
          const { data: sender } = await supabase
            .from('profiles')
            .select('id, username, display_name, avatar_url')
            .eq('id', row.sender_id)
            .maybeSingle()
          if (!sender) return
          // The recipient is always the current user; pull our own profile
          // from any existing message, or fall back to a minimal stub. We
          // never actually render our own profile in the sidebar (the sidebar
          // shows the OTHER person), so a stub is safe.
          const recipientStub: ConversationProfile =
            messages.find((m) => m.sender_id === currentUserId)?.sender ??
            messages.find((m) => m.recipient_id === currentUserId)?.recipient ?? {
              id: currentUserId,
              username: '',
              display_name: null,
              avatar_url: null,
            }
          setMessages((prev) => {
            // De-dupe against rare server-echo races.
            if (prev.some((m) => m.id === row.id)) return prev
            return [
              ...prev,
              {
                ...row,
                sender: sender as ConversationProfile,
                recipient: recipientStub,
              },
            ]
          })
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
    // We don't want to recreate the channel on every message append — the
    // dependency list intentionally excludes `messages`. The stable recipient
    // stub is read from the closure's `messages` snapshot, which is fine
    // because the only thing we need from it is *some* recipient shape, not
    // the latest content.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUserId, supabase])

  // ────────────────────────────────────────────────────────────
  // Derived: conversations grouped by "other person", sorted by recency.
  // ────────────────────────────────────────────────────────────
  const conversations = useMemo(() => {
    const grouped = messages.reduce<Record<string, { other: ConversationProfile; last: ConversationMessage; unread: number }>>(
      (acc, m) => {
        const other = m.sender_id === currentUserId ? m.recipient : m.sender
        if (!other?.id) return acc
        const incomingUnread =
          m.recipient_id === currentUserId && !m.is_read ? 1 : 0
        const existing = acc[other.id]
        if (!existing || new Date(m.created_at) > new Date(existing.last.created_at)) {
          acc[other.id] = { other, last: m, unread: (existing?.unread ?? 0) + incomingUnread }
        } else {
          existing.unread += incomingUnread
        }
        return acc
      },
      {}
    )
    const list = Object.values(grouped).sort(
      (a, b) => new Date(b.last.created_at).getTime() - new Date(a.last.created_at).getTime()
    )

    // Slot the draft recipient in at the top if there are no messages yet
    // between us and them. (If messages exist, the recipient already shows up
    // through `grouped`.)
    if (draftRecipient && !grouped[draftRecipient.id]) {
      return [
        { other: draftRecipient, last: null as unknown as ConversationMessage, unread: 0 },
        ...list,
      ]
    }
    return list
  }, [messages, currentUserId, draftRecipient])

  // Thread for the currently-selected conversation, ascending by time.
  const thread = useMemo(() => {
    if (!selected) return []
    return messages
      .filter(
        (m) =>
          (m.sender_id === currentUserId && m.recipient_id === selected) ||
          (m.recipient_id === currentUserId && m.sender_id === selected)
      )
      .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
  }, [messages, currentUserId, selected])

  const selectedConversation = conversations.find((c) => c.other.id === selected)
  const selectedUser = selectedConversation?.other

  // Scroll to the bottom whenever the visible thread length changes.
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [thread.length, selected])

  // Mark unread incoming messages as read whenever a thread is opened.
  useEffect(() => {
    if (!selected) return
    const unreadIds = thread
      .filter((m) => m.recipient_id === currentUserId && !m.is_read)
      .map((m) => m.id)
    if (unreadIds.length === 0) return

    // Optimistic UI update.
    setMessages((prev) =>
      prev.map((m) =>
        unreadIds.includes(m.id) ? { ...m, is_read: true, read_at: new Date().toISOString() } : m
      )
    )

    // Persist.
    supabase
      .from('messages')
      .update({ is_read: true, read_at: new Date().toISOString() } as never)
      .in('id', unreadIds)
      .then(({ error }) => {
        if (error) {
          // Non-fatal — read state is best-effort and will retry next visit.
          // We don't roll back the optimistic update; the user sees the same
          // chronological history either way.
        }
      })
  }, [selected, thread, currentUserId, supabase])

  const handleSelect = useCallback((id: string) => {
    setSelected(id)
    setMobileShowChat(true)
    setSendError(null)
  }, [])

  const handleBackToList = useCallback(() => {
    setMobileShowChat(false)
  }, [])

  const send = useCallback(async () => {
    const trimmed = content.trim()
    if (!trimmed || !selected || sending) return
    setSending(true)
    setSendError(null)

    const { data, error } = await supabase
      .from('messages')
      .insert({
        sender_id: currentUserId,
        recipient_id: selected,
        content: trimmed,
      } as never)
      .select(
        '*, sender:sender_id (id, username, display_name, avatar_url), recipient:recipient_id (id, username, display_name, avatar_url)'
      )
      .single()

    setSending(false)

    if (error || !data) {
      setSendError(t('inbox.send_error'))
      return
    }

    const inserted = data as ConversationMessage
    setMessages((prev) => {
      if (prev.some((m) => m.id === inserted.id)) return prev
      return [...prev, inserted]
    })
    setContent('')
    // The draft is no longer a draft once the first real message exists.
    if (draftRecipient && draftRecipient.id === selected) {
      setDraftRecipient(null)
    }
  }, [content, selected, sending, supabase, currentUserId, draftRecipient])

  return (
    <div className="glass rounded-2xl overflow-hidden" style={{ height: '70vh', minHeight: 480 }}>
      <div className="flex h-full">
        {/* ───── Sidebar ─────
            v0.11.57 — `border-l` (physical left border) → `border-e`
            (logical inline-end border). The divider should sit between
            the conversation list (aside) and the chat pane (section).
            In RTL the aside is on the right and the chat is on the
            left, so the divider belongs on the LEFT of the aside —
            border-e in RTL resolves to border-left. In LTR the aside
            is on the left and the chat is on the right; the divider
            belongs on the RIGHT of the aside — border-e in LTR
            resolves to border-right. Both correct without ternaries. */}
        <aside
          className={`w-full md:w-64 border-e border-white/5 flex flex-col flex-shrink-0 ${
            mobileShowChat ? 'hidden md:flex' : 'flex'
          }`}
        >
          <div className="p-4 border-b border-white/5 text-sm font-semibold text-white/60">
            {t('inbox.sidebar_header')}
          </div>
          <div className="flex-1 overflow-y-auto">
            {conversations.length === 0 && (
              <div className="p-6 text-center text-white/55 text-sm leading-relaxed">
                {t('inbox.no_conversations')}<br />
                {t('inbox.no_conversations_hint')}
              </div>
            )}
            {conversations.map(({ other, last, unread }) => {
              const isDraft = !last
              return (
                <button
                  key={other.id}
                  onClick={() => handleSelect(other.id)}
                  className={`w-full flex items-center gap-3 p-3 text-start transition-colors border-b border-white/[0.03] ${
                    selected === other.id ? 'bg-cyan-400/10' : 'hover:bg-white/5'
                  }`}
                >
                  {other.avatar_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={other.avatar_url}
                      alt=""
                      className="w-9 h-9 rounded-full object-cover flex-shrink-0"
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-full bg-gradient-to-br from-cyan-400 to-violet-500 flex items-center justify-center text-sm font-bold text-white flex-shrink-0">
                      {(other.display_name || other.username || '?')[0]?.toUpperCase()}
                    </div>
                  )}
                  <div className="flex-1 min-w-0 text-start">
                    <p className="text-sm font-medium text-white truncate">
                      {other.display_name || other.username}
                    </p>
                    <p
                      className={`text-xs truncate ${
                        isDraft ? 'text-cyan-300/70 italic' : 'text-white/60'
                      }`}
                    >
                      {isDraft ? t('inbox.draft_indicator') : last.content}
                    </p>
                  </div>
                  {unread > 0 && (
                    <span className="text-[10px] font-bold bg-cyan-400 text-black rounded-full px-1.5 py-0.5 min-w-[18px] text-center flex-shrink-0">
                      {unread}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </aside>

        {/* ───── Chat pane ───── */}
        <section
          className={`flex-1 flex flex-col min-w-0 ${
            mobileShowChat ? 'flex' : 'hidden md:flex'
          }`}
        >
          {selected && selectedUser ? (
            <>
              {/* Header */}
              <div className="p-4 border-b border-white/5 flex items-center gap-3">
                {/*
                  v0.11.57 — back button now uses `DirectionalIcon` instead
                  of the literal arrow character `→`:
                    • `→` in Hebrew RTL reads as "go right" which is "back"
                      because the reading direction is right-to-left — fine.
                    • `→` in English LTR reads as "go right" which is
                      "forward" — wrong for a back button.
                  The chevron-back intent flips with the active direction
                  so users always see the correct semantic arrow.
                  Also: `-mr-1` (margin-right) → `-ms-1` (margin-inline-start)
                  so the negative margin pulls the icon toward the leading
                  edge of the row in both directions.
                */}
                <button
                  onClick={handleBackToList}
                  className="md:hidden p-1 -ms-1 text-white/60 hover:text-white"
                  aria-label={t('inbox.back_to_list')}
                >
                  <DirectionalIcon intent="chevron-back" className="w-5 h-5" aria-hidden="true" />
                </button>
                {selectedUser.avatar_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={selectedUser.avatar_url}
                    alt=""
                    className="w-8 h-8 rounded-full object-cover flex-shrink-0"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-cyan-400 to-violet-500 flex items-center justify-center text-xs font-bold text-white flex-shrink-0">
                    {(selectedUser.display_name || selectedUser.username || '?')[0]?.toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="font-medium text-white text-sm truncate">
                    {selectedUser.display_name || selectedUser.username}
                  </p>
                  <a
                    href={`/pro/${encodeURIComponent(selectedUser.username)}`}
                    className="text-[11px] text-white/60 hover:text-cyan-300 truncate"
                  >
                    @{selectedUser.username}
                  </a>
                </div>
              </div>

              {/* Thread */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {thread.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center px-6 gap-2 text-white/60">
                    <MessageSquare className="w-10 h-10 opacity-40" />
                    <p className="text-sm leading-relaxed">
                      {t('inbox.thread_empty_title')}<br />
                      {t('inbox.thread_empty_with').replace('{name}', selectedUser.display_name || selectedUser.username)}
                    </p>
                  </div>
                ) : (
                  thread.map((m) => {
                    const mine = m.sender_id === currentUserId
                    return (
                      <div key={m.id} className={`flex ${mine ? 'justify-start' : 'justify-end'}`}>
                        <div
                          className={`max-w-[75%] rounded-2xl px-4 py-2 text-sm ${
                            mine
                              ? 'bg-cyan-400/20 text-white border border-cyan-400/15'
                              : 'bg-white/10 text-white border border-white/5'
                          }`}
                        >
                          <p className="whitespace-pre-wrap break-words">{m.content}</p>
                          <p className="text-[10px] text-white/60 mt-1">
                            {formatRelativeDate(m.created_at, locale)}
                          </p>
                        </div>
                      </div>
                    )
                  })
                )}
                <div ref={bottomRef} />
              </div>

              {/* Composer */}
              <div className="p-4 border-t border-white/5">
                {sendError && (
                  <div
                    role="alert"
                    className="mb-2 text-xs text-red-300 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2"
                  >
                    {sendError}
                  </div>
                )}
                <div className="flex gap-2">
                  <input
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault()
                        send()
                      }
                    }}
                    placeholder={t('inbox.composer_placeholder')}
                    className="input-glass flex-1"
                    disabled={sending}
                    aria-label={t('inbox.composer_aria')}
                  />
                  <button
                    type="button"
                    onClick={send}
                    disabled={!content.trim() || sending}
                    className="btn-cyan p-2 disabled:opacity-50"
                    aria-label={t('inbox.send_btn')}
                  >
                    {sending
                      ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      : <Send className="w-4 h-4" aria-hidden="true" />}
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-white/55 gap-3 px-6 text-center">
              <MessageSquare className="w-12 h-12 opacity-40" />
              <p className="text-sm leading-relaxed">
                {t('inbox.no_thread_selected_title')}<br />
                <span className="text-white/60 text-xs">
                  {t('inbox.no_thread_selected_hint')}
                </span>
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
