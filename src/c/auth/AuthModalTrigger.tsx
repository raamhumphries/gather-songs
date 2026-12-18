'use client'

import { useState, useEffect } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { AuthModal } from './AuthModal'
import { useTranslation } from '@/i18n/I18nProvider'
import { isAuthRedirectReason, type AuthRedirectReason } from '@/lib/constants'
import { sanitizeAuthRedirect } from '@/lib/auth-redirect'

interface AuthModalTriggerProps {
  children?: React.ReactNode
  defaultTab?: 'login' | 'register'
  mode?: 'login' | 'register'
  className?: string
}

// Maps the machine error codes set by /auth/callback into localized messages.
// v0.11.56 — routed through the i18n dictionary (`auth.error_*`). The `t`
// function is captured at call time; if a key falls through to its raw form
// the user still sees a syntactically valid string, never an empty span.
function mapAuthError(
  code: string | null,
  reason: string | null,
  t: (key: string) => string,
): string | null {
  if (!code) return null

  // "Database error saving new user" is the classic failing-trigger signal.
  // We special-case this because it's diagnostic and operators recognize it
  // in logs — but the visible message is still localized.
  if (reason && /database error saving new user/i.test(reason)) {
    return t('auth.error_db_save_user')
  }

  switch (code) {
    case 'provider':
      return reason
        ? t('auth.error_provider_with_reason').replace('{reason}', reason)
        : t('auth.error_provider_generic')
    case 'exchange':
      return t('auth.error_exchange')
    case 'missing_code':
      return t('auth.error_missing_code')
    default:
      return reason
        ? t('auth.error_generic_with_reason').replace('{reason}', reason)
        : t('auth.error_generic_default')
  }
}

// Maps a non-error `reason` query string into a friendly localized explanation
// of why the modal opened. These are *informational*, not errors — they tell
// the guest exactly which action they were trying to take, and reassure them
// that registration is free and removes the block.
//
// Add new reasons here whenever a new guarded action sends users to
// /?auth=login&reason=… so the UX stays unified. To add new copy: add a
// `auth.reason.<NAME>` row to translations.csv, then a `case '<NAME>'`
// returning `t('auth.reason.<NAME>')` here.
//
// **v0.11.67** — six new hyphenated reasons from the `AuthRedirectReason`
// union added below the existing single-word ones. The hyphenated names
// match the union literals exactly so a guarded server component can write
// `redirect(buildAuthRedirectUrl('upload-song', '/songs/new'))` and the
// modal picks up the right copy automatically. The legacy reasons
// ('contact', 'upload', 'rate', etc.) stay supported — older client-side
// GuestPrompts and the CreatorMap popup still emit them.
//
// **v0.11.68** — closes v0.11.67's three "Identified but deferred" items
// + the broader anti-pattern they pointed at:
//   (1) `/pro/[username]/edit` server redirect → new 'edit-profile'
//       hyphenated reason (also added to the `AuthRedirectReason` union).
//   (2) `SongCard.tsx` save-heart redirect → uses the existing legacy
//       single-word `'save'` reason (no new case needed here; the case
//       below already maps it to `auth.reason.save`). What changed in
//       v0.11.68 is the CALL SITE — SongCard now appends `&reason=save`
//       and `&returnTo=…` to its `window.location.href`, where before
//       it was a bare `/?auth=login`.
//   (3) `SongSuggestions.tsx` attachment-access redirect → new 'attachment'
//       LEGACY single-word reason. Why legacy and not hyphenated: the
//       union is reserved for SERVER-component redirects via
//       `buildAuthRedirectUrl()`; attachment access fires from a
//       client-side `<a href>` link inside a list item, same shape as
//       the other legacy reasons (contact / rate / save / suggest / …).
//   (4) `GuestPrompt.tsx`'s six callers — the v0.11.67 CHANGELOG's
//       "Identified but deferred" bullet used "e.g." which made
//       SongCard + SongSuggestions examples, not the complete set. The
//       cross-cutting audit rule from the project guidelines ("search
//       the WHOLE codebase for the same anti-pattern and fix every
//       occurrence") covers this — GuestPrompt's internal sign-in /
//       register links emitted bare URLs too. v0.11.68 added an
//       optional `reason` prop to GuestPrompt and wired the six
//       callers: SongRatingControl → `'rate'`, SongDownloadButton →
//       `'download'`, SongSuggestions (compose) → `'suggest'`,
//       ListeningMode (personal source) → `'listen_personal'`,
//       MapPageClient (appear-on-map) → `'map'` — all five reuse
//       legacy reasons that already mapped here. The sixth caller,
//       CreatorReviewControl, introduces a new `'review'` legacy
//       reason with copy specific to writing a creator review (using
//       `'rate'` would have been misleading — `auth.reason.rate` is
//       worded specifically about rating songs, not reviewing creators).
//
// Per the legacy convention, no `.aria` translation is added for
// single-word reasons — the modal falls back to `aria-labelledby`
// on the visible heading, which is appropriate context for SR users.
function mapAuthReason(
  reason: string | null,
  t: (key: string) => string,
): string | null {
  if (!reason) return null
  switch (reason) {
    // ── Legacy single-word reasons (client-side GuestPrompts) ──
    case 'contact':         return t('auth.reason.contact')
    case 'message':         return t('auth.reason.message')
    case 'map':             return t('auth.reason.map')
    case 'rate':            return t('auth.reason.rate')
    case 'save':            return t('auth.reason.save')
    case 'suggest':         return t('auth.reason.suggest')
    case 'upload':          return t('auth.reason.upload')
    case 'download':        return t('auth.reason.download')
    case 'team':            return t('auth.reason.team')
    case 'listen_personal': return t('auth.reason.listen_personal')
    case 'attachment':      return t('auth.reason.attachment')  // v0.11.68 — SongSuggestions client link
    case 'review':          return t('auth.reason.review')      // v0.11.68 — CreatorReviewControl GuestPrompt
    // ── v0.11.67 hyphenated reasons (AuthRedirectReason union) ──
    case 'upload-song':     return t('auth.reason.upload-song')
    case 'edit-song':       return t('auth.reason.edit-song')
    case 'edit-profile':    return t('auth.reason.edit-profile')  // v0.11.68
    case 'view-dashboard':  return t('auth.reason.view-dashboard')
    case 'view-favorites':  return t('auth.reason.view-favorites')
    case 'view-mine':       return t('auth.reason.view-mine')
    case 'view-suggestions': return t('auth.reason.view-suggestions')  // v0.11.145 — /sugg
    case 'follow':          return t('auth.reason.follow')            // v0.11.148 — FollowButton
    case 'view-following':  return t('auth.reason.view-following')    // v0.11.148 — /following
    case 'message-creator': return t('auth.reason.message-creator')
    default:                return null
  }
}

// v0.11.67 — companion to mapAuthReason() that returns the modal's
// `aria-label` for screen-reader users. Only the hyphenated reasons from
// the `AuthRedirectReason` union have dedicated aria-label translations;
// legacy reasons fall back to `null`, in which case AuthModal uses
// `aria-labelledby={titleId}` pointing at the visible heading — that's
// fine because the legacy reasons' info banners are themselves the SR
// context, just one level deeper in the announcement order.
//
// v0.11.68 — `edit-profile` added (parallel to upload-song / edit-song
// shape: dedicated aria-label so SR users hear "Sign-in dialog — required
// to edit profile" instead of the generic visible-heading fallback).
function mapAuthReasonAria(
  reason: string | null,
  t: (key: string) => string,
): string | null {
  if (!reason || !isAuthRedirectReason(reason)) return null
  switch (reason as AuthRedirectReason) {
    case 'upload-song':     return t('auth.reason.upload-song.aria')
    case 'edit-song':       return t('auth.reason.edit-song.aria')
    case 'edit-profile':    return t('auth.reason.edit-profile.aria')  // v0.11.68
    case 'view-dashboard':  return t('auth.reason.view-dashboard.aria')
    case 'view-favorites': return t('auth.reason.view-favorites.aria')
    case 'view-mine':       return t('auth.reason.view-mine.aria')
    case 'view-suggestions': return t('auth.reason.view-suggestions.aria')  // v0.11.145 — /sugg
    case 'follow':          return t('auth.reason.follow.aria')          // v0.11.148
    case 'view-following':  return t('auth.reason.view-following.aria')  // v0.11.148
    case 'message-creator': return t('auth.reason.message-creator.aria')
    // The remaining four AuthRedirectReason values are reserved for
    // future server-action redirects and don't have call sites yet
    // (see constants.ts comment block) — no translation row exists.
    // (save-song is also reserved here — SongCard uses the LEGACY
    // 'save' reason, which falls into the legacy aria-labelledby
    // fallback path above, not this switch.) Fall through to null
    // so the modal uses its visible heading.
    case 'save-song':
    case 'rate-song':
    case 'suggest-edit':
    case 'appear-on-map':
    case 'add-review':
      return null
  }
}

// v0.11.67 introduced the internal-URL guard inline here.
// v0.11.74 extracted it to `src/lib/auth-redirect.ts` so the
// `/auth/callback` route handler can use the same validator.
// See that file for the rules.

export function AuthModalTrigger({ children, defaultTab, mode, className }: AuthModalTriggerProps) {
  const resolvedTab = mode ?? defaultTab ?? 'login'
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState<'login' | 'register'>(resolvedTab)
  const [initialError, setInitialError] = useState<string | null>(null)
  const [initialInfo, setInitialInfo] = useState<string | null>(null)
  const [initialAriaLabel, setInitialAriaLabel] = useState<string | null>(null)
  const [returnTo, setReturnTo] = useState<string | null>(null)
  const searchParams = useSearchParams()
  const router = useRouter()
  const { t } = useTranslation()

  useEffect(() => {
    const auth = searchParams.get('auth')
    const errCode = searchParams.get('error')
    const reason = searchParams.get('reason')
    const rawReturnTo = searchParams.get('returnTo')

    if (auth === 'login' || auth === 'register') {
      setTab(auth)
      setOpen(true)
      // A `reason` without an `error` is informational context (e.g. "you
      // clicked Send-Message as a guest"). Show it as a cyan info banner
      // rather than a red error banner.
      if (!errCode) {
        setInitialInfo(mapAuthReason(reason, t))
        // v0.11.67 — also lift the aria-label for screen-reader users
        // when the reason has a dedicated translation. Null is fine —
        // the modal falls back to aria-labelledby on the visible heading.
        setInitialAriaLabel(mapAuthReasonAria(reason, t))
        // v0.11.67 — capture the validated returnTo so the modal can
        // navigate back to the original guarded page after sign-in.
        // v0.11.74 — validator extracted to a shared module.
        setReturnTo(sanitizeAuthRedirect(rawReturnTo))
      }
    }

    if (errCode) {
      setInitialError(mapAuthError(errCode, reason, t))
      setTab('login')
      setOpen(true)
    }
    // `t` is stable per locale (it's a useCallback in I18nProvider), so
    // including it in deps doesn't cause an effect storm. If the user
    // switches locale while the modal is open, the rendered text will
    // refresh on the next navigation/search-params change — acceptable
    // tradeoff vs. forcing a recompute on every locale toggle.
  }, [searchParams, t])

  const handleClose = () => {
    setOpen(false)
    setInitialError(null)
    setInitialInfo(null)
    setInitialAriaLabel(null)
    setReturnTo(null)
    const params = new URLSearchParams(searchParams.toString())
    params.delete('auth')
    params.delete('error')
    params.delete('reason')
    // v0.11.67 — also strip `returnTo` so it doesn't leak into the URL
    // after the modal closes (the modal already consumed it via
    // `router.push` on successful login; on a backdrop-close we don't
    // navigate, but the param shouldn't linger in the address bar).
    params.delete('returnTo')
    const newUrl = params.toString() ? `?${params.toString()}` : window.location.pathname
    router.replace(newUrl, { scroll: false })
  }

  if (!children) {
    return open ? (
      <AuthModal
        onClose={handleClose}
        initialMode={tab}
        initialError={initialError}
        initialInfo={initialInfo}
        initialAriaLabel={initialAriaLabel}
        returnTo={returnTo}
      />
    ) : null
  }

  return (
    <>
      <button onClick={() => setOpen(true)} className={className}>
        {children}
      </button>
      {open && (
        <AuthModal
          onClose={handleClose}
          initialMode={tab}
          initialError={initialError}
          initialInfo={initialInfo}
          initialAriaLabel={initialAriaLabel}
          returnTo={returnTo}
        />
      )}
    </>
  )
}
