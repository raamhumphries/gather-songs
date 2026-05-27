'use client'

import { useState, useEffect, useCallback } from 'react'
import { MessageSquare, Send } from 'lucide-react'
import { createClient } from '@/lib/sb/client'
import { formatRelativeDate } from '@/lib/utils'
import { GuestPrompt } from '@/c/ui/GuestPrompt'

interface Suggestion {
  id: string
  content: string
  suggestion_type: string
  created_at: string
  file_url?: string
  profiles: { username: string; display_name: string; avatar_url?: string }
}

interface SongSuggestionsProps {
  songId: string
  currentUserId?: string
  /**
   * Whether the viewer is authenticated. Treated separately from
   * `currentUserId` so we can show the guest prompt even before the
   * user object has resolved on the client.
   */
  isAuthenticated?: boolean
}

const TYPE_LABELS: Record<string, string> = {
  arrangement: 'עיבוד',
  mixing: 'מיקס',
  lyrics: 'מילים',
  melody: 'מנגינה',
  general: 'כללי',
}

export function SongSuggestions({
  songId,
  currentUserId,
  isAuthenticated,
}: SongSuggestionsProps) {
  const [suggestions, setSuggestions] = useState<Suggestion[]>([])
  const [loading, setLoading] = useState(true)
  const [content, setContent] = useState('')
  const [type, setType] = useState('general')
  const [sending, setSending] = useState(false)
  const supabase = createClient()

  // If `isAuthenticated` wasn't supplied explicitly, fall back to
  // "user id is present" — keeps the prop optional for callers that
  // haven't been updated yet.
  const canPost = isAuthenticated ?? !!currentUserId

  const loadSuggestions = useCallback(async () => {
    const { data } = await supabase
      .from('song_suggestions')
      .select('*, profiles:author_id (username, display_name, avatar_url)')
      .eq('song_id', songId)
      .order('created_at', { ascending: false })
    setSuggestions((data as Suggestion[]) ?? [])
    setLoading(false)
  }, [songId, supabase])

  useEffect(() => {
    loadSuggestions()
  }, [loadSuggestions])

  async function submit() {
    if (!content.trim() || !currentUserId) return
    setSending(true)
    await supabase.from('song_suggestions').insert({
      song_id: songId,
      author_id: currentUserId,
      content: content.trim(),
      suggestion_type: type,
    } as never)
    setContent('')
    await loadSuggestions()
    setSending(false)
  }

  return (
    <div className="space-y-6">
      <h3 className="font-semibold text-white flex items-center gap-2">
        <MessageSquare className="w-5 h-5 text-cyan-400" />
        הצעות ({suggestions.length})
      </h3>

      {canPost && currentUserId ? (
        <div className="glass rounded-2xl p-4 space-y-3">
          <div className="flex gap-2 flex-wrap">
            {Object.entries(TYPE_LABELS).map(([k, v]) => (
              <button
                key={k}
                type="button"
                onClick={() => setType(k)}
                className={`px-3 py-1 rounded-full text-xs border transition-all ${
                  type === k
                    ? 'bg-cyan-400/20 border-cyan-400/50 text-cyan-300'
                    : 'bg-white/5 border-white/10 text-white/50 hover:border-white/30'
                }`}
              >
                {v}
              </button>
            ))}
          </div>
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="כתוב הצעה, רעיון, או הערה..."
            rows={3}
            className="input-glass w-full resize-none"
            aria-label="תוכן ההצעה"
          />
          <div className="flex justify-end">
            <button
              type="button"
              onClick={submit}
              disabled={sending || !content.trim()}
              className="btn-cyan flex items-center gap-2 disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              שלח הצעה
            </button>
          </div>
        </div>
      ) : (
        <GuestPrompt
          action="להוסיף הצעה או תגובה לשיר"
          variant="banner"
          icon={<MessageSquare className="w-4 h-4 text-cyan-300" aria-hidden="true" />}
        />
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2].map((i) => (
            <div key={i} className="glass rounded-xl p-4 space-y-2">
              <div className="skeleton h-4 w-1/3 rounded" />
              <div className="skeleton h-3 w-full rounded" />
            </div>
          ))}
        </div>
      ) : suggestions.length === 0 ? (
        <p className="text-white/40 text-center py-8">אין הצעות עדיין — היה הראשון!</p>
      ) : (
        <div className="space-y-3">
          {suggestions.map((s) => (
            <div key={s.id} className="glass rounded-xl p-4 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-full bg-gradient-to-br from-cyan-400 to-violet-500 flex items-center justify-center text-xs font-bold text-white">
                    {(s.profiles.display_name || s.profiles.username)?.[0]?.toUpperCase()}
                  </div>
                  <span className="text-sm font-medium text-white/80">
                    {s.profiles.display_name || s.profiles.username}
                  </span>
                  <span className="badge text-xs">{TYPE_LABELS[s.suggestion_type] || s.suggestion_type}</span>
                </div>
                <span className="text-xs text-white/30">{formatRelativeDate(s.created_at)}</span>
              </div>
              <p className="text-white/70 text-sm leading-relaxed">{s.content}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
