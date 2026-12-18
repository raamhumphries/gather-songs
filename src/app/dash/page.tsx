import { redirect } from 'next/navigation'
import type { Metadata } from 'next'
import Link from 'next/link'
import {
  Music2, Heart, MessageSquare, TrendingUp, Upload, Settings,
  MessageCircle,
} from 'lucide-react'
import { createClient } from '@/lib/sb/server'
import { DashboardClient, type DashboardNotification } from '@/c/msg/DashboardClient'
import { DirectionalIcon } from '@/c/ui/DirectionalIcon'
import { ContractNamesNotice } from '@/c/sng/ContractNamesNotice'
import { DashMatches } from '@/c/dash/DashMatches'
import { getDashMatches } from '@/lib/matchingData'
import { TaglinePrompt } from '@/c/dash/TaglinePrompt'
import { UsernamePrompt } from '@/c/dash/UsernamePrompt'
import { getProfileExtras } from '@/lib/profileExtras'
import { getUsernameState } from '@/lib/usernameChange'
import { DashOpenCalls } from '@/c/dash/DashOpenCalls'
import { getOpenCallsFor } from '@/lib/openCall'
import { DashFollowing } from '@/c/dash/DashFollowing'
import { getFollowStats, getFollowingSongs } from '@/lib/follow'
import { formatRelativeDate } from '@/lib/utils'
import { getServerT } from '@/i18n/serverT'
import { buildAuthRedirectUrl } from '@/lib/constants'
import { buildPageMetadata, localePath } from '@/lib/seo'
import type { Profile } from '@/t/database'

// Per-route browser title — v0.11.59. The dashboard is gated; guests are
// redirected via the page body. Metadata still resolves before the
// redirect runs, so we set a title regardless — Next.js discards the
// metadata when the response becomes a redirect anyway.
//
// v0.11.69 — SEO Foundation Phase 1. Canonical still emitted (it's correct
// even for owner-only content: the URL identity is stable), but the
// disallow in `robots.ts` keeps crawlers out of this private route.
export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getServerT()
  return buildPageMetadata({
    title: t('meta.dash.title'),
    description: t('meta.dash.description'),
    brand: t('meta.brand_suffix'),
    canonical: '/dash',
    locale,
  })
}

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
  // v0.11.67 — guest redirect carries reason + returnTo so the auth
  // modal explains the dashboard gate and returns the user here.
  // v0.11.75 — `locale` threaded into `buildAuthRedirectUrl` so the
  // auth modal opens on the same-language URL prefix the guest was on.
  const { t, locale } = await getServerT()
  if (!user) redirect(buildAuthRedirectUrl('view-dashboard', '/dash', locale))

  // ── Parallel fan-out of everything the dashboard needs ───────────────
  const [
    { count: songCount },
    { count: saveCount },
    { count: suggestionCount },
    { count: unreadMessageCount },
    profileRes,
    notificationsRes,
    recentMessagesRes,
    matches,
    extras,
    usernameState,
    followSelf,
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
    // v0.11.114 — "matches for you" (expertise ↔ looking-for, both ways).
    getDashMatches(supabase, user.id),
    // v0.11.116 — has this member written their "about me" line? (m024)
    getProfileExtras(supabase, [user.id]),
    // v0.11.143 — has this member chosen their own @handle? (m034)
    // Its own query: before m034 the two columns don't exist, and the
    // dashboard must still render.
    getUsernameState(supabase, user.id),
    // v0.11.148 (CRS-1) — do I follow anyone? (m036; NO_FOLLOW before it)
    getFollowStats(supabase, user.id),
  ])

  const profile = profileRes.data as ProfileForDash | null
  const notifications = (notificationsRes.data ?? []) as unknown as DashboardNotification[]

  // v0.11.148 — a new_follower notification opens the follower's profile.
  // Its reference_id is the follower; read their CURRENT @handle (it may
  // have changed, U-9). At most the 15 notifications above, so a bounded list.
  const followerIds = [...new Set(notifications
    .filter((n) => n.type === 'new_follower' && n.reference_id)
    .map((n) => n.reference_id as string))]

  // Three reads that need only what is loaded above — in parallel.
  const [openCalls, followingSongs, followersRes] = await Promise.all([
    // v0.11.118 (#7) — open calls asking for one of my roles (m025; null before it).
    getOpenCallsFor(supabase, user.id, matches.myExpertise),
    // v0.11.148 (CRS-1) — the newest songs of the people I follow (only if I follow someone).
    followSelf.supported && followSelf.following > 0 ? getFollowingSongs(supabase, user.id) : Promise.resolve(null),
    followerIds.length > 0
      ? supabase.from('profiles').select('id, username').in('id', followerIds)
      : Promise.resolve({ data: [] as { id: string; username: string | null }[] }),
  ])
  const followerHandles: Record<string, string> = {}
  for (const f of (followersRes.data ?? []) as { id: string; username: string | null }[]) {
    if (f.username) followerHandles[f.id] = f.username
  }
  const recentMessages = (recentMessagesRes.data ?? []) as unknown as RecentMessage[]

  const stats = [
    {
      label: t('dash.stat_unread_messages'),
      value: unreadMessageCount ?? 0,
      icon: MessageCircle,
      color: 'text-cyan-400',
      href: localePath('/inbox', locale),
      priority: (unreadMessageCount ?? 0) > 0,
    },
    { label: t('dash.stat_my_songs'),         value: songCount ?? 0,       icon: Music2,         color: 'text-violet-400', href: localePath('/mine', locale) },
    { label: t('dash.stat_saved'),            value: saveCount ?? 0,       icon: Heart,          color: 'text-red-400',    href: localePath('/favs', locale) },
    // v0.11.145 (§0.11.145-A) — was localePath('/mine'): the card counted
    // the suggestions this member SENT on other people's songs, and opened
    // their own songs, where none of them can appear. /sugg is the list.
    { label: t('dash.stat_suggestions_sent'), value: suggestionCount ?? 0, icon: MessageSquare,  color: 'text-lime-300',   href: localePath('/sugg', locale) },
  ]

  const quickLinks = [
    { label: t('dash.quick_upload_label'),   href: localePath('/songs/new', locale), icon: Upload,     desc: t('dash.quick_upload_desc') },
    { label: t('dash.quick_discover_label'), href: localePath('/songs', locale),     icon: TrendingUp, desc: t('dash.quick_discover_desc') },
    { label: t('dash.quick_edit_label'),     href: localePath(profile?.username ? `/pro/${profile.username}/edit` : '/dash', locale), icon: Settings, desc: t('dash.quick_edit_desc') },
  ]

  const displayedName = profile?.display_name || profile?.username || ''

  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-white">
          {t('dash.greeting').replace('{name}', displayedName)}
        </h1>
        <p className="text-white/50 mt-1">{t('dash.subtitle')}</p>
      </div>

      {/* v0.11.110 (K-0) — the contract types were renamed; owners check theirs. */}
      {(songCount ?? 0) > 0 && <ContractNamesNotice />}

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

      {/* v0.11.143 (U-9) — ask for a handle until the member has chosen one.
          Above the tagline prompt on purpose: for anyone who signed up
          before m034 this is the line that is publishing part of their
          email address, so it is the more urgent of the two. */}
      {usernameState.supported && !usernameState.chosen && profile?.username && (
        <UsernamePrompt username={profile.username} />
      )}

      {/* v0.11.116 (U-7) — ask for the short "about me" line until it's written. */}
      {extras.supported && !extras.byId.get(user.id)?.tagline && (
        <TaglinePrompt userId={user.id} username={profile?.username ?? null} />
      )}

      {/* v0.11.114 — people looking for what I do, and people I'm looking for. */}
      {/* v0.11.118 (#7) — songs whose open call asks for what I do. */}
      {openCalls && <DashOpenCalls calls={openCalls} locale={locale} t={t} />}

      <DashMatches data={matches} username={profile?.username ?? null} locale={locale} t={t} />

      {followingSongs && <DashFollowing songs={followingSongs} locale={locale} t={t} />}

      {/* ── Main grid: notifications + recent messages ───────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-8">
        {/* Notifications panel — interactive (client) */}
        <DashboardClient
          currentUserId={user.id}
          currentUsername={profile?.username ?? null}
          initialNotifications={notifications}
          followerHandles={followerHandles}
        />

        {/* Recent messages panel — server-rendered list of latest activity */}
        <RecentMessagesPanel
          currentUserId={user.id}
          messages={recentMessages}
          locale={locale}
          labels={{
            heading: t('dash.recent_messages_title'),
            all: t('dash.recent_messages_all'),
            empty: t('dash.recent_messages_empty'),
            emptyHint: t('dash.recent_messages_empty_hint'),
            incomingAria: t('a11y.incoming_message'),
            outgoingAria: t('a11y.outgoing_message'),
          }}
        />      </div>

      {/* ── Quick actions ─────────────────────────────────────────────── */}
      <div className="glass rounded-2xl p-6">
        <h2 className="font-semibold text-white mb-4">{t('dash.quick_actions_title')}</h2>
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
                <p className="text-xs text-white/60">{l.desc}</p>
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
//
// v0.11.56 — `labels` prop carries pre-translated strings so the panel
// itself stays sync (it's still a server component invoked from a server
// page, but receiving pre-resolved strings keeps it cleanly decoupled
// from the i18n loader).
// ────────────────────────────────────────────────────────────
function RecentMessagesPanel({
  currentUserId,
  messages,
  locale,
  labels,
}: {
  currentUserId: string
  messages: RecentMessage[]
  /** Active locale — threaded through so `formatRelativeDate` renders
   *  in the user's language. v0.11.58. */
  locale: 'he' | 'en'
  labels: {
    heading: string
    all: string
    empty: string
    emptyHint: string
    incomingAria: string
    outgoingAria: string
  }
}) {
  return (
    <div className="glass rounded-2xl p-5">
      <div className="flex items-center justify-between mb-4 pb-3 border-b border-white/5">
        <h2 className="text-base font-semibold text-white flex items-center gap-2">
          <MessageCircle className="w-4 h-4 text-violet-400" />
          {labels.heading}
        </h2>
        <Link
          href={localePath('/inbox', locale)}
          className="text-xs text-violet-300 hover:text-violet-200 transition-colors flex items-center gap-1"
        >
          {labels.all}
          {/* v0.11.57 — `ArrowLeft` → `DirectionalIcon` (`forward`). */}
          <DirectionalIcon intent="forward" className="w-3 h-3" />
        </Link>
      </div>

      {messages.length === 0 ? (
        <div className="py-10 text-center text-white/60 text-sm flex flex-col items-center gap-2">
          <MessageCircle className="w-8 h-8 opacity-30" />
          {labels.empty}<br />
          <span className="text-xs text-white/55">
            {labels.emptyHint}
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
            // v0.11.75 — wrap through localePath to preserve locale prefix.
            const href = localePath(`/inbox?to=${other.id}`, locale)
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
                      {/* v0.11.57 — direction-aware diagonal arrows.
                          `ArrowDownLeft` (incoming RTL) and `ArrowUpRight`
                          (outgoing RTL) were hardcoded; in LTR they now
                          render as `ArrowDownRight` / `ArrowUpLeft` via
                          `DirectionalIcon` so the visual "arriving" /
                          "leaving" cue continues to match the reader's
                          natural reading direction. */}
                      {incoming ? (
                        <DirectionalIcon
                          intent="message-incoming"
                          className="w-3 h-3 text-cyan-300 flex-shrink-0"
                          aria-label={labels.incomingAria}
                        />
                      ) : (
                        <DirectionalIcon
                          intent="message-outgoing"
                          className="w-3 h-3 text-violet-300 flex-shrink-0"
                          aria-label={labels.outgoingAria}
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
                    <p className="text-[10px] text-white/55 mt-1">
                      {formatRelativeDate(m.created_at, locale)}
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
