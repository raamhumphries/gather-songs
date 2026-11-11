'use client'

// ============================================================
// ConfirmationPendingRecovery (v0.11.86)
//
// The "check spam" hint + "resend confirmation email" button shown
// under the signup success box when Supabase requires email
// confirmation (session is null until the link is clicked).
//
// Extracted from AuthModal.tsx in v0.11.86 (the modal had reached
// 698 lines). This component OWNS the resend state (`resendStatus`,
// `resendError`). AuthModal only decides whether to mount it — so
// resetting the recovery UI is just unmounting it: a mode switch in
// AuthModal flips `confirmationPending` to false via
// `resetTransientState()`, this component unmounts, and its state is
// gone. No resend field needs to live in the parent's reset helper.
//
// Behaviour is identical to v0.11.85 (same keys, same styling, same
// Supabase call).
// ============================================================

import { useState, useId } from 'react'
import { Loader2 } from 'lucide-react'
import { createClient } from '@/lib/sb/client'
import { useTranslation } from '@/i18n/I18nProvider'
import { protectionErrorKey } from './authErrors'

interface ConfirmationPendingRecoveryProps {
  /** The address the signup was made with — the resend goes to it. */
  email: string
  /** The human check (Turnstile) is on — Supabase requires a token here too. */
  captchaRequired?: boolean
  /** A fresh token is waiting in the dialog's widget. */
  captchaReady?: boolean
  /** Hands out the token once and asks the widget for a new one. */
  takeCaptchaToken?: () => string | undefined
}

export function ConfirmationPendingRecovery({
  email, captchaRequired = false, captchaReady = false, takeCaptchaToken,
}: ConfirmationPendingRecoveryProps) {
  const { t } = useTranslation()
  const [resendStatus, setResendStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')
  const [resendError, setResendError] = useState<string | null>(null)
  const resendErrorId = `${useId()}-resend-error`
  const supabase = createClient()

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
    if (captchaRequired && !captchaReady) {
      setResendError(t('auth.error_captcha_required'))
      setResendStatus('error')
      return
    }
    setResendStatus('sending')
    const captchaToken = takeCaptchaToken?.()
    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
          ...(captchaToken ? { captchaToken } : {}),
        },
      })
      if (error) throw error
      setResendStatus('sent')
    } catch (err: unknown) {
      const protectionKey = protectionErrorKey(err)
      const message = protectionKey ? t(protectionKey) : err instanceof Error ? err.message : t('auth.resend_email_error')
      setResendError(message)
      setResendStatus('error')
    }
  }

  // Two things a user in this state needs:
  // (1) a reminder to check spam — the most common cause of
  //     "the email didn't arrive"
  // (2) a way to trigger a fresh send if the original was
  //     lost / expired / never arrived.
  // Deliberately styled as a tertiary action (muted glass
  // fill, thin border) — the primary action is still
  // "check your email", the resend is a fallback.
  return (
    <div className="space-y-2">
      <p className="text-xs text-center leading-relaxed" style={{ color: 'var(--text-muted)' }}>
        {t('auth.check_spam_hint')}
      </p>
      <button
        type="button"
        onClick={handleResendConfirmation}
        disabled={resendStatus === 'sending' || resendStatus === 'sent'}
        aria-describedby={resendError ? resendErrorId : undefined}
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
          id={resendErrorId}
          role="alert"
          aria-live="polite"
          className="text-xs text-center"
          style={{ color: '#FF6B6B' }}
        >
          {resendError}
        </p>
      )}
    </div>
  )
}
