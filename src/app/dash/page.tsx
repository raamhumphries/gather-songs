import { redirect } from 'next/navigation'
import Link from 'next/link'
import {
  Music2, Heart, MessageSquare, TrendingUp, Upload, Settings,
  MessageCircle, ArrowLeft, ArrowDownLeft, ArrowUpRight, Bell,
} from 'lucide-react'
import { createClient } from '@/lib/sb/server'
import { DashboardClient, type DashboardNotification } from '@/c/msg/DashboardClient'
import { formatRelativeDate } from '@/lib/utils'
import type { Profile, Notification } from '@/t/database'

// ────────────────────────────────────────────────────────────
// Local types for joined query shapes. The Supabase typed client can
// collapse joined rows to `never` so we cast at the boundary (the project
// convention; see .ai-context.md).
// ────────────────────────────────────────────────────────────
type ProfileLite = Pick<Profile, 'id' | 'username' | 'display_name' | 'avatar_url'>

type RecentMessage = {
  id: string
  sender_id: string
  recipient_id: string
  content: string
  is_read: boolean
  created_at: string
  sender: ProfileLite
  recipient: ProfileLite
}

type ProfileForDash = { display_name: string | null; username: string | null }

export default async function DashboardPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/?auth=login')

  // ── Parallel fan-out of everything the dashboard needs ───────────────
  const [
    { count: songCount },
    { count: saveCount },
    { count: suggestionCount },
    { count: unreadMessageCount },
    profileRes,
    notificationsRes,
    recentMessagesRes,
  ] = await Promise.all([
    supabase.from('songs').select('id', { count: 'exact', head: true }).eq('owner_id', user.id),
    supabase.from('song_saves').select('id', { count: 'exact', head: true }).eq('user_id', user.id),
    supabase.from('song_suggestions').select('id', { count: 'exact', head: true }).eq('author_id', user.id),
    supabase
      .from('messages')
      .select('id', { count: 'exact', head: true })
      .eq('recipient_id', user.id)
      .eq('is_read', false),
    supabase
      .from('profiles')
      .select('display_name, username')
      .eq('id', user.id)
      .single(),
    supabase
      .from('notifications')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(15),
    supabase
      .from('messages')
      .select(`
        id, sender_id, recipient_id, content, is_read, created_at,
        sender:sender_id (id, username, display_name, avatar_url),
        recipient:recipient_id (id, username, display_name, avatar_url)
      `)
      .or(`sender_id.eq.${user.id},recipient_id.eq.${user.id}`)
      .order('created_at', { ascending: false })
      .limit(8),
  ])

  const profile = profileRes.data as ProfileForDash | null
  const notifications = (notificationsRes.data ?? []) as unknown as DashboardNotification[]
  const recentMessages = (recentMessagesRes.data ?? []) as unknown as RecentMessage[]

  const stats = [
    {
      label: 'הודעות לא נקראו',
      value: unreadMessageCount ?? 0,
      icon: MessageCircle,
      color: 'text-cyan-400',
      href: '/inbox',
      priority: (unreadMessageCount ?? 0) > 0,
    },
    { label: 'השירים שלי', value: songCount ?? 0, icon: Music2, color: 'text-violet-400', href: '/mine' },
    { label: 'שמורים', value: saveCount ?? 0, icon: Heart, color: 'text-red-400', href: '/favs' },
    { label: 'הצעות שנשלחו', value: suggestionCount ?? 0, icon: MessageSquare, color: 'text-lime-300', href: '/mine' },
  ]

  const quickLinks = [
    { label: 'העלה שיר חדש', href: '/songs/new', icon: Upload, desc: 'שתף את היצירה שלך' },
    { label: 'גלה שירים', href: '/songs', icon: TrendingUp, desc: 'מצא שיתופי פעולה' },
    { label: 'עריכת פרופיל', href: profile?.username ? `/pro/${profile.username}/edit` : '/dash', icon: Settings, desc: 'עדכן את הפרופיל שלך' },
  ]

  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-white">
          שלום, {profile?.display_name || profile?.username} 👋
        </h1>
        <p className="text-white/50 mt-1">הדשבורד האישי שלך</p>
      </div>

      {/* ── Stats ─────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-8">
        {stats.map((s) => (
          <Link
            key={s.label}
            href={s.href}
            className={`glass rounded-2xl p-4 border transition-all group ${
              s.priority
                ? 'border-cyan-400/30 hover:border-cyan-400/50'
                : 'border-white/5 hover:border-white/20'
            }`}
          >
            <div className={`${s.color} mb-2`}>
              <s.icon className="w-5 h-5" />
            </div>
            <div className="text-2xl font-bold text-white mb-1">{s.value}</div>
            <div className="text-xs text-white/50">{s.label}</div>
          </Link>
        ))}
      </div>

      {/* ── Main grid: notifications + recent messages ───────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-8">
        {/* Notifications panel — interactive (client) */}
        <DashboardClient
          currentUserId={user.id}
          currentUsername={profile?.username ?? null}
          initialNotifications={notifications}
        />

        {/* Recent messages panel — server-rendered list of latest activity */}
        <RecentMessagesPanel
          currentUserId={user.id}
          messages={recentMessages}
        />
      </div>

      {/* ── Quick actions ─────────────────────────────────────────────── */}
      <div className="glass rounded-2xl p-6">
        <h2 className="font-semibold text-white mb-4">פעולות מהירות</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {quickLinks.map((l) => (
            <Link
              key={l.label}
              href={l.href}
              className="flex items-center gap-3 p-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/5 hover:border-white/20 transition-all"
            >
              <div className="w-9 h-9 rounded-lg bg-cyan-400/10 flex items-center justify-center">
                <l.icon className="w-4 h-4 text-cyan-400" />
              </div>
              <div>
                <p className="text-sm font-medium text-white">{l.label}</p>
                <p className="text-xs text-white/40">{l.desc}</p>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  )
}

// ────────────────────────────────────────────────────────────
// RecentMessagesPanel — last few sent and received messages, marked with
// direction arrows so the user can scan at a glance who wrote to whom.
// Server-rendered (no interactivity beyond a Link click); the inbox itself
// handles compose, mark-as-read, realtime, etc.
// ────────────────────────────────────────────────────────────
function RecentMessagesPanel({
  currentUserId,
  messages,
}: {
  currentUserId: string
  messages: RecentMessage[]
}) {
  return (
    <div className="glass rounded-2xl p-5">
      <div className="flex items-center justify-between mb-4 pb-3 border-b border-white/5">
        <h2 className="text-base font-semibold text-white flex items-center gap-2">
          <MessageCircle className="w-4 h-4 text-violet-400" />
          הודעות אחרונות
        </h2>
        <Link
          href="/inbox"
          className="text-xs text-violet-300 hover:text-violet-200 transition-colors flex items-center gap-1"
        >
          לכל ההודעות
          <ArrowLeft className="w-3 h-3" />
        </Link>
      </div>

      {messages.length === 0 ? (
        <div className="py-10 text-center text-white/40 text-sm flex flex-col items-center gap-2">
          <MessageCircle className="w-8 h-8 opacity-30" />
          עוד אין הודעות.<br />
          <span className="text-xs text-white/30">
            פתח/י את "חפש שותפים" או "מפת יוצרים" כדי לפנות ליוצר.
          </span>
        </div>
      ) : (
        <ul className="space-y-1.5">
          {messages.map((m) => {
            const incoming = m.recipient_id === currentUserId
            const other = incoming ? m.sender : m.recipient
            if (!other?.username) return null
            const unread = incoming && !m.is_read
            // /inbox?to=<other-user-id> pre-selects the thread.
            const href = `/inbox?to=${other.id}`
            return (
              <li key={m.id}>
                <Link
                  href={href}
                  className={`flex items-start gap-3 p-3 rounded-xl border transition-colors ${
                    unread
                      ? 'bg-cyan-400/[0.06] border-cyan-400/15 hover:bg-cyan-400/[0.1]'
                      : 'bg-transparent border-white/[0.04] hover:bg-white/[0.04]'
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
                    <span className="w-9 h-9 rounded-full bg-gradient-to-br from-cyan-400 to-violet-500 flex items-center justify-center text-sm font-bold text-white flex-shrink-0">
                      {(other.display_name || other.username)[0]?.toUpperCase()}
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      {incoming ? (
                        <ArrowDownLeft
                          className="w-3 h-3 text-cyan-300 flex-shrink-0"
                          aria-label="הודעה נכנסת"
                        />
                      ) : (
                        <ArrowUpRight
                          className="w-3 h-3 text-violet-300 flex-shrink-0"
                          aria-label="הודעה יוצאת"
                        />
                      )}
                      <p
                        className={`text-sm truncate ${
                          unread ? 'text-white font-medium' : 'text-white/80'
                        }`}
                      >
                        {other.display_name || other.username}
                      </p>
                      {unread && (
                        <span
                          aria-hidden="true"
                          className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                          style={{ background: 'var(--cyan)' }}
                        />
                      )}
                    </div>
                    <p className="text-xs text-white/50 truncate mt-0.5">{m.content}</p>
                    <p className="text-[10px] text-white/30 mt-1">
                      {formatRelativeDate(m.created_at)}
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
