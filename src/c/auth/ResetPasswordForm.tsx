'use client'

import { useState, useEffect, useId, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Lock, Eye, EyeOff, Loader2, KeyRound } from 'lucide-react'
import { createClient } from '@/lib/sb/client'
import { useTranslation } from '@/i18n/I18nProvider'
import { localePath } from '@/lib/seo'

/**
 * src/c/auth/ResetPasswordForm.tsx  (v0.11.144 — §0.11.144-B)
 *
 * The screen a password-recovery link finally reaches: choose a new
 * password. Until v0.11.144 the platform had none — `updateUser`
 * appeared nowhere in the codebase, so "שכחתי סיסמה" delivered an
 * email, signed the reader in, dropped them on `/dash`, and left the
 * forgotten password in place. The email worked; resetting did not.
 *
 * It is reached by `/auth/callback` after a recovery code is
 * exchanged (see `isRecoveryExchange` there), which means the session
 * already exists when this mounts — `updateUser` needs nothing from
 * the link itself.
 *
 * # Why it checks for a session first
 *
 * A recovery link is good for one hour and one click. Opened late,
 * twice, or pasted into a browser that never asked for the reset, the
 * exchange fails in the callback and the reader is bounced to the
 * sign-in dialog — they never arrive here. But the address is a real
 * page anyone can type, and a bookmark survives the session, so the
 * no-session case is a normal visit, not an error: it explains the
 * one-hour rule and offers a fresh link instead of a form that could
 * only fail on submit.
 *
 * Behaviour lock: `src/test/reset-password-form.render.test.tsx`.
 */

type Status = 'checking' | 'ready' | 'expired' | 'saved'

export function ResetPasswordForm() {
  const { t, locale } = useTranslation()
  const router = useRouter()
  const [status, setStatus] = useState<Status>('checking')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const baseId = useId()
  const passwordId = `${baseId}-password`
  const confirmId = `${baseId}-confirm`
  const errorId = `${baseId}-error`

  const dashPath = localePath('/dash', locale)

  // Is there a session to attach a new password to? `getUser()` and not
  // `getSession()`: the former asks the Auth server, so a cookie that
  // merely looks like a session (stale, tampered with) is rejected here
  // instead of at submit time, after the reader has typed a password.
  useEffect(() => {
    let cancelled = false
    const supabase = createClient()
    supabase.auth.getUser().then(({ data, error: userError }) => {
      if (cancelled) return
      setStatus(!userError && data?.user ? 'ready' : 'expired')
    })
    return () => { cancelled = true }
  }, [])

  // On success the nav and every server component still render the
  // signed-out/stale tree, so refresh() runs before the push. The
  // delay is only there to let the confirmation be read; the link
  // below it does the same thing for anyone who would rather click.
  useEffect(() => {
    if (status !== 'saved') return
    router.refresh()
    const timer = setTimeout(() => router.push(dashPath), 1500)
    return () => clearTimeout(timer)
  }, [status, router, dashPath])

  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (password !== confirm) {
      setError(t('auth.reset.error_mismatch'))
      return
    }

    setSaving(true)
    try {
      const supabase = createClient()
      const { error: updateError } = await supabase.auth.updateUser({ password })
      if (updateError) throw updateError
      setStatus('saved')
    } catch (err: unknown) {
      const msg = errorMessage(err)
      // Supabase phrases these in English whatever the reader's
      // language, so they are matched and re-stated in ours.
      if (/should be at least/i.test(msg)) setError(t('auth.error_password_short'))
      else if (/different from the old password/i.test(msg)) setError(t('auth.reset.error_same_password'))
      else setError(msg || t('auth.reset.error_generic'))
      setSaving(false)
    }
  }, [password, confirm, t])

  if (status === 'checking') {
    return (
      <p className="text-sm flex items-center gap-2" style={{ color: 'var(--text-muted)' }} role="status" aria-live="polite">
        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
        {t('auth.reset.checking')}
      </p>
    )
  }

  if (status === 'expired') {
    return (
      <div className="space-y-4">
        <h2 className="text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
          {t('auth.reset.expired_title')}
        </h2>
        <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
          {t('auth.reset.expired_body')}
        </p>
        {/* `?auth=login` opens the sign-in dialog on the home page; the
            reader taps "שכחת סיסמה?" there for a fresh link. */}
        <Link
          href={localePath('/?auth=login', locale)}
          className="inline-flex items-center justify-center gap-2 w-full py-3 rounded-xl font-semibold text-sm transition-all duration-200"
          style={{
            background: 'linear-gradient(135deg, rgba(0,229,255,0.2), rgba(0,229,255,0.1))',
            border: '1px solid rgba(0,229,255,0.35)',
            color: 'var(--cyan)',
          }}
        >
          <KeyRound className="w-4 h-4" aria-hidden="true" />
          {t('auth.reset.expired_cta')}
        </Link>
      </div>
    )
  }

  if (status === 'saved') {
    return (
      <div className="space-y-4">
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl px-4 py-3 text-sm text-start"
          style={{ background: 'var(--lime-dim)', border: '1px solid rgba(170,255,0,0.25)', color: 'var(--lime)' }}
        >
          {t('auth.reset.success')}
        </div>
        <Link href={dashPath} className="block text-center text-sm underline-offset-2 hover:underline" style={{ color: 'var(--cyan)' }}>
          {t('auth.reset.go_to_dashboard')}
        </Link>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
        {t('auth.reset.intro')}
      </p>

      {/* Both password inputs sit in `dir="ltr"` wrappers for the same
          reason as the sign-in dialog's (v0.11.57): passwords are typed
          left-to-right, the lock icon belongs at the input's leading
          edge and the reveal button at its trailing one. */}
      <div>
        <label htmlFor={passwordId} className="block text-sm font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
          {t('auth.reset.new_password')}
        </label>
        <div className="relative" dir="ltr">
          <Lock className="absolute top-1/2 -translate-y-1/2 w-4 h-4" style={{ insetInlineStart: '12px', color: 'var(--text-muted)' }} aria-hidden="true" />
          <input
            id={passwordId}
            type={showPassword ? 'text' : 'password'}
            value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder={t('auth.password_placeholder_register')}
            required
            aria-required="true"
            minLength={6}
            autoComplete="new-password"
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

      <div>
        <label htmlFor={confirmId} className="block text-sm font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
          {t('auth.reset.confirm_password')}
        </label>
        <div className="relative" dir="ltr">
          <Lock className="absolute top-1/2 -translate-y-1/2 w-4 h-4" style={{ insetInlineStart: '12px', color: 'var(--text-muted)' }} aria-hidden="true" />
          <input
            id={confirmId}
            type={showPassword ? 'text' : 'password'}
            value={confirm}
            onChange={e => setConfirm(e.target.value)}
            placeholder={t('auth.password_placeholder_register')}
            required
            aria-required="true"
            minLength={6}
            autoComplete="new-password"
            aria-invalid={!!error}
            aria-describedby={error ? errorId : undefined}
            className="input-glass ps-10"
          />
        </div>
      </div>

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

      <button
        type="submit"
        disabled={saving}
        className="w-full py-3 rounded-xl font-semibold text-sm transition-all duration-200 flex items-center justify-center gap-2"
        style={{
          background: 'linear-gradient(135deg, rgba(0,229,255,0.2), rgba(0,229,255,0.1))',
          border: '1px solid rgba(0,229,255,0.35)',
          color: 'var(--cyan)',
          opacity: saving ? 0.7 : 1,
        }}
      >
        {saving && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
        {saving ? t('auth.reset.saving') : t('auth.reset.submit')}
      </button>
    </form>
  )
}

/** The message of a thrown value, without typing the catch as `any` —
 *  same helper shape as `useAuthForm`'s (v0.11.139, QA-1). */
function errorMessage(err: unknown): string {
  if (err && typeof err === 'object' && 'message' in err && typeof (err as { message: unknown }).message === 'string') {
    return (err as { message: string }).message
  }
  return ''
}
