/**
 * src/lib/monitoring/index.ts
 *
 * Thin wrapper over `Sentry.captureException` for the cases where a
 * React error boundary doesn't help — namely, event handlers and the
 * error branches of async fetches. Use it like:
 *
 *     try {
 *       await something()
 *     } catch (err) {
 *       captureMonitoredError(err, { route: 'songs/[id]', userId: user?.id })
 *       // ... fall back to UI error state
 *     }
 *
 * Safe to call even when Sentry isn't initialised (no DSN configured,
 * NODE_ENV !== 'production', running in tests). Sentry's hub returns
 * a no-op in those cases — no throws, no network, no side effects.
 *
 * The `context.extra` field is passed straight through to Sentry's
 * `extra` event payload — but it WILL pass through the `beforeSend`
 * sanitiser, so keys named `email` / `phone` / `lyrics` / etc. are
 * still redacted. Callers don't need to scrub themselves.
 *
 * Don't pass full `Error` objects with the message containing user
 * input pasted verbatim (e.g. `new Error(`Couldn't find song "${query}"`)`).
 * Use `new Error('lookup failed')` and put `{ query }` in extra so
 * the sanitiser sees it as a structured key it can decide to redact
 * or leave alone.
 */
import * as Sentry from '@sentry/nextjs'

export interface MonitoringContext {
  /** Route or component identity. Becomes a Sentry tag for filtering. */
  route?: string
  /** Supabase auth user ID, if the actor is logged in. Becomes the
   *  Sentry `user.id` field — no email, no display name, no profile
   *  data. */
  userId?: string
  /** Arbitrary structured metadata. Passes through the sanitiser. */
  extra?: Record<string, unknown>
}

export function captureMonitoredError(
  error: unknown,
  context?: MonitoringContext
): void {
  Sentry.captureException(error, {
    tags: context?.route ? { route: context.route } : undefined,
    user: context?.userId ? { id: context.userId } : undefined,
    extra: context?.extra,
  })
}
