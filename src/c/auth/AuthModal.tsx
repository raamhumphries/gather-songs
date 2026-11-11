'use client'

import { X, MicVocal, Loader2 } from 'lucide-react'
import FocusTrap from 'focus-trap-react'
import { localePath } from '@/lib/seo'
import { ConfirmationPendingRecovery } from './ConfirmationPendingRecovery'
import { useAuthForm } from './useAuthForm'
import { AuthFields } from './AuthFields'
import { GoogleSignInButton } from './GoogleSignInButton'
import { TurnstileWidget } from './TurnstileWidget'

/**
 * src/c/auth/AuthModal.tsx — the sign-in / sign-up / forgot-password dialog.
 *
 * v0.11.104 (C-12): state + handlers → `useAuthForm.ts`, the fields →
 * `AuthFields.tsx`, the Google button → `GoogleSignInButton.tsx`.
 * Behaviour lock: `src/test/auth-modal.render.test.tsx`.
 */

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
  const form = useAuthForm({ onClose, initialMode, initialError, initialInfo, returnTo })
  const {
    t, locale, mode, setMode, email, loading, error, info, success, confirmationPending,
    titleId, errorId, infoId, successId, resetTransientState, handleSubmit, handleGoogleLogin,
    captchaSiteKey, setCaptchaToken, captchaReset, takeCaptchaToken,
  } = form
  const captchaReady = form.captchaToken !== null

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

            <AuthFields form={form} />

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

            {/* v0.11.85 — Signup confirmation-pending recovery UI ("check
                spam" hint + resend button). Only rendered on the signup path
                where Supabase requires email confirmation. Extracted to its
                own component in v0.11.86. */}
            {/* Human check against scripted password guessing — only when
                NEXT_PUBLIC_TURNSTILE_SITE_KEY is set. Stays for the resend
                button after sign-up (Supabase checks that request too). */}
            {captchaSiteKey && (!success || confirmationPending) && (
              <TurnstileWidget siteKey={captchaSiteKey} onToken={setCaptchaToken} resetSignal={captchaReset} locale={locale} />
            )}

            {confirmationPending && (
              <ConfirmationPendingRecovery
                email={email}
                captchaRequired={!!captchaSiteKey}
                captchaReady={captchaReady}
                takeCaptchaToken={takeCaptchaToken}
              />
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
              <GoogleSignInButton mode={mode} loading={loading} handleGoogleLogin={handleGoogleLogin} t={t} />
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
                {/* v0.11.104 — locale-aware (Convention #20, §0.11.104-A). */}
                <a href={localePath('/tos', locale)} target="_blank" rel="noopener noreferrer" className="mx-1" style={{ color: 'var(--cyan)' }}>{t('auth.terms_link')}</a>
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
