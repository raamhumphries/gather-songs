'use client'

import { Send, MessageSquare, Loader2 } from 'lucide-react'
import { DirectionalIcon } from '@/c/ui/DirectionalIcon'
import { formatRelativeDate } from '@/lib/utils'
import { localePath } from '@/lib/seo'
import type { useInbox } from './useInbox'

/**
 * src/c/msg/ChatPane.tsx  (v0.11.106 — C-14)
 *
 * The open conversation — header, thread and composer, or the "pick a
 * conversation" placeholder — moved verbatim out of `MessagesClient.tsx`.
 */

export function ChatPane({ inbox, currentUserId }: { inbox: ReturnType<typeof useInbox>; currentUserId: string }) {
  const {
    t, locale, content, setContent, sending, sendError, bottomRef, mobileShowChat,
    thread, selected, selectedUser, handleBackToList, send,
  } = inbox
  return (
    <>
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
                    href={localePath(`/pro/${encodeURIComponent(selectedUser.username)}`, locale)}
                    className="text-[11px] text-white/60 hover:text-cyan-300 truncate"
                  >
                    {/* v0.11.108 (§0.11.108-A) — an isolated LTR run, so RTL pages show "@name", not "name@". */}
                    <span dir="ltr">@{selectedUser.username}</span>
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
                <div className="flex items-end gap-2">
                  {/* v0.11.126 — several lines (a quote request arrives as a
                      draft with line breaks); Enter sends, Shift+Enter adds a
                      line. Grows up to 6 rows. */}
                  <textarea
                    rows={Math.min(6, Math.max(1, content.split('\n').length))}
                    dir="auto"
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault()
                        send()
                      }
                    }}
                    placeholder={t('inbox.composer_placeholder')}
                    className="input-glass flex-1 resize-none"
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
    </>
  )
}
