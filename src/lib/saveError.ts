// ============================================================
// src/lib/saveError.ts (v0.11.89 — status-board U-3a)
//
// Turns a failed Supabase write into (a) a user-facing message that
// still carries a diagnosable code, and (b) a Sentry event.
//
// Why: until v0.11.89 the rating / review controls showed only a
// generic "saving failed, try again" and discarded the PostgREST error.
// When the operator reported "ניסיתי לדרג יוצר ולא הצלחתי", there was
// nothing to go on — the cause had to be found by reading SQL (m019).
// Appending the short error code ("42501", "23505", …) to the message
// lets a screenshot identify the cause; the full error goes to Sentry
// (through the sanitiser in src/lib/monitoring).
// ============================================================

import { captureMonitoredError } from '@/lib/monitoring'

/** The shape PostgREST / supabase-js errors share (all optional). */
export interface SaveErrorLike {
  code?: string | null
  message?: string | null
}

/** Short, safe code to show users: only `[A-Za-z0-9_-]`, max 12 chars. */
export function errorCode(err: unknown): string | null {
  if (!err || typeof err !== 'object') return null
  const code = (err as SaveErrorLike).code
  if (typeof code !== 'string') return null
  const trimmed = code.trim()
  return /^[A-Za-z0-9_-]{1,12}$/.test(trimmed) ? trimmed : null
}

/** `"<base> (<code>)"`, or just `base` when there is no usable code. */
export function formatSaveError(base: string, err: unknown): string {
  const code = errorCode(err)
  return code ? `${base} (${code})` : base
}

/**
 * Report a failed write to Sentry and return the message to show.
 * `route` identifies the control in Sentry (e.g. 'pro/review').
 */
export function reportSaveError(
  base: string,
  err: unknown,
  context: { route: string; userId?: string | null; extra?: Record<string, unknown> },
): string {
  const e = (err && typeof err === 'object' ? err : {}) as SaveErrorLike & { details?: unknown; hint?: unknown }
  captureMonitoredError(new Error(`save failed: ${context.route}`), {
    route: context.route,
    userId: context.userId ?? undefined,
    extra: { code: e.code ?? null, details: e.details ?? null, hint: e.hint ?? null, ...context.extra },
  })
  return formatSaveError(base, err)
}
