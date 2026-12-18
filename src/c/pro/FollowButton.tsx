'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { UserPlus, UserCheck } from 'lucide-react'
import { createClient } from '@/lib/sb/client'
import { useTranslation } from '@/i18n/I18nProvider'
import { buildAuthRedirectUrl } from '@/lib/constants'
import { reportSaveError } from '@/lib/saveError'

/**
 * src/c/pro/FollowButton.tsx  (v0.11.148 — CRS-1, m036 / OT-27)
 *
 * "עקוב" / "במעקב" for one person (docs/design/follow.md §3).
 *   - Signed in: toggles a `user_follows` row (RLS: only as yourself),
 *     then refreshes the server render so the counts follow.
 *   - Guest: a link to the sign-in modal that comes back to `returnPath`.
 *   - A failed write is shown (with its code) and the button goes back to
 *     what it was — never swallowed (src/lib/saveError.ts). A follow that
 *     already exists (23505 — another tab got there first) counts as done.
 *   - The screen-reader label stays the same in both states ("Follow
 *     <name>"); `aria-pressed` says whether it is on (WAI-ARIA toggle).
 * Callers render it only when m036 has run and the person is not the reader.
 *
 * `variant`:
 *   hero    — next to the profile's main button (btn-ghost, same height);
 *   compact — a small pill (the song page's creator card, the /following list).
 */

interface FollowButtonProps {
  profileId: string
  /** The person's name, for the screen-reader label. */
  name: string
  /** The signed-in reader; null for a guest. */
  viewerId: string | null
  initialFollowing: boolean
  /** Where a guest comes back to after signing in (an internal path). */
  returnPath: string
  variant?: 'hero' | 'compact'
  /** hero only: the full btn-ghost height, when the button beside it is a plain btn-ghost. */
  tall?: boolean
}

export function FollowButton({ profileId, name, viewerId, initialFollowing, returnPath, variant = 'hero', tall = false }: FollowButtonProps) {
  const { t, locale } = useTranslation()
  const router = useRouter()
  const [following, setFollowing] = useState(initialFollowing)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const base = variant === 'hero'
    ? (tall ? 'btn-ghost text-sm' : 'btn-ghost text-sm px-4 py-2')
    : 'inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-full text-xs font-medium border transition-colors'
  const look = variant === 'hero'
    ? (following ? '!text-cyan-100 !border-cyan-400/40' : '')
    : (following
      ? 'bg-cyan-400/15 border-cyan-400/30 text-cyan-100 hover:bg-cyan-400/25'
      : 'bg-white/[0.06] border-white/10 text-white/85 hover:bg-white/[0.1]')
  const icon = 'w-4 h-4 flex-none'

  if (!viewerId) {
    return (
      <Link
        href={buildAuthRedirectUrl('follow', returnPath, locale)}
        className={`${base} ${look}`}
        aria-label={t('follow.follow_aria').replace('{name}', name)}
      >
        <UserPlus className={icon} aria-hidden="true" />
        {t('follow.follow')}
      </Link>
    )
  }

  async function toggle() {
    if (!viewerId || busy) return
    setBusy(true)
    setError('')
    const was = following
    setFollowing(!was)
    const supabase = createClient()
    const { error: err } = was
      ? await supabase.from('user_follows').delete().eq('follower_id', viewerId).eq('followee_id', profileId)
      : await supabase.from('user_follows').insert({ follower_id: viewerId, followee_id: profileId } as never)
    // 23505 = the follow already exists (another tab): the state we wanted is there.
    if (err && !(!was && (err as { code?: string }).code === '23505')) {
      setFollowing(was)
      setError(reportSaveError(t('follow.save_error'), err, { route: 'follow', userId: viewerId }))
    } else {
      router.refresh()
    }
    setBusy(false)
  }

  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={toggle}
        disabled={busy}
        aria-pressed={following}
        aria-label={t('follow.follow_aria').replace('{name}', name)}
        title={following ? t('follow.unfollow_title') : undefined}
        className={`${base} ${look} disabled:opacity-60`}
      >
        {following
          ? <UserCheck className={`${icon} text-cyan-300`} aria-hidden="true" />
          : <UserPlus className={icon} aria-hidden="true" />}
        {following ? t('follow.following') : t('follow.follow')}
      </button>
      {error && <span role="alert" className="text-xs text-red-300 max-w-[16rem]">{error}</span>}
    </span>
  )
}
