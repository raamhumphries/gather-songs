/**
 * Sentry browser-side instrumentation (v0.11.80 — Option A hybrid).
 *
 * This file is auto-loaded by Next.js 15.3+ for the client runtime
 * (browser) and ONLY for the client runtime. There is no sibling
 * `instrumentation.ts` (the server entry point), so Sentry is NEVER
 * loaded into the Cloudflare Workers runtime via OpenNext. This
 * avoids the documented `@sentry/nextjs` + OpenNext + Workers issues
 * tracked in upstream GitHub issues #18842 (production outage from
 * AsyncLocalStorage), #18843 (`@sentry/nextjs` failing to resolve),
 * and #19213 (source-map upload failing for `worker.js`).
 *
 * Server-side observability is handled by Cloudflare Workers
 * Observability, which is already enabled in `wrangler.jsonc` via
 * `observability: { enabled: true }`. Every `console.log` /
 * `console.error` from a Server Component, Server Action, or route
 * handler is captured by Cloudflare and queryable from the Cloudflare
 * dashboard. No setup, no env var, no third-party transmission.
 *
 *
 * ── Privacy posture (per v0.11.80 brief) ────────────────────────────
 *
 *  - `dataCollection` all off        — no cookies, no auth headers,
 *    (was `sendDefaultPii: false`     no client IP, no user info, no
 *     before Sentry 11, v0.11.113)    query params / bodies / locals.
 *  - `tracesSampleRate: 0`           — no performance tracing. This
 *                                     keeps event volume + bundle
 *                                     size down. We can raise it
 *                                     later if perf insight matters.
 *  - `replaysSessionSampleRate: 0`   — no session replay. The brief
 *  - `replaysOnErrorSampleRate: 0`     explicitly forbids it because
 *                                     a session capturing Hebrew
 *                                     lyric text would record creative
 *                                     IP the platform is supposed to
 *                                     PROTECT. The Replay integration
 *                                     is also NOT in the `integrations`
 *                                     array, so even at runtime it
 *                                     can't be enabled by mistake.
 *  - `beforeSend`                    — recursively strips keys named
 *                                     `email`, `phone`, `lyric*`,
 *                                     `password`, `token`, etc., at
 *                                     any depth in the event payload.
 *                                     See `src/lib/monitoring/sanitize.ts`.
 *  - `beforeBreadcrumb`              — same scrubbing for the
 *                                     auto-recorded fetch/console/
 *                                     click breadcrumbs.
 *
 *
 * ── Disable conditions ──────────────────────────────────────────────
 *
 *  Sentry.init runs ONLY when:
 *    (a) NEXT_PUBLIC_SENTRY_DSN is defined, AND
 *    (b) NEXT_PUBLIC_SENTRY_ENVIRONMENT is "production"
 *        (or NODE_ENV is "production" as a fallback).
 *
 *  Either gate failing → init is skipped entirely. Bundle still ships
 *  the SDK code (Next.js can't dead-code-eliminate behind a runtime
 *  check), but no network, no overhead, no events leak from dev/CI.
 *
 *
 * ── DSN exposure ────────────────────────────────────────────────────
 *
 *  NEXT_PUBLIC_SENTRY_DSN is by design embedded in the client JS
 *  bundle for every Sentry-using site on the web. Anyone can read it.
 *  Sentry protects against scrape-and-spam via project-side rate
 *  limits + IP throttling — there is nothing to "hide". The SECRET
 *  is SENTRY_AUTH_TOKEN, used only at build time to upload source
 *  maps; it never ships to browsers.
 */
import * as Sentry from '@sentry/nextjs'
import {
  buildBeforeSendHook,
  buildBeforeBreadcrumbHook,
} from '@/lib/monitoring/sanitize'

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN
const env =
  process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT ??
  process.env.NODE_ENV ??
  'development'

if (dsn && env === 'production') {
  Sentry.init({
    dsn,
    environment: env,
    release: process.env.NEXT_PUBLIC_SENTRY_RELEASE,

    // Privacy gates (see file-level docstring)
    // v0.11.113 — Sentry 11 replaced `sendDefaultPii: false` with
    // `dataCollection`, whose defaults now collect MORE (user info,
    // cookies, headers, query params, bodies, local variables). Every
    // category is switched off here, so nothing identifying is sent —
    // the same as before. The beforeSend sanitizer below still runs.
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
      stackFrameVariables: false,
    },
    tracesSampleRate: 0,
    replaysSessionSampleRate: 0,
    replaysOnErrorSampleRate: 0,

    // Explicitly empty integrations array — we want the bare error
    // capture only. No Replay, no BrowserTracing, no third-party
    // module instrumentation. The defaults Sentry adds when this is
    // omitted include Replay-related ones in newer SDKs.
    integrations: [],

    beforeSend: buildBeforeSendHook(),
    beforeBreadcrumb: buildBeforeBreadcrumbHook(),

    // Common browser-extension and infrastructure noise that adds
    // event volume without actionable signal.
    ignoreErrors: [
      'ResizeObserver loop limit exceeded',
      'ResizeObserver loop completed with undelivered notifications',
      "Can't find variable: gtag",
      'Non-Error promise rejection captured',
      // Cloudflare anti-bot challenge layer occasionally throws
      // when the user solves it mid-page; not actionable to us.
      'Failed to fetch dynamically imported module',
    ],
  })
}

/**
 * Required by `@sentry/nextjs` for App Router navigation breadcrumbs.
 * Without this export, error events from a deep route don't carry
 * the "user navigated A → B → C" breadcrumb trail.
 *
 * Safe to export even when Sentry isn't initialised — the function is
 * a no-op until Sentry.init() runs, and the hub gracefully ignores it.
 */
export const onRouterTransitionStart = Sentry.captureRouterTransitionStart
