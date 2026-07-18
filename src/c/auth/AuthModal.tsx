'use client'

import { useState, useEffect, useId } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { X, MicVocal, Mail, Lock, User, Eye, EyeOff, Loader2 } from 'lucide-react'
import FocusTrap from 'focus-trap-react'
import { createClient } from '@/lib/sb/client'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/i18n/I18nProvider'
import { localePath } from '@/lib/seo'

interface AuthModalProps {
  onClose: () => void
  initialMode?: 'login' | 'register'
  /** Pre-filled error message (e.g. surfaced from a failed OAuth callback). */
  initialError?: string | null
  /** Pre-filled informational message — e.g. context for why the modal opened
   *  ("To send a message you need to register"). Rendered in cyan/violet styling
   *  rather than the red error styling. */
  initialInfo?: string | null
  /** v0.11.67 — accessible name override. When set, the dialog uses this
   *  string as its `aria-label` (taking precedence over `aria-labelledby`)
   *  so screen-reader users hear the context-specific opening sentence
   *  ("Sign-in dialog — required to upload a song") instead of just the
   *  generic visible title ("Welcome back"). Built from the reason code
   *  by AuthModalTrigger; falls back to the visible heading via
   *  aria-labelledby when null. */
  initialAriaLabel?: string | null
  /** v0.11.67 — post-login navigation target. When a guest is redirected
   *  to /?auth=login from a guarded page, the original path is encoded
   *  here so that on successful sign-in the modal navigates the user
   *  back to where they were trying to go (instead of dumping them on the
   *  home page). Open-redirect protection: only paths starting with '/'
   *  are honoured; anything else (or null) falls back to `router.refresh()`
   *  on the current page (the existing post-login behaviour). */
  returnTo?: string | null
}

export function AuthModal({
  onClose,
  initialMode = 'login',
  initialError = null,
  initialInfo = null,
  initialAriaLabel = null,
  returnTo = null,
}: AuthModalProps) {
  const { t, locale } = useTranslation()
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>(initialMode)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(initialError)
  const [info, setInfo] = useState<string | null>(initialInfo)
  const [success, setSuccess] = useState<string | null>(null)
  // v0.11.85 — signup confirmation-pending UX. `confirmationPending` gates
  // the "check spam" hint + "resend confirmation email" button that appear
  // ONLY when the user just signed up but Supabase set no session yet
  // (email confirmation required, real SMTP now enabled — see INSTALL_GUIDE
  // v0.11.85 for the operational setup). Distinct from `success` so the
  // green box on the forgot-password path does NOT get the resend button
  // attached — that flow's recovery is "click forgot again".
  const [confirmationPending, setConfirmationPending] = useState(false)
  const [resendStatus, setResendStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')
  const [resendError, setResendError] = useState<string | null>(null)

  // Stable ids for label↔input pairing and aria-describedby targets.
  // Using useId so two AuthModals on the same page (rare, but possible
  // via concurrent rendering) don't collide on element ids.
  const baseId = useId()
  const titleId = `${baseId}-title`
  const displayNameId = `${baseId}-name`
  const emailId = `${baseId}-email`
  const passwordId = `${baseId}-password`
  const errorId = `${baseId}-error`
  const infoId = `${baseId}-info`
  const successId = `${baseId}-success`

  // Keep the visible error in sync if a new reason arrives while the modal
  // is already mounted (e.g. a second failed callback).
  useEffect(() => {
    if (initialError) setError(initialError)
  }, [initialError])

  // Same for informational context (e.g. "register to contact").
  useEffect(() => {
    if (initialInfo) setInfo(initialInfo)
  }, [initialInfo])
  const router = useRouter()
  const supabase = createClient()

  // v0.11.67 — runs after a successful login/signup. When the caller
  // supplied a `returnTo` (the original guarded path the guest was
  // trying to reach), navigate there. Otherwise fall back to the
  // existing behaviour of just refreshing the server tree so the
  // current page re-renders as authenticated.
  //
  // Open-redirect hardening: `returnTo` is only honoured when it
  // starts with '/' AND does not start with '//' (which would let an
  // attacker craft `//evil.example.com/path` — `URL` treats that as
  // protocol-relative and most routers will follow it externally).
  // Anything that fails the check falls back to refresh().
  function navigateAfterLogin() {
    if (returnTo && returnTo.startsWith('/') && !returnTo.startsWith('//')) {
      router.push(returnTo)
    } else {
      router.refresh()
    }
  }

  // Close on Escape
  useEffect(() => {
    const handler = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onClose])

  // Prevent background scroll
  useEffect(() => {
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = '' }
  }, [])

  // v0.11.85 — centralised reset of every transient state field the modal
  // owns. Called by tab switches (login ↔ register ↔ forgot) so a new
  // mode always starts from a clean slate — no leftover
  // confirmationPending message from a previous register attempt, no
  // stale resendError. Kept in one place so a future new state field
  // (e.g. a MFA flag) has ONE spot to be added to the reset path.
  function resetTransientState() {
    setError(null)
    setSuccess(null)
    setConfirmationPending(false)
    setResendStatus('idle')
    setResendError(null)
  }

  // v0.11.85 — Resend the signup confirmation email. Uses
  // `supabase.auth.resend({ type: 'signup' })` which is rate-limited
  // server-side by Supabase (typical: 1 request per 60 seconds per
  // email). The client just surfaces the outcome; it does NOT
  // impose its own throttle beyond disabling the button while a
  // request is in flight or in the terminal "sent" state.
  //
  // Errors from Supabase (rate limit, invalid email, network) are
  // localized via `auth.resend_email_error` as a fallback; the raw
  // provider message is preferred when present so the operator can
  // see it during triage.
  async function handleResendConfirmation() {
    if (resendStatus === 'sending' || resendStatus === 'sent') return
    setResendError(null)
    setResendStatus('sending')
    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      })
      if (error) throw error
      setResendStatus('sent')
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : t('auth.resend_email_error')
      setResendError(message)
      setResendStatus('error')
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setSuccess(null)
    setLoading(true)

    try {
      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error
        // v0.11.67 — `navigateAfterLogin` honours `returnTo` when set,
        // otherwise falls back to `router.refresh()` (the legacy
        // behaviour for in-place auth flows like the navbar Login link).
        navigateAfterLogin()
        onClose()

      } else if (mode === 'register') {
        if (!displayName.trim()) {
          throw new Error(t('auth.error_display_name_required'))
        }
        // NOTE: when Supabase's "Confirm email" provider setting is OFF
        // (Authentication → Providers → Email → "Confirm email" unchecked),
        // `signUp` returns a live `session` immediately and the supabase-js
        // SDK persists it to cookies/localStorage on this client. In that
        // case we treat the registration like a successful login: no
        // separate sign-in step is required for the first session.
        //
        // When "Confirm email" is ON, `data.session` is null until the user
        // clicks the confirmation link; we fall back to showing the existing
        // "check your email" message.
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { display_name: displayName },
            emailRedirectTo: `${window.location.origin}/auth/callback`,
          },
        })
        if (error) throw error

        if (data.session) {
          // Auto-confirm path: user is now logged in for their first session.
          // v0.11.67 — same returnTo-aware navigation as the login path.
          // If the guest landed here from /songs/new (or any other guarded
          // page) the modal lands them back on that exact page after
          // signing up, rather than dumping them on the home page.
          navigateAfterLogin()
          onClose()
        } else {
          // Email-confirmation path: SDK has no session yet — user must
          // verify via the email link before the first session can start.
          // v0.11.85 — also flip `confirmationPending` so the "check spam"
          // hint + resend-email button appear below the success box. The
          // resend action uses `supabase.auth.resend({ type: 'signup' })`
          // and is safe to attempt multiple times (Supabase rate-limits it
          // server-side).
          setSuccess(t('auth.success_email_confirm'))
          setConfirmationPending(true)
        }

      } else if (mode === 'forgot') {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          // v0.11.75 — `next=/dash` becomes `next=/en/dash` for English
          // users so the post-recovery landing matches their language.
          // The /auth/callback route itself is locale-agnostic (matcher-
          // excluded from middleware's locale rewrite), so the origin
          // stays bare — only the `next` path needs the locale prefix.
          redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(localePath('/dash', locale))}`,
        })
        if (error) throw error
        setSuccess(t('auth.success_password_reset'))
      }
    } catch (err: any) {
      const msg = err.message || t('auth.error_unexpected')
      if (msg.includes('Invalid login credentials')) setError(t('auth.error_invalid_credentials'))
      else if (msg.includes('User already registered')) setError(t('auth.error_user_exists'))
      else if (msg.includes('Password should be at least')) setError(t('auth.error_password_short'))
      else setError(msg)
    } finally {
      setLoading(false)
    }
  }

  async function handleGoogleLogin() {
    setError(null)
    setLoading(true)
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      })
      if (error) throw error
    } catch (err: any) {
      setError(err.message || t('auth.error_google'))
      setLoading(false)
    }
  }

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Modal — wrapped in FocusTrap (v0.11.53). The trap activates
          on mount (the modal mounts only when open), so:
            • Tab cycles inside the dialog instead of leaking back into
              the page behind the backdrop.
            • Focus auto-moves to the first focusable element when the
              dialog opens (the close button is fine — it's the first
              tab-stop here, and users hitting Escape will close anyway).
            • returnFocusOnDeactivate (default true) returns focus to the
              element that triggered the open when the dialog closes.
            • escapeDeactivates is wired to onClose so Escape both
              deactivates the trap AND fires our close handler.
            • allowOutsideClick (default false) is overridden to true so
              clicking the backdrop still closes the modal — the trap
              would normally block any outside click. */}
      <FocusTrap
        focusTrapOptions={{
          escapeDeactivates: () => { onClose(); return true },
          allowOutsideClick: true,
          // The close button is the first focusable element in the DOM
          // order, but typical UX puts initial focus on a primary input.
          // We pick the first text input present in the current mode.
          initialFocus: () => {
            // Try the most contextually-useful first field; fall back to
            // the dialog container itself if nothing matches (shouldn't
            // happen, but the focus-trap docs recommend a safe fallback).
            const root = document.getElementById(titleId)?.closest('[role="dialog"]') as HTMLElement | null
            const firstInput = root?.querySelector<HTMLElement>('input:not([type="hidden"])')
            return firstInput || (root ?? false)
          },
        }}
      >
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            role="dialog"
            aria-modal="true"
            // v0.11.67 — when the caller supplied an `initialAriaLabel`
            // (built from the `reason=…` query param), use it as the
            // dialog's accessible name so screen-reader users hear the
            // context-specific opening sentence on focus ("Sign-in
            // dialog — required to upload a song"). When null we fall
            // back to `aria-labelledby={titleId}` pointing at the visible
            // heading ("Welcome back" / "Join free" / "Reset password").
            // ARIA precedence rule: `aria-label` wins over
            // `aria-labelledby` when both are present, so we mutually-
            // exclude them rather than ship both attributes.
            {...(initialAriaLabel
              ? { 'aria-label': initialAriaLabel }
              : { 'aria-labelledby': titleId })}
            className="w-full max-w-md animate-fade-in"
            style={{
              background: 'rgba(10, 10, 18, 0.97)',
              border: '1px solid rgba(255,255,255,0.1)',
              borderRadius: '20px',
              boxShadow: '0 24px 80px rgba(0,0,0,0.7), inset 0 1px 0 rgba(255,255,255,0.07)',
            }}
            onClick={e => e.stopPropagation()}
          >
          {/* Header */}
          <div className="flex items-center justify-between p-6 pb-0">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center"
                style={{ background: 'var(--cyan-dim)', border: '1px solid rgba(0,229,255,0.25)' }}>
                <MicVocal className="w-4 h-4" style={{ color: 'var(--cyan)' }} aria-hidden="true" />
              </div>
              <div>
                <h2 id={titleId} className="font-bold text-lg" style={{ color: 'var(--text-primary)' }}>
                  {mode === 'login' ? t('auth.welcome_back') :
                   mode === 'register' ? t('auth.join_free') :
                   t('auth.reset_password')}
                </h2>
                <p className="text-xs" lang="en" style={{ color: 'var(--text-muted)' }}>Gather Songs</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={t('auth.close_window')}
              className="p-2 rounded-lg transition-colors hover:bg-white/5"
              style={{ color: 'var(--text-muted)' }}
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="p-6 space-y-4">

            {/* Mode tabs */}
            {mode !== 'forgot' && (
              <div className="flex rounded-xl p-1" style={{ background: 'rgba(255,255,255,0.04)' }}>
                <button
                  type="button"
                  onClick={() => { setMode('login'); resetTransientState() }}
                  className="flex-1 py-2 rounded-lg text-sm font-semibold transition-all"
                  style={{
                    background: mode === 'login' ? 'rgba(0,229,255,0.1)' : 'transparent',
                    color: mode === 'login' ? 'var(--cyan)' : 'var(--text-muted)',
                    border: mode === 'login' ? '1px solid rgba(0,229,255,0.2)' : '1px solid transparent',
                  }}
                >
                  {t('auth.tab_login')}
                </button>
                <button
                  type="button"
                  onClick={() => { setMode('register'); resetTransientState() }}
                  className="flex-1 py-2 rounded-lg text-sm font-semibold transition-all"
                  style={{
                    background: mode === 'register' ? 'rgba(168,85,247,0.1)' : 'transparent',
                    color: mode === 'register' ? 'var(--violet)' : 'var(--text-muted)',
                    border: mode === 'register' ? '1px solid rgba(168,85,247,0.2)' : '1px solid transparent',
                  }}
                >
                  {t('auth.tab_register')}
                </button>
              </div>
            )}

            {/* Display name (register only) */}
            {mode === 'register' && (
              <div>
                <label htmlFor={displayNameId} className="block text-sm font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                  {t('auth.display_name')}
                </label>
                <div className="relative">
                  {/* v0.11.57 — icon position switched from physical `right: 12px`
                      to logical `insetInlineStart: 12px`. The icon belongs at the
                      LEADING edge of the input (where text starts being read).
                      In Hebrew RTL that's the right side; in English LTR that's
                      the left side. The same change applies to `pr-10` → `ps-10`
                      (padding-inline-start) and to dropping `text-right`
                      (the input's text naturally aligns to the start anyway). */}
                  <User className="absolute top-1/2 -translate-y-1/2 w-4 h-4" style={{ insetInlineStart: '12px', color: 'var(--text-muted)' }} aria-hidden="true" />
                  <input
                    id={displayNameId}
                    type="text"
                    value={displayName}
                    onChange={e => setDisplayName(e.target.value)}
                    placeholder={t('auth.display_name_placeholder')}
                    required
                    aria-required="true"
                    aria-invalid={!!error}
                    aria-describedby={error ? errorId : undefined}
                    className="input-glass ps-10"
                  />
                </div>
              </div>
            )}

            {/* Email */}
            <div>
              <label htmlFor={emailId} className="block text-sm font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                {t('auth.email')}
              </label>
              {/* v0.11.57 — wrapper is `dir="ltr"` and `lang="en"`. Email
                  addresses are universally LTR (the user types
                  `user@domain.tld` left-to-right), so the input itself
                  is forced LTR. We also force the WRAPPER to LTR so that
                  the absolutely-positioned Mail icon's
                  `insetInlineStart` resolves to "left" rather than
                  "right" — matching the input's leading edge. `lang="en"`
                  tells screen readers to pronounce the placeholder
                  `you@example.com` with English phonetics. */}
              <div className="relative" dir="ltr" lang="en">
                <Mail className="absolute top-1/2 -translate-y-1/2 w-4 h-4" style={{ insetInlineStart: '12px', color: 'var(--text-muted)' }} aria-hidden="true" />
                <input
                  id={emailId}
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder={t('auth.email_placeholder')}
                  required
                  aria-required="true"
                  aria-invalid={!!error}
                  aria-describedby={error ? errorId : undefined}
                  className="input-glass ps-10"
                />
              </div>
            </div>

            {/* Password */}
            {mode !== 'forgot' && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor={passwordId} className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>
                    {t('auth.password')}
                  </label>
                  {mode === 'login' && (
                    <button type="button" onClick={() => { setMode('forgot'); resetTransientState() }}
                      className="text-xs underline-offset-2 hover:underline" style={{ color: 'var(--cyan)' }}>
                      {t('auth.forgot_password')}
                    </button>
                  )}
                </div>
                {/* v0.11.57 — same `dir="ltr"` wrapper treatment as email.
                    Passwords are LTR (most modern password managers and
                    keyboards assume so), and the eye/eye-off reveal
                    button belongs at the input's TRAILING edge — in a
                    forced-LTR input that's the right side regardless of
                    page direction. We use `insetInlineEnd` for the
                    reveal button and `insetInlineStart` for the Lock
                    icon; both resolve against the wrapper's LTR. */}
                <div className="relative" dir="ltr">
                  <Lock className="absolute top-1/2 -translate-y-1/2 w-4 h-4" style={{ insetInlineStart: '12px', color: 'var(--text-muted)' }} aria-hidden="true" />
                  <input
                    id={passwordId}
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder={mode === 'register' ? t('auth.password_placeholder_register') : t('auth.password_placeholder_login')}
                    required
                    aria-required="true"
                    minLength={6}
                    aria-invalid={!!error}
                    aria-describedby={error ? errorId : undefined}
                    className="input-glass ps-10 pe-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? t('auth.hide_password') : t('auth.show_password')}
                    aria-pressed={showPassword}
                    className="absolute top-1/2 -translate-y-1/2 p-1 rounded"
                    style={{ insetInlineEnd: '12px', color: 'var(--text-muted)' }}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
                  </button>
                </div>
              </div>
            )}

            {/* Informational context (why this modal opened) — distinct from
                an error. Cyan/violet styling matches the rest of the design.
                v0.11.57 — `text-right` → `text-start` so the message reads
                aligned to the leading edge regardless of locale. */}
            {info && !error && !success && (
              <div
                id={infoId}
                role="status"
                aria-live="polite"
                className="rounded-xl px-4 py-3 text-sm text-start leading-relaxed"
                style={{
                  background: 'rgba(0,229,255,0.08)',
                  border: '1px solid rgba(0,229,255,0.22)',
                  color: 'var(--cyan)',
                }}
              >
                {info}
              </div>
            )}

            {/* Error / Success messages */}
            {error && (
              <div
                id={errorId}
                role="alert"
                aria-live="assertive"
                className="rounded-xl px-4 py-3 text-sm text-start"
                style={{ background: 'rgba(255,80,80,0.1)', border: '1px solid rgba(255,80,80,0.25)', color: '#FF6B6B' }}
              >
                {error}
              </div>
            )}
            {success && (
              <div
                id={successId}
                role="status"
                aria-live="polite"
                className="rounded-xl px-4 py-3 text-sm text-start"
                style={{ background: 'var(--lime-dim)', border: '1px solid rgba(170,255,0,0.25)', color: 'var(--lime)' }}
              >
                {success}
              </div>
            )}

            {/* v0.11.85 — Signup confirmation-pending recovery UI.
                Only rendered on the signup path where Supabase requires
                email confirmation (session is null until the link is
                clicked). Two things a user in this state needs:
                (1) a reminder to check spam — the most common cause of
                    "the email didn't arrive"
                (2) a way to trigger a fresh send if the original was
                    lost / expired / never arrived.
                Deliberately styled as a tertiary action (muted glass
                fill, thin border) — the primary action is still
                "check your email", the resend is a fallback. */}
            {confirmationPending && (
              <div className="space-y-2">
                <p className="text-xs text-center leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  {t('auth.check_spam_hint')}
                </p>
                <button
                  type="button"
                  onClick={handleResendConfirmation}
                  disabled={resendStatus === 'sending' || resendStatus === 'sent'}
                  aria-describedby={resendError ? `${baseId}-resend-error` : undefined}
                  className="w-full py-2.5 rounded-xl font-semibold text-sm transition-all duration-200 flex items-center justify-center gap-2"
                  style={{
                    background: 'rgba(255,255,255,0.04)',
                    border: '1px solid rgba(255,255,255,0.12)',
                    color: resendStatus === 'sent' ? 'var(--lime)' : 'var(--text-secondary)',
                    opacity: resendStatus === 'sending' ? 0.7 : 1,
                    cursor: (resendStatus === 'sending' || resendStatus === 'sent') ? 'default' : 'pointer',
                  }}
                >
                  {resendStatus === 'sending' && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                  {resendStatus === 'sending'
                    ? t('auth.resend_email_sending')
                    : resendStatus === 'sent'
                      ? t('auth.resend_email_sent')
                      : t('auth.resend_email_button')}
                </button>
                {resendError && (
                  <p
                    id={`${baseId}-resend-error`}
                    role="alert"
                    aria-live="polite"
                    className="text-xs text-center"
                    style={{ color: '#FF6B6B' }}
                  >
                    {resendError}
                  </p>
                )}
              </div>
            )}

            {/* Submit */}
            {!success && (
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-xl font-semibold text-sm transition-all duration-200 flex items-center justify-center gap-2"
                style={{
                  background: mode === 'register'
                    ? 'linear-gradient(135deg, rgba(168,85,247,0.2), rgba(168,85,247,0.1))'
                    : 'linear-gradient(135deg, rgba(0,229,255,0.2), rgba(0,229,255,0.1))',
                  border: `1px solid ${mode === 'register' ? 'rgba(168,85,247,0.35)' : 'rgba(0,229,255,0.35)'}`,
                  color: mode === 'register' ? 'var(--violet)' : 'var(--cyan)',
                  opacity: loading ? 0.7 : 1,
                }}
              >
                {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                {mode === 'login' ? t('auth.submit_login') :
                 mode === 'register' ? t('auth.submit_register') :
                 t('auth.submit_forgot')}
              </button>
            )}

            {/* Or divider + Google button (login/register only) */}
            {!success && mode !== 'forgot' && (
              <>
                <div className="relative flex items-center justify-center gap-4 my-1">
                  <div className="flex-1 h-px" style={{ background: 'rgba(255,255,255,0.1)' }} />
                  <span className="text-xs" style={{ color: 'var(--text-muted)' }}>{t('auth.or_divider')}</span>
                  <div className="flex-1 h-px" style={{ background: 'rgba(255,255,255,0.1)' }} />
                </div>

                <button
                  type="button"
                  onClick={handleGoogleLogin}
                  disabled={loading}
                  className="w-full py-3 rounded-xl font-semibold text-sm transition-all duration-200 flex items-center justify-center gap-3"
                  style={{
                    background: 'rgba(255,255,255,0.05)',
                    border: '1px solid rgba(255,255,255,0.1)',
                    color: 'var(--text-primary)',
                    opacity: loading ? 0.7 : 1,
                  }}
                >
                  <svg className="w-5 h-5" viewBox="0 0 24 24">
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                    />
                  </svg>
                  {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                  {mode === 'login' ? t('auth.google_login') : t('auth.google_register')}
                </button>
              </>
            )}

            {/* Back to login from forgot */}
            {mode === 'forgot' && (
              <button
                type="button"
                onClick={() => { setMode('login'); resetTransientState() }}
                className="w-full text-center text-sm"
                style={{ color: 'var(--text-muted)' }}
              >
                {t('auth.back_to_login')}
              </button>
            )}

            {/* Register terms */}
            {mode === 'register' && !success && (
              <p className="text-xs text-center" style={{ color: 'var(--text-muted)' }}>
                {t('auth.terms_prefix')}
                <a href="/tos" target="_blank" className="mx-1" style={{ color: 'var(--cyan)' }}>{t('auth.terms_link')}</a>
                {t('auth.terms_suffix')}
              </p>
            )}
          </form>
        </div>
        </div>
      </FocusTrap>
    </>
  )
}
