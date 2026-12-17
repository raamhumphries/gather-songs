/**
 * src/lib/passwordRecovery.ts  (v0.11.146 — §0.11.146-A)
 *
 * How the app knows that the person who just arrived came from a
 * password-recovery email and owes us a new password.
 *
 * v0.11.144 relied on one signal: `redirectType === 'recovery'` from
 * `exchangeCodeForSession` in `/auth/callback`. That covers the PKCE
 * flow, where the link comes back as `?code=…` and the session is made
 * on the server. It covers nothing at all when Supabase returns the
 * session in the URL **fragment** instead (`#access_token=…&type=recovery`),
 * because a fragment is never sent to a server: the route sees no code,
 * reports `missing_code`, and the browser — which keeps the fragment
 * across the redirect — signs the reader in on whatever page they were
 * bounced to. Which is exactly what the operator saw on 2026-12-17:
 * _"פותח את הדף הראשי כמשתמש מחובר"_.
 *
 * So recovery is now recognised three ways, and any one of them is
 * enough:
 *
 *   1. `redirectType === 'recovery'` in `/auth/callback` (PKCE).
 *   2. **This cookie**, set in the browser that asked for the reset,
 *      read by `/auth/callback` (PKCE, and independent of a field that
 *      auth-js does not publish in its types).
 *   3. `<PasswordRecoveryWatcher>`, which catches the fragment flow in
 *      the browser wherever it lands.
 *
 * The cookie carries no personal data — a literal `"1"`. Its life is
 * one hour, the life of the link itself, so a reset that was asked for
 * and abandoned cannot divert an ordinary sign-in tomorrow. Same
 * browser only, which is the constraint the recovery link already has.
 */

/** Set when a reset email is requested; read once, in `/auth/callback`. */
export const PASSWORD_RECOVERY_COOKIE = 'gather_pwreset'

/** The link is good for an hour; so is the cookie. */
export const PASSWORD_RECOVERY_COOKIE_MAX_AGE = 60 * 60

/**
 * Leave the mark, from the browser that is about to ask for the email.
 *
 * `document.cookie` rather than a Server Action: nothing on this render
 * reads the value, so there is no SSR race to lose — the first reader
 * is `/auth/callback`, a whole round trip later. `SameSite=Lax` is
 * required, not cosmetic: the reader arrives by a cross-site redirect
 * from Supabase, and `Strict` would withhold the cookie on exactly that
 * navigation.
 */
export function markPasswordRecoveryRequested(): void {
  if (typeof document === 'undefined') return
  document.cookie =
    `${PASSWORD_RECOVERY_COOKIE}=1; Path=/; Max-Age=${PASSWORD_RECOVERY_COOKIE_MAX_AGE}; SameSite=Lax` +
    (typeof location !== 'undefined' && location.protocol === 'https:' ? '; Secure' : '')
}

/**
 * Does this URL fragment say "a recovery session just arrived"?
 *
 * Supabase's implicit flow appends `#access_token=…&type=recovery&…`.
 * The parse is deliberately narrow: a `type` of exactly `recovery`, and
 * a token to go with it, so a hand-typed `#type=recovery` on its own
 * cannot send a signed-in reader to the new-password screen.
 *
 * Exported for the watcher and for `src/test/password-recovery.test.ts`.
 */
export function isRecoveryFragment(hash: string): boolean {
  if (!hash) return false
  const params = new URLSearchParams(hash.replace(/^#/, ''))
  return params.get('type') === 'recovery' && !!params.get('access_token')
}
