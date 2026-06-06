'use client'

/**
 * GuestPrompt — Unified messaging for actions that require authentication.
 *
 * Goal: Every place in the app that blocks a guest (unregistered) user from
 * performing an action should explain WHY it's blocked and how to unblock it
 * (by signing in / registering). This component centralises that messaging so
 * the tone and styling stay consistent across the app.
 *
 * Two variants:
 *  - "inline"  → a small badge / hint that sits next to or replaces a blocked button.
 *  - "banner"  → a larger callout for a whole section (e.g. above a comments
 *                composer or download zone).
 *
 * v0.11.56 — localized. The `action` prop is now a translation key in the
 * `guest.action.*` namespace; falls back to the literal value when the key
 * is missing (so legacy `action="לדרג שיר"` strings still render). The
 * banner/inline copy itself routes through the i18n dictionary
 * (`guest.banner_message`, `guest.inline_label`, etc.).
 *
 * v0.11.68 — closes the remaining tail of v0.11.67's "Identified but
 * deferred" item ("client-side `auth=login` links that currently emit
 * legacy single-word reasons … e.g. SongCard.tsx, SongSuggestions.tsx").
 * The CHANGELOG used "e.g." — SongCard and SongSuggestions were the named
 * examples, but the broader anti-pattern lived here in GuestPrompt's bare
 * `/?auth=login` and `/?auth=register` links. Per the project's
 * cross-cutting audit rule (fix every occurrence, not just the file the
 * error message named), GuestPrompt now accepts an optional `reason` prop:
 * when supplied, the login + register URLs append `&reason=<reason>` and a
 * sanitised `&returnTo=<current path>`. When omitted, the URLs stay bare
 * (back-compat for any legacy caller not yet updated). Per the project's
 * legacy-vs-hyphenated convention, `reason` is a single-word legacy reason
 * (must match a `case` in AuthModalTrigger.mapAuthReason) — GuestPrompt is
 * a client component, so it uses the legacy single-word reasons rather
 * than the hyphenated `AuthRedirectReason` union reserved for server-
 * component `buildAuthRedirectUrl()` redirects.
 */

import { Lock, LogIn, UserPlus } from 'lucide-react'
import { LLink as Link } from '@/c/ui/LLink'
import { usePathname } from 'next/navigation'
import { useTranslation } from '@/i18n/I18nProvider'

interface GuestPromptProps {
  /** What the user is trying to do.
   *  - Preferred form: a translation key from the `guest.action.*` namespace
   *    (e.g. `'guest.action.rate_song'`). The component looks it up via t().
   *  - Legacy/literal form: a raw Hebrew phrase (e.g. `'לדרג שיר'`). When the
   *    key lookup falls back to the literal, the literal renders as-is — so
   *    older call sites that haven't migrated yet still display correctly. */
  action: string
  /** Visual variant */
  variant?: 'inline' | 'banner'
  /** Optional className override */
  className?: string
  /** Optional icon override */
  icon?: React.ReactNode
  /** v0.11.68 — Optional legacy single-word reason appended to the auth
   *  URL as `&reason=<reason>` so the modal can show context-appropriate
   *  copy. Must match a `case` in `AuthModalTrigger.mapAuthReason()`
   *  (legacy section, NOT the hyphenated `AuthRedirectReason` union which
   *  is reserved for server-component redirects). Examples:
   *  `'rate'`, `'save'`, `'suggest'`, `'download'`, `'review'`, `'map'`,
   *  `'listen_personal'`. When omitted, the URLs stay bare (the modal
   *  opens without an info banner — back-compat behaviour). */
  reason?: string
}

export function GuestPrompt({
  action,
  variant = 'inline',
  className = '',
  icon,
  reason,
}: GuestPromptProps) {
  const { t } = useTranslation()
  const pathname = usePathname()

  // Resolve `action` through the dictionary. If `action` IS a key
  // (`guest.action.rate_song`), t() returns the translation. If it's a
  // legacy literal (`לדרג שיר`), t() returns the same string (the lookup
  // miss falls through to the visible-key fallback, which here is the
  // legacy literal itself). Either way, `resolvedAction` is what we
  // interpolate into the message templates.
  const resolvedAction = action.startsWith('guest.action.') ? t(action) : action

  // We compose the final message by replacing the {action} placeholder.
  // Doing the substitution in JS (instead of a t-with-args function) keeps
  // the i18n surface minimal — the CSV format stays simple, and any
  // future ICU MessageFormat migration would still work the same way.
  const interpolate = (template: string) =>
    template.replace('{action}', resolvedAction)

  // v0.11.68 — build the auth URLs with reason + returnTo when reason is
  // supplied; otherwise fall back to the bare URLs the component used in
  // v0.11.56–v0.11.67. `returnTo` uses the open-redirect sanitisation
  // pattern established in v0.11.67 (must start with `/`, must not start
  // with `//`) — defence in depth alongside `AuthModalTrigger`'s own
  // `sanitizeReturnTo()` and `AuthModal.navigateAfterLogin()`'s re-check.
  const safeReturnTo = pathname.startsWith('/') && !pathname.startsWith('//') ? pathname : '/'
  const loginHref = reason
    ? `/?auth=login&reason=${encodeURIComponent(reason)}&returnTo=${encodeURIComponent(safeReturnTo)}`
    : '/?auth=login'
  const registerHref = reason
    ? `/?auth=register&reason=${encodeURIComponent(reason)}&returnTo=${encodeURIComponent(safeReturnTo)}`
    : '/?auth=register'

  if (variant === 'banner') {
    return (
      <div
        className={`glass rounded-2xl p-4 border border-cyan-400/20 ${className}`}
        role="status"
        aria-live="polite"
      >
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-cyan-400/15 flex items-center justify-center flex-shrink-0">
            {icon ?? <Lock className="w-4 h-4 text-cyan-300" aria-hidden="true" />}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm text-white/80 leading-relaxed">
              {interpolate(t('guest.banner_message'))}
            </p>
            <div className="flex flex-wrap gap-2 mt-3">
              <Link
                href={loginHref}
                className="btn-cyan inline-flex items-center gap-1.5 text-sm py-2 px-3"
              >
                <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                {t('guest.btn_login')}
              </Link>
              <Link
                href={registerHref}
                className="btn-ghost inline-flex items-center gap-1.5 text-sm py-2 px-3"
              >
                <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                {t('guest.btn_register')}
              </Link>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // inline variant
  const inlineLabel = interpolate(t('guest.inline_label'))
  const inlineTitle = interpolate(t('guest.inline_title'))
  return (
    <Link
      href={loginHref}
      className={`inline-flex items-center gap-1.5 text-xs text-white/50 hover:text-cyan-300 transition-colors ${className}`}
      title={inlineTitle}
      aria-label={inlineLabel}
    >
      {icon ?? <Lock className="w-3 h-3" aria-hidden="true" />}
      <span>{inlineLabel}</span>
    </Link>
  )
}
