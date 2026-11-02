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
 *
 * v0.11.106 (C-14): state + behaviour → `useInbox.ts`, the sidebar →
 * `ConversationList.tsx`, the open conversation → `ChatPane.tsx`.
 * Behaviour lock: `src/test/messages-client.render.test.tsx`.
 */

import { useInbox } from './useInbox'
import { ConversationList } from './ConversationList'
import { ChatPane } from './ChatPane'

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
  /** v0.11.126 — a draft for the message box (`/inbox?to=…&text=…`). */
  initialText?: string
}

export function MessagesClient({
  messages: initialMessages,
  currentUserId,
  initialRecipient = null,
  initialText = '',
}: MessagesClientProps) {
  const inbox = useInbox({ initialMessages, currentUserId, initialRecipient, initialText })

  return (
    <div className="glass rounded-2xl overflow-hidden" style={{ height: '70vh', minHeight: 480 }}>
      <div className="flex h-full">
        <ConversationList inbox={inbox} />

        <ChatPane inbox={inbox} currentUserId={currentUserId} />
      </div>
    </div>
  )
}
