import { redirect } from 'next/navigation'
import type { Metadata } from 'next'
import { createClient } from '@/lib/sb/server'
import { MessagesClient, type ConversationProfile, type ConversationMessage } from '@/c/msg/MessagesClient'
import { getServerT } from '@/i18n/serverT'
import { buildAuthRedirectUrl } from '@/lib/constants'
import { draftFromParam } from '@/lib/services'
import { buildPageMetadata } from '@/lib/seo'

interface InboxPageProps {
  // Next.js 15 — searchParams is a Promise that must be awaited.
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

// Per-route browser title — v0.11.59.
// v0.11.69 — SEO Foundation Phase 1. Canonical is `/inbox` (no query
// string) — `?to=…` is conversation-targeting state, not a separate
// indexable URL.
export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getServerT()
  return buildPageMetadata({
    title: t('meta.inbox.title'),
    description: t('meta.inbox.description'),
    brand: t('meta.brand_suffix'),
    canonical: '/inbox',
    locale,
  })
}

export default async function MessagesPage({ searchParams }: InboxPageProps) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  const { t, locale } = await getServerT()
  // Preserve `?to=…` through the auth flow so when the guest finishes
  // registering they land back at the right person.
  const sp = await searchParams
  const rawTo = sp.to
  const toParam = Array.isArray(rawTo) ? rawTo[0] : rawTo
  // v0.11.126 — `?text=` fills in the message box (the profile's "request
  // a quote"); the person still reads it and presses send.
  const draft = draftFromParam(sp.text)
  if (!user) {
    // v0.11.67 — switched from `reason=contact` (legacy generic
    // sign-in copy) to the new `message-creator` reason from the
    // AuthRedirectReason union. Both render via mapAuthReason() in
    // AuthModalTrigger, but `message-creator` carries the dedicated
    // aria-label and aligns with the convention used by the other
    // five server redirects ('upload-song', 'edit-song', etc.).
    // returnTo includes the `?to=…` param so the guest lands on the
    // exact conversation they were trying to open after sign-in.
    // v0.11.75 — `locale` threaded so returnTo is the locale-prefixed
    // path.
    const returnTo = toParam
      ? `/inbox?to=${encodeURIComponent(toParam)}${draft ? `&text=${encodeURIComponent(draft)}` : ''}`
      : '/inbox'
    redirect(buildAuthRedirectUrl('message-creator', returnTo, locale))
  }

  // Load every message where the user is sender OR recipient, plus the joined
  // profile data for both endpoints. RLS already restricts visibility to the
  // two participants — this query is safe.
  const { data: conversations } = await supabase
    .from('messages')
    .select(`
      *,
      sender:sender_id (id, username, display_name, avatar_url),
      recipient:recipient_id (id, username, display_name, avatar_url)
    `)
    .or(`sender_id.eq.${user.id},recipient_id.eq.${user.id}`)
    .order('created_at', { ascending: false })

  // Resolve the optional `to` query parameter into a profile we can pre-select.
  // We support BOTH a UUID (the format the map popup uses) and a username (so
  // a /pro/<username> → /inbox?to=<username> link would also work).
  let initialRecipient: ConversationProfile | null = null
  if (toParam && toParam !== user.id) {
    const uuidRe = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/
    const query = supabase
      .from('profiles')
      .select('id, username, display_name, avatar_url')
      .limit(1)
    // `as { data: ConversationProfile | null }` is required because the typed
    // Supabase client (Database<…>) sometimes collapses the response Row to
    // `never` (same family of TS2339 errors that we work around with `as never`
    // on writes — see project convention in .ai-context.md).
    const { data: profile } = uuidRe.test(toParam)
      ? (await query.eq('id', toParam).maybeSingle()) as { data: ConversationProfile | null }
      : (await query.eq('username', toParam).maybeSingle()) as { data: ConversationProfile | null }

    if (profile && profile.id !== user.id) {
      initialRecipient = profile
    }
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-5xl">
      <h1 className="text-3xl font-bold text-white mb-8">{t('inbox.title')}</h1>
      <MessagesClient
        messages={(conversations ?? []) as ConversationMessage[]}
        currentUserId={user.id}
        initialRecipient={initialRecipient}
        initialText={initialRecipient ? draft : ''}
      />
    </div>
  )
}
