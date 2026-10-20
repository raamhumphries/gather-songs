'use client'

import { Mail, Lock, User, Eye, EyeOff } from 'lucide-react'
import type { useAuthForm } from './useAuthForm'

/**
 * src/c/auth/AuthFields.tsx  (v0.11.104 — C-12)
 *
 * The display name (sign-up only), email and password fields of the
 * auth dialog, moved verbatim out of `AuthModal.tsx`. State comes from
 * `useAuthForm`.
 */

export function AuthFields({ form }: { form: ReturnType<typeof useAuthForm> }) {
  const {
    t, mode, setMode, email, setEmail, password, setPassword, displayName, setDisplayName,
    showPassword, setShowPassword, error, displayNameId, emailId, passwordId, errorId, resetTransientState,
  } = form
  return (
    <>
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
    </>
  )
}
