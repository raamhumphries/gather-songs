/**
 * Privacy redaction helpers for Sentry events (v0.11.80).
 *
 * Per the v0.11.80 brief — "Don't ship lyrics body, Don't ship email,
 * Don't ship phone". These hooks plug into Sentry's beforeSend +
 * beforeBreadcrumb to strip sensitive keys before transmission.
 *
 * Israeli Privacy Law context: the Israeli Privacy Protection Law
 * (חוק הגנת הפרטיות, 1981, amended through 2024) treats identifying
 * personal data more strictly than GDPR baseline on certain
 * dimensions. Stripping these proactively keeps the platform on the
 * conservative side regardless of provider region.
 *
 * The key list is deliberately broader than strictly necessary —
 * false positives (a value scrubbed when it was harmless) are cheap;
 * false negatives (a value leaks when it shouldn't have) are not.
 *
 * Pure functions only. No Sentry SDK calls here — the SDK lives in
 * `instrumentation-client.ts`. This split lets us unit-test the
 * sanitiser via vitest without bringing the Sentry runtime into the
 * test environment.
 */

import type { ErrorEvent, EventHint, Breadcrumb, BreadcrumbHint } from '@sentry/nextjs'

/**
 * Keys (case-insensitive substring match) whose values get replaced
 * with REDACTION before the event is sent. Substring rather than
 * exact-match because real-world payloads use variants:
 *   userEmail, primary_email, contactPhone, phoneNumber,
 *   songLyrics, lyricBody, accessToken, sessionCookie, etc.
 */
const SENSITIVE_KEYS = [
  'email',
  'phone',
  'lyric', // matches "lyric" and "lyrics"
  'password',
  'token',
  'secret',
  'cookie',
  'authorization',
  'session',
  'apikey',
  'api_key',
  'api-key',
] as const

const REDACTION = '[REDACTED]'

/** Max recursion depth for redactObject. Bounds runtime and avoids
 *  stack overflow on circular Sentry event shapes (e.g. fiber trees).
 *  8 levels comfortably covers every Sentry event structure we have
 *  seen in practice. */
const MAX_DEPTH = 8

/**
 * Returns true when `key` (case-insensitive) contains any sensitive
 * substring from SENSITIVE_KEYS. Exported for tests.
 */
export function isSensitiveKey(key: string): boolean {
  const lower = key.toLowerCase()
  for (const k of SENSITIVE_KEYS) {
    if (lower.includes(k)) return true
  }
  return false
}

/**
 * Recursively walks an object and replaces values for sensitive keys
 * with REDACTION. Mutates input in place — callers use it as the
 * final step before dispatch, so the original event is discarded
 * afterwards.
 *
 * For a sensitive key, the ENTIRE value is replaced (not just nested
 * strings). This is conservative: `{ email: { primary: "...", alt: "..." } }`
 * has nested non-sensitive keys, but the outer `email` is enough
 * signal that the whole subtree should not be transmitted.
 *
 * For a non-sensitive key, recursion continues into the value (so
 * nested sensitive keys are still caught).
 *
 * Returns void; the parameter is mutated.
 */
export function redactObject(obj: unknown, depth = 0): void {
  if (depth > MAX_DEPTH) return
  if (obj === null || typeof obj !== 'object') return

  if (Array.isArray(obj)) {
    for (const item of obj) redactObject(item, depth + 1)
    return
  }

  const o = obj as Record<string, unknown>
  for (const key of Object.keys(o)) {
    if (isSensitiveKey(key)) {
      o[key] = REDACTION
    } else {
      redactObject(o[key], depth + 1)
    }
  }
}

/**
 * Build the `beforeSend` hook for `Sentry.init()`. This runs on every
 * captured event right before transmission, giving us the last chance
 * to strip sensitive material.
 *
 * Operations:
 *   1. Explicitly delete request cookie / authorization headers from
 *      event.request.headers (Sentry's default scrubber sometimes
 *      misses these depending on SDK version).
 *   2. Walk the whole event with redactObject() to catch any
 *      sensitive keys at any depth, including event.extra, event.tags,
 *      event.contexts, breadcrumbs that already attached, etc.
 *
 * Returning null would drop the event entirely. We never want that
 * here — the goal is sanitise-then-send, not block. Drop logic
 * (e.g. by env or DSN absence) belongs in the `Sentry.init` gate
 * inside instrumentation-client.ts, not here.
 */
export function buildBeforeSendHook() {
  return (event: ErrorEvent, _hint: EventHint): ErrorEvent | null => {
    if (event.request?.headers) {
      const h = event.request.headers as Record<string, unknown>
      delete h['cookie']
      delete h['Cookie']
      delete h['authorization']
      delete h['Authorization']
      delete h['set-cookie']
      delete h['Set-Cookie']
    }
    redactObject(event)
    return event
  }
}

/**
 * Build the `beforeBreadcrumb` hook for `Sentry.init()`. Sentry's
 * auto-instrumented fetch/console/click breadcrumbs ride on the
 * `data` field, which can carry URL query strings, response bodies
 * (depending on integration), or DOM element content. Sanitise.
 *
 * As with beforeSend, we never return null — we only sanitise.
 */
export function buildBeforeBreadcrumbHook() {
  return (
    breadcrumb: Breadcrumb,
    _hint?: BreadcrumbHint
  ): Breadcrumb | null => {
    if (breadcrumb.data && typeof breadcrumb.data === 'object') {
      redactObject(breadcrumb.data)
    }
    return breadcrumb
  }
}
