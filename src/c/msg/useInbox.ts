'use client'

import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { createClient } from '@/lib/sb/client'
import { useTranslation } from '@/i18n/I18nProvider'
import type { ConversationMessage, ConversationProfile } from './MessagesClient'

/**
 * src/c/msg/useInbox.ts  (v0.11.106 — C-14)
 *
 * State and behaviour of the direct-message inbox, moved verbatim out of
 * `MessagesClient.tsx`: the draft recipient, realtime incoming messages,
 * conversations grouped by the other person, the open thread, mark as
 * read, and sending.
 *
 * Behaviour lock: `src/test/messages-client.render.test.tsx`.
 */

interface UseInboxArgs {
  initialMessages: ConversationMessage[]
  currentUserId: string
  initialRecipient: ConversationProfile | null
  /** v0.11.126 — the message box starts with this (a quote request draft). */
  initialText?: string
}

export function useInbox({ initialMessages, currentUserId, initialRecipient, initialText = '' }: UseInboxArgs) {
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
  const [content, setContent] = useState(initialRecipient ? initialText : '')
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
  }, [content, selected, sending, supabase, currentUserId, draftRecipient, t])

  return {
    t, locale, content, setContent, sending, sendError, bottomRef, mobileShowChat,
    conversations, thread, selected, selectedUser,
    handleSelect, handleBackToList, send,
  }
}
