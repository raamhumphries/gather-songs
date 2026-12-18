'use client'

/**
 * DashboardClient — interactive bits of the dashboard.
 *
 * The dashboard is server-rendered for fast initial paint; this client
 * island handles the actions that need a browser context:
 *  - "Mark all as read" for the notifications list
 *  - Single-notification dismissal (click to mark read + navigate)
 *  - A small spinner so the user knows the request is in flight
 *
 * It also subscribes to Supabase Realtime so a new notification arriving
 * while the user is sitting on the dashboard appears without a refresh.
 *
 * 0.11.42 changes:
 *   - Added `new_creator_review` to TYPE_ICON / TYPE_ACCENT.
 *   - `targetHref()` now handles `new_creator_review` by routing to the
 *     viewer's OWN profile page anchored to the reviews list
 *     (`/pro/{currentUsername}#reviews`). This needs the username, so
 *     `DashboardClientProps` now requires `currentUsername`.
 *   - `new_suggestion` and `new_rating` route to `/songs/{reference_id}`
 *     just like before — this works as-is now that m011/m012 actually
 *     populate those notification rows. (Until 0.11.42 nothing was
 *     writing them.)
 */

import { useState, useEffect, useMemo, useCallback } from 'react'
import { LLink as Link } from '@/c/ui/LLink'
import { useRouter } from 'next/navigation'
import {
  Bell, Check, MessageCircle, Star, MessageSquare,
  Bookmark, UserPlus, Loader2, Sparkles, PenLine, FileSignature, HardDrive,
} from 'lucide-react'
import { createClient } from '@/lib/sb/client'
import { formatRelativeDate } from '@/lib/utils'
import { useTranslation } from '@/i18n/I18nProvider'
import type { Notification } from '@/t/database'

// No extra fields right now, but kept as an alias so future joins
// (e.g. sender profile for `new_message`) plug in cleanly.
export type DashboardNotification = Notification

interface DashboardClientProps {
  currentUserId: string
  /** Required for the new_creator_review notification — the click target
   *  is the viewer's OWN profile (`/pro/{currentUsername}#reviews`).
   *  Without this prop, those notifications would route to /dash
   *  (the fallback). Always available on the dashboard page itself. */
  currentUsername: string | null
  initialNotifications: DashboardNotification[]
  /** v0.11.148 — follower id → their current @handle, for new_follower links. */
  followerHandles?: Record<string, string>
}

const TYPE_ICON: Record<string, typeof Bell> = {
  new_message: MessageCircle,
  new_suggestion: MessageSquare,
  new_rating: Star,
  song_saved: Bookmark,
  new_follower: UserPlus,
  new_creator_review: Sparkles,
  new_lyrics_version: PenLine, // v0.11.95 — m023
  agreement_request: FileSignature, // v0.11.121 — m027
  agreement_response: FileSignature,
  storage_warning: HardDrive, // v0.11.135 — m032, the operator only
}

const TYPE_ACCENT: Record<string, string> = {
  new_message: 'text-cyan-300',
  new_suggestion: 'text-violet-300',
  new_rating: 'text-amber-300',
  song_saved: 'text-pink-300',
  new_follower: 'text-lime-300',
  new_creator_review: 'text-cyan-300',
  new_lyrics_version: 'text-cyan-300',
  agreement_request: 'text-lime-300',
  agreement_response: 'text-lime-300',
  storage_warning: 'text-amber-300',
}

/** Where should a click on this notification take the user? */
function targetHref(n: DashboardNotification, currentUsername: string | null, followerHandles: Record<string, string> = {}): string {
  switch (n.type) {
    case 'new_message':
      // A message notification's reference_id is the message row. We don't
      // have a direct message-permalink, so route to the inbox — the latest
      // conversation surfaces at the top.
      return '/inbox'
    case 'new_suggestion':
    case 'new_rating':
      // reference_id is the song id; reference_type is 'song' (set by the
      // m011 / m012 triggers — see those migrations for the rationale).
      return n.reference_id ? `/songs/${n.reference_id}` : '/mine'
    case 'song_saved':
    case 'new_lyrics_version': // reference_id = the new version (m023)
      return n.reference_id ? `/songs/${n.reference_id}` : '/mine'
    case 'agreement_request':  // v0.11.121 — reference_id = the song (m027)
    case 'agreement_response':
      return n.reference_id ? `/songs/${n.reference_id}?tab=agreement` : '/dash'
    case 'new_follower': {
      // v0.11.148 (m036) — reference_id = the follower; their profile.
      const handle = n.reference_id ? followerHandles[n.reference_id] : undefined
      return handle ? `/pro/${handle}` : '/dash'
    }
    case 'new_creator_review':
      // The reviewee (= the user reading this notification) wants to see
      // the new review on their own profile, scrolled to the reviews
      // section. We need the viewer's username for that route.
      return currentUsername ? `/pro/${currentUsername}#reviews` : '/dash'
    default:
      return '/dash'
  }
}

export function DashboardClient({
  currentUserId,
  currentUsername,
  initialNotifications,
  followerHandles,
}: DashboardClientProps) {
  // v0.11.58 — t() drives the visible strings, locale flows into the
  // relative-date formatter so timestamps read in the user's language.
  const { t, locale } = useTranslation()
  const [notifications, setNotifications] = useState<DashboardNotification[]>(initialNotifications)
  const [markingAll, setMarkingAll] = useState(false)
  const supabase = useMemo(() => createClient(), [])
  const router = useRouter()
  // v0.11.148 — handles of followers whose notification arrived live
  // (the server only resolved the ones it rendered).
  const [liveHandles, setLiveHandles] = useState<Record<string, string>>({})
  const handles = useMemo(() => ({ ...(followerHandles ?? {}), ...liveHandles }), [followerHandles, liveHandles])

  // When a fresh server render lands with a different initial list (e.g. the
  // user navigated away and back), resync.
  useEffect(() => {
    setNotifications(initialNotifications)
  }, [initialNotifications])

  // Live append on new notifications. Same caveat as the Navbar realtime
  // subscription — the recipient filter cuts the channel down to just this
  // user's rows, RLS still applies on top.
  useEffect(() => {
    const channel = supabase
      .channel(`dash-notifications:${currentUserId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${currentUserId}`,
        },
        (payload) => {
          const row = payload.new as DashboardNotification
          if (row.type === 'new_follower' && row.reference_id) {
            const followerId = row.reference_id
            void supabase.from('profiles').select('username').eq('id', followerId).maybeSingle().then(({ data }) => {
              const username = (data as { username: string | null } | null)?.username
              if (username) setLiveHandles((prev) => ({ ...prev, [followerId]: username }))
            })
          }
          setNotifications((prev) => {
            if (prev.some((n) => n.id === row.id)) return prev
            return [row, ...prev]
          })
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [currentUserId, supabase])

  const markAllAsRead = useCallback(async () => {
    if (markingAll) return
    const unreadIds = notifications.filter((n) => !n.is_read).map((n) => n.id)
    if (unreadIds.length === 0) return
    setMarkingAll(true)
    // Optimistic update.
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })))
    const { error } = await supabase
      .from('notifications')
      .update({ is_read: true } as never)
      .in('id', unreadIds)
    setMarkingAll(false)
    if (!error) {
      // Refresh the navbar badge (server re-renders with count=0).
      router.refresh()
    }
  }, [markingAll, notifications, supabase, router])

  const markOneAsRead = useCallback(
    async (id: string) => {
      const target = notifications.find((n) => n.id === id)
      if (!target || target.is_read) return
      // Optimistic.
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
      )
      await supabase
        .from('notifications')
        .update({ is_read: true } as never)
        .eq('id', id)
      // Best-effort badge refresh — fires off the navigation regardless.
      router.refresh()
    },
    [notifications, supabase, router]
  )

  const unreadCount = notifications.filter((n) => !n.is_read).length

  return (
    <div className="glass rounded-2xl p-5">
      <div className="flex items-center justify-between mb-4 pb-3 border-b border-white/5">
        <h2 className="text-base font-semibold text-white flex items-center gap-2">
          <Bell className="w-4 h-4 text-cyan-400" />
          {t('dash.recent_notifications')}
          {unreadCount > 0 && (
            <span
              className="text-[10px] font-bold rounded-full px-2 py-0.5"
              style={{
                background: 'var(--cyan)',
                color: '#03161A',
              }}
            >
              {unreadCount}
            </span>
          )}
        </h2>
        {unreadCount > 0 && (
          <button
            onClick={markAllAsRead}
            disabled={markingAll}
            className="text-xs text-cyan-300 hover:text-cyan-200 transition-colors flex items-center gap-1.5 disabled:opacity-60"
          >
            {markingAll ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : (
              <Check className="w-3 h-3" />
            )}
            {markingAll ? t('dashboard.marking_read') : t('dashboard.mark_all_read')}
          </button>
        )}
      </div>

      {notifications.length === 0 ? (
        <div className="py-10 text-center text-white/60 text-sm flex flex-col items-center gap-2">
          <Bell className="w-8 h-8 opacity-30" />
          {t('dashboard.no_notifications')}
          <span className="text-xs text-white/55 mt-1 max-w-xs leading-relaxed">
            {t('dashboard.no_notifications_hint')}
          </span>
        </div>
      ) : (
        <ul className="space-y-1.5">
          {notifications.map((n) => {
            const Icon = TYPE_ICON[n.type] ?? Bell
            const accent = TYPE_ACCENT[n.type] ?? 'text-white/60'
            const href = targetHref(n, currentUsername, handles)
            return (
              <li key={n.id}>
                <Link
                  href={href}
                  onClick={() => markOneAsRead(n.id)}
                  className={`flex items-start gap-3 p-3 rounded-xl border transition-colors ${
                    n.is_read
                      ? 'bg-transparent border-white/[0.04] hover:bg-white/[0.04]'
                      : 'bg-cyan-400/[0.06] border-cyan-400/15 hover:bg-cyan-400/[0.1]'
                  }`}
                >
                  <span
                    className={`flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center ${accent}`}
                    style={{
                      background: 'rgba(255,255,255,0.04)',
                      border: '1px solid rgba(255,255,255,0.06)',
                    }}
                  >
                    <Icon className="w-4 h-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p
                        className={`text-sm truncate ${
                          n.is_read ? 'text-white/70' : 'text-white font-medium'
                        }`}
                      >
                        {n.title}
                      </p>
                      {!n.is_read && (
                        <span
                          aria-hidden="true"
                          className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                          style={{ background: 'var(--cyan)' }}
                        />
                      )}
                    </div>
                    {n.body && (
                      <p className="text-xs text-white/60 truncate mt-0.5">{n.body}</p>
                    )}
                    <p className="text-[10px] text-white/55 mt-1">
                      {formatRelativeDate(n.created_at, locale)}
                    </p>
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
