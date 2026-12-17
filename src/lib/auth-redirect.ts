/**
 * src/lib/auth-redirect.ts  (v0.11.74)
 *
 * Shared open-redirect guard for post-auth navigation.
 *
 * The platform has two entry points where a `next` / `returnTo`
 * query parameter steers post-sign-in navigation:
 *
 *   1) `/auth/callback` route handler — after Supabase exchanges
 *      the OAuth/email code for a session, it `NextResponse.redirect`s
 *      the user to `next`.
 *   2) `AuthModalTrigger` client component — when the modal closes
 *      after a successful in-page sign-in, it `router.push`es to
 *      `returnTo`.
 *
 * Both must reject anything that isn't a same-origin relative path,
 * or an attacker can craft `?next=https://evil.com/phish` /
 * `?returnTo=//evil.com/phish` style URLs and use the platform as
 * a phishing relay.
 *
 * The rules:
 *   - Empty / null / non-string → null (caller falls back to default).
 *   - Must start with `/` (relative path).
 *   - Must NOT start with `//` (protocol-relative URL).
 *   - Must NOT contain `\` (Windows-style path that some browsers
 *     normalize to `/`, occasionally exploitable).
 *
 * Anything that fails returns null. Callers translate null to their
 * own safe default (`/dash` for the callback route, no-op + refresh
 * for the modal).
 *
 * §0.11.74-A note: this helper was extracted FROM
 * `AuthModalTrigger.sanitizeReturnTo` so the route handler and the
 * client can share one validator. Three-layer defence: validate at
 * read, sanitize at use, default at fallback.
 */
/**
 * v0.11.144 — where a password-recovery sign-in lands.
 *
 * The recovery email's link reaches `/auth/callback` like every other
 * email link; what makes it different is that the person arriving has
 * not chosen a password yet — the link IS the proof of identity. Send
 * them to `/dash` and they are signed in with the password they could
 * not remember, which is why "reset password" never reset anything.
 *
 * `localePath()` is applied at the redirect, so the English reader
 * gets `/en/auth/reset-password`.
 */
export const PASSWORD_RESET_PATH = '/auth/reset-password'

export function sanitizeAuthRedirect(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== 'string') return null
  if (!raw.startsWith('/')) return null
  if (raw.startsWith('//')) return null
  if (raw.includes('\\')) return null
  return raw
}
