/**
 * src/c/auth/authErrors.ts — translation keys for the two Supabase Auth
 * errors that come from the anti-guessing protection, so the user sees a
 * clear message instead of the raw English text:
 *   - too many requests (Supabase's per-IP rate limit, HTTP 429);
 *   - the human check (Turnstile) failed or its token was missing / used.
 * Returns null for any other error (the caller keeps its own mapping).
 */
export function protectionErrorKey(err: unknown): string | null {
  if (!err || typeof err !== 'object') return null
  const { status, code, message } = err as { status?: number; code?: string; message?: string }
  const msg = typeof message === 'string' ? message : ''
  if (status === 429 || (typeof code === 'string' && code.startsWith('over_')) || /rate limit/i.test(msg)) {
    return 'auth.error_rate_limit'
  }
  if (code === 'captcha_failed' || /captcha/i.test(msg)) return 'auth.error_captcha_failed'
  return null
}
