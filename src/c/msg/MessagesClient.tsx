'use client'

import { useState, useEffect, useRef } from 'react'
import { Send, MessageSquare } from 'lucide-react'
import { createClient } from '@/lib/sb/client'
import { formatRelativeDate } from '@/lib/utils'

interface Profile { id: string; username: string; display_name: string; avatar_url?: string }
interface Message { id: string; content: string; created_at: string; sender_id: string; recipient_id: string; sender: Profile; recipient: Profile }

interface Props { messages: Message[]; currentUserId: string }

export function MessagesClient({ messages: initialMessages, currentUserId }: Props) {
  const [messages, setMessages] = useState(initialMessages)
  const [selected, setSelected] = useState<string | null>(null)
  const [content, setContent] = useState('')
  const supabase = createClient()
  const bottomRef = useRef<HTMLDivElement>(null)

  // Get unique conversations
  const conversations = Object.values(
    messages.reduce<Record<string, { other: Profile; last: Message }>>((acc, m) => {
      const other = m.sender_id === currentUserId ? m.recipient : m.sender
      if (!acc[other.id] || new Date(m.created_at) > new Date(acc[other.id].last.created_at)) {
        acc[other.id] = { other, last: m }
      }
      return acc
    }, {})
  ).sort((a, b) => new Date(b.last.created_at).getTime() - new Date(a.last.created_at).getTime())

  const thread = selected
    ? messages.filter((m) => (m.sender_id === currentUserId && m.recipient_id === selected) || (m.recipient_id === currentUserId && m.sender_id === selected)).sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
    : []

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [thread.length])

  async function send() {
    if (!content.trim() || !selected) return
    const { data } = await supabase
      .from('messages')
      .insert({ sender_id: currentUserId, recipient_id: selected, content: content.trim() } as never)
      .select('*, sender:sender_id (id, username, display_name, avatar_url), recipient:recipient_id (id, username, display_name, avatar_url)')
      .single()
    if (data) setMessages((prev) => [...prev, data as Message])
    setContent('')
  }

  const selectedUser = conversations.find((c) => c.other.id === selected)?.other

  return (
    <div className="glass rounded-2xl overflow-hidden" style={{ height: '70vh' }}>
      <div className="flex h-full">
        {/* Sidebar */}
        <div className="w-64 border-l border-white/5 flex flex-col flex-shrink-0">
          <div className="p-4 border-b border-white/5 text-sm font-semibold text-white/60">שיחות</div>
          <div className="flex-1 overflow-y-auto">
            {conversations.length === 0 && (
              <div className="p-4 text-center text-white/30 text-sm">אין שיחות עדיין</div>
            )}
            {conversations.map(({ other, last }) => (
              <button
                key={other.id}
                onClick={() => setSelected(other.id)}
                className={`w-full flex items-center gap-3 p-3 text-right transition-colors ${selected === other.id ? 'bg-cyan-400/10' : 'hover:bg-white/5'}`}
              >
                <div className="w-9 h-9 rounded-full bg-gradient-to-br from-cyan-400 to-violet-500 flex items-center justify-center text-sm font-bold text-white flex-shrink-0">
                  {(other.display_name || other.username)?.[0]?.toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-white truncate">{other.display_name || other.username}</p>
                  <p className="text-xs text-white/40 truncate">{last.content}</p>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Chat area */}
        <div className="flex-1 flex flex-col min-w-0">
          {selected && selectedUser ? (
            <>
              <div className="p-4 border-b border-white/5 font-medium text-white text-sm">
                {selectedUser.display_name || selectedUser.username}
              </div>
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {thread.map((m) => {
                  const mine = m.sender_id === currentUserId
                  return (
                    <div key={m.id} className={`flex ${mine ? 'justify-start' : 'justify-end'}`}>
                      <div className={`max-w-[70%] rounded-2xl px-4 py-2 text-sm ${mine ? 'bg-cyan-400/20 text-white' : 'bg-white/10 text-white'}`}>
                        <p>{m.content}</p>
                        <p className="text-xs text-white/30 mt-1">{formatRelativeDate(m.created_at)}</p>
                      </div>
                    </div>
                  )
                })}
                <div ref={bottomRef} />
              </div>
              <div className="p-4 border-t border-white/5 flex gap-2">
                <input
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), send())}
                  placeholder="כתוב הודעה..."
                  className="input-glass flex-1"
                />
                <button onClick={send} disabled={!content.trim()} className="btn-cyan p-2">
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-white/30">
              <MessageSquare className="w-12 h-12 mb-3" />
              <p>בחר שיחה כדי להתחיל</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
