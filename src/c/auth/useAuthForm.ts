'use client'

import { useState, useEffect, useId } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/sb/client'
import { useTranslation } from '@/i18n/I18nProvider'
import { markPasswordRecoveryRequested } from '@/lib/passwordRecovery'

/**
 * src/c/auth/useAuthForm.ts  (v0.11.104 — C-12)
 *
 * State, effects and handlers of the sign-in / sign-up / forgot-password
 * dialog, moved verbatim out of `AuthModal.tsx`: login with the safe
 * `returnTo`, sign-up with or without email confirmation, the password
 * reset email, Google OAuth, Escape-to-close and the scroll lock.
 *
 * Behaviour lock: `src/test/auth-modal.render.test.tsx`.
 */

interface UseAuthFormArgs {
  onClose: () => void
  initialMode: 'login' | 'register'
  initialError: string | null
  initialInfo: string | null
  returnTo: string | null
}

export function useAuthForm({ onClose, initialMode, initialError, initialInfo, returnTo }: UseAuthFormArgs) {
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
  // v0.11.86 — the resend state itself lives in <ConfirmationPendingRecovery>.
  const [confirmationPending, setConfirmationPending] = useState(false)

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
  // v0.11.86 — resend status/error moved into <ConfirmationPendingRecovery>;
  // clearing `confirmationPending` unmounts it, which resets that state.
  function resetTransientState() {
    setError(null)
    setSuccess(null)
    setConfirmationPending(false)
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
        // v0.11.146 (§0.11.146-A) — mark this browser before the email
        // goes out. `/auth/callback` reads the mark and sends the reader
        // to the new-password screen even when `redirectType` does not
        // come through (auth-js returns it at runtime but omits it from
        // its published types, so it is not a thing to depend on alone).
        // Set BEFORE the request, not after: if the request throws we
        // would rather carry a harmless one-hour `"1"` than lose the
        // signal on the one path that needed it.
        markPasswordRecoveryRequested()

        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          // v0.11.144 (§0.11.144-A) — NO QUERY STRING ON `redirectTo`.
          //
          // Supabase matches `redirect_to` against the Redirect URLs
          // allow list in Authentication → URL Configuration, and the
          // match covers the WHOLE url — query string included. The
          // allow list holds two bare paths:
          //
          //   https://gather-songs.com/auth/callback
          //   http://localhost:3000/auth/callback
          //
          // so `…/auth/callback?next=%2Fdash` — what v0.11.75 sent —
          // matched NOTHING. Supabase then fell back to the project's
          // Site URL and the reset link died there instead of coming
          // back to us. Verified against the live project: the same
          // link without `?next=` is honoured, with it is not.
          //
          // Nothing is lost by dropping it. `/auth/callback` defaults
          // `next` to `/dash` and re-applies the reader's locale from
          // the `gather_locale` cookie, so an English user still lands
          // on `/en/…` — the prefix was always recomputed there, never
          // taken from this parameter.
          //
          // The callback sends a recovery session to the new-password
          // page rather than to `/dash`; it recognises one from
          // `exchangeCodeForSession`'s `redirectType`, not from a query
          // parameter. Adding one back here would break the link again.
          redirectTo: `${window.location.origin}/auth/callback`,
        })
        if (error) throw error
        setSuccess(t('auth.success_password_reset'))
      }
    } catch (err: unknown) {
      const msg = errorMessage(err) || t('auth.error_unexpected')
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
    } catch (err: unknown) {
      setError(errorMessage(err) || t('auth.error_google'))
      setLoading(false)
    }
  }

  return {
    t, locale, mode, setMode,
    email, setEmail, password, setPassword, displayName, setDisplayName,
    showPassword, setShowPassword, loading, error, info, success, confirmationPending,
    titleId, displayNameId, emailId, passwordId, errorId, infoId, successId,
    resetTransientState, handleSubmit, handleGoogleLogin,
  }
}

/** v0.11.139 (QA-1) — the message of a thrown value (Supabase errors and
 *  `Error`s carry one), without typing the catch as `any`. */
function errorMessage(err: unknown): string {
  if (err && typeof err === 'object' && 'message' in err && typeof (err as { message: unknown }).message === 'string') {
    return (err as { message: string }).message
  }
  return ''
}
