'use client'

import type { useInbox } from './useInbox'

/**
 * src/c/msg/ConversationList.tsx  (v0.11.106 — C-14)
 *
 * The inbox sidebar — one row per person (avatar, name, last message or
 * "draft", unread count) — moved verbatim out of `MessagesClient.tsx`.
 */

export function ConversationList({ inbox }: { inbox: ReturnType<typeof useInbox> }) {
  const { t, conversations, selected, mobileShowChat, handleSelect } = inbox
  return (
    <>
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
    </>
  )
}
