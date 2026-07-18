# Error Monitoring Conventions (browser-only Sentry + Cloudflare Workers Observability)

> Convention #21 documents the hybrid monitoring architecture from v0.11.80 — browser-side Sentry ONLY (via `instrumentation-client.ts`), server-side via Cloudflare Workers Observability. Read before touching `instrumentation-client.ts`, `next.config.ts` `withSentryConfig` wrap, or `src/lib/monitoring/`.

> _Extracted from `.ai-context.md` during v0.11.82 docs reorg. Numbers preserved from the original for stable cross-references._

---


## 21. Browser-only Sentry monitoring (v0.11.80)

After the v0.11.80 six-provider comparison, the operator picked Option A — a hybrid where Cloudflare Workers Observability covers server-side and Sentry covers browser-side ONLY. The "browser-only" piece is deliberate: as of Q1 2026, `@sentry/nextjs` server-side is unstable on OpenNext + Cloudflare Workers (upstream issues #18842 — production outage from AsyncLocalStorage; #18843 — module resolution; #19213 — source-map upload). Future contributors must NOT add server-side Sentry calls — keep the Worker bundle clean.

**The architectural shape**:

```
Surface                        Captures                  Sent to
──────────────────────────────────────────────────────────────────────────
Server (Worker) routes,         every console.* + every    Cloudflare Workers
Server Components,               unhandled exception        Observability
Server Actions, middleware                                  (already enabled)
─────────────────────────────────────────────────────────────────────────
Browser pages, Client            unhandled exceptions,      Sentry (when env
Components, event handlers,      manual captureException    vars set; otherwise
async catch sites                via captureMonitoredError  silent no-op)
```

**Where Sentry is initialised**: `instrumentation-client.ts` at the project root (Next 15.3+ auto-loads it for the client runtime only). There is NO sibling `instrumentation.ts` — adding one would pull the Sentry server SDK into the OpenNext Worker bundle and re-introduce the upstream bugs we deliberately avoided. If a future feature *genuinely* needs server-side error tracking beyond Cloudflare Workers Observability, the right path is to wait for the upstream issues to close, not to add `instrumentation.ts` now.

**Runtime gate**: `Sentry.init()` only fires when `NEXT_PUBLIC_SENTRY_DSN` is set AND (`NEXT_PUBLIC_SENTRY_ENVIRONMENT` OR `NODE_ENV`) equals `'production'`. Local dev and CI never send events. Operator can disable monitoring entirely by leaving the DSN empty — the SDK still ships in the bundle but is inert.

**Build-time gate**: `withSentryConfig` in `next.config.ts` activates only when ALL THREE of `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, `SENTRY_PROJECT` are set. Local dev without the token uses the raw config (fast, no Sentry CLI). Source-map upload runs only on production deploys with all three secrets present.

**Privacy redaction is non-negotiable**. `src/lib/monitoring/sanitize.ts` defines `SENSITIVE_KEYS = ['email', 'phone', 'lyric', 'password', 'token', 'secret', 'cookie', 'authorization', 'session', 'apikey', 'api_key', 'api-key']`. These are case-insensitive substring matches — `userEmail`, `primary_email`, `accessToken`, `x-api-key`, `songLyrics` all match. When a key matches, the **entire subtree** is replaced with `[REDACTED]` (not just nested strings). The hooks `buildBeforeSendHook()` and `buildBeforeBreadcrumbHook()` run on every event + breadcrumb before transmission.

**Adding a new sensitive key**: extend `SENSITIVE_KEYS` in `src/lib/monitoring/sanitize.ts` AND add a test case to `src/test/monitoring-sanitize.test.ts::isSensitiveKey`. Both edits in the same PR.

**Manual capture**: from any client-side code (event handler, async catch branch), import `captureMonitoredError` from `@/lib/monitoring` and call it with `{ route, userId, extra }`. Don't import `@sentry/nextjs` directly anywhere except `instrumentation-client.ts`, `src/app/error.tsx`, and `src/app/global-error.tsx` — the helper exists so the project has ONE chokepoint for error reporting and one place to add cross-cutting tags.

**Forbidden Sentry features**:
- **Session Replay** — would record Hebrew lyric text the platform exists to PROTECT. Sample rates set to 0 AND the `Replay` integration is NOT in `integrations: []` (defence in depth — even if a future contributor flips a sample rate, the integration won't be loaded).
- **Performance tracing** — `tracesSampleRate: 0`. Re-enable later if performance insight matters; for now, monitoring volume + bundle size win.
- **Server-side anything** — see top of this convention. Cloudflare Workers Observability covers server-side, accessed via Cloudflare Dashboard → Workers → gather-songs → Logs.

**Error boundaries that report**:
- `src/app/error.tsx` — route-level boundary, i18n-aware via `useTranslation`. Tags events with `boundary: 'route'` + `digest`.
- `src/app/global-error.tsx` — root-layout-level boundary. Self-contained `<html dir="rtl" lang="he">` because the I18nProvider is gone when this triggers. Hardcoded Hebrew + an English fallback line. Tags events with `boundary: 'global'` + `digest`.

If a new top-level route ever introduces its own segment-level error boundary (e.g., `src/app/songs/error.tsx`), it MUST follow the same pattern: import `@sentry/nextjs`, call `captureException` inside `useEffect`, attach `boundary` + `digest` tags.

---
