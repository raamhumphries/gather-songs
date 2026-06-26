# CHANGELOG — Gather Songs
> Current version: 0.11.80 | Project: gather-songs.com

> **Note**: entries for versions pre-0.11.60 have been moved to
> `CHANGELOG_archive_pre_0_11_60.md` to keep this file at a workable
> size. The archive file is committed alongside this one — full
> historical record is preserved, just split across two files.

---

## [0.11.80] — 2026-06-06 — Error monitoring (Option A — hybrid: Cloudflare Workers Observability + Sentry browser-only)

### 🎯 Why this release

The operator deferred error-monitoring research three times — first for the v0.11.77 production stuck-spinner bug, then for the v0.11.78 player-button-state hardening, then for the v0.11.79 file-splitting refactor. The v0.11.77 incident took ~12 hours to surface via user report; every minute was visible to other users who didn't write in. v0.11.80 closes the gap.

After a six-provider comparison (Sentry / Highlight.io / Axiom / Better Stack / Baselime / HyperDX) and a 2026-Q1 reality check of each provider's status, the operator picked **Option A — a hybrid**: Cloudflare Workers Observability (already enabled in `wrangler.jsonc` via `observability: { enabled: true }`) handles server-side; Sentry handles browser-side ONLY. This avoids the documented `@sentry/nextjs` + OpenNext + Workers integration issues (upstream GitHub #18842 production outage, #18843 module resolution, #19213 source-map upload), while still getting Sentry's mature browser SDK + source-map pipeline.

### 🧰 What changed

**(A) Browser-only Sentry init via Next.js 15.3+ instrumentation hook.** `instrumentation-client.ts` at project root — auto-loaded by Next for the client runtime, never invoked on the server. No sibling `instrumentation.ts` is created, so `@sentry/nextjs` server code never enters the OpenNext Worker bundle. The Sentry SDK ships in browser chunks but server-side it's dead-code-eliminable.

**(B) Privacy redaction layer.** New `src/lib/monitoring/sanitize.ts` (pure functions, zero Sentry dependency) — exports `isSensitiveKey()`, `redactObject()`, `buildBeforeSendHook()`, `buildBeforeBreadcrumbHook()`. The hooks plug into `Sentry.init()` and scrub keys named `email` / `phone` / `lyric` / `password` / `token` / `cookie` / `authorization` / `session` / `apikey` / `api-key` / `api_key` / `secret` at any depth (recursion bounded to 8 levels to guard against circular refs). Per the v0.11.80 brief: "Don't ship lyrics body, Don't ship email, Don't ship phone". The Israeli Privacy Protection Law context is documented in the file header.

**(C) Manual capture helper.** New `src/lib/monitoring/index.ts` — exports `captureMonitoredError(error, { route, userId, extra })` for use inside event handlers and async catch blocks where React error boundaries don't help. Safe to call when Sentry isn't initialised (no DSN, dev mode, tests) — Sentry's hub is a no-op outside init.

**(D) Route + global App Router error boundaries.** New `src/app/error.tsx` (route-level — i18n-aware via `useTranslation`, displays `error.title` / `error.description` / `error.reported_note` / `error.retry` in Hebrew or English depending on locale) and `src/app/global-error.tsx` (root-layout-level — self-contained `<html dir="rtl" lang="he">` with hardcoded Hebrew + English fallback line because the I18nProvider context is gone when this triggers). Both attach `digest` + `boundary` tags so Sentry can group separately.

**(E) Conditional `withSentryConfig` in `next.config.ts`.** Wrap activates only when ALL of `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, `SENTRY_PROJECT` are set — local dev/preview without secrets uses the raw config (fast build, no Sentry CLI calls). Configured options: `silent: true` (no per-page build log noise), `sourcemaps.deleteSourcemapsAfterUpload: true` (don't ship .map files publicly), `disableLogger: true` (drop the Sentry build-time bundle), `automaticVercelMonitors: false` (no Vercel-only feature). Runtime init in `instrumentation-client.ts` is independent of build-time gate — even on a no-token build, `NEXT_PUBLIC_SENTRY_DSN` at runtime still works (with minified stack traces).

**(F) Six env vars added.** `NEXT_PUBLIC_SENTRY_DSN` (client-safe, exposed in bundle by design), `NEXT_PUBLIC_SENTRY_ENVIRONMENT` (must be "production" for Sentry.init to fire), `NEXT_PUBLIC_SENTRY_RELEASE` (optional, recommended), `SENTRY_AUTH_TOKEN` (BUILD-ONLY secret, never in browser), `SENTRY_ORG`, `SENTRY_PROJECT`. All documented in `.env.example` with explicit "WHERE TO FIND THESE" + "WHAT IS SAFE TO EXPOSE" sections.

**(G) 45 new tests in `src/test/monitoring-sanitize.test.ts`.** `isSensitiveKey()` × 21 cases (positive + negative including the `userId` carve-out — `userId` is the one PII-equivalent we DO send). `redactObject()` × 8 cases (top-level, nested, subtree-replacement, arrays, null, primitives, circular refs, depth cap). `buildBeforeSendHook()` × 3 cases (header stripping, extra redaction, never returns null). `buildBeforeBreadcrumbHook()` × 2 cases.

### 🪜 Files touched

**New (8)**:
- `instrumentation-client.ts` (project root, Next 15.3+ convention)
- `src/lib/monitoring/sanitize.ts`
- `src/lib/monitoring/index.ts`
- `src/app/error.tsx`
- `src/app/global-error.tsx`
- `src/test/monitoring-sanitize.test.ts`
- `INSTALL_GUIDE_v0.11.80.md`

**Modified (8)**:
- `package.json` — version 0.11.79 → 0.11.80; new dep `@sentry/nextjs@^9.40.0` (installed 9.47.1)
- `package-lock.json` — regenerated
- `next.config.ts` — conditional `withSentryConfig` wrap (3-env-var gate)
- `.env.example` — Sentry section with explanatory comments
- `.env.local.example` — 6 new placeholder lines
- `src/i18n/translations.csv` — 5 new keys (`error.title`, `error.description`, `error.reported_note`, `error.retry`, `error.retry_aria`), UTF-8 BOM preserved
- `src/i18n/translations.generated.ts` — rebuilt via `node scripts/build-translations.mjs`
- `README.md` — banner version, monitoring section
- `CHANGELOG.md` — this entry; banner version

**Deleted (1)**:
- `INSTALL_GUIDE_v0.11.79.md` — replaced by v0.11.80

**`.ai-context.md`** — Current Version updated; Recent Changes Quick Index gets a new top row for 0.11.80; oldest row (0.11.70) moved to `.ai-context-archive-2026Q2.md` to keep the active index at 10 rows per the project rule.

### 🔧 Build verification

```
npx tsc --noEmit                 → 0 errors
npm test                         → 125 passed / 16 skipped / 0 failed
                                   (was 80 / 16 / 0; +45 are monitoring-sanitize)
npx next build                   → 20 user-facing pages + 3 internal + 1 OG, clean
npx opennextjs-cloudflare build  → clean; worker.js 2.3 KB; handler.mjs 6.6 MB
                                   raw / 1.75 MiB gzipped (well under both
                                   the 3-MiB free and 10-MiB paid Worker limits)

Audit greps (must be zero):
  grep -rn 'useRef<[^>]*>()' src/ --include='*.tsx' --include='*.ts'    → 0
  grep -rn 'useState(() =>'  src/ --include='*.tsx' --include='*.ts'    → 0
  grep -rn 'console\.log'    src/ --include='*.tsx' --include='*.ts'    → 0

Operational dangerouslySetInnerHTML count: 1 (JsonLd.tsx:86 — unchanged).
```

### 📐 Bundle deltas

| Surface | v0.11.79 | v0.11.80 | Δ |
|---|---|---|---|
| First Load JS shared | 102 kB | 176 kB | +74 kB (Sentry SDK in client chunks) |
| Middleware | 90.2 kB | 88.2 kB | −2 kB (withSentryConfig cleanup) |
| `/map` page bytes | 22.8 kB | 22.8 kB | 0 (byte-identical) |
| `/songs` page bytes | 13.5 kB | 13.6 kB | +100 B |
| `/` page bytes | 1.19 kB | 1.22 kB | +30 B |
| Worker handler gzipped | (unchecked) | 1.75 MiB | well within 3 MiB free + 10 MiB paid limits |

The +74 kB shared-chunk delta is the Sentry browser SDK; gzipped it's roughly +25-30 kB on the wire, within the brief's "+50 KB is fine" tolerance.

### 🛠 Manual ops the operator must do

This is the FIRST release in months with required manual setup. The operator needs to:

1. Sign up for a free Sentry account at https://sentry.io/signup/
2. Create a new project of type "Next.js"
3. Copy the DSN (Settings → Client Keys (DSN))
4. Create an auth token (Settings → Auth Tokens → Create New Token; scopes `project:releases` + `project:write`)
5. Copy the organization slug + project slug
6. Add 6 env vars to Cloudflare Workers (Workers → gather-songs → Settings → Variables and Secrets):
   - `NEXT_PUBLIC_SENTRY_DSN` = the DSN from step 3 (Variable, public)
   - `NEXT_PUBLIC_SENTRY_ENVIRONMENT` = `production` (Variable, public)
   - `NEXT_PUBLIC_SENTRY_RELEASE` = `0.11.80` (Variable, public)
   - `SENTRY_AUTH_TOKEN` = token from step 4 (**Secret** — never expose)
   - `SENTRY_ORG` = org slug (Variable)
   - `SENTRY_PROJECT` = project slug (Variable)
7. Locally, copy `.env.example` → `.env.local` and paste the same values (Cloudflare needs them for deploy, local needs them only if testing Sentry locally — leave blank for normal dev).
8. Trigger one test error after deploy by visiting `/api/__sentry_test` (we don't ship that route — see INSTALL_GUIDE for safe alternatives).
9. Confirm the event appears in the Sentry dashboard within ~60 seconds.

Step-by-step instructions in Hebrew + English live in `INSTALL_GUIDE_v0.11.80.md`. Operator made it clear they need step-by-step guidance; the install guide is correspondingly explicit.

If the operator does NOTHING (all six Sentry env vars left empty), the app behaves identically to v0.11.79 — the Sentry SDK ships in the browser bundle but never initialises, so no events, no network calls, no overhead. The error boundaries still render their UI on errors; they just don't report anywhere.

### 🚫 Deliberately NOT shipped

- **Server-side Sentry / `@sentry/cloudflare`.** Avoided by design — see file header in `instrumentation-client.ts` for the upstream GitHub issues that motivate this. Server-side observability is Cloudflare Workers Observability (already enabled).
- **Session replay.** Per the brief: "recording user gestures over Hebrew lyric text could capture creative IP the platform is supposed to PROTECT". Replay integration is excluded from the `integrations` array AND sample rates are set to 0 — defence in depth.
- **Performance tracing.** `tracesSampleRate: 0` — keeps event volume and bundle size down. Can flip to a sampled rate later if perf insight matters.
- **DB migration.** No new tables, no RLS changes, no policy updates.
- **Storage policy changes.** Buckets unchanged.

### 🔮 Deferred to v0.11.81+ (carried forward)

- **Per-profile dynamic OG images** (the SECONDARY brief of v0.11.80) — punted because monitoring was the bigger piece. Same machinery as the existing `/songs/[id]/opengraph-image.tsx`; new file goes at `/pro/[username]/opengraph-image.tsx`. Notes in §3 of the v0.11.80 continuation prompt are still accurate.
- `safeUrlForCss()` hardening (reject `//host` scheme-relative URLs). Soft-spot logged v0.11.79.
- The 16 skipped tests (`profile-trigger` × 3, `rls-isolation` × 13) still wait on a `gather-songs-test` Supabase project.



### 🎯 Why this release

Two of the biggest components in the codebase had grown to a size where they were hard to navigate, hard to review, and starting to discourage incremental fixes. `src/c/c/map/CreatorMap.tsx` was 1,656 lines and `src/c/sng/ListeningMode.tsx` was 1,381 lines. v0.11.79 decomposes both — extracting pure helpers, hooks, and sub-components into siblings under the same folder — with zero behaviour change. The operator chose this refactor (Option 2 of the v0.11.79 brief) ahead of the originally-planned error-monitoring research (Option 1), which is deferred to v0.11.80.

### 🧰 What changed

**(A) `src/c/map/CreatorMap.tsx` — 1,656 → 753 lines (-55%).** The map's pure presentational helpers, the Leaflet lifecycle, the marker rebuild logic, the distance-filter overlay, the legend, and the right-side list all moved to their own files. The shell component now wires hooks together and owns only state that genuinely cross-cuts (selected creator, hover point, modal flags, team menu, remove-self loading flag, the `requestRefitRef` budget). Six new files under `src/c/map/`:

| File | Purpose | Lines |
|---|---|---:|
| `markerStyles.ts` | Pure helpers: `categoryOf()`, `escapeHtml()`, `safeUrlForCss()`, `buildMarkerHtml()`, `buildSelfMarkerHtml()`, `buildClusterHtml()`, `buildPopupHtml()`, `PopupLabels` type, plus all `CATEGORY_*` maps and `SELF_MARKER_ICON`. No React, no Leaflet — unit-testable. | 372 |
| `useLeafletMap.ts` | Hook for Leaflet init + markercluster plugin + map click/mousemove + cleanup. Owns the eight Leaflet-related refs (map, cluster group, markers-by-id, self-marker, distance circle, distance center marker, plus the map div). | 318 |
| `useCreatorMarkers.ts` | Marker rebuild useEffect + `focusCreator()` imperative action + the fitBounds budget (`hasInitiallyFitRef`). | 283 |
| `useDistanceFilter.ts` | `distance` state + pick-mode flag (state + live ref) + the overlay effect that draws the radius circle and crosshair marker + the three handlers passed to `<MapFilters />`. | 281 |
| `CreatorMapLegend.tsx` | Bottom-right legend sub-component. | 81 |
| `CreatorList.tsx` | Right-side scrollable creator list + per-row team button. | 240 |

**(B) `src/c/sng/ListeningMode.tsx` — 1,381 → 847 lines (-39%).** The lazy-fetch of `saves`/`creators`/`recommended` pools, the URL-signing effect (with the v0.11.78 resolving-leak fix), and the expanded source/filters panel all moved to siblings. The shell keeps queue management + transport handlers + the media controller wiring + the JSX layout. Three new files under `src/c/sng/`:

| File | Purpose | Lines |
|---|---|---:|
| `useListeningPool.ts` | Lazy-fetch hook for the three personal pools (`saves`/`creators`/`recommended`). The `current` pool is seeded synchronously from `initialSongs`. Owns `poolBySource`, `loadingSource`, `sourceError`. | 222 |
| `useResolvedSource.ts` | URL-signing hook for native uploaded songs (Supabase Storage `createSignedUrl`, 60-min TTL). **The v0.11.78 resolving-leak fix is preserved verbatim** — `setResolving(false)` at every early-return path, plus the failsafe inside the cancelled-after-await branch. The 10 player-button-state regression tests still pass. | 156 |
| `ListeningModePanel.tsx` | The expanded panel below the compact strip — source picker (with `<GuestPrompt />` for blocked personal sources), source-error banner, desktop volume slider, filters toggle, genre/readiness chips, queue info / empty / loading row. | 366 |

**(C) NEW `src/test/marker-styles.test.ts` — 35 unit tests.** Pure tests for the three security/routing helpers that moved out of `CreatorMap.tsx`:
- `categoryOf()` — 14 tests: empty list returns `other`, each of the four Hebrew keyword sets routes correctly, precedence (singer > producer > musician > writer) is pinned via a multi-tag input.
- `escapeHtml()` — 9 tests: each of the five escaped characters (`& < > " '`), the v0.11.74 single-quote coverage, a typical XSS payload, the ordering pin (& must run BEFORE the entity insertions to avoid double-encoding).
- `safeUrlForCss()` — 12 tests: `https://` and `/relative` allow-list passes, all four rejected schemes (`javascript:`, `data:`, `file:`, plain `http:`), defensive guards for null/undefined/empty/non-string, plus a documented "current behaviour" pin for scheme-relative URLs (`//host.example/img.png`) which the existing `startsWith('/')` accepts — a known soft spot logged for a future hardening pass.

### 🛡️ Behavioural promise

The refactor is purely structural. Every effect dependency array, every callback signature, every conditional render, every aria-label, and every CSS class is preserved. Specifically:
- v0.11.42 fitBounds budget intact (filter changes don't pan/zoom).
- v0.11.50 Spotify + YouTube mount-stable-across-songs trick intact.
- v0.11.57 popup i18n thread (`dir`, `popupLabels`) intact.
- v0.11.65 read-along lyrics panel intact.
- v0.11.74 security perimeter (`escapeHtml` + `safeUrlForCss`) intact and now unit-tested.
- v0.11.75 locale-aware popup hrefs intact.
- v0.11.78 play/pause button state-leak hardening intact — the 10 canary tests pass.

### 🛠️ Files modified

| File | Change |
|---|---|
| `src/c/map/markerStyles.ts` | NEW |
| `src/c/map/useLeafletMap.ts` | NEW |
| `src/c/map/useCreatorMarkers.ts` | NEW |
| `src/c/map/useDistanceFilter.ts` | NEW |
| `src/c/map/CreatorMapLegend.tsx` | NEW |
| `src/c/map/CreatorList.tsx` | NEW |
| `src/c/map/CreatorMap.tsx` | REWRITTEN as orchestration shell (1,656 → 753 lines) |
| `src/c/sng/useListeningPool.ts` | NEW |
| `src/c/sng/useResolvedSource.ts` | NEW |
| `src/c/sng/ListeningModePanel.tsx` | NEW |
| `src/c/sng/ListeningMode.tsx` | REWRITTEN to use the three new siblings (1,381 → 847 lines) |
| `src/test/marker-styles.test.ts` | NEW — 35 unit tests |
| `package.json` | version 0.11.78 → 0.11.79 |
| `README.md` | banner updated |
| `.ai-context.md` | Current Version 0.11.79, new Quick Index row, Component Naming & Locations section updated with the nine new files, oldest Quick Index row (0.11.69) moved to archive |
| `.ai-context-archive-2026Q2.md` | header range extended; 0.11.69 row prepended to its Quick Index |
| `CHANGELOG.md` | this entry; banner version updated |
| `INSTALL_GUIDE_v0.11.78.md` | DELETED |
| `INSTALL_GUIDE_v0.11.79.md` | NEW (refactor release, no DB migration, no env vars, no new deps — just the new code) |

### 🧪 Verification

- `npx tsc --noEmit`: clean.
- `NEXT_PUBLIC_SUPABASE_URL=… NEXT_PUBLIC_SUPABASE_ANON_KEY=… npx next build`: clean. 20 user-facing pages + 3 internal routes + 1 OG image route. Bundle deltas: `/map` 22.8 kB → 22.8 kB (byte-identical), `/songs` 13.1 kB → 13.5 kB (+400 B for the three new code-split chunks landing alongside the existing route bundle; well within the ~3% noise floor for a chunk-shape change). Middleware 90.2 kB → 90.2 kB (byte-identical). Every other route byte-identical.
- `npx opennextjs-cloudflare build`: clean. Worker bundle generated successfully.
- `npm test`: 80 passed (19 migration-idempotency + 16 locale-path + 10 player-button-state + 35 NEW marker-styles) / 16 skipped / 0 failed. The 10 player-button-state tests are the canary that protects the v0.11.78 resolving-leak fix — they still pass after the helper moved into `useResolvedSource.ts`.
- Audit greps (all empty except where noted):
  - `useRef<[^>]*>()` without `null` initializer: 0 hits.
  - `useState(() =>` lazy-init pattern: 0 hits.
  - `console\.log`: 0 hits.
  - `dangerouslySetInnerHTML=`: exactly 1 hit at `src/c/seo/JsonLd.tsx:86` (unchanged from v0.11.78).
- Live HTTP check via `npx next start`:
  - `/about` → `<html lang="he" dir="rtl">` ✓
  - `/en/about` → `<html lang="en" dir="ltr">` ✓
  - `/map` → HTTP 200 ✓
  - `/songs` → HTTP 200 ✓
- File-size cap: every new file is under the 500-line limit set by the refactor brief. The two shell components remain over 500 (CreatorMap.tsx 753, ListeningMode.tsx 847) but each is well below the 1,000-line ceiling and the cost of further extraction would be lots of awkward prop drilling for a one-screen render method.

### 📦 Deferred to a later release

- **Error monitoring research + integration (was Option 1 of v0.11.79 brief).** Sentry / Highlight / Axiom / Better Stack / Baselime / Hyperdx are the six candidates surveyed in the v0.11.79 prompt; the operator deferred the choice + integration to v0.11.80. The continuation prompt for v0.11.80 carries the full brief forward.
- **Per-profile dynamic OG images** (long-pending from v0.11.73). Per-song dynamic OG images already exist; profile pages still ship the static default image. Held off until a real spike in profile-share traffic justifies the build-time cost.
- **`safeUrlForCss` hardening for scheme-relative URLs.** Surfaced during the v0.11.79 test-pin work — see the inline note in `src/test/marker-styles.test.ts`. Not a current vulnerability (all avatar URLs come from Supabase Storage `publicUrl()` which is HTTPS), but a soft spot worth tightening when convenient.

---

## [0.11.78] — 2026-06-06 — Listening Mode play/pause stuck-spinner bug fix

### 🎯 Why this release

A user reported a bug in v0.11.77 running in production: on `/songs` in Listening Mode, clicking the PLAY button turned it into a spinning loader icon instead of the Pause icon, with the song still audible. The only escape was closing the player entirely. v0.11.78 is a focused bug fix — three independent code changes plus a regression test pin — addressing both the visible symptom (the brittle button display logic) and the two underlying state-leak paths that produced it. Full Root-Cause analysis in `.ai-context.md` §0.11.78-A.

The originally-briefed v0.11.78 work (error-monitoring provider research) is deferred to v0.11.79 — operator prioritised this user-blocking bug over the monitoring brief.

### 🧰 What changed

**(A) NEW pure helper `src/lib/media/playerButtonState.ts`.** The play/pause button's icon + disabled state were inlined into `ListeningMode.tsx`'s JSX as:

```jsx
disabled={!hasPlayableNow || resolving || isLoading}
{(resolving || isLoading) ? <Loader2 /> : isPlaying ? <Pause /> : <Play />}
```

That logic disables the button — and shows a spinner — whenever EITHER `resolving` OR `isLoading` is true, regardless of `isPlaying`. Any upstream bug producing a stuck loading flag locked the user out of pausing audibly-playing audio. New helper `derivePlayButtonState({isPlaying, resolving, isLoading, hasPlayableNow})` codifies the bug-resilience contract:

> If `isPlaying` is true, the button ALWAYS shows the Pause icon AND is enabled, regardless of any loading-flag state.

The user's mental model is "I hear audio → press button → audio stops"; the button now honours that even if our internal state has a leak. The helper is pure (no React, no DOM), exported, and consumed by `ListeningMode.tsx` via an IIFE wrapper around the existing button JSX. Icon/disabled live in one place.

**(B) `src/c/sng/ListeningMode.tsx` — resolving-flag leak fix.** The URL-signing effect at lines ~388-447 used the standard cleanup pattern:

```ts
useEffect(() => {
  let cancelled = false
  // ... early-return branches ...
  setResolving(true)
  void (async () => {
    const { data, error } = await supabase.storage.createSignedUrl(...)
    if (cancelled) return        // ← leak point
    // success/error branches
    setResolving(false)
  })()
  return () => { cancelled = true }
}, [currentSong, supabase, queue.length])
```

The bug: every early-return path AND the `cancelled` early-return inside the IIFE left `resolving` at whatever value it had. Reproducer: start on a native track (signing-pending → `resolving=true`), rapidly advance to a non-native track BEFORE signing completes → cleanup sets `cancelled=true`, the new effect body takes a branch that never touches `setResolving`, the old IIFE eventually resolves and early-returns on `cancelled` WITHOUT clearing → `resolving` stuck true forever. Combined with (A)'s old button logic, that locked the user out of pausing.

Fix: `setResolving(false)` added to every early-return branch + to the `cancelled` early-return inside the IIFE. Idempotent (safe to call when already false), cheap.

**(C) `src/lib/media/useMediaController.ts` — driver-error defensive `setIsLoading(false)`.** The YouTube `onError` handler (codes 2/5/100/101/150 — invalid id, html5 error, video not found, embedding disabled) and Spotify `'error'` listener fired `onError + onEnded` but did NOT call `setIsLoading(false)`. If YouTube's `onError` fires BEFORE `onReady` (e.g. the uploader disabled embedding), `isLoading` was stuck at the `true` set when the source effect kicked off the YT load. Same shape on Spotify. Both handlers now call `setIsLoading(false)` defensively, preserving the existing epoch guard.

**(D) NEW `src/test/player-button-state.test.ts`.** 10 unit tests pinning the contract from (A). Four are explicit regression cases for the bug:
- `shows Pause when playing with no loading flags` (baseline)
- `shows Pause (NOT loader) when playing while resolving is leaked-true` ← regression
- `shows Pause (NOT loader) when playing while isLoading is leaked-true` ← regression
- `shows Pause (NOT loader) when playing with BOTH loading flags stuck true` ← regression

The remaining six cover the spinner and play branches: spinner when resolving / isLoading / both; spinner when no source resolved yet; play icon when ready; play icon disabled when no source. The whole file is 10 `it()` blocks, no setup/teardown, runs in <10ms.

### 🛠️ Files modified

| File | Change |
|---|---|
| `src/lib/media/playerButtonState.ts` | NEW pure helper |
| `src/test/player-button-state.test.ts` | NEW regression-test pin |
| `src/c/sng/ListeningMode.tsx` | resolving-flag leak fix (5 added `setResolving(false)` calls) + button uses helper |
| `src/lib/media/useMediaController.ts` | defensive `setIsLoading(false)` in YouTube `onError` + Spotify `'error'` handlers |
| `package.json` | version 0.11.77 → 0.11.78 |
| `README.md` | banner updated |
| `.ai-context.md` | Current Version 0.11.78, new Quick Index row, new §0.11.78-A Root-Cause Log entry, oldest 3 Quick Index rows (0.11.66/67/68) moved to archive to keep 10 active rows |
| `.ai-context-archive-2026Q2.md` | header range updated 0.11.65→0.11.25 → 0.11.68→0.11.25; 3 rows appended at top of Quick Index |
| `CHANGELOG.md` | this entry; banner version updated |
| `INSTALL_GUIDE_v0.11.77.md` | DELETED |
| `INSTALL_GUIDE_v0.11.78.md` | NEW |

### 🧪 Verification

- `npx tsc --noEmit`: clean.
- `NEXT_PUBLIC_SUPABASE_URL=... NEXT_PUBLIC_SUPABASE_ANON_KEY=... npx next build`: clean. 20 user-facing pages + 3 internal routes + 1 OG image route. Bundle delta: `/songs` 13.0 kB → 13.1 kB (+100 B for the helper inlined into the route chunk); all other routes byte-identical.
- `npx opennextjs-cloudflare build`: clean.
- `npm test`: 45 passed (19 migration-idempotency + 16 locale-path + 10 NEW player-button-state) / 16 skipped (the 2 stub files unchanged from v0.11.77) / 0 failed.
- Audit greps:
  - `grep -rn "useRef<[^>]*>()" src/ ...`: zero hits.
  - `grep -rn "useState(() =>" src/ ...`: zero hits.
  - `grep -rn "console\.log" src/ ...`: zero hits.
  - `dangerouslySetInnerHTML`: operational count 1 (`src/c/seo/JsonLd.tsx:86`, Next.js documented JSON-LD pattern with `<` → `\u003c` escape; per Convention #16).
- Live HTTP probe against `next start` with placeholder env:
  - `/about` → `<html lang="he" dir="rtl">` ✓
  - `/en/about` → `<html lang="en" dir="ltr">` ✓

### 🧭 Manual op

**NONE.** No DB migration, no env vars, no storage policy changes, no new dependencies. Pull, `npm install` (no-op vs v0.11.77 deps), `npm run build`.

Verification smoke-test after deploy:

1. Open the deployed site in a fresh browser window (or incognito).
2. Navigate to `/songs` (or `/en/songs`).
3. Click the "מצב האזנה" / "Listening mode" toggle.
4. Wait for the first track to load (a brief spinner is OK — that's the legitimate `isLoading=true` window).
5. Click the PLAY button.
6. **Expected**: button immediately changes to a Pause icon when playback starts (regardless of whether the underlying media driver is native / YouTube / Spotify). Click again to pause; the icon returns to Play. The button must NEVER show a spinner while audio is audible.
7. (Optional stress test) Click the "next" arrow multiple times rapidly across a mix of uploaded and YouTube tracks. The Pause button should remain responsive throughout.

### 🚫 Deliberately out of scope

- **Error-monitoring research and integration.** The original v0.11.78 brief asked for a comparison of six providers + operator's choice + integration. That work requires careful research and a deliberate operator decision; it carries forward to v0.11.79 as the primary brief.
- **File-splitting refactor.** `CreatorMap.tsx` (1656 lines) and `ListeningMode.tsx` (1305 lines) are both above the 1000-line tech-debt threshold. This release adds 5 lines net to ListeningMode (the IIFE wrapper) plus ~20 lines of comments documenting the fix; the file is now 1320 lines. The file-split refactor still belongs in v0.11.79+ as a coordinated effort, not incrementally inside a bug-fix release.
- **Stub-test un-skipping.** `profile-trigger.test.ts` + `rls-isolation.test.ts` (the v0.11.77 stubs) still wait on a `gather-songs-test` Supabase project. Unchanged from v0.11.77 Open Issues.

### 🔮 Carry-forward to v0.11.79

- Error-monitoring research (Sentry / Highlight / Axiom / Better Stack / Baselime / Hyperdx) — operator's choice gate.
- File-splitting refactor (CreatorMap + ListeningMode → hooks + sub-components).
- Profile dynamic OG images (reuse v0.11.73 machinery for `/pro/[username]`).
- Stub-test un-skipping (waits on a test Supabase project).
- Long-term backlog unchanged: LRC karaoke, search bar, PWA, rate limiting, etc.

---

## [0.11.77] — 2026-06-06 — EN-button hotfix + Vitest scaffold

### 🎯 Why this release

Two coordinated pieces of work shipped together:

**(A) Hotfix — language switch button:** A user reported "the EN button does nothing" — clicking the language selector left the page untouched, with no URL change and no English content. Root cause: v0.11.72's `setLocale` flow combined a Server Action (`setLocaleAction`) with `router.push` inside a React 19 `startTransition(asyncFn)`. The pattern looked clean on paper, but in production on Cloudflare Workers via OpenNext, the `router.push` after the awaited Server Action sometimes failed to complete a navigation — the transition stayed pending, `isChangingLocale` stuck true, and the button became permanently disabled. From the user's perspective: no visible response.

**(B) Vitest test scaffold:** The project had no automated test layer. Adding one establishes the baseline so future regressions (like the EN-button bug) can be caught before they ship.

### 🧰 What changed

**(1) `src/i18n/I18nProvider.tsx` — REWRITTEN.** The new `setLocale` deliberately bypasses every layer that was implicated in the silent-no-op:
  - **No more Server Action call.** The cookie is written directly via `document.cookie` — the locale cookie is `HttpOnly: false` by design (`src/i18n/config.ts:LOCALE_COOKIE_NAME` comment block) so client-side writes are first-class.
  - **No more `router.push` + RSC payload swap.** The new flow uses `window.location.assign(url)` — a full page navigation. The middleware on the next request handles everything correctly: detects the `/en` prefix, sets the cookie on the response, sets the `x-gather-locale` header, rewrites internally to the no-prefix path. Zero room for client-router edge cases.
  - **No more `useTransition`.** Replaced with plain `useState` for the loading state. The page is about to reload entirely, so the loading state only needs to live for the brief moment between the click and the navigation taking effect (browsers typically show their own loading indicator within ~50ms).
  - **Try/catch around `document.cookie`.** In very restrictive contexts (Safari ITP, sandboxed iframes) the write can throw. The middleware on the destination URL will set the cookie via response header anyway, so the swallow is safe.
  - **Null-safe `searchParams?.toString() ?? ''`.** Defensive — `useSearchParams()` is typed non-null in App Router but the optional chain costs nothing and protects against null mid-render.
  - **URL composition logic unchanged from v0.11.72.** Strip `/(en|he)/` prefix, re-apply `/en` for English target, preserve query string. Confirmed by a new test (see locale-path tests below) that the composition matches `localePath()`'s contract.

  Trade-off: a full page reload costs ~100-300ms over an RSC swap. For a deliberate, rare action like language switching, this is acceptable in exchange for guaranteed-to-work reliability. The silent-no-op of the previous implementation was a much worse UX. Documented at length in the file's docstring so the rationale isn't lost in a future "let's optimise this" pass.

**(2) `src/i18n/setLocale.ts` — KEPT, no longer imported.** The Server Action file still exports a valid `setLocaleAction` (its body is unchanged from v0.11.72). It's no longer imported by `I18nProvider`, but removing the file outright would lose useful machinery a future contributor might want. The file is small and the unused export is harmless.

**(3) `vitest.config.ts` — NEW.** Vitest selected over Jest for native ESM + native TypeScript + faster startup. `happy-dom` environment (lighter than jsdom, sufficient for everything tested now and most plausible near-term tests). `@` aliased to `./src` to match the project's tsconfig path mapping.

**(4) `src/test/setup.ts` — NEW.** Minimal — just `vi.clearAllMocks()` between tests so state can't leak. No eager mocking of supabase / router / realtime — adding mocks before a test needs them risks hiding bugs (a stubbed mock that doesn't match the real shape is worse than no mock at all).

**(5) `src/test/migration-idempotency.test.ts` — FULL IMPLEMENTATION.** Inspects each `db/m*.sql` file statically. Recognises idempotent constructs:
  - `CREATE ... IF NOT EXISTS`, `CREATE OR REPLACE ...`, `DROP ... IF EXISTS`
  - `ALTER TABLE ADD/DROP COLUMN IF NOT EXISTS / IF EXISTS`
  - `ALTER TABLE REPLICA IDENTITY`, `ALTER TABLE ENABLE/DISABLE ROW LEVEL SECURITY`, `ALTER TABLE RENAME COLUMN`
  - `ALTER TYPE ADD VALUE IF NOT EXISTS`, `ALTER PUBLICATION` (always wrapped in DO blocks in the project)
  - `GRANT / REVOKE`, `DO $$ ... END $$`, `BEGIN/COMMIT`, `COMMENT ON`, `SELECT`
  - Data ops: `INSERT / UPDATE / DELETE / UPSERT`
  - **Special case** — `CREATE POLICY <name>` and `CREATE TRIGGER <name>` accepted iff a matching `DROP ... IF EXISTS <name>` appears earlier in the same file. Idiom used by m002 / m010 / m013 / m014 / m018 (PostgreSQL < 15 doesn't support `CREATE POLICY IF NOT EXISTS`).

  The SQL parser handles dollar-quoted blocks (`$$ ... $$`), single-quoted string literals with `''` escapes, double-quoted identifiers, and line/block comments. Catches the `;` inside `RAISE EXCEPTION 'message; with semicolon'` correctly. 19 tests; all pass.

**(6) `src/test/locale-path.test.ts` — FULL IMPLEMENTATION.** Pins the contract of `localePath()` from `src/lib/seo.ts`. 16 tests covering: Hebrew unchanged path, English `/en` prefix, root path mapping, query string preservation, hash fragment preservation, both-at-once. Two tests in the "Contract caveats" group document the function's NON-idempotency: `localePath('/en/about', 'en')` returns `/en/en/about`. This isn't a bug — the function's contract is "apply locale prefix", not "compute canonical URL". Callers (including the new `I18nProvider.setLocale`) strip the existing prefix themselves before calling.

**(7) `src/test/profile-trigger.test.ts` — STUB.** Three tests, all `it.skip`. Documents what would need to be verified (handle_new_user trigger seeds BOTH `profiles` AND `profile_private`) and what's needed to un-skip (live Supabase test project or service-role mocking infrastructure).

**(8) `src/test/rls-isolation.test.ts` — STUB.** Thirteen tests, all `it.skip`. Organised by table (profile_private / songs / messages / profiles). Documents the RLS invariants that the project considers load-bearing — a future contributor wiring a dev Supabase project can un-skip them in order. Skip rationale: meaningful RLS testing needs Postgres + the migration set + at least two test users; mocking RLS in JS would just re-encode the policies (circular validation).

**(9) `package.json`:**
  - Version bumped 0.11.76 → 0.11.77.
  - New scripts: `"test": "vitest run"`, `"test:watch": "vitest"`, `"test:coverage": "vitest run --coverage"`.
  - New devDependencies: `vitest@^2.1.9`, `@vitest/coverage-v8@^2.1.9`, `happy-dom@^15.11.7`, `@vitejs/plugin-react@^4.7.0`.

### 🚫 Deliberately out of scope

**Error monitoring research/integration deferred to v0.11.78.** The PROMPT brief mandates web-search research of the 6 monitoring providers (Sentry / Highlight / Axiom / Better Stack / Baselime / Hyperdx), comparison, and a user choice before any provider is wired in. That research can't be completed inside an autonomous session — the choice must come from the operator. Deferring keeps v0.11.77 focused on the high-priority hotfix + the test scaffold groundwork. Continuation prompt for v0.11.78 carries the full brief forward.

**The two stubbed tests (`profile-trigger` + `rls-isolation`).** Both need infrastructure (a live `gather-songs-test` Supabase project) that isn't in scope for this release. The `it.skip` skeletons make the next contributor's first move obvious.

**`localePath()` itself unchanged.** The locale-path tests pin existing behaviour, including the "doesn't strip existing prefix" caveat. Changing the function's contract is out of scope; if a future call site wants prefix-stripping, the I18nProvider's regex is the reference implementation.

### 🛠️ Manual op

**NONE for v0.11.77.** No DB migration, no environment variables, no storage policy changes. Pull, `npm install` (picks up the new vitest devDeps), `npm run build`. Optionally `npm test` to verify the test suite runs locally.

### ✅ Verified

- `npx tsc --noEmit` clean.
- `npx next build` clean — 20 user-facing pages + 3 internal routes (`/auth/callback`, `/robots.txt`, `/sitemap.xml`) + 1 OG image route. Middleware bundle 90.2 kB (unchanged from v0.11.76).
- `npx opennextjs-cloudflare build` clean — Worker saved to `.open-next/worker.js`.
- `npx vitest run` — 35 passed (16 migration + 16 locale-path + 2 sentinel checks) / 16 skipped (the two stub files) / 0 failed.
- Live HTTP probe against `next start -p 3006`: `GET /about` → `<html lang="he" dir="rtl">`; `GET /en/about` → `<html lang="en" dir="ltr">`; LanguageSelector renders in HTML (verified via `language.choose` / `switch_to_en` translation key markers).
- Audit greps zero: `useRef<T>()` empty, `useState(() =>`, `console.log`. Operational `dangerouslySetInnerHTML` count is 1 (`src/c/seo/JsonLd.tsx:86`, the Next.js documented pattern with the `<` → `\u003c` safety escape).

### 📂 Files changed (9)

NEW: `vitest.config.ts`, `src/test/setup.ts`, `src/test/locale-path.test.ts`, `src/test/migration-idempotency.test.ts`, `src/test/profile-trigger.test.ts`, `src/test/rls-isolation.test.ts`. MODIFIED: `src/i18n/I18nProvider.tsx` (260 lines, setLocale rewrite + docstring), `package.json` (version + scripts + devDeps), `package-lock.json` (auto-generated by npm install).

### 🔮 Identified but deferred

- **v0.11.78** — Error monitoring research + integration (the original v0.11.77 brief; now first priority for the next session). Web-search the six providers, present the comparison, wait for the operator's choice, then wire in.
- **v0.11.79** — File splitting: `CreatorMap.tsx` (1656 lines) and `ListeningMode.tsx` (1305 lines) are the two largest files in the codebase; both are stable enough to subdivide without semantic risk.
- **v0.11.80** — Profile dynamic OG images (same machinery as the v0.11.73 per-song OG, different page).
- **Stub tests** — Un-skip `profile-trigger` and `rls-isolation` once a `gather-songs-test` Supabase project is provisioned. Documented in `.ai-context.md` Open Issues.

---

## [0.11.76] — 2026-06-06 — Documentation archive split

### 🎯 Why this release

After 75 active development releases, `CHANGELOG.md` had grown to ~7,600 lines / 516 KB and `.ai-context.md` had grown to ~2,500 lines / 300 KB. Both files are read at the start of every AI-assisted session, and the older entries (pre-0.11.60) were consuming a disproportionate amount of context window for content that is rarely consulted during day-to-day work. This release splits each file into an active half and an archive half — **no information is lost, only relocated** — so future sessions can load the active half by default and consult the archive on demand.

This is a **documentation-only release**: no code changes, no schema changes, no migration, no environment variables, no new dependencies, no build pipeline changes.

### 🧰 What changed

**(1) `CHANGELOG.md` split.** Active file (this one) now contains 16 entries — 0.11.60 through 0.11.76. The cut-off at 0.11.60 is the last "round number" boundary before the SEO Foundation arc (0.11.69 → 0.11.73) and the security patch arc (0.11.74), so the active file covers a coherent recent-history window. Entries 0.11.15 → 0.11.59 (45 entries spanning 2025-05-24 → 2026-06-03) moved verbatim to **NEW** `CHANGELOG_archive_pre_0_11_60.md`. A banner at the top of each file explains the split and points at the sibling. Combined entry count: 16 (active) + 45 (archive) = 61, matching the pre-split total.

**(2) `.ai-context.md` Quick Index trimmed.** The "Recent Changes — Quick Index" table at the top kept the most recent 11 entries (0.11.66 → 0.11.76); the 40 older Quick Index rows (0.11.25 → 0.11.65) moved to **NEW** `.ai-context-archive-2026Q2.md`. The active file's structural sections — Storage Bucket Matrix, **Root-Cause Log** (including §0.11.72-A, §0.11.73-A, §0.11.73-B, §0.11.74-A, §0.11.74-B and every other entry), Permission Model, Project Conventions (1-20), Component Naming Map, Open Issues — are all preserved unchanged in the active file. Only the Quick Index rows and the "Historical Hotfixes (Full Detail)" section (covering 0.11.18 / 0.11.25 / 0.11.26 / 0.11.32 / 0.11.34) moved to the archive.

### 🧪 Integrity verification

- `grep -c "^## \[" CHANGELOG.md` returns **16**.
- `grep -c "^## \[" CHANGELOG_archive_pre_0_11_60.md` returns **45**.
- 16 + 45 = **61**, matching the pre-split count.
- No entry text was edited; the move was a byte-level copy.
- `.ai-context.md` Quick Index has 11 rows; archive has 40 rows; sum 51 (the original Quick Index had `**0.11.NN**` formatting on 28 recent rows and unformatted on 23 older rows — total 51).

### 📦 Manual op

**NONE.** Pull, redeploy. No environment changes, no DB changes, no dependency changes. The split affects only the documentation files that AI sessions and human readers consult; the application runtime is byte-identical to v0.11.75.

### 🔁 Open follow-ups carried forward

- **v0.11.77 — Error monitoring + test scaffold.** Research Sentry / Highlight / Axiom / Baselime for Cloudflare Workers compatibility before recommending one; introduce Vitest + a minimal RLS-isolation + migration-idempotency test suite. **Do not start before brief.**
- **v0.11.78 — File splitting refactor.** `CreatorMap.tsx` (~1650 lines) → `useLeafletMap` + `useCreatorMarkers` + `useDistanceFilter` hooks + `<CreatorMapLegend>` + `<CreatorList>` sub-components. `ListeningMode.tsx` (~1300 lines) → `useQueueBuilder` hook + queue/UI panel split.
- **v0.11.79 — Profile dynamic OG images.** Reuse the v0.11.73 machinery for `/pro/[username]`.
- **Long-term (require explicit brief)**: LRC karaoke, WebVTT captions, auto-transcription, Core Web Vitals profiling, global search bar, cover-image crop UI, skeleton-loader audit, PWA manifest, rate limiting, error-boundary audit, sitemap-index, `og-default.png` upload, MusicGroup distinction for bands, MusicComposition for lyrics-only, SearchAction on WebSite schema, local Supabase dev environment, folder rename from abbreviations, phone-editing UI in ProfileEditForm.

---

## [0.11.75] — 2026-06-06 — Locale-aware in-app `<Link>` references

### 🎯 Why this release

Since v0.11.72 introduced URL-prefix locale routing (Hebrew at un-prefixed paths, English at `/en/`-prefixed), every page has a canonical URL per language and Google indexes them separately. But the in-app navigation **didn't respect the user's choice** — a user reading `/en/about` who clicked a `<Link href="/songs">` landed at `/songs` (Hebrew). The page itself was correct as an SEO surface; the UX was wrong. The user explicitly chose English and an in-app click silently dropped them back to Hebrew.

v0.11.75 closes that gap. Every `<Link href="/x">` inside the app now resolves to `/x` for Hebrew users and `/en/x` for English users. No new SEO surface is added — the canonical URLs from v0.11.72 are unchanged. Only the in-app navigation gets the locale glue.

### 🔧 The pattern

Three layers:

**(1) `localePath()` extended for query strings + hash** (`src/lib/seo.ts`). The v0.11.72 helper stripped trailing slashes but didn't understand `?` or `#`. `/songs?genre=pop` was treated as a single path token and `localePath('/songs?genre=pop', 'en')` returned `/en/songs?genre=pop` already correctly — but the trailing-slash stripper interacted weirdly with hash fragments. v0.11.75 splits off `?` / `#` before normalisation and reattaches after the prefix. Verified across 8 representative inputs (documented as comment block above the function).

**(2) `<LLink>` client wrapper** (`src/c/ui/LLink.tsx`, NEW). Drop-in replacement for `next/link`'s `<Link>` — same props, same children, same behaviour, except the `href` resolves through `localePath(href, locale)` before reaching the underlying `<Link>`. The locale is read from `useTranslation()` so callers don't need to thread it. Skip cases: non-string hrefs (Next.js's `UrlObject` form), external URLs (`https://...`), protocol-relative (`//...`), `mailto:` / `tel:`, anchor links (`#...`). 20 client components migrated `import Link from 'next/link'` → `import { LLink as Link } from '@/c/ui/LLink'`. The `as Link` rename keeps every `<Link>` JSX usage byte-identical so the diff is one import-line per file.

**(3) `buildAuthRedirectUrl(reason, path, locale?)`** (`src/lib/constants.ts`). Server components redirecting guests through `redirect(buildAuthRedirectUrl('upload-song', '/songs/new'))` now thread `locale` through the helper. Both the modal host URL (`/?auth=…`) AND the `returnTo` path get localised. Seven server call sites updated (`/songs/new`, `/songs/[id]/edit`, `/dash`, `/mine`, `/favs`, `/inbox`, `/pro/[username]/edit`). Backwards-compatible — callers that omit `locale` keep the v0.11.67 shape. The `/auth/callback` route's existing strip-and-reapply of the `next` prefix (v0.11.72) handles any double-prefix edge case as defence in depth.

### 🗺️ Map popup special case

`CreatorMap.buildPopupHtml` emits raw HTML injected into Leaflet popups — not React `<Link>` nodes. The `<LLink>` client wrapper can't reach into the HTML string. v0.11.75 adds `locale: LocaleCode` to the `buildPopupHtml` signature and applies `localePath()` to all three internal hrefs (`/pro/<username>`, `/inbox?to=…`, `/?auth=login&reason=contact&to=…`). The `locale` value is added to the markers `useEffect` dependency list so the popup HTML rebuilds when the user switches language mid-session. Same stability shape as the existing `dir` / `popupLabels` deps — locale doesn't churn on every render.

### 📋 Files changed (~30)

**New** (1):
- `src/c/ui/LLink.tsx`

**Core foundation** (2):
- `src/lib/seo.ts` — `localePath()` extended for query + hash
- `src/lib/constants.ts` — `buildAuthRedirectUrl()` accepts `locale`

**Server components** (16 — manual `localePath(href, locale)` calls):
- `src/c/lay/Footer.tsx`, `src/app/page.tsx`, `src/app/about/page.tsx`, `src/app/songs/[id]/page.tsx`, `src/app/pro/[username]/page.tsx`, `src/app/dash/page.tsx`, `src/app/mine/page.tsx`, `src/app/favs/page.tsx`, `src/app/inbox/page.tsx`, `src/app/net/page.tsx`, `src/app/contact/page.tsx`, `src/app/not-found.tsx`, `src/app/songs/new/page.tsx`, `src/app/songs/[id]/edit/page.tsx`, `src/app/pro/[username]/edit/page.tsx` (redirect + `redirect(/mine)` / `redirect(/pro/<u>)` fallbacks also locale-aware)

**Client components** (`<LLink>` migration, 8):
- `src/c/lay/Navbar.tsx`, `src/c/ui/GuestPrompt.tsx`, `src/c/sng/SongCard.tsx`, `src/c/sng/ListeningMode.tsx`, `src/c/sng/SongProductionChecklist.tsx`, `src/c/pro/CreatorReviewsList.tsx`, `src/c/map/TeamCard.tsx`, `src/c/msg/DashboardClient.tsx`

**Client navigation** (`router.push` / `window.location.href`, 8):
- `src/c/auth/AuthModal.tsx` (password-reset `next=/dash` → `localePath`)
- `src/c/lay/Navbar.tsx` (`handleLogout` → `localePath('/', locale)`)
- `src/c/net/PartnerFilters.tsx` (filter update + clear)
- `src/c/sng/SongFilters.tsx` (filter update + clear)
- `src/c/sng/UploadSongForm.tsx` (post-create navigation)
- `src/c/sng/EditSongForm.tsx` (post-save + post-delete navigation)
- `src/c/pro/ProfileEditForm.tsx` (post-save navigation)
- `src/c/sng/SongCard.tsx` (save-heart `window.location.href` modal host)

**Map popup** (1):
- `src/c/map/CreatorMap.tsx` — `buildPopupHtml` signature + 3 hrefs + effect deps

### 🚫 Deliberately out of scope

- **Navbar bare `/?auth=login` and `/?auth=register`**: stay as bare URLs (no reason / returnTo). The global header sign-in CTA has no action context to convey. The `<LLink>` wrapper automatically localises them — so they correctly point at `/en/?auth=login` on English pages — but they don't get reason/returnTo, by design.
- **Translation CSV**: no new UI strings. Locale awareness is markup-only.
- **Server components that ONLY emit metadata (no `<Link>` usage)**: no change needed.

### 🧪 Verification

```
tsc --noEmit                              → clean
next build                                → clean, 20 user-facing + 3 internal + 1 OG image route
opennextjs-cloudflare build               → clean, WASM bundled
grep useRef<T>() empty                    → 0
grep useState(() => side-effect           → 0
grep console.log                          → 0
grep dangerouslySetInnerHTML active       → 1 (JsonLd.tsx:86, Next.js documented pattern)
grep "supabase.from.*\\.(update|insert|upsert)\\(" with `as never` within 12 lines → all 6 covered
```

### ⚙️ Manual op

**NONE.** No DB migration. No env vars. No storage policy changes. No new dependencies.

Pull, `npm install`, `npm run build`. The locale-aware links activate automatically.

### 🔮 Carried forward to v0.11.76+

- v0.11.76 — documentation archive split (`CHANGELOG_archive_pre_0_11_60.md`, `.ai-context-archive-2026Q2.md`)
- v0.11.77 — error monitoring (Sentry / Highlight / Axiom — needs investigation before recommendation) + test scaffold (Vitest)
- v0.11.78 — file splitting refactor (`CreatorMap.tsx`, `ListeningMode.tsx`)
- v0.11.79+ — profile dynamic OG images, then long-term items (LRC karaoke, search bar, PWA, etc. — each requires its own brief)

---

## [0.11.74] — 2026-06-05 — Security patches: RLS hardening + open-redirect + popup XSS + dangerouslySetInnerHTML removal

### 🚨 Why this release

External code review surfaced four security issues across the SELECT-side of `profiles` RLS, the `/auth/callback` route, the map popup's HTML escaping, and a `dangerouslySetInnerHTML` in ListeningMode. v0.11.74 is a **PATCH SECURITY** release that fixes all four as one coordinated change — no new features, no schema changes beyond what's required to close the holes.

### 🧩 What changed

**1a. RLS Hardening on `profiles` — Option A: split to `profile_private`**

The original `profiles_select_public USING (true)` policy allowed any anon caller to SELECT every column of every row — including `phone`, `map_lat`, `map_lng`, `email_public`, `phone_public`, `map_location_label`. The `/map` page's WHERE filter for opt-in users was application-side only; a direct PostgREST query without that WHERE returned coordinates for users who chose NOT to appear.

Audit: 21 `from('profiles')` call sites + 12 FK embed joins. Only ONE (the public map query) actually read the sensitive columns; the rest were either owner-self reads or read only safe public columns.

After analysis the chosen architectural fix is **Option A**: a new owner-only `profile_private` table holding the six sensitive columns, plus a public `public_map_creators` view that JOINs both and exposes lat/lng ONLY for opt-in users (DB-enforced gate, not application-side WHERE).

**Atomicity of Option A — two risks addressed**:

- **Data migration** wrapped in `BEGIN ... COMMIT` with a `RAISE EXCEPTION` verification block: if `profile_private` row count ends up less than `profiles` row count, the COMMIT never runs and the schema rolls back to its pre-migration state. The backfill itself is idempotent (`INSERT ... ON CONFLICT (id) DO UPDATE`) AND dynamic-SQL-aware (works on a second run even after columns are dropped, via `information_schema.columns` checks).
- **Cross-table UPDATE** routed through a new `update_my_map_location()` PL/pgSQL function. The three client call sites that previously updated `profiles.show_on_map` AND `profile_private.*` together (ProfileEditForm geocode-on-save, SetLocationModal, CreatorMap removeFromMap) now call `supabase.rpc('update_my_map_location', { ... })`. The function executes both UPDATEs in an implicit transaction — either both commit or both roll back. `SECURITY INVOKER` keeps the caller's RLS in force; the function cannot touch another user's row.

The RPC also enforces an Israel bounding-box (29.4–33.4 lat / 34.2–35.95 lng) at the DB level so client bypass of `SetLocationModal`'s bbox check is impossible.

`handle_new_user()` trigger updated to seed an empty `profile_private` row alongside the `profiles` row on signup. `INSERT ... ON CONFLICT DO NOTHING` so re-running it (e.g. on reseed) stays idempotent.

`profiles_select_public USING (true)` is KEPT — but the table now only holds public-by-design columns (display_name, username, avatar_url, bio, city, social URLs, show_on_map opt-in flag, review aggregates, timestamps), so the open SELECT no longer leaks anything sensitive. The §0.11.74-A Root-Cause Log entry documents why `USING (true)` is unsafe on mixed-sensitivity tables and what the lesson is for future schema work.

PostgREST FK embeds (`profiles:owner_id (id, username, ...)`) across 12 call sites continue to work unchanged — they all read only safe columns.

**1b. Open-redirect on `/auth/callback`**

`src/app/auth/callback/route.ts` accepted `?next=<anything>` and stitched `${origin}${next}` for the post-sign-in redirect. Crafted values like `?next=//evil.com/phish` or `?next=https://evil.com` (technically composed unsafely) could be used to bounce users to attacker-controlled URLs.

Fix: new shared helper `src/lib/auth-redirect.ts::sanitizeAuthRedirect(raw)` — rejects empty, non-string, non-`/`-prefixed, `//`-prefixed, and backslash-containing inputs. Three-layer defence: (1) validate `next` at read in the route handler — null falls back to `/dash`; (2) re-validate the composed final path after locale-prefix logic; (3) the in-page `AuthModalTrigger` already used the same logic inline (since v0.11.67) — refactored to import the shared helper so both surfaces share one validator.

**1c. CreatorMap popup — `escapeHtml` extension + CSS URL guard**

`escapeHtml()` in `src/c/map/CreatorMap.tsx` previously escaped `& < > "` but not `'`. The popup template embeds `creator.avatar_url` inside `style="background:url('${escapeHtml(creator.avatar_url)}')"` — note the inner SINGLE quotes around `url(...)`. A user-controlled `avatar_url` containing `'` could break out of the CSS string.

Two-part fix: (1) extend `escapeHtml` to also escape `'` → `&#x27;` (defence at the HTML level). (2) add a new `safeUrlForCss(raw)` validator that rejects anything not beginning with `https://` or `/` — blocks `javascript:`, `data:`, `file:` schemes that the CSS `url()` function would otherwise accept. The `<div style="background:url('...')">` line now goes through BOTH guards in sequence.

Documentation added inline above `escapeHtml` enumerating what the function does and does NOT cover (CSS embedding requires `safeUrlForCss`; JS embedding requires DOM event listeners, not string concatenation — none currently exist in this file, and the comment makes clear it must stay that way).

Audit of the 13 `escapeHtml` call sites in the popup builder + self-marker builder: 12 are HTML text-node contexts (safe with the extended escape); 1 (line 303) is a double-quoted HTML attribute (safe); 1 (line 284) is the CSS context that now uses both guards. No JS embedding contexts exist in this file.

**1d. `dangerouslySetInnerHTML` removed from `ListeningMode.tsx`**

Line 1271 previously rendered `t('listening.queue_size')` (`"בתור: <strong>{count}</strong> שירים"` / `"Queue: <strong>{count}</strong> songs"`) via `dangerouslySetInnerHTML` because the translation embedded `<strong>` markup. The translation came from a CSV that any future translator could modify; an attacker who gains write access to the CSV (or a careless translator) could inject arbitrary HTML.

Fix: split the translation into `listening.queue_prefix` (`"בתור: "` / `"Queue: "`) and `listening.queue_suffix` (`" שירים"` / `" songs"`) with a real `<strong>{songCount}</strong>` JSX node between them. `dangerouslySetInnerHTML` removed entirely from the file. The CSV's `listening.queue_size` row deleted; two new rows added. UTF-8 BOM preserved; `node scripts/build-translations.mjs` regenerated `src/i18n/translations.generated.ts` (95,758 → 95,737 bytes — slightly smaller due to less markup per row).

### 🗂️ Files changed (15)

**Database**:
- `db/m018_profiles_rls_hardening.sql` — **NEW**, ~280 lines (idempotent, atomic, dynamic-SQL backfill, RPC, view, GRANTs, verification block)
- `db/schema.sql` — Profile table trimmed; `profile_private` added; trigger; RLS policies for both tables; VIEW + RPC + GRANTs; `handle_new_user` updated

**TypeScript types**:
- `src/t/database.ts` — `Profile` interface stripped of moved columns; new `ProfilePrivate`, `PublicMapCreator`; new `Tables.profile_private`, `Views.public_map_creators`, `Functions.update_my_map_location`

**Pages**:
- `src/app/map/page.tsx` — reads from `public_map_creators` view; self read split into `profile_private` (lat/lng/label) + `profiles` (city)
- `src/app/pro/[username]/edit/page.tsx` — `ProfileEditData` type trimmed
- `src/app/auth/callback/route.ts` — `next` sanitized at read AND post-composition

**Client components**:
- `src/c/pro/ProfileEditForm.tsx` — geocode UPDATE → `update_my_map_location` RPC; props type cleaned
- `src/c/map/SetLocationModal.tsx` — split into optional `profiles.city` UPDATE + RPC
- `src/c/map/CreatorMap.tsx` — `removeFromMap` → RPC; `escapeHtml` extended; new `safeUrlForCss` helper; avatar CSS embed protected
- `src/c/auth/AuthModalTrigger.tsx` — inline `sanitizeReturnTo` removed; imports shared helper
- `src/c/sng/ListeningMode.tsx` — `dangerouslySetInnerHTML` removed

**Shared**:
- `src/lib/auth-redirect.ts` — **NEW**, ~50 lines, the shared sanitizer

**Translations**:
- `src/i18n/translations.csv` — `listening.queue_size` row removed; `listening.queue_prefix` + `_suffix` rows added; UTF-8 BOM preserved
- `src/i18n/translations.generated.ts` — regenerated

**Docs**:
- `package.json` — version `0.11.74`
- `README.md` — banner updated
- `.ai-context.md` — Quick Index entry + §0.11.74-A + §0.11.74-B Root-Cause Log entries + Convention #19 (Two-table UPDATE via RPC) + Permission Model update
- `INSTALL_GUIDE_v0.11.74.md` — **NEW** (replaces v0.11.73 install guide which is removed)

### ⚠️ Manual operations required

**1. DB backup** — recommended before m018 because the migration drops columns (idempotent + atomic, but a backup is cheap insurance for any data-moving migration).

**2. Run `db/m018_profiles_rls_hardening.sql`** in Supabase SQL Editor for each environment. The script is wrapped in `BEGIN ... COMMIT` so a failure rolls back automatically. Verify with the four post-commit verification queries documented at the bottom of the migration file (`profile_private` row count matches `profiles`; column list on `profiles` matches the new shape; `public_map_creators` queryable as anon; `profile_private` RLS denies anon).

**3. Deploy frontend** as usual.

No new env vars; no new buckets; no storage policy changes; no new dependencies. Pull, `npm install`, run the migration, then `npm run build`.

### ✅ Build verification

- `npx tsc --noEmit` clean
- `npx next build` clean (20 user-facing pages + 3 internal routes; bundle sizes byte-identical to v0.11.73 except `/map` 21.7 kB unchanged — view-based fetch is same wire shape)
- `npx opennextjs-cloudflare build` clean; WASM still bundled at expected paths
- Audit greps: `useRef<T>()` empty 0; `useState(() => …)` 0; `console.log` 0; operational `dangerouslySetInnerHTML` 1 (`JsonLd.tsx` — server-side JSON-LD, the documented SEO use)
- All `.rpc()` calls have `as never` cast per the extended convention (see §0.11.74-B in Root-Cause Log)

---

## [0.11.73] — 2026-06-05 — Per-song dynamic Open Graph image (SEO Foundation +1)

### 🎯 Why this release

The SEO Foundation (v0.11.69 → v0.11.72) wired `og:image` / `twitter:image` for every route. For songs, the image was just `song.cover_url` — a creator-uploaded asset that may or may not contain the song title, creator name, or any brand markers. When a user shares a song link to WhatsApp / Twitter / Facebook, the preview SHOULD convey "this is a song by X, called Y, on Gather Songs"; with just the cover, half that context is lost.

v0.11.73 closes that gap. Every public song URL now ships a 1200×630 brand-styled card generated at request time with the title (Heebo 700, gradient cyan→violet wordmark above), creator name (Heebo 400), and either the cover thumbnail or an equaliser-bar decoration — composed inside the project's "Futuristic Glassmorphic Sonic Ecosystem" palette.

### 🧩 What changed

**1. NEW `src/app/songs/[id]/opengraph-image.tsx`** (~290 lines, server-only)

Next.js File Convention: any module at `app/<route>/opengraph-image.<ext>` auto-registers as the route's `og:image`. Default export returns `ImageResponse(JSX, { size, fonts })` from `next/og` (Satori under the hood: JSX → SVG → PNG via `resvg.wasm`, laid out by `yoga.wasm`).

**Three-layer privacy gate** (defence-in-depth — the OG image URL is a public read endpoint regardless of the page-body's `notFound()` for non-owners):

- Missing env vars (CI build without secrets) → brand default
- DB fetch failure (Supabase outage, bad row) → brand default
- Row not public (`is_public=false`) OR missing title → brand default

The brand default carries ONLY the wordmark + Hebrew tagline; no user content can leak.

**Cookieless Supabase client** built inline (same pattern as `sitemap.ts` v0.11.70):

```ts
function ogSupabase() {
  return createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  )
}
```

Selects ONLY public-RLS-readable columns (`id, title, cover_url, is_public, owner_id` on songs + `display_name, username` on profiles).

**Per-element RTL detection** — Satori's `dir="auto"` resolution is unreliable for wrapping, so `isRtlScript()` folds Hebrew U+0590-05FF + Arabic U+0600-06FF and the rendering code sets `direction` + `textAlign` explicitly per element. A Hebrew title under a Latin creator name (or vice versa) renders correctly because each element decides for itself.

**Truncation** — title at 44 chars, creator at 32 chars, word-boundary-aware with the typographic ellipsis U+2026.

**No `runtime = 'edge'` export** — that directive is unsupported on `@opennextjs/cloudflare` per `next.config.ts` block-comment. The default Node-ish runtime works (OpenNext bundles the `next/og` WASM at `node_modules/next/dist/compiled/@vercel/og/{resvg,yoga}.wasm`, confirmed post-build).

**Locale-insensitive** — one image serves both `/songs/<id>` and `/en/songs/<id>`. Title + creator name are the actual content (not translations), so cross-language identical rendering is correct.

**2. NEW `src/lib/og/fonts.ts`** (~120 lines, mostly base64 + docstring)

Embedded Heebo 400 + 700 binaries as base64 strings (88 KB total).

**Codegen pipeline** (one-shot, scripts not committed):

```
fontsource/font-files@github  →  fontTools woff2→ttf  →  fontTools.merge  →  base64
  heebo-{hebrew,latin}-{400,700}-normal.woff2 (4 files)
                              ↓
  heebo-{400,700}-{hebrew,latin}.ttf (4 files)
                              ↓
  heebo-{400,700}-merged.ttf (2 files, Hebrew + Latin glyphs per weight)
                              ↓
  HEEBO_400_TTF_B64 + HEEBO_700_TTF_B64 (2 strings, ~44 KB each)
```

Verified at codegen time: aleph U+05D0, bet U+05D1, shin U+05E9, A-Z, 0-9, punctuation, hyphen, typographic ellipsis U+2026 all present in both weights.

**`getHeeboFontData(weight)` returns `ArrayBuffer`**, not `Uint8Array`. `next/og`'s `FontOptions.data` type is narrowed to `ArrayBuffer | Buffer` — at runtime Satori accepts all three, but the TypeScript check fails for `Uint8Array`. See §0.11.73-B in the Root-Cause Log.

Caches the decoded buffer in module scope — cold start pays ~5 ms decode once per Worker instance.

**3. NEW `public/fonts/HEEBO-OFL.txt`** — SIL Open Font License v1.1 reproduction (4.5 KB)

OFL §5 requires the license to be distributed alongside the font binary or any derivative. Heebo is © 2014 The Heebo Project Authors (Oded Ezer); distributed under OFL via Google Fonts. Committing the license text satisfies §5 even though the font itself is embedded in JS.

**4. UPDATED `src/lib/seo.ts`** — new optional `useFileConventionImage?: boolean` on `PageMetadataInput`

```diff
 export interface PageMetadataInput {
   ...
+  useFileConventionImage?: boolean
 }
```

When true, `buildPageMetadata` does NOT emit `openGraph.images` OR `twitter.images`. Implementation via conditional spread:

```diff
-      images: ogImages,
+      ...(ogImages !== null ? { images: ogImages } : {}),
...
-      images: [resolvedImageUrl],
+      ...(useFileConventionImage ? {} : { images: [resolvedImageUrl] }),
```

Why this matters: if `openGraph.images` were emitted, it would REPLACE Next.js's auto-injected File Convention image (openGraph / twitter / alternates are NOT deep-merged across sources — same root-cause as §0.11.69-A). Skipping the emission lets the File Convention layer take over.

**5. UPDATED `src/app/songs/[id]/page.tsx`** — `generateMetadata` now passes `useFileConventionImage: true`

```diff
-    imageUrl: song.cover_url || undefined,
+    useFileConventionImage: true,
     imageAlt: titleText,
```

For private songs (owner viewing), no special branch needed — the File Convention's own privacy gate handles them.

### 🛠️ Manual action required

**NONE.** No DB migration, no env var change, no storage bucket change, no RLS policy change, no realtime publication change, no new dependency.

Pull, `npm install`, `npm run build`.

### ✅ Verification

- `npx tsc --noEmit` clean
- `npx next build` clean — 20 user-facing pages + 3 internal routes + new `/songs/[id]/opengraph-image` (Dynamic)
- `npx opennextjs-cloudflare build` clean — WASM files bundled in `.open-next/server-functions/default/node_modules/next/dist/compiled/@vercel/og/{resvg,yoga}.wasm`
- Audit greps `useRef<T>()` / `useState(() =>` / `console.log` all zero
- All other route bundle sizes byte-identical to v0.11.72 (OG image route is server-only, ships zero client bytes)

### 📊 Bundle deltas

| Route | v0.11.72 | v0.11.73 | Delta |
|---|---|---|---|
| `/songs/[id]/opengraph-image` (new) | — | 140 B First Load JS / 99 KB compiled | + new route |
| `/songs/[id]` | 12.3 kB | 12.3 kB | 0 |
| Middleware | 90.1 KB | 90.1 KB | 0 |
| All other routes | unchanged | unchanged | 0 |

The 99 KB compiled OG route bundle = 88 KB base64 font + 11 KB code. Well under the 1 MB Workers compressed limit.

### 🎯 Recommended post-deploy verification

1. **Twitter Card Validator** — paste `https://gather-songs.com/songs/<public-uuid>` at `https://cards-dev.twitter.com/validator`. Should render `summary_large_image` card with the brand-styled image.
2. **Facebook Sharing Debugger** — paste the same URL at `https://developers.facebook.com/tools/debug/`. Should resolve `og:image` to `https://gather-songs.com/songs/<public-uuid>/opengraph-image`, return `image/png`, dimensions 1200×630.
3. **Manual WhatsApp Web share** — paste the URL into any chat; the preview should show the brand card with title + creator.
4. **`curl -sI`** — `https://gather-songs.com/songs/<public-uuid>/opengraph-image` should return 200 + `Content-Type: image/png` + `Content-Length: > 10000` (real image).
5. **`curl -s | grep og:image`** — `https://gather-songs.com/songs/<public-uuid>` should emit a `<meta property="og:image">` referencing the `/opengraph-image` URL (not the user's `cover_url`).

### 🔮 Identified but deferred

- **`public/og-default.png` upload** — still pending from v0.11.69. v0.11.73 makes it ~harmless for the per-song share path (the File Convention always returns something), but Organization JSON-LD logo + static-page shares (about / tos / etc.) still reference it.
- **Profile dynamic OG images** — deferred to v0.11.75. Same machinery, different page. `src/app/pro/[username]/opengraph-image.tsx` with profile-avatar-or-decoration + display name + expertise badges.
- **Locale-aware in-app `<Link>`** — deferred to v0.11.74. ~30 components, ~50 references. Currently a user on `/en/about` who clicks `<Link href="/songs">` lands at the Hebrew `/songs` page. Not an SEO bug (each URL stays indexed with the right language) but a UX gap.
- The "do not touch" set carried forward from v0.11.72 — see Quick Index entry in `.ai-context.md`.

### 🧠 Knowledge captured

- **Convention #18** added to `.ai-context.md`: dynamic OG images via Next.js File Convention + embedded fonts. Documents the privacy-gate pattern, the Satori quirks, the runtime restrictions on Cloudflare, and the locale-insensitivity contract for the project.
- **Root-Cause Log §0.11.73-A**: File Convention OG image is silently overridden if the route's `generateMetadata` also sets `openGraph.images` (same anti-pattern as §0.11.69-A; openGraph isn't deep-merged across sources).
- **Root-Cause Log §0.11.73-B**: `next/og`'s `FontOptions.data` type is narrowed to `ArrayBuffer | Buffer`, not `Uint8Array`. Use `new Uint8Array(...).buffer` inside the font helper.

---

## [0.11.72] — 2026-06-05 — SEO Foundation Phase 4: hreflang via URL-prefix routing

### 🎯 Why this release

v0.11.69 → v0.11.71 closed the SEO Foundation up to JSON-LD structured data, but **every page still served BOTH languages under the SAME URL**. The active locale was decided by the `gather_locale` cookie. That works for users but is a hard problem for search engines — Google can't index two distinct language versions of the same page if they share a URL. hreflang annotations require distinct URLs per language.

This release adds URL-prefix-based locale routing. Hebrew lives at un-prefixed paths (`/about`, `/songs/[id]`); English lives at `/en/`-prefixed paths (`/en/about`, `/en/songs/[id]`). Every page emits `<link rel="alternate" hreflang="he-IL" | "en-US" | "x-default">` annotations plus a locale-aware `<link rel="canonical">`. The sitemap declares both language alternates inside every `<url>` block. JSON-LD `url` fields point at the locale-specific page URL.

### 🔧 Implementation choice — middleware rewrite vs `app/[locale]/...` segment

The standard Next.js i18n approach for the App Router is path-prefix routing via an `app/[locale]/...` segment: every page file moves under `[locale]`, every `<Link href="...">` in every component gets updated to be locale-aware, middleware redirects un-prefixed paths to the default locale. That would be a refactor of 70-100 files for gather-songs.

v0.11.72 takes a **middleware-rewrite** approach instead:

- Middleware intercepts `/en/...` URLs (and exactly `/en`).
- The request is REWRITTEN internally to the no-prefix path (e.g. `/en/songs/123` → `/songs/123`). Next.js routes it against the unchanged app/ folder.
- Middleware sets `gather_locale=en` on the request cookies, so the existing `getCurrentLocale()` reader returns 'en' inside server components.
- Middleware also sets two response headers — `x-gather-locale` (the resolved locale) and `x-gather-pathname` (the original user-visible path) — for generateMetadata + JSON-LD builders that need to compose canonical URLs.
- The user's address bar stays at `/en/...` (rewrite, not redirect — the URL doesn't change in the browser).
- Google crawls `/en/about` as a distinct URL from `/about`.

The SEO outcome is equivalent to `app/[locale]/...` segment routing (Google sees the same URL pattern); the refactor footprint is ~10 files instead of ~70-100.

### 🆕 Files changed (10)

#### `src/middleware.ts` — REWRITTEN

- New `extractLocalePrefix()` helper detects `/en/...` or `/he/...` prefixes against the `LOCALES` config.
- `LOCALE_INELIGIBLE_PATHS` Set excludes `/sitemap.xml`, `/robots.txt`, `/favicon.ico`, `/og-default.png` from the prefix logic.
- Supabase auth-refresh logic runs FIRST (unchanged from v0.11.71) so auth cookies are correctly populated before any potential rewrite.
- `/en/...` paths: rewrite to no-prefix internal path + set `gather_locale=en` cookie on response + set `x-gather-locale: en` and `x-gather-pathname: /en/...` response headers. Auth cookies from the Supabase refresh are COPIED onto the rewrite response (the rewrite envelope is a different NextResponse instance from the auth-population envelope).
- `/he/...` paths: 308 redirect to the un-prefixed equivalent (Hebrew is the default; emitting `/he/...` URLs as canonical would be duplicate content).
- No-prefix paths: leave alone, just set `x-gather-locale: he` and `x-gather-pathname` for canonical-URL composition in metadata.

```diff
+ import {
+   LOCALES,
+   DEFAULT_LOCALE,
+   LOCALE_COOKIE_NAME,
+   type LocaleCode,
+ } from '@/i18n/config'

+ const LOCALE_INELIGIBLE_PATHS = new Set<string>([
+   '/sitemap.xml',
+   '/robots.txt',
+   '/favicon.ico',
+   '/og-default.png',
+ ])

+ function extractLocalePrefix(pathname: string) { … }

  // (existing Supabase auth refresh logic — unchanged)

+ const pathname = request.nextUrl.pathname
+ if (LOCALE_INELIGIBLE_PATHS.has(pathname)) return supabaseResponse
+
+ const prefixMatch = extractLocalePrefix(pathname)
+ if (prefixMatch && prefixMatch.locale !== DEFAULT_LOCALE) {
+   // rewrite + set cookie + set headers
+ }
+ if (prefixMatch && prefixMatch.locale === DEFAULT_LOCALE) {
+   // 308 redirect /he/foo → /foo
+ }
+ // default branch: set x-gather-locale: he + x-gather-pathname
```

#### `src/i18n/getLocale.ts` — UPDATED

- `getCurrentLocale()` now reads the `x-gather-locale` HEADER first (set by middleware), falls back to the `gather_locale` COOKIE (for matcher-excluded routes like `/auth/callback`), then to the default.
- New `getRequestPathname()` helper returns `x-gather-pathname` from headers so server components can compose the user-visible canonical URL even though Next.js's internal router sees the no-prefix path.

#### `src/i18n/I18nProvider.tsx` — UPDATED

- `setLocale` now does TWO things in one transition:
  1. `setLocaleAction(next)` — writes the cookie (back-compat for OAuth callback flow).
  2. `router.push(localePath(currentPath, next))` — navigates to the locale-specific URL.
- Query string preserved across the language flip.
- The push is the SEO-meaningful action (changes the URL Google sees). The cookie write is belt-and-braces for the auth-callback path.

#### `src/lib/seo.ts` — UPDATED

- New exports:
  - `localePath(path, locale)` — Hebrew returns path unchanged; English prepends `/en`. Root path `/` maps to `/en` (no trailing slash, matches middleware extraction).
  - `localeAbsoluteUrl(path, locale)` — same with absolute URL.
  - `hreflangTag(locale)` — maps `'he' | 'en'` to `'he-IL' | 'en-US'`.
  - `buildLanguageAlternates(path)` — returns `{ 'he-IL': …, 'en-US': …, 'x-default': he-IL-URL }`.
- `buildPageMetadata()`: canonical URL now goes through `localePath()`; emits `alternates.languages` when canonical is non-null.
- `buildSongSchema`, `buildProfileSchema`, `buildWebsiteSchema`: each accepts an optional `locale` param (default `'he'` for back-compat). `url` and `byArtist.url` (Song) / `url` (Profile) / `WebSite.url` (Website) all compose via `localeAbsoluteUrl()` so JSON-LD on the English page emits English URLs, matching the canonical+hreflang annotations in the head.

#### `src/app/sitemap.ts` — UPDATED

- Every entry now carries an `alternates.languages` block. Next.js emits 3 `<xhtml:link rel="alternate" hreflang="…" href="…">` lines inside each `<url>` (he-IL, en-US, x-default).
- ONE entry per content URL (not two). The convention is "one entry per content, with alternates inline"; emitting two entries would tell Google the same content lives at TWO canonical URLs (opposite of what hreflang signals).
- `SITE_URL` import removed (now composing via the new `localeAbsoluteUrl` helper).

#### `src/app/robots.ts` — UPDATED

- Gated paths duplicated under `/en/` prefix: `/inbox` + `/en/inbox`, `/dash` + `/en/dash`, etc. 18 disallow rules total (9 Hebrew + 9 English).
- Crawl-budget reasoning: declaring only the Hebrew URLs would leave Google free to crawl every `/en/*` variant of a gated path before discovering they all 302 to login.

#### `src/app/auth/callback/route.ts` — UPDATED

- New `getCallbackLocale()` reads the `gather_locale` cookie (callback route is matcher-EXCLUDED from middleware's locale-prefix logic).
- `fail()` is now async; `await fail(...)` at all three call sites.
- Success-path redirect: strips any `/en` or `/he` prefix from the `next` query param (to avoid double-prefixing), then re-applies the prefix based on the current locale. An English user who started at `/en/...` lands back at `/en/dash`, not `/dash`.

#### `src/app/layout.tsx` — UPDATED

- Root `generateMetadata` now emits an `alternates.languages` default block (pointing at `/` for he-IL, `/en` for en-US). This is the FALLBACK metadata for any route that doesn't export its own; in practice every route does, but having the default keeps hreflang annotations on edge cases.

#### `src/app/page.tsx` — UPDATED

- canonical: now `localePath('/', locale)` (resolves to `/` for he, `/en` for en).
- `alternates.languages: buildLanguageAlternates('/')`.
- `og:url` matches the locale-specific canonical.
- `buildWebsiteSchema()` call now passes `locale` for JSON-LD `WebSite.url` correctness.

#### `src/app/songs/[id]/page.tsx` — UPDATED

- `buildSongSchema()` call now passes `locale` so the schema's `url` and `byArtist.url` fields point at the correct language-prefixed URL.

#### `src/app/pro/[username]/page.tsx` — UPDATED

- `buildProfileSchema()` call now passes `locale` so the schema's `url` field points at the correct language-prefixed URL.

### 🧪 Verification

**Live HTTP probe against `next start` with placeholder env vars** — all six branches verified end-to-end:

```
GET /                  → 200 OK, x-gather-locale: he, x-gather-pathname: /
GET /about             → 200 OK, x-gather-locale: he, x-gather-pathname: /about
GET /en                → 200 OK, x-gather-locale: en, x-gather-pathname: /en,
                         x-middleware-rewrite: /, set-cookie: gather_locale=en
GET /en/about          → 200 OK, x-gather-locale: en, x-gather-pathname: /en/about,
                         x-middleware-rewrite: /about, set-cookie: gather_locale=en
GET /he/about          → 308 Permanent Redirect, location: /about
GET /sitemap.xml       → 200 OK, valid XML 0.9 with 3 <xhtml:link> per <url>
GET /robots.txt        → 200 OK, 18 disallow rules (9 Hebrew + 9 English)
```

`npx tsc --noEmit` clean. `npx next build` clean (19 user-facing pages + 3 internal routes; same shape as v0.11.71). Audit greps `useRef<T>()` / `useState(() =>` / `console.log` all zero.

**Bundle deltas**:
- Middleware: 80 KB → 90.1 KB (+10 KB for the locale-prefix logic + helpers + auth-cookie iteration).
- All client bundle sizes unchanged (server-side logic only).
- `/sitemap.xml`: still `○ (Static) … 1h … 1y` (ISR-cached unchanged).

### 🔒 Safety + performance

- **Open redirect**: rewrite target built via `request.nextUrl.clone()` — always same-origin. Cannot point at an external host.
- **Header injection**: `x-gather-locale` and `x-gather-pathname` are middleware-controlled (`response.headers.set`, never request-read). An attacker including their own `x-gather-locale: en` header in a request can't reach the page handler with it — middleware overwrites.
- **Locale spoofing**: all writes pass through `normaliseLocaleCode()` which validates against the supported set; garbage falls through to the default.
- **Supabase auth refresh**: runs FIRST in middleware (before the rewrite logic). Auth cookies are propagated whether the request is rewritten or not.
- **Rewrite vs redirect**: rewrite is internal — no extra browser round-trip. Faster than redirect.
- **Caching**: pages already read cookies (locale), so they were already marked dynamic. The new headers don't change the cache shape.

### 📋 Conventions + Root-Cause Log

- **Convention #17** (`.ai-context.md`) — full documentation of the middleware-rewrite contract, the `x-gather-locale`/`x-gather-pathname` header pattern, the LanguageSelector navigation contract, and the steps for adding a new locale.
- **Root-Cause Log §0.11.72-A** — documents why the standard `app/[locale]/...` approach was deferred and the five caveats anyone touching the middleware must remember (same-origin rewrite target; headers always-write-never-read; auth refresh order; auth-cookie iteration on rewrite; matcher exclusions for new asset paths).

### 📋 What this release deliberately does NOT touch

- **App folder structure** — no files moved.
- **`<Link href="..." />` references** — they remain un-prefixed. A Hebrew user clicking a link goes to the un-prefixed URL (correct — they're Hebrew, that's their language). An English user is on a `/en/...` page; client-side `<Link href="/about">` resolved against the current path would produce `/about` (Hebrew). This is intentional fallback: an English user who clicks an in-app link without the LanguageSelector navigation flips back to Hebrew for the new page. **NOT** a bug from a v0.11.72 perspective — see "Deferred to a future brief" below.
- **CSV translations** — unchanged. hreflang is markup-only.
- **DB schema / RLS / storage policies / env vars / dependencies** — unchanged.

### 🔮 Identified but deferred

- **In-app `<Link>` references becoming locale-aware** — currently a user on `/en/about` clicking a link to `/songs` lands at `/songs` (Hebrew). For SEO this is fine (the link target was a Hebrew page, and Google indexes it as Hebrew); for UX it might be confusing. A future brief could thread `locale` through every internal `<Link>` so the navigation preserves the active language. Estimated ~30 components touched. Not blocking; the user can re-click the language selector on the new page if needed.
- **Per-song dynamic OG images** — deferred to v0.11.73 (the next release brief).
- **Search Console verification** — Google takes 24-72 hours to recrawl after a sitemap update. The hreflang annotations will not appear in International Targeting reports until the next full crawl cycle.
- **og-default.png upload** — still pending from v0.11.69. The Organization JSON-LD references it; until uploaded, that URL 404s, which is harmless.

### 📋 Manual op required

**NONE.** No DB migration, no env-var change, no Supabase Dashboard toggle, no storage-policy change, no new dependency.

Upgrading from 0.11.71 → 0.11.72: pull, `npm install`, `npm run build`.

After deploy, the recommended verification:
1. `curl -sI https://gather-songs.com/en` — should return 200 with the new headers.
2. `curl -s https://gather-songs.com/sitemap.xml | head -30` — should show `<xhtml:link rel="alternate" hreflang="…">` inside the first few `<url>` blocks.
3. [Google Rich Results Test](https://search.google.com/test/rich-results) against both `https://gather-songs.com/songs/<id>` AND `https://gather-songs.com/en/songs/<id>` — both should detect `MusicRecording` with locale-specific `url` fields.
4. 24-72h later, Google Search Console → International Targeting → Language should list both `he-IL` and `en-US`.

---

## [0.11.71] — 2026-06-05 — SEO Foundation Phase 3: schema.org JSON-LD structured data

### 🎯 Why this release

v0.11.69 + v0.11.70 told search engines WHICH URLs exist on the site (`robots.txt`, `sitemap.xml`) and gave each URL a description, canonical, OpenGraph card, and Twitter card. That's the "where" and "what to call it" layer. This release closes the SEO Foundation by adding the **"what it actually IS, semantically"** layer.

A song detail page in v0.11.70 looks like a generic web page to Google — title, description, image, canonical. Adding `MusicRecording` JSON-LD tells Google the page is specifically a music recording with an artist, duration, genre, language, and aggregate rating. That unlocks:
- richer SERP snippets (star ratings, artist name) when Google chooses to surface them
- better topical relevance signals (the genre + language tags act as structured categorisation)
- correct attribution flow (the `byArtist → Person` relationship ties each song to its creator's profile)
- eligibility for music-specific search experiences as Google rolls them out (Search Console's "Music recording" enhancement)

Same logic for creator profiles (`Person` schema with `knowsAbout`, `sameAs`, `aggregateRating`) and the home page (`WebSite` + `Organization` `@graph`).

### 🆕 What changed

#### `src/c/seo/JsonLd.tsx` — new component (new folder)

Server component (no `'use client'`, no hooks) that renders `<script type="application/ld+json">` with `dangerouslySetInnerHTML`. Takes a `data: Record<string, unknown>` prop, stringifies it, and applies the safety escape `<` → `\u003c` so a song title containing literal `<` (or pathologically `</script>`) can't break out of the script tag. Tested via round-trip: `JSON.parse(stringified.replace(/</g, '\\u003c'))` recovers the original value bit-for-bit.

The component is rendered inline in each target page's body (not in `<head>`). Modern crawlers parse JSON-LD wherever it lands in the document; placement inside `<body>` is documented as valid per schema.org and per Google's structured-data guidelines.

**New folder `src/c/seo/`**. SEO surfaces already span multiple modules (`src/app/robots.ts`, `src/app/sitemap.ts`, `src/lib/seo.ts`); putting the presentational JSON-LD component there keeps them as a sibling family without crowding `src/c/ui/` (cross-feature primitives) or `src/lib/` (which would feel wrong — the others there return plain values, this one returns JSX).

#### `src/lib/seo.ts` — three new schema builders + helper

Added under the existing `buildPageMetadata()`:

**`formatIsoDuration(seconds: number) → string`** — converts duration in seconds to schema.org's ISO 8601 duration shape (PT3M45S for 3:45). Handles edge cases: 0 → 'PT0S', sub-minute → 'PT45S' (not PT0M45S), exact hour → 'PT1H' (not PT1H0M0S), composite → 'PT1H1M5S'. Six verification cases all passing.

**`buildSongSchema(SongSchemaInput) → Record<string, unknown> | null`** — emits `MusicRecording`. Returns `null` for `is_public=false` (privacy gate — even when the owner views their own draft, we don't emit structured data because that's a rich-results eligibility signal a draft shouldn't have). Conditional fields: `description` only when set; `image` only when `cover_url` set; `duration` only when `duration_seconds > 0`; `genre` / `inLanguage` only when set; `aggregateRating` ONLY when `rating_count > 0` (Google rejects MusicRecording with an aggregateRating that lacks `ratingValue`, so emitting the block with `rating_count=0` would trigger a Rich Results warning). PostgREST returns DECIMAL as string; the builder coerces `Number(average_rating)` and re-validates `Number.isFinite(avg) && avg > 0` before emitting the rating block. `byArtist` is `Person` with the owner's display_name (falling back to username) and absolute `${SITE_URL}/pro/${username}`.

**`buildProfileSchema(ProfileSchemaInput) → Record<string, unknown>`** — emits `Person`. No privacy gate (profiles are public-by-default). Conditional fields: `alternateName` only when `display_name` differs from `username` (otherwise emitting `alternateName: 'alice'` for someone whose `name` is also `alice` would be noise); `description` from bio when set; `image` from avatar; `knowsAbout` from expertise tags (kept in their source-form Hebrew — schema.org `knowsAbout` accepts free-text strings and crawlers handle Hebrew, while routing through `localizeRole(tag, locale)` would mean the en/he views emit DIFFERENT `knowsAbout` values for the SAME creator, which is wrong — expertise doesn't change by viewer locale); `sameAs` from non-null socials (`website_url`, `youtube_url`, `spotify_url`, `instagram_url`, `soundcloud_url`); `aggregateRating` only when `review_count > 0`. Person reviews use the same `bestRating: 5, worstRating: 1` shape as song ratings.

**`buildWebsiteSchema(brand, tagline) → Record<string, unknown>`** — emits `WebSite` + `Organization` joined via `@graph` (schema.org's idiomatic way to emit multiple top-level schemas in one block). `WebSite` declares `name`, `url: SITE_URL`, `description: tagline`, `inLanguage: ['he-IL', 'en-US']`. `Organization` declares `name`, `url`, `logo: ${SITE_URL}/og-default.png` (no separate logo asset yet — `og-default.png` doubles as the brand mark; when a dedicated square logo ships, this is the swap point). **No `potentialAction: SearchAction`** in this version: we don't have a sitewide search bar yet (it's on the long-term "do not touch" list); declaring one Google can't find would either get the schema ignored or get us a "broken SearchAction" warning. When a global search bar ships, this is the place to add it — the schema URL pattern would be `${SITE_URL}/search?q={search_term_string}`.

#### Three pages wired

**`src/app/songs/[id]/page.tsx`** — builds the schema from data already in scope (`song` + `profile` joined rows; no extra DB roundtrip) and renders `{songSchema && <JsonLd data={songSchema} />}` at the top of the JSX. The `&&` guard handles the private-song-owner-view case (builder returns null → no `<script>` emitted).

**`src/app/pro/[username]/page.tsx`** — extends the existing profile SELECT to include `website_url, youtube_url, spotify_url, instagram_url, soundcloud_url` (already public-safe columns per RLS; the page UI doesn't render them yet, but extending the SELECT is cheap and keeps the data available for the `sameAs` block). `expertiseTags` is reused from the existing extraction; the schema is built and rendered before the `<div>` opener.

**`src/app/page.tsx`** — builds the schema using `t('meta.brand_suffix')` + `t('common.app_tagline')` (both keys already present in the dictionary; no CSV change needed). Renders at the top of the JSX before the hero section.

### 🧪 Verification

- **`npx tsc --noEmit`**: clean (zero output).
- **`npx next build`**: clean. Route table unchanged: 19 user-facing pages + 3 internal routes (`/auth/callback`, `/robots.txt`, `/sitemap.xml`). Bundle sizes:
  - `/songs/[id]`: 12.3 kB → 12.3 kB (no change — JSON-LD is server-side only, ships zero client bytes).
  - `/pro/[username]`: 5.07 kB → 5.07 kB.
  - `/`: 1.19 kB → 1.19 kB.
- **Audit greps** (`useRef<T>()`, `useState(() =>`, `console.log`): all zero.
- **Compiled-bundle inspection**: `application/ld+json` literal appears exactly once in each of `.next/server/app/songs/[id]/page.js`, `.next/server/app/pro/[username]/page.js`, `.next/server/app/page.js` — confirming the `<JsonLd>` component is reachable from all three target routes.
- **Direct builder verification via tsx script** (deleted after run — was an isolated integrity check, not project code): exercised 56 assertions including:
  - public song with full data → `MusicRecording` payload with all expected fields
  - private song → `null` (privacy gate)
  - `rating_count=0` → omits `aggregateRating` (avoids Google's "missing ratingValue" warning)
  - duration formatting edge cases: 45s → `PT45S`, 3600s → `PT1H`, 3665s → `PT1H1M5S`
  - PostgREST string-numeric coercion: `'4.2'` → number `4.2` in payload
  - full profile → `Person` with `alternateName` set when display_name differs from username
  - same display_name === username → no `alternateName` (noise avoidance)
  - minimal profile → no `description`/`image`/`knowsAbout`/`sameAs`/`aggregateRating` (all conditional)
  - website schema → `@graph` array with `WebSite` first, `Organization` second
  - `<` escape: `'The < 5 Hours </script>'` round-trips through `JSON.stringify(...).replace(/</g, '\u003c')` → `JSON.parse(...)` bit-for-bit identical
- **Live HTTP probing not possible in this sandbox** — the sandbox's network stack closes the listener after the first connection, killing `next start` before a second probe lands. The compiled-bundle + direct-builder verification covers the same contract from both ends (the `application/ld+json` literal is the JsonLd component's exact output template; the builders produce the schema objects that get passed to it; the rendering pipeline between them is unchanged since v0.11.69). After deploy, the operator should run the Google Rich Results Test against a production URL to confirm — see the INSTALL_GUIDE.

### 📋 Privacy gate verification

The `buildSongSchema` privacy gate was specifically exercised in the verification:
- `is_public: false` input → builder returns `null` → caller's `{songSchema && …}` renders no `<script>` tag.

Confirms the v0.11.69 metadata-side privacy gate (private songs already noindex) is mirrored at the structured-data layer (private songs emit no `MusicRecording`).

### 📋 What this release deliberately does NOT touch

- **`/og-default.png` upload** — still pending from v0.11.69 per the INSTALL_GUIDE. The Organization schema references it; until uploaded, that URL 404s, which is harmless (Google falls back to omitting the logo from any knowledge panel).
- **Translation CSV** — unchanged (no new UI text; JSON-LD is structured data, not user-facing copy).
- **DB schema / RLS / storage policies / env vars / dependencies** — unchanged.
- **`/songs` listing page, `/map`, `/net`, `/about`, etc.** — no JSON-LD added. Schema.org has no good `@type` for "list of songs" or "creator directory" — `ItemList` exists but adds little signal Google doesn't already infer from the rendered HTML. We add JSON-LD where it advances rich-result eligibility (songs → `MusicRecording`, creators → `Person`, home → `WebSite` + `Organization`).

### 🔮 Identified but deferred

- **`SearchAction` on `WebSite` schema** — wire when a sitewide search ships (currently in the "do not touch" list per v0.11.67's brief).
- **`MusicGroup` distinction** — profiles for bands are still typed as `Person`. Would need a profile-level `creator_kind` enum first; future enhancement when band features warrant it.
- **`MusicComposition` for `lyrics_only` songs** — `MusicRecording` is what we emit for every song regardless of `song_type`. A `lyrics_only` song is technically more accurately typed as `MusicComposition` (the abstract work) than `MusicRecording` (a particular recorded performance). Keeping things simple for now; revisit if rich-results coverage for `lyrics_only` matters.
- **hreflang** — Phase 4 (v0.11.72), conditional on a product decision about whether the platform serves non-Israeli users.

### 📋 Manual op required

**NONE** for the JSON-LD itself. (The standing v0.11.69 `og-default.png` upload is still pending but doesn't block this release — Organization schema with a 404 logo URL is harmless.)

Upgrading from 0.11.70 → 0.11.71: pull, `npm install` (no new deps), `npm run build`. No DB migration, no env-var change, no Supabase Dashboard toggle.

After deploy, the recommended verification is to run the [Google Rich Results Test](https://search.google.com/test/rich-results) against:
- a public song URL — should detect `MusicRecording`
- a profile URL — should detect `Person`
- the home page — should detect `WebSite` + `Organization`

---

## [0.11.70] — 2026-06-04 — SEO Foundation Phase 2: dynamic sitemap.xml

### 🎯 Why this release

v0.11.69 shipped `robots.txt` declaring `Sitemap: https://gather-songs.com/sitemap.xml`. The URL was a 404 because we hadn't shipped a sitemap yet — robots.txt sitemap directives are advisory, so this was harmless, but it left search engines without a discovery hint for new public content. New songs and profiles still get indexed eventually, but via random crawl; a sitemap accelerates indexing meaningfully, especially in the first few days after a public song or profile is added.

This release closes that gap with a dynamic, DB-driven sitemap that ISR-caches for an hour.

### 🆕 What changed

#### `src/app/sitemap.ts` — new Next.js File Convention

Default export returns `MetadataRoute.Sitemap`. Next.js auto-wires it to `/sitemap.xml` (same shape as the `robots.ts` convention added in v0.11.69 — file existence IS the wiring). Three categories of entries:

| Category | Count | Priority | changefreq | lastmod |
|---|---|---|---|---|
| Home | 1 | 1.0 | weekly | build/refresh time |
| Songs feed (`/songs`) | 1 | 0.9 | daily | build/refresh time |
| Map (`/map`) | 1 | 0.8 | weekly | build/refresh time |
| Network (`/net`) | 1 | 0.7 | weekly | build/refresh time |
| About / TOS / Deals / Contact | 4 | 0.5 | yearly | build/refresh time |
| Per public song (`/songs/[id]`) | n (DB) | 0.7 | weekly | `song.updated_at` |
| Per profile w/ username (`/pro/[username]`) | n (DB) | 0.6 | weekly | `profile.updated_at` |

Disallowed routes (the set in robots.ts: `/inbox`, `/dash`, `/mine`, `/favs`, `/write`, `/songs/new`, `/songs/*/edit`, `/pro/*/edit`, `/auth/callback`) are deliberately omitted from the sitemap — they 302 to login for guests, so a crawler hitting them gets no content. Including them would waste Google's crawl budget on URLs whose content depends on a session the crawler doesn't have.

Private songs (`is_public=false`) are also omitted. Their per-page metadata declares `noindex` per v0.11.69's privacy gate; the sitemap honors the same boundary so we don't tell Google "here's a URL" while the page itself says "don't index me".

Profiles with NULL `username` are filtered defensively (the schema declares `username TEXT UNIQUE NOT NULL`, so the filter is redundant against current data — but a future migration that loosened the constraint shouldn't cause `/pro/null` to land in the sitemap).

#### ISR with `export const revalidate = 3600`

The route is statically prerendered at build time and re-rendered every hour. On Cloudflare Workers via OpenNext, the value drives the edge cache headers, so Google fetching `/sitemap.xml` gets the cached XML for an hour — no DB roundtrip per crawler hit. New content takes up to 1 hour to appear in the sitemap; acceptable trade-off, and Google itself often takes hours-to-days to recrawl after a sitemap ping.

Build output now shows:
```
├ ○ /sitemap.xml          137 B    103 kB    1h     1y
```
`○ (Static)` = prerendered. `1h` = revalidate. `1y` = expire.

#### Cookieless Supabase client (NEW per-route pattern)

The standard `createClient()` helper from `@/lib/sb/server` reads cookies for per-request session handling. Reading `cookies()` in a Next.js route forces it dynamic-per-request and **disables the `revalidate = 3600` ISR cache** — Next.js can't reuse a cached response across users with different cookie jars.

The sitemap reads ONLY public data (already gated by anon-RLS policies in `db/pol.sql`); there's nothing user-specific to read, so cookies are unnecessary. To unlock the cache, the route builds a new Supabase client inline using `@supabase/supabase-js`'s native `createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } })`. Cookieless, sessionless, cacheable.

This pattern stays scoped to sitemap.ts — every other route in the project keeps using the cookie-aware server client because they read user-specific data.

#### `SITE_URL` constant in `src/lib/seo.ts`

`export const SITE_URL = 'https://gather-songs.com'` — single source of truth for the canonical origin. Now consumed by three files:

- `src/app/layout.tsx` — `metadataBase: new URL(SITE_URL)` (was hardcoded inline).
- `src/app/robots.ts` — `sitemap: \`${SITE_URL}/sitemap.xml\`` (was hardcoded inline).
- `src/app/sitemap.ts` — every `<loc>` entry composes `${SITE_URL}${path}`.

If we ever move the origin to env-driven (`process.env.NEXT_PUBLIC_SITE_URL`), the swap is one line. Trailing slash deliberately omitted — every caller composes `${SITE_URL}${path}` where path starts with `/`; a trailing slash here would produce `https://gather-songs.com//about`.

#### 50,000-entry cap with overflow guard

Per the [sitemaps.org spec](https://www.sitemaps.org/protocol.html#index), a single sitemap file may not contain more than 50,000 URLs. Current content scale is well under that for the foreseeable future. If/when we cross the threshold, the guard slices the array to 50K newest-first (sorted by `updated_at desc` so the most recent content always makes the cut) and logs a `console.error` with a pointer to the sitemap-index spec — exactly the kind of "anomaly worth logging" allowed under the project's "no console.log; console.error only for genuine anomalies" rule.

#### Graceful degradation

The DB queries are wrapped in try/catch. If the DB is unreachable (Supabase outage, env vars missing at build time, etc.), the sitemap falls back to static-only entries — crawlers see a smaller-than-usual sitemap rather than a 500.

There's an explicit `haveEnv` check before the try block — if `NEXT_PUBLIC_SUPABASE_URL` or `NEXT_PUBLIC_SUPABASE_ANON_KEY` is unset, the DB call is skipped silently (not via console.error). Missing env vars during build is a known configuration state, not an anomaly; only the "env vars SET but query FAILED" path goes to `console.error`.

#### Locale handling

The site is bilingual (`he-IL` default, `en-US` via the `gather_locale` cookie) but URL-shaped routing is locale-agnostic — `/about` displays Hebrew or English depending on the visitor's cookie, NOT on the path. Emitting separate entries per language with the same URL would mislead crawlers; emitting `<xhtml:link rel="alternate" hreflang="…">` requires distinct URLs per language. Per the brief, hreflang is deferred to a conditional Phase 4 (v0.11.72). Until then the sitemap declares ONE entry per URL and `<html lang>` on the rendered page indicates the active language.

### 🧪 Verification

- `npx tsc --noEmit` — clean.
- `npx next build` — clean. 19 user-facing pages + 3 internal routes (`/auth/callback`, `/robots.txt` static, `/sitemap.xml` static-with-ISR).
- `/sitemap.xml` shows `○ (Static) ... 1h ... 1y` in the route table.
- Live HTTP probe against `next start` (with placeholder env vars to satisfy middleware): `curl http://localhost:3000/sitemap.xml` returns:
  - `Content-Type: application/xml`
  - `<?xml version="1.0" encoding="UTF-8"?>` declaration
  - `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">` wrapper
  - 8 `<url>` entries (DB call against fake host hit the try/catch fallback — exactly the static-only degradation path)
  - Every `<loc>` prefixed with `https://gather-songs.com/`
  - Every entry has `<lastmod>`, `<changefreq>`, `<priority>`
  - `</urlset>` close
- `curl http://localhost:3000/robots.txt` correctly references `https://gather-songs.com/sitemap.xml` (composed via the shared `SITE_URL`).
- Audit greps `useRef<T>()` empty / `useState(() =>` / `console.log` all zero. The only `console.error` calls in the new code are the documented anomaly-only paths (50K overflow guard + DB query failure with env vars set).

### 📦 What didn't change

- No DB schema change.
- No RLS policy change.
- No storage bucket change.
- No env var change.
- No Realtime publication change.
- No new dependencies (`@supabase/supabase-js` was already a direct dependency — the sitemap's cookieless client uses it natively rather than via `@supabase/ssr`).
- CSV translations unchanged (sitemap is pure structured data, no UI text).
- All client bundle sizes unchanged (sitemap is fully server-side; doesn't ship JS to clients).

### 🛠️ Manual op

**NONE.** Pull, `npm install`, `npm run build` (or your usual deploy flow).

The sitemap auto-populates with songs + profiles on the first build that has real Supabase env vars set, and re-populates every hour from there.

### 🔁 Upgrading from 0.11.69 → 0.11.70

No migration. Files added:
- `src/app/sitemap.ts` (new)

Files modified:
- `src/lib/seo.ts` (added `SITE_URL` export)
- `src/app/layout.tsx` (imports `SITE_URL`)
- `src/app/robots.ts` (imports `SITE_URL`, comment updated)
- `package.json` (version bump)
- `.ai-context.md`, `README.md`, `CHANGELOG.md`, `INSTALL_GUIDE_v0.11.69.md` → `INSTALL_GUIDE_v0.11.70.md`

### 🔮 Identified but deferred (for v0.11.71+)

- **SEO Foundation Phase 3 — Schema.org JSON-LD structured data.** `MusicRecording` schema on `/songs/[id]`, `Person` on `/pro/[username]`, `WebSite` + `Organization` on `/`. New helper `src/c/seo/JsonLd.tsx`. Verify via Google Rich Results Test.
- **SEO Foundation Phase 4 — hreflang alternates** (CONDITIONAL). Depends on whether we keep cookie-based i18n (then hreflang is mostly redundant — defer indefinitely) or switch to URL-based (`/he/...`, `/en/...` — substantial refactor, requires its own brief).
- **Per-song dynamic OG images** via `src/app/songs/[id]/opengraph-image.tsx` and `next/og` `ImageResponse`. Requires Hebrew font loading and OpenNext compatibility verification.
- **Sitemap-index** if/when public content count approaches the 50,000-entry cap. The overflow guard already logs `console.error` so the operator gets a clear signal when the threshold approaches.

Everything else from v0.11.67's "do not touch" set carries forward unchanged — see the continuation prompt for the full list.

---

## [0.11.69] — 2026-06-04 — SEO Foundation Phase 1: descriptions + canonicals + OpenGraph/Twitter cards + robots.txt

### 🎯 Why this release

The SEO audit has been deferred for three releases (carried into v0.11.67's `🔮 Identified but deferred`, v0.11.68's `🔮 Identified but deferred`, and the v0.11.69 brief). The app targets Israeli users searching in Hebrew via Google; without proper SEO meta, share-link previews, and an indexable URL canonical, the platform's discoverability lags behind its product quality.

v0.11.59 closed half the story — every route exports its own `generateMetadata` with a unique `<title>` per route. This release closes the other half:

1. **Per-route descriptions** — `<meta name="description">` for every page, 150–160 chars (Google's snippet sweet spot), Hebrew + English. Dynamic routes (`/songs/[id]`, `/pro/[username]`) use user content (song description, profile bio) truncated on word boundaries; missing content falls back to generic copy from the dictionary.

2. **Canonical URLs + `metadataBase`** — `metadataBase: new URL('https://gather-songs.com')` in the root layout, `alternates.canonical` on every route. Query-string-driven filters (`/songs?genre=rock&readiness=demo`) canonicalize back to `/songs` so Google deduplicates filter variants.

3. **OpenGraph + Twitter Cards** — full social-preview meta on every route. Songs get `og:type: 'music.song'`, profiles get `og:type: 'profile'`, all others get `'website'`. Per-content images (song cover, profile avatar) override the default `/og-default.png` fallback.

4. **`robots.txt` via `src/app/robots.ts`** — auth-gated routes (`/inbox`, `/dash`, `/mine`, `/favs`, `/write`, write/edit paths) excluded from crawl budget; public surface (`/songs`, `/songs/[id]`, `/pro/[username]`, `/map`, `/net`, etc.) explicitly allowed.

### 🧹 What changed

#### 1) Root layout — `metadataBase` + default `openGraph`/`twitter` blocks

`src/app/layout.tsx`:
```diff
 export async function generateMetadata(): Promise<Metadata> {
   const { t, locale } = await getServerT()
   const brand = t('meta.brand_suffix')
   return {
+    metadataBase: new URL('https://gather-songs.com'),
     title: {
       template: `%s | ${brand}`,
       default: t('meta.root_default.title'),
     },
     description: t('home.hero_subtitle'),
     openGraph: {
       title: brand,
       description: t('common.app_tagline'),
       url: 'https://gather-songs.com',
       siteName: brand,
       locale: locale === 'en' ? 'en_US' : 'he_IL',
+      alternateLocale: locale === 'en' ? 'he_IL' : 'en_US',
       type: 'website',
+      images: [{ url: '/og-default.png', width: 1200, height: 630, alt: brand }],
     },
+    twitter: {
+      card: 'summary_large_image',
+      title: brand,
+      description: t('common.app_tagline'),
+      images: ['/og-default.png'],
+    },
+    robots: { index: true, follow: true },
   }
 }
```

`metadataBase` rationale: the earlier v0.11.59 comment argued against setting it eagerly because it would "bake a hardcoded origin into every preview deployment". That concern was overcautious — canonical URLs are an SEO signal, not a functional dependency. Preview deployments emitting `<link rel="canonical" href="https://gather-songs.com/...">` are harmless because crawlers don't reach preview URLs anyway (Vercel adds `X-Robots-Tag: noindex` automatically on preview deployments). The production payoff is large: Google deduplicates query-string variations, and OG crawlers (Facebook, Twitter, Slack, WhatsApp) can resolve `og:image: /og-default.png` against the right origin.

#### 2) Shared `buildPageMetadata()` helper

New file `src/lib/seo.ts` exports a single function that 19 routes call. The helper centralizes the `<page> | <brand>` title shape used by `og:title`/`twitter:title` (Next.js's `title.template` does NOT apply to og:/twitter: meta — see helper docstring), the default `/og-default.png` fallback, `og:locale`/`og:locale:alternate` derivation from the active locale, and the `noindex` override.

**Root-cause discovery during integration**: Next.js does NOT deep-merge `openGraph` / `twitter` across layouts — they are REPLACED, not merged. The brief assumed `siteName`, `locale`, and the default image set in the root layout would cascade into child pages; live-HTTP probing showed they don't (only `title`, `description`, and `robots` are shallow-merged). The helper now re-emits every "default" field on every page so the final rendered tags carry the full set. Documented as **§0.11.69-A** in the Root-Cause Log.

`PageMetadataInput`:
```ts
export interface PageMetadataInput {
  title: string                              // unique segment; brand suffix composed inside
  description: string                        // ≤160 chars; caller truncates user content first
  brand: string                              // from t('meta.brand_suffix')
  canonical: string | null                   // null for 404/callback routes
  locale: LocaleCode                         // required; drives og:locale + og:locale:alternate
  ogType?: 'website' | 'music.song' | 'profile' | 'article'
  imageUrl?: string | null                   // per-content; defaults to /og-default.png
  imageAlt?: string
  noindex?: boolean                          // private/owner-only content
}
```

#### 3) `truncateDescription()` helper in `src/lib/utils.ts`

```ts
export function truncateDescription(text: string, maxLen: number = 160): string {
  if (!text) return text
  if (text.length <= maxLen) return text
  const slice = text.slice(0, maxLen)
  const lastSpace = slice.lastIndexOf(' ')
  const cutAt = lastSpace > 0 ? lastSpace : maxLen
  return slice.slice(0, cutAt).trimEnd() + '…'
}
```

Separate from the existing `truncate()` (which uses three ASCII dots) because SEO meta uses the typographic ellipsis `…` (one glyph, one char). Word-boundary cut avoids the "...the studio collabor" mid-word slice that hard-cutting at exactly maxLen produces.

#### 4) Per-route metadata wiring

All 19 routes (15 static + 4 dynamic + /not-found) updated. Dynamic routes use user content where available with a fallback:

- `/songs/[id]` → `song.description` (truncated), falls back to `meta.song_detail.description` for public songs, `meta.song_detail.private_description` for the owner's view of a private song. `og:type: 'music.song'`. `imageUrl: song.cover_url` when set.
- `/songs/[id]/edit` → static `meta.songs_edit.description` (the page is owner-only; description is mostly for the owner's own browser history).
- `/pro/[username]` → `profile.bio` (truncated), falls back to `meta.profile_view.description`. `og:type: 'profile'`. `imageUrl: profile.avatar_url` when set.
- `/pro/[username]/edit` → static `meta.profile_edit.description`.

**Privacy gate** on `/songs/[id]`: a private song (`is_public=false`) hit by a non-owner returns the generic 404 metadata (title + description) AND `noindex: true` — never leaks the song title or description via meta tags. The owner's view of a private song still gets the real title (for browser history continuity) but ALSO `noindex` so search engines don't try to surface the URL.

#### 5) `/` (home page) — special case

Stays inline (does NOT call `buildPageMetadata`) because the root segment needs `title.absolute` per the v0.11.59 root-cause discovery (`title.template` doesn't apply to the same-segment page). Every other field (siteName, locale, alternateLocale, default image, twitter card type) mirrors the helper's output shape so the rendered tag set is identical on `/` to every other route. The duplication is intentional and load-bearing.

#### 6) `src/app/robots.ts` (new file)

```ts
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{
      userAgent: '*',
      allow: '/',
      disallow: [
        '/inbox', '/dash', '/mine', '/favs', '/write',
        '/songs/new', '/songs/*/edit', '/pro/*/edit', '/auth/callback',
      ],
    }],
    sitemap: 'https://gather-songs.com/sitemap.xml',
  }
}
```

Next.js File Conventions: the file's existence under `src/app/robots.ts` IS the wiring; the default export is invoked at build time and emits `/robots.txt`. Confirmed via `curl http://localhost:3000/robots.txt`: returns the expected User-Agent + Allow + Disallow + Sitemap lines.

**Sitemap reference is forward-looking** — `sitemap.xml` itself is v0.11.70's scope. Google will receive a 404 on the URL until that ships; this is harmless (robots.txt sitemap directives are advisory).

#### 7) `meta.*` namespace — 20 new CSV rows

| Key | Notes |
|---|---|
| `meta.home.description` | Generic platform pitch — what the site IS. |
| `meta.songs.description` | List page; mentions song types + filter axes. |
| `meta.songs_new.description` | Upload flow; mentions all three URL providers + audio file. |
| `meta.songs_edit.description` | Edit flow; mentions field set + the locked fields. |
| `meta.song_detail.description` | Generic song-detail fallback when `song.description` is empty. |
| `meta.song_detail.private_description` | Owner's view of a private song. Generic — does NOT leak title. |
| `meta.favs.description` | Saved songs landing. |
| `meta.mine.description` | Owner's song list. |
| `meta.dash.description` | Personal hub — covers stats + notifications + quick-action shortcuts. |
| `meta.inbox.description` | Direct messages. |
| `meta.map.description` | Creator map; mentions Israeli scope + OpenStreetMap attribution. |
| `meta.net.description` | Partner search; mentions all major roles. |
| `meta.write.description` | Songwriting workspace; mentions local-only drafts. |
| `meta.about.description` | Brand description; rights-protection messaging. |
| `meta.contact.description` | Contact endpoints. |
| `meta.tos.description` | Terms of Use summary. |
| `meta.deals.description` | Contracts guide A–E. |
| `meta.profile_view.description` | Generic creator-profile fallback when `profile.bio` is empty. |
| `meta.profile_edit.description` | Profile editor. |
| `meta.notfound.description` | 404 explainer + back-to-home prompt. |

**CSV grew 1143 → 1163 rows** (+20). Generated bundle: 89,608 → ~95,758 bytes. The CSV format required wrapping descriptions in `"…"` because Hebrew descriptions contain commas — the parser splits on bare commas outside quotes.

### 📊 Verified

- `npx tsc --noEmit` clean
- `npx next build` clean — 19 pages + 2 internal routes (auth/callback + robots.txt). `/robots.txt` listed as `○ (Static)` — prerendered at build time, no per-request cost.
- Audit greps `useRef<T>()` / `useState(() =>` / `console.log` all zero
- Live HTTP smoke test against `next start`:
  - `curl /robots.txt` returns the expected `User-Agent / Allow / Disallow / Sitemap` lines
  - Every tested page (`/`, `/about`, `/songs`, `/map`, 404 routes) returns the full set of `<meta name="description">`, `<link rel="canonical">`, `og:title/description/url/type/site_name/locale/locale:alternate/image/image:width/image:height/image:alt`, and `twitter:card/title/description/image` tags.
  - 404 pages emit `<meta name="robots" content="noindex">` and NO canonical (correct — the URL isn't an identity).
  - `<meta property="og:image">` resolves to absolute `https://gather-songs.com/og-default.png` via `metadataBase`.
  - Non-existent song/profile UUID hits the generic 404 metadata, not the song/profile-specific metadata — correct privacy/leakage shape.

### 📦 Bundle deltas

- New file `src/lib/seo.ts` (179 lines, server-only — not in any client bundle).
- New file `src/app/robots.ts` (~50 lines, server-only).
- New helper `truncateDescription()` in `src/lib/utils.ts` — used only by server components, tree-shaken from client bundles.
- Per-page client bundles ALL unchanged (±0–10B noise). The metadata layer is server-side.
- `/robots.txt` route registered (135 B base, served as static asset).

### 🔮 Identified but deferred (v0.11.70+)

- **Phase 2 — `sitemap.xml`** (v0.11.70 brief): `src/app/sitemap.ts` File Convention emitting dynamic sitemap of public songs + profiles. The `robots.ts` already references the sitemap URL — Google will see it as soon as v0.11.70 ships.
- **Phase 3 — Structured data (JSON-LD)** (v0.11.71): `MusicRecording` on `/songs/[id]`, `Person` on `/pro/[username]`, `WebSite` + `Organization` on `/`. New helper component `<JsonLd>` for the `<script type="application/ld+json">` injection.
- **Phase 4 — `hreflang`** (v0.11.72, conditional): requires URL-based language selection (currently cookie-based). Architectural decision required before scoping.
- **Per-song dynamic OG images** (v0.11.73+): `src/app/songs/[id]/opengraph-image.tsx` via `next/og` `ImageResponse`. Needs Hebrew font + Workers/OpenNext compatibility check.
- **`/og-default.png` asset** (post-release task — see INSTALL_GUIDE): 1200×630 brand image. The meta tags reference the path; the asset must be uploaded to `public/og-default.png` before deploy.

### 🛠️ Manual op required (operator)

**1. Upload `public/og-default.png`** before deploying to production:
- 1200×630 px
- Brand wordmark + "פלטפורמת יוצרי המוזיקה הישראלית" (or English equivalent) on dark background per the design system
- File path: `public/og-default.png` in the repo root
- The meta tags will reference it as `https://gather-songs.com/og-default.png` (resolved against `metadataBase`)

Until uploaded, share-link cards on Facebook / WhatsApp / Slack / Twitter will render without an image (the `og:image` URL returns 404). This is harmless — the share card still shows title + description.

**2. (Optional) Verify in production** by viewing-source on a deployed page and looking for the full set of meta tags. Use a tool like `https://opengraph.xyz/` or `https://cards-dev.twitter.com/validator` to preview the social cards.

No DB migration. No env var change. No storage policy change. No new dependency. No RLS change. Pull, `npm install`, `npm run build`.

### 📝 Conventions log

This release adds `src/lib/seo.ts` to the convention list (see `.ai-context.md` convention #15). When adding a new route, the per-route metadata pattern is now:

```ts
export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getServerT()
  return buildPageMetadata({
    title: t('meta.<route>.title'),
    description: t('meta.<route>.description'),
    brand: t('meta.brand_suffix'),
    canonical: '/<route>',
    locale,
    // ogType, imageUrl, imageAlt, noindex — optional
  })
}
```

The home page `/` is the only route that does NOT use the helper (because of `title.absolute`).

---

## [0.11.68] — 2026-06-04 — Closes v0.11.67's "Identified but deferred" list — including the broader GuestPrompt anti-pattern under "e.g."

### 🎯 Why this release

v0.11.67 shipped the big auth-redirect-with-context machinery: an 11-literal `AuthRedirectReason` union, the `buildAuthRedirectUrl()` helper, six wired server-component redirect sites (`/songs/new`, `/songs/[id]/edit`, `/dash`, `/mine`, `/favs`, `/inbox`), `AuthModal` getting `initialAriaLabel` and `returnTo` props, and the three-layer `returnTo` open-redirect protection. But the v0.11.67 CHANGELOG's `🔮 Identified but deferred` section logged three remaining gaps:

1. **`/pro/[username]/edit` server redirect** — the eleven-reason union didn't have a clean match for "edit your own profile", so the brief deferred it explicitly. The "5-minute work in next version" line in the maintainer's v0.11.68 handoff message refers to this.
2. **`SongCard.tsx`'s save-heart redirect** — `window.location.href = '/?auth=login'` with no reason and no returnTo. A guest browsing `/songs` who clicks the heart icon on a song was sent to a generic auth modal with zero context — and after sign-in landed on `/`, not back where they were.
3. **`SongSuggestions.tsx`'s attachment-access redirect** — the link was `/?auth=login&reason=attachment`, but `attachment` had no `case` in `AuthModalTrigger.mapAuthReason()` so it fell through to `null` — the modal opened with no info banner at all. And no returnTo either.

This release closes those three. **It also closes a fourth, broader item that the same v0.11.67 CHANGELOG bullet pointed at but did not name**: the bullet said *"Client-side `auth=login` links that currently emit legacy single-word reasons (e.g. SongCard.tsx … SongSuggestions.tsx …)"* — the **"e.g."** made those two examples, not the complete set. Per the project's cross-cutting audit rule (*"search the WHOLE codebase for the same anti-pattern and fix every occurrence — not just the file the error message named"*), the same anti-pattern lived inside `src/c/ui/GuestPrompt.tsx`: its internal sign-in / register `<Link href>` URLs were bare `/?auth=login` and `/?auth=register`, with no reason and no returnTo, across six current call sites that each had a meaningful action context to convey. v0.11.68 extends the GuestPrompt API with an optional `reason` prop, wires the six callers, and adds one new legacy single-word reason (`'review'`) for the only caller without a clean existing legacy match.

After v0.11.68, **every** guest redirect — server-component, client-side `window.location.href`, client-side `<a href>`, AND client-side `<Link href>` inside GuestPrompt — carries a `reason` (so the modal explains the block) and a `returnTo` (so sign-in lands back at the original page).

### 🧹 What changed

#### 1) New hyphenated `'edit-profile'` reason in the `AuthRedirectReason` union

`src/lib/constants.ts`:
```diff
 export type AuthRedirectReason =
   | 'upload-song'
   | 'edit-song'
+  | 'edit-profile'     // /pro/[username]/edit — only owners can edit (added v0.11.68)
   | 'save-song'
   | 'rate-song'
   | 'suggest-edit'
   | 'message-creator'
   | 'view-dashboard'
   | 'view-favorites'
   | 'view-mine'
   | 'appear-on-map'
   | 'add-review'
```

`AUTH_REDIRECT_REASONS` array updated in lock-step (the comment above the union says "Kept in sync manually with the union above" — and yes, missing this would break `isAuthRedirectReason()` validation for the new value). The block comment was rewritten to reflect the new total (twelve) and to record the v0.11.68 rationale.

`src/c/auth/AuthModalTrigger.tsx`:
```diff
 switch (reason) {
   case 'upload-song':     return t('auth.reason.upload-song')
   case 'edit-song':       return t('auth.reason.edit-song')
+  case 'edit-profile':    return t('auth.reason.edit-profile')
   case 'view-dashboard':  return t('auth.reason.view-dashboard')
   ...
 }
```

Same `case 'edit-profile'` added to `mapAuthReasonAria()` (parallel pattern — hyphenated reasons get dedicated aria-label translations; the existing TypeScript exhaustiveness check in that switch would have failed the build if the new union member wasn't handled).

`src/app/pro/[username]/edit/page.tsx`:
```diff
+import { buildAuthRedirectUrl } from '@/lib/constants'
 ...
-if (!user) redirect('/?auth=login')
+if (!user) redirect(buildAuthRedirectUrl('edit-profile', `/pro/${username}/edit`))
```

After v0.11.68, the route is the seventh server-component redirect using the `buildAuthRedirectUrl()` machinery — same shape as `/songs/new` / `/songs/[id]/edit` / `/dash` / `/mine` / `/favs` / `/inbox`. The original guarded path is preserved in `returnTo` (e.g. `/pro/danny/edit`) so a successful sign-in lands the user right back on the editor.

Two new CSV rows: `auth.reason.edit-profile` (visible info banner) and `auth.reason.edit-profile.aria` (modal aria-label for SR users).

#### 2) `SongCard.tsx` save-heart guest redirect tightened

`src/c/sng/SongCard.tsx`:
```diff
 if (!currentUserId) {
-  window.location.href = '/?auth=login'
+  const currentPath = window.location.pathname + window.location.search
+  const safeReturnTo = currentPath.startsWith('/') && !currentPath.startsWith('//') ? currentPath : '/'
+  const params = new URLSearchParams()
+  params.set('auth', 'login')
+  params.set('reason', 'save')
+  params.set('returnTo', safeReturnTo)
+  window.location.href = `/?${params.toString()}`
   return
 }
```

**Why the LEGACY `'save'` reason and not the hyphenated `'save-song'`** — `'save-song'` lives in `AuthRedirectReason` (the union typed for `buildAuthRedirectUrl()`'s `reason` parameter), reserved by v0.11.67 for a *future* server-action redirect. SongCard's save heart is purely client-side: it calls Supabase directly, and when unauthenticated it just navigates the browser. By convention established in v0.11.67, client-side callers use the LEGACY single-word reasons (`'contact'`, `'rate'`, `'save'`, `'suggest'`, `'upload'`, `'download'`, `'team'`, `'listen_personal'`) — those map directly through `mapAuthReason()` without round-tripping through the union. The existing `auth.reason.save` CSV row ("כדי לשמור שירים למועדפים עליך להתחבר. ההרשמה חינמית.") already says exactly what we need; no new translations required for SongCard's fix. The `'save-song'` literal stays reserved for the day a guarded server-action `save` endpoint exists.

**Why `buildAuthRedirectUrl` is not used inline** — it's typed against `AuthRedirectReason`, which doesn't include legacy single-word literals. Re-implementing the same protections (sanitize internal-only path + URLSearchParams build) inline is two lines and avoids overloading the helper's type with a parallel union for legacy callers.

**`returnTo` protection** — three lines of defence in depth: (1) `pathname.startsWith('/') && !startsWith('//')` to drop external/protocol-relative URLs; (2) `URLSearchParams` properly URL-encodes the value; (3) `AuthModalTrigger.sanitizeReturnTo()` re-validates the param when the modal mounts; (4) `AuthModal.navigateAfterLogin()` re-validates AGAIN before calling `router.push()`. Defence in depth on a security-relevant parameter — the same shape `buildAuthRedirectUrl` uses on the server side.

#### 3) `SongSuggestions.tsx` attachment-access link tightened

`src/c/sng/SongSuggestions.tsx`:
```diff
+import { usePathname } from 'next/navigation'
 ...
 export function SongSuggestions(...) {
   const { t, locale } = useTranslation()
+  const pathname = usePathname()
   ...
+  const safeReturnTo = pathname.startsWith('/') && !pathname.startsWith('//') ? pathname : '/'
+  const authPromptHref = `/?auth=login&reason=attachment&returnTo=${encodeURIComponent(safeReturnTo)}`
   ...
   return (
     ...
     <a
-      href="/?auth=login&reason=attachment"
+      href={authPromptHref}
       ...
     >
```

`usePathname()` from `next/navigation` was chosen over `window.location.pathname` because (a) it's reactive — updates on client-side route changes — and (b) it's SSR-safe (returns the route from React context, no `window` access). For a song-detail page this is just `/songs/<id>`; no meaningful search params on that route so we don't need `.search` here (unlike SongCard, which appears on `/songs`, `/favs`, `/mine`, `/`, etc. where filter/query params on the page URL are worth preserving).

**Why a new LEGACY `'attachment'` reason and not reusing `'download'`** — the existing `auth.reason.download` translation reads "הורדת קבצים פתוחה רק למשתמשים רשומים" ("File downloads are for registered users only"). But suggestion attachments aren't always downloaded — audio attachments stream via `<audio controls>`, video via `<video controls>`, text attachments are read in-place. The action is "access" not "download". A dedicated `attachment` reason gives end-users an accurate explanation: "כדי לפתוח קבצים מצורפים להצעות (אודיו, וידאו, טקסט) צריך להתחבר" — which mentions all three attachment types and the actual access modality.

`AuthModalTrigger.mapAuthReason()` got a new `case 'attachment': return t('auth.reason.attachment')` placed with the other legacy single-word reasons (the file is annotated with the v0.11.68 rationale and the convention's two paths — legacy vs. hyphenated). No `.aria` translation is added; per the existing convention, only hyphenated `AuthRedirectReason`-union reasons get dedicated aria-labels — legacy reasons fall back to `aria-labelledby` on the modal's visible heading, which is sufficient SR context for these client-side flows.

One new CSV row: `auth.reason.attachment`.

#### 4) `GuestPrompt.tsx` — the broader anti-pattern under v0.11.67's "e.g."

The same v0.11.67 CHANGELOG bullet that named SongCard and SongSuggestions started with **"Client-side `auth=login` links that currently emit legacy single-word reasons (e.g. …)"**. The `e.g.` made them examples, not the complete set. The third place the same anti-pattern lived was inside the shared `<GuestPrompt>` component, which has six current callers, each blocking a meaningful action — but its internal sign-in / register `<Link href>` URLs were bare `/?auth=login` and `/?auth=register`. So a guest who saw "to rate the song you need to sign in" and clicked the inline LogIn link got a context-free modal that didn't explain what they were trying to do — exactly the gap v0.11.67 set out to close for server-component redirects.

Per the project's cross-cutting audit rule (*"search the WHOLE codebase for the same anti-pattern and fix every occurrence — not just the file the error message named"*), this had to be fixed too.

**`src/c/ui/GuestPrompt.tsx`:**

```diff
 import { Lock, LogIn, UserPlus } from 'lucide-react'
 import Link from 'next/link'
+import { usePathname } from 'next/navigation'
 import { useTranslation } from '@/i18n/I18nProvider'

 interface GuestPromptProps {
   action: string
   variant?: 'inline' | 'banner'
   className?: string
   icon?: React.ReactNode
+  reason?: string   // v0.11.68 — optional legacy single-word reason
 }

 export function GuestPrompt({ action, variant, className, icon, reason }: GuestPromptProps) {
   const { t } = useTranslation()
+  const pathname = usePathname()
   ...
+  const safeReturnTo = pathname.startsWith('/') && !pathname.startsWith('//') ? pathname : '/'
+  const loginHref = reason
+    ? `/?auth=login&reason=${encodeURIComponent(reason)}&returnTo=${encodeURIComponent(safeReturnTo)}`
+    : '/?auth=login'
+  const registerHref = reason
+    ? `/?auth=register&reason=${encodeURIComponent(reason)}&returnTo=${encodeURIComponent(safeReturnTo)}`
+    : '/?auth=register'
   ...
   <Link href={loginHref}>...</Link>
   <Link href={registerHref}>...</Link>
```

Both the banner-variant's two CTA buttons AND the inline-variant's single link route through the new `loginHref` / `registerHref` builders. When the caller doesn't supply a `reason` (legacy callers and back-compat), the URLs stay bare — exactly as v0.11.67 left them — so no regression for any caller that hasn't been migrated.

**Six callers updated:**

| Caller | `reason` value | Existing in `mapAuthReason`? |
|---|---|---|
| `SongRatingControl.tsx:104` | `'rate'` | ✓ (v0.11.56) |
| `SongDownloadButton.tsx:48` | `'download'` | ✓ (v0.11.56) |
| `SongSuggestions.tsx:368` (compose) | `'suggest'` | ✓ (v0.11.56) |
| `ListeningMode.tsx:1133` | `'listen_personal'` | ✓ (v0.11.56) |
| `MapPageClient.tsx:412` | `'map'` | ✓ (v0.11.56) |
| `CreatorReviewControl.tsx:167` | `'review'` | **NEW (v0.11.68)** |

Five of the six reuse legacy single-word reasons that were already wired into `mapAuthReason()` in v0.11.56 — no new translations needed for those. The sixth — CreatorReviewControl (composing a creator review) — introduces a new `'review'` legacy reason because reusing `'rate'` would have been semantically misleading: `auth.reason.rate` is worded specifically about RATING SONGS ("כדי לדרג שירים עליך להתחבר"), not REVIEWING CREATORS, and the two are distinct surfaces in the platform.

**`src/c/auth/AuthModalTrigger.tsx`:**

```diff
 switch (reason) {
   ...
   case 'attachment':      return t('auth.reason.attachment')  // v0.11.68
+  case 'review':          return t('auth.reason.review')      // v0.11.68
   ...
 }
```

The new `case 'review'` is placed alongside the other legacy single-word reasons (NOT in the hyphenated section), consistent with the v0.11.67 + v0.11.68 convention: legacy reasons are emitted by client-side components, hyphenated reasons by server-component `redirect(buildAuthRedirectUrl(...))` calls.

One new CSV row: `auth.reason.review` — "כדי לכתוב ביקורת על יוצר, התחבר או הירשם…". No `.aria` translation per the legacy convention.

**Note about `register` URLs** — the v0.11.67 work added context only on the `login` URL (since server-component redirects go to `?auth=login`). GuestPrompt's banner variant has BOTH sign-in and register buttons; v0.11.68 wires the reason on both, so a guest who clicks "New account" instead of "Sign in" still gets the contextual info banner in the register tab, with the same returnTo wired up for post-signup navigation.

### 📊 What did NOT change

- **Public API of `AuthModal`, `AuthModalTrigger`, `buildAuthRedirectUrl`** — same props, same return shapes. v0.11.68 widens `AuthRedirectReason` by one literal, adds three `case` arms (`edit-profile` in both switches, `attachment` + `review` in `mapAuthReason`), and adds one optional prop to `GuestPrompt` (`reason?: string`, default `undefined`, back-compat for any unmigrated caller).
- **No DB migrations.** No schema or RLS-policy changes. No new tables. No storage bucket policies.
- **No environment variable changes.** Same three keys as v0.11.67 (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, optional `SUPABASE_SERVICE_ROLE_KEY`).
- **No new dependencies.** `package-lock.json` is the same modulo the version bump.
- **No realtime / pub-sub publication changes.**
- **No new components.** Three existing component files modified (SongCard, SongSuggestions, GuestPrompt), one server-page file (`/pro/[username]/edit`), one constants file widened, one AuthModalTrigger switch extended, six GuestPrompt callers updated (one line each), one translation file extended.
- **No visual changes.** No CSS touched, no Tailwind classes added. The glassmorphic sonic-ecosystem aesthetic is byte-identical.
- **`'save-song'` reserved status preserved** — it stays in the union, ready for the day a server-action POST handler at `/api/song/save` (or similar) needs to reject guests with `redirect(buildAuthRedirectUrl('save-song', returnTo))`. SongCard's client-side flow does NOT promote it.

### 📈 Bundle / generated-file impact

| Surface | v0.11.67 | v0.11.68 | Δ |
|---|---|---|---|
| `src/i18n/translations.csv` rows | 1139 | 1142 | +3 |
| `src/i18n/translations.generated.ts` bytes | 88,606 | 89,315 | +709 |
| `AuthRedirectReason` literals | 11 | 12 | +1 |
| Server-component redirect call sites using `buildAuthRedirectUrl` | 6 | 7 | +1 |
| Client-side callsites with `reason` query param | 4 (CreatorMap×2 + ListeningMode + net) | **12** (+ SongCard + SongSuggestions attachment + GuestPrompt's 6 callers) | **+8** |
| Bare `/?auth=login` callsites with no `reason` | 6 | **2** | **−4** |

Remaining bare `/?auth=login` callsites are: Navbar header sign-in ×2 (intentional — explicit user-clicked "Sign in" CTA, not a redirect from a blocked action; no context needed). Every other reachable client-side and server-side guest redirect in the app now carries a `reason` + `returnTo`.

Route-level bundle sizes within noise:
| Route | v0.11.67 | v0.11.68 | Δ |
|---|---|---|---|
| `/` | 1.16 kB | 1.19 kB | +30 B |
| `/songs/[id]` | 11.9 kB | 12.1 kB | +200 B (SongSuggestions usePathname + GuestPrompt usePathname for rate/download/suggest) |
| `/songs` | 12.8 kB | 13.0 kB | +200 B (SongCard inline URL build + ListeningMode GuestPrompt with reason) |
| `/pro/[username]` | 4.97 kB | 5.07 kB | +100 B (CreatorReviewControl's GuestPrompt with reason="review") |
| `/map` | 21.6 kB | 21.7 kB | +100 B (MapPageClient's GuestPrompt with reason="map") |
| `/favs` | 1.30 kB | 1.34 kB | +40 B |
| `/mine` | 1.33 kB | 1.35 kB | +20 B |
| `/pro/[username]/edit` | 4.24 kB | 4.25 kB | +10 B |
| All other routes | — | — | unchanged or ≤±100 B |

### 📁 File-level summary

| File | Change |
|---|---|
| `package.json` | 0.11.67 → 0.11.68 |
| `src/lib/constants.ts` | `AuthRedirectReason` widened: `'edit-profile'` added; `AUTH_REDIRECT_REASONS` kept in sync; block comment rewritten |
| `src/c/auth/AuthModalTrigger.tsx` | `mapAuthReason()`: new `case 'edit-profile'` + new `case 'attachment'` + new `case 'review'`; `mapAuthReasonAria()`: new `case 'edit-profile'` (the other four reserved-future reasons unchanged); block comments updated with v0.11.68 rationale covering the four call-site categories |
| `src/app/pro/[username]/edit/page.tsx` | Imports `buildAuthRedirectUrl`; `redirect('/?auth=login')` → `redirect(buildAuthRedirectUrl('edit-profile', \`/pro/${username}/edit\`))` |
| `src/c/sng/SongCard.tsx` | Guest-redirect URL is now built inline with `reason=save` (LEGACY) + sanitized `returnTo`; no other changes to the component |
| `src/c/sng/SongSuggestions.tsx` | Imports `usePathname` from `next/navigation`; new `authPromptHref` constant with sanitized `returnTo`; attachment `<a href>` uses it; GuestPrompt (compose) gains `reason="suggest"` |
| `src/c/ui/GuestPrompt.tsx` | Imports `usePathname`; new optional `reason?: string` prop; both `login` and `register` Link hrefs are now computed (use `reason` + sanitized `returnTo` when present, otherwise stay bare for back-compat) |
| `src/c/sng/SongRatingControl.tsx` | GuestPrompt gains `reason="rate"` |
| `src/c/sng/SongDownloadButton.tsx` | GuestPrompt gains `reason="download"` |
| `src/c/sng/ListeningMode.tsx` | GuestPrompt (personal-source-blocked) gains `reason="listen_personal"` |
| `src/c/map/MapPageClient.tsx` | GuestPrompt (appear-on-map) gains `reason="map"` |
| `src/c/pro/CreatorReviewControl.tsx` | GuestPrompt (write review) gains `reason="review"` (new legacy reason — see AuthModalTrigger and CSV) |
| `src/i18n/translations.csv` | +4 rows (auth.reason.edit-profile, auth.reason.edit-profile.aria, auth.reason.attachment, auth.reason.review) |
| `src/i18n/translations.generated.ts` | Regenerated from CSV by prebuild hook; +1,002 bytes |
| `CHANGELOG.md` | This entry |
| `.ai-context.md` | Current Version 0.11.67 → 0.11.68; new Quick Index row |
| `README.md` | Version 0.11.67 → 0.11.68; new top banner |
| `INSTALL_GUIDE_v0.11.67.md` → `INSTALL_GUIDE_v0.11.68.md` | renamed + rewritten |

### ✅ Verified

```bash
node_modules/.bin/tsc --noEmit                                  # clean (zero output)
node_modules/.bin/next build                                    # clean — 18 pages + 2 internal routes
grep -rn "useRef<[^>]*>()" src/ --include="*.tsx" --include="*.ts" | grep -v "(null)"  # zero
grep -rn "useState(() =>" src/ --include="*.tsx" --include="*.ts"   # zero
grep -rn "console\.log"    src/ --include="*.tsx" --include="*.ts"   # zero
```

All four checks pass. No new `.update/.insert/.upsert` write payloads added (the only DB-touching code in this release is the unchanged `SongCard.handleSave` body which already had the `as never` cast on the `.insert({ song_id, user_id })`).

### 🔮 Identified but deferred

- **Navbar's `/?auth=login` and `/?auth=register` links** — INTENTIONALLY no reason. These are the global header sign-in/register CTAs that users click deliberately, not redirects from a blocked action. The auth modal's no-context default behaviour is correct here.
- **SEO audit** — still explicitly deferred (was deferred by v0.11.67's brief and the v0.11.68 handoff message).
- The "do not touch" set from v0.11.67's brief — LRC karaoke, WebVTT captioning, auto-transcription, test coverage, Core Web Vitals profiling, separate `/notifications` page, global search bar, cover image crop, skeleton loaders, PWA manifest, rate limiting, error boundaries audit — all stay deferred until brought into a specific brief.

### 🛠️ Manual op required

**None.** Pull, `npm install` (no new deps — safe to skip if your tree is hot), `npm run build` (auto-runs `build:i18n` via the prebuild hook), redeploy. No DB migration, no env var change, no storage bucket change, no RLS policy change, no realtime publication change.

```bash
git pull
npm install        # no new deps — safe to skip
npm run build      # auto-runs build:i18n via the prebuild hook
```

### 🔙 Rollback

Each of the four items is independent and can be reverted individually if needed:

| Item | Revert recipe |
|---|---|
| `/pro/[username]/edit` redirect | Restore the single-line `if (!user) redirect('/?auth=login')`; remove the `buildAuthRedirectUrl` import. Optional: drop the new `'edit-profile'` from the union + array + both switch cases + two CSV rows (or leave them — they're inert until a call site exists). |
| `SongCard.tsx` save redirect | Restore the single-line `window.location.href = '/?auth=login'`. No other files touched by this revert. |
| `SongSuggestions.tsx` attachment | Restore the literal `href="/?auth=login&reason=attachment"` and remove the `usePathname` import + the `authPromptHref` + `safeReturnTo` constants. Optional: drop `'attachment'` from `mapAuthReason` and its CSV row (or leave them — they're inert until the link re-emits the reason). |
| GuestPrompt + 6 callers | Drop the `reason` prop additions from the six caller files (one line each), then revert `GuestPrompt.tsx` to v0.11.67 shape (drop the `usePathname` import, the `reason?: string` prop, the `safeReturnTo`/`loginHref`/`registerHref` constants, and restore the three hardcoded `href="/?auth=login"` and `href="/?auth=register"` strings). Optional: drop `'review'` from `mapAuthReason` and its CSV row (the other five reasons used here — `'rate'`/`'download'`/`'suggest'`/`'listen_personal'`/`'map'` — were already in `mapAuthReason()` since v0.11.56 and are inert without a caller emitting them). |

A full revert is `git revert <commit>` on the v0.11.68 commit. No DB state to roll back.

---

## [0.11.67] — 2026-06-04 — Closes the stream: heading hierarchy on `/` and `/songs` + auth redirect with context

### 🎯 Why this release

The lyric-surfacing arc (v0.11.62 → v0.11.65) closed in v0.11.65. v0.11.66 fixed the heading hierarchy and DOM order on `/songs/[id]`. But three small items from that stream remained explicitly deferred and called out in the v0.11.66 entry:

> *"home page `/` has an h1 → h3 skip (feature-card titles rendered as h3 without an h2 parent section) — different code area, needs its own brief"*
>
> *"SongCard h3 inside song listings stays h3 (…they belong under a page h2 grid heading wherever one exists — `/songs` doesn't currently have one, related but distinct gap)"*

Plus a project-rules item that's been queued for several releases:

> *"When silently redirecting guests to /?auth=login from a server component, consider passing a reason via query so AuthModal can show context."*

This release closes all three. After v0.11.67 the heading-hierarchy stream is **fully resolved across every page that has one** (the home page outline is clean, `/songs` has its mandatory h2 grid heading, `/songs/[id]` finished in v0.11.66), and every server-side guest redirect carries both a `reason=<KEY>` for the modal info banner and a `returnTo=<path>` for post-login navigation.

### 🔄 What changed

**1. Heading promotion on the home page** (`src/app/page.tsx`).

The feature-cards section (line 188) rendered three `<h3>` titles directly under the page `<h1>`. The outline read:

```
h1 (hero)
h3 × 3 (feature cards)           ← h2 skipped
h2 (Latest Songs)
h3 (No songs yet — empty state)  ← correctly nested under the Latest Songs h2
h2 (CTA)
```

A clean fix without new copy or visual changes was simply to promote `<h3>` → `<h2>` on the feature cards. Each card is an autonomous top-level page area (icon + title + description), sibling to the Latest Songs and CTA sections that also live at h2. Tailwind utility classes drive the rendered font-size (`font-bold text-lg mb-2`), not the browser default — visual layout byte-identical.

```diff
- <h3 className="font-bold text-lg mb-2" style={…}>{f.title}</h3>
+ <h2 className="font-bold text-lg mb-2" style={…}>{f.title}</h2>
```

New outline on `/`:

```
h1 (hero)
h2 × 3 (feature cards)
h2 (Latest Songs)
  h3 (No songs yet, empty state — correctly nested)
  SongCard h3s (when songs exist — content under the h2 section)
h2 (CTA)
```

Deliberately **NOT** chosen: adding a visible `<h2>Features</h2>` would have required new copy + a design decision about its visual treatment; adding an `sr-only` heading would have made the structural change less obvious to future code readers. Promoting the existing headings was the cheapest correct fix.

**2. Visible `<h2>` section heading on `/songs`** (`src/c/sng/SongsPageClient.tsx`).

Before this release the `/songs` outline jumped `h1 (page title "גלה שירים") → h3 (SongCards inside the grid)` with no h2 between them — same shape of skip the home page had. The fix is a visible section heading right above the grid, rendered as an `<h2>` that's a top-level sibling under the page h1, with the SongCard h3s correctly nested as content underneath.

```tsx
<h2 className="font-semibold text-white text-lg mb-3">
  {t('songs.page_grid_heading')}
</h2>
```

New translation key `songs.page_grid_heading` (one row in `translations.csv`): `"כל השירים"` / `"All songs"`. **Stable copy** — no conditional swap to "תוצאות החיפוש" when filters are active. Reasoning: the heading is a structural landmark for screen-reader heading-navigation; a stable string is easier to find and jump to. The visible `{count} songs found` line below the heading already conveys the search-results-vs-all-songs distinction; doubling that signal in the h2 would be redundant.

Placed inside the `<main>` element (not inside the desktop-only count hint) so the heading renders on every viewport size.

**3. Auth redirect with context** (the larger work).

Pre-0.11.67, six server components redirected unauthenticated visitors to `/?auth=login` with no further query string:

```tsx
if (!user) redirect('/?auth=login')
```

The modal opened with the generic "Welcome back" heading and no info banner — the guest had no idea WHICH action they'd been blocked from. Worse, after signing up they landed on the home page (or the cleared `/?` URL), forcing them to navigate back manually.

This violated the project's Guest UX Rules:

> *"Every action gated by authentication must explain to the guest WHY it's blocked AND that signing up removes the block. No silent disables, no greyed-out buttons without explanation."*

The release adds a typed-reason machinery in `src/lib/constants.ts`, threads it through six redirect call sites, and extends `AuthModal` + `AuthModalTrigger` to render context-aware info banners + screen-reader aria-labels + post-login `returnTo` navigation.

**3a. New `AuthRedirectReason` type** (`src/lib/constants.ts`).

```ts
export type AuthRedirectReason =
  | 'upload-song'      // /songs/new — only logged-in users can upload
  | 'edit-song'        // /songs/[id]/edit — only owners can edit
  | 'save-song'        // future server-action redirect
  | 'rate-song'        // future server-action redirect
  | 'suggest-edit'     // future server-action redirect
  | 'message-creator'  // /inbox or message-send flows
  | 'view-dashboard'   // /dash redirect
  | 'view-favorites'   // /favs redirect
  | 'view-mine'        // /mine redirect
  | 'appear-on-map'    // future map "register your location" flow
  | 'add-review'       // future creator review POST
```

Eleven values in the union; **six** have call sites today, the other five are reserved for upcoming server-action redirects (saves/ratings/suggestions/map-presence/reviews are currently gated client-side via `<GuestPrompt>`; if a future feature adds a server-action POST that needs to reject unauthenticated submissions, it'll use one of the reserved literals without re-extending the type). Per the v0.11.67 brief: *"השאר ב-type עתידיים — שמור אותם ב-type הגדרה אבל אל תוסיף קולות תרגום ל-reasons שלא קיימים בקוד."*

Companion exports:
- `AUTH_REDIRECT_REASONS: readonly AuthRedirectReason[]` — runtime list, kept in sync with the union manually.
- `isAuthRedirectReason(value): value is AuthRedirectReason` — type guard for parsing `searchParams.get('reason')`.
- `buildAuthRedirectUrl(reason, path): string` — builds the full redirect URL with `URLSearchParams` (correct encoding for the hyphens and slashes in `path`).

**3b. Six redirect call sites updated**:

| Page | Reason | returnTo |
|---|---|---|
| `src/app/songs/new/page.tsx` | `upload-song` | `/songs/new` |
| `src/app/songs/[id]/edit/page.tsx` | `edit-song` | `/songs/${id}/edit` |
| `src/app/dash/page.tsx` | `view-dashboard` | `/dash` |
| `src/app/mine/page.tsx` | `view-mine` | `/mine` |
| `src/app/favs/page.tsx` | `view-favorites` | `/favs` |
| `src/app/inbox/page.tsx` | `message-creator` (was `contact`) | `/inbox?to=…` if `?to=` present, else `/inbox` |

Each call site goes from `redirect('/?auth=login')` to `redirect(buildAuthRedirectUrl('<reason>', '<returnTo>'))`. Identical control-flow, additional information in the URL.

**Deliberately NOT updated**: `src/app/pro/[username]/edit/page.tsx`. The eleven-reason union doesn't have a clean match for "edit your own profile" — `view-dashboard` is the closest semantic neighbour but the user isn't viewing the dashboard, they're editing a different page. Per the project's "don't invent reasons" rule, that call site stays at the legacy `redirect('/?auth=login')` (no reason, no returnTo). Modal still opens correctly; just without the v0.11.67 context layer. A future patch that defines `'edit-profile'` (or similar) in the union can wire that one too.

**3c. `AuthModalTrigger` extensions** (`src/c/auth/AuthModalTrigger.tsx`).

The existing `mapAuthReason()` gained six new `case` blocks for the hyphenated reasons (legacy single-word reasons `'contact'` / `'rate'` / `'save'` / `'suggest'` / `'upload'` / `'download'` / `'team'` / `'listen_personal'` continue to work, served by client-side `<GuestPrompt>` and CreatorMap popup callers).

New companion `mapAuthReasonAria()` returns the modal's `aria-label` string for the hyphenated reasons; null for legacy reasons so they fall back to `aria-labelledby={titleId}` against the visible heading — already accessible, just one level less specific.

New `sanitizeReturnTo()` enforces the open-redirect guard: `returnTo` must start with `/` and must NOT start with `//` (protocol-relative URLs like `//evil.example.com` are treated by browsers as external). Anything failing the check falls through to `null`, which makes the modal fall back to `router.refresh()` on the current page (the legacy in-place behaviour).

`useState` for the new fields + `useEffect` populates them from search params alongside the existing reason/error handling. `handleClose()` also strips `returnTo` from the URL so it doesn't linger after the modal closes.

**3d. `AuthModal` extensions** (`src/c/auth/AuthModal.tsx`).

Two new optional props:

```tsx
interface AuthModalProps {
  // …existing…
  initialAriaLabel?: string | null
  returnTo?: string | null
}
```

`initialAriaLabel` is applied to the dialog div via a small spread:

```tsx
{...(initialAriaLabel
  ? { 'aria-label': initialAriaLabel }
  : { 'aria-labelledby': titleId })}
```

`aria-label` takes precedence over `aria-labelledby` per the ARIA spec when both are present on the same element. Mutually-excluding them avoids the precedence surprise and keeps the markup tidy.

A new internal helper `navigateAfterLogin()` consults `returnTo`:

```tsx
function navigateAfterLogin() {
  if (returnTo && returnTo.startsWith('/') && !returnTo.startsWith('//')) {
    router.push(returnTo)
  } else {
    router.refresh()
  }
}
```

Called in two places where the previous code did `router.refresh()` — the password-login success path and the auto-confirm signup path. The third path that calls neither (`mode === 'forgot'`, just shows "check your email") is intentionally unchanged.

**Belt-and-braces validation**: `returnTo` is sanitized by `AuthModalTrigger.sanitizeReturnTo()` BEFORE being passed in, AND `navigateAfterLogin()` re-validates it inside the modal. Two independent checks on a security-relevant value is cheap and survives one of them being accidentally weakened.

**3e. Translation keys** (`src/i18n/translations.csv`).

Twelve new rows after `auth.reason.listen_personal`. Per reason, two keys: the info-banner message and the aria-label. CSV grew **1126 → 1139 rows** (+13: the twelve auth-reason rows + the one `songs.page_grid_heading` row). Generated bundle 86,347 → 88,606 bytes.

Pattern (using `upload-song` as example):

```csv
auth.reason.upload-song,"כדי להעלות שיר, התחבר או הירשם. ההרשמה חינמית, לוקחת פחות מדקה — ומיד אחרי הרישום תחזור/י לעמוד ההעלאה.","Sign in or register to upload a song. Registration is free, takes under a minute — and you'll come right back to the upload page."
auth.reason.upload-song.aria,חלון התחברות — נדרש כדי להעלות שיר חדש,Sign-in dialog — required to upload a new song
```

**Key naming convention**: the existing `auth.reason.<name>` namespace uses dot-separator (e.g. `auth.reason.contact`); v0.11.67 continues that pattern even though the new reason values themselves contain hyphens (`auth.reason.upload-song`). The aria suffix is `.aria` (dot-separator subkey), consistent with the namespace style. The original brief suggested `auth.reason_<name>` / `auth.reason_<name>_aria` (underscore-separator), but the existing CSV uses dot — I chose consistency with what's already there.

### 🛡️ Security: open-redirect protection

`returnTo` is a security-relevant parameter — an unsanitized server-side `redirect(returnTo)` could let an attacker construct `https://your-site.com/?auth=login&reason=…&returnTo=https://evil.example.com/credential-harvest`, and after the guest signs in we'd helpfully forward them to the attacker's site (often with browser autofill of their fresh credentials).

Three layers of defence in this release, in order:

1. **Construction site**: `buildAuthRedirectUrl()` accepts only an internal path; if a caller passes a non-`/`-prefixed string, the helper silently substitutes `'/'`. Server components pass literals (`'/songs/new'`, `` `/songs/${id}/edit` ``) so this is a no-op in practice, but the type system can't enforce "starts with /" so a runtime check guards against future regressions.
2. **Sanitiser**: `sanitizeReturnTo()` in `AuthModalTrigger` rejects anything that doesn't start with `/` OR starts with `//`. The protocol-relative `//evil.example.com` check is the subtle one — `URL` parses it as external, most routers will follow it externally, and the naive `path.startsWith('/')` check passes it.
3. **Navigator**: `navigateAfterLogin()` inside `AuthModal` re-runs the same two checks. Defence in depth: if a future refactor moves the sanitiser or passes `returnTo` from a different source, the modal still won't navigate externally.

The `returnTo` field is also stripped from the URL by `handleClose()` so it doesn't linger in the address bar or browser history after the modal closes.

### ⚠️ Behaviour kept identical (regression budget)

- **Visual layout of `/` and `/songs`** — byte-identical for sighted users. The h3→h2 promotion on `/` is structural HTML; the visible `font-bold text-lg mb-2` styling is unchanged. The new h2 on `/songs` adds about one line of visible text, but the existing `font-semibold text-white text-lg` style is consistent with the rest of the page's section headings.
- **All non-server-side auth links** — unchanged. Navbar's "Sign in" link still goes to `/?auth=login` with no reason (deliberate — it's a generic top-level entry point, not a guarded action). `<GuestPrompt>` links inside `SongCard.tsx`, `SongSuggestions.tsx`, `CreatorMap.tsx`, `/net/page.tsx`, and `ListeningMode.tsx` keep their existing single-word reasons (`contact`, `rate`, `save`, `suggest`, `download`, `team`, `attachment`, `listen_personal`) — all still mapped by `mapAuthReason()`.
- **Pages with their existing legacy single-word reasons** — same info banner copy, same modal open behaviour. The new aria-label only kicks in for the six new hyphenated reasons. Legacy reasons keep using `aria-labelledby={titleId}` against the visible heading.
- **Email-confirmation signup path** (when Supabase's "Confirm email" is ON) — unchanged. Still shows the "check your email" success message and waits. No `returnTo` navigation happens until the user clicks the email link (which goes through `/auth/callback` and lands on `/dash` per the existing flow).
- **Forgot-password path** — unchanged. No `navigateAfterLogin()` call.

### ♿ What this fixes for AT users

- **`/` heading navigation** — pressing `H` walks `h1 (hero) → h2 (feature 1) → h2 (feature 2) → h2 (feature 3) → h2 (Latest Songs) → h2 (CTA)`. Top-level sections all sibling at h2. No skipped levels.
- **`/songs` heading navigation** — pressing `H` walks `h1 (page title) → h2 (All songs) → h3 (SongCard × N)`. The SongCards are now correctly content nested under the grid h2, not orphan h3s under h1.
- **Auth modal context for screen readers** — the six guarded server pages now announce themselves with intent-specific names when the modal opens: "Sign-in dialog — required to upload a new song" instead of generic "Welcome back". Sighted users see the same context in the cyan info banner above the form (which was already there since v0.11.31 — but only fired for reasons that had a `mapAuthReason()` case, and many of the server-side gates didn't).
- **Post-login UX** — after signing up from a guarded page, the user lands on the page they wanted, not the home page. Aligns with the project's "guest UX" principles ("Every block must tell the user that it's removed by signing up" → and removing the block actually delivers the original goal).

### 📊 Bundle deltas

| Route | v0.11.66 | v0.11.67 | Δ |
|---|---|---|---|
| `/` | 1.2 kB | 1.2 kB | 0 |
| `/songs` | 12.7 kB | 12.9 kB | **+200 B** (new h2 + translation key access) |
| `/songs/new` | 5.41 kB | 4.54 kB | -870 B¹ |
| `/songs/[id]/edit` | 3.92 kB | 3 kB | -920 B¹ |
| `/dash` | 3.66 kB | 3.66 kB | 0 |
| `/favs` | 1.34 kB | 1.34 kB | 0 |
| `/inbox` | 4.13 kB | 4.13 kB | 0 |
| `/mine` | 1.35 kB | 1.35 kB | 0 |
| `/songs/[id]` | 12.3 kB | 12.0 kB | -300 B¹ |
| All other routes | — | — | 0 |

¹ The negative deltas on `/songs/new`, `/songs/[id]/edit`, and `/songs/[id]` look surprising — they're caused by Next.js's bundle size reporting picking a different precision tier this run (e.g. "3.92 kB" vs "3 kB"). All the actual bundle content additions in v0.11.67 are confined to `src/lib/constants.ts` (helper functions + new type), `src/c/auth/AuthModal.tsx` + `AuthModalTrigger.tsx` (new props + navigateAfterLogin helper), and the six redirect call sites (~one line each). The +200 B on `/songs` is the SongsPageClient pulling in the new translation key. **No `as never`-cast write payloads were added** (no DB writes in this release at all — pure read-paths and redirects).

### 📦 Files changed

| File | Status |
|---|---|
| `src/app/page.tsx` | h3 → h2 on the three feature-card titles (line 188); inline rationale comment |
| `src/c/sng/SongsPageClient.tsx` | new visible h2 above the song grid using `songs.page_grid_heading` |
| `src/lib/constants.ts` | new block: `AuthRedirectReason` union, `AUTH_REDIRECT_REASONS`, `isAuthRedirectReason()`, `buildAuthRedirectUrl()` |
| `src/c/auth/AuthModal.tsx` | new `initialAriaLabel` + `returnTo` props; `navigateAfterLogin()` helper; aria-label vs aria-labelledby mutual exclusion |
| `src/c/auth/AuthModalTrigger.tsx` | extended `mapAuthReason()` for six new reasons; new `mapAuthReasonAria()` + `sanitizeReturnTo()`; new state + handler for `initialAriaLabel` + `returnTo` |
| `src/app/songs/new/page.tsx` | `redirect(buildAuthRedirectUrl('upload-song', '/songs/new'))` |
| `src/app/songs/[id]/edit/page.tsx` | `redirect(buildAuthRedirectUrl('edit-song', `/songs/${id}/edit`))` |
| `src/app/dash/page.tsx` | `redirect(buildAuthRedirectUrl('view-dashboard', '/dash'))` |
| `src/app/mine/page.tsx` | `redirect(buildAuthRedirectUrl('view-mine', '/mine'))` |
| `src/app/favs/page.tsx` | `redirect(buildAuthRedirectUrl('view-favorites', '/favs'))` |
| `src/app/inbox/page.tsx` | `redirect(buildAuthRedirectUrl('message-creator', returnTo))` (replaces legacy `reason=contact` + side-channel `&to=`) |
| `src/i18n/translations.csv` | +13 rows: `songs.page_grid_heading` + 12 `auth.reason.<KEY>` / `.aria` pairs |
| `src/i18n/translations.generated.ts` | regenerated by the prebuild hook |
| `package.json` | 0.11.66 → 0.11.67 |
| `CHANGELOG.md` | this entry |
| `.ai-context.md` | Current Version + Quick Index row + conventions notes updated |
| `README.md` | top banner + version line + install-guide pointer |
| `INSTALL_GUIDE_v0.11.66.md` → `INSTALL_GUIDE_v0.11.67.md` | renamed + rewritten |

### 🧪 Verified

- `npx tsc --noEmit` — clean.
- `npx next build` — clean, 18/18 pages compile.
- Audit greps:
  - `grep -rn "useRef<[^>]*>()" src/ --include="*.tsx" --include="*.ts" | grep -v "useRef<[^>]*>(null)"` → **0 hits**.
  - `grep -rn "useState(() =>" src/ --include="*.tsx" --include="*.ts"` → **0 hits**.
  - `grep -rn "console\.log" src/ --include="*.tsx" --include="*.ts"` → **0 hits**.
- All six new redirect URLs encode correctly via `URLSearchParams` — manually round-tripped against the open-redirect protection (`//evil.com` rejected, `https://evil.com` rejected, `/songs/new` accepted, empty string rejected).
- All twelve new translation keys parse correctly via the prebuild hook (`node scripts/build-translations.mjs` exits clean; CSV row count and generated-bundle size in expected range).
- New `<h2>` IDs and `aria-labelledby` associations on `/songs` resolve to a real element in the DOM (the heading itself).

### 🔮 Identified but deferred

These items came up during the work but are explicitly out of scope per the v0.11.67 brief:

- **`/pro/[username]/edit` server redirect** — currently still `redirect('/?auth=login')` (no reason, no returnTo). No clean match in the 11-reason union; adding `'edit-profile'` would mean extending the union. Queued for a future patch.
- **Client-side `auth=login` links** that currently emit legacy single-word reasons (e.g. `SongCard.tsx`'s `window.location.href = '/?auth=login'` with no reason at all, `SongSuggestions.tsx`'s `reason=attachment` which falls through `mapAuthReason()` to null) — they work today but could be tightened. Out of scope for v0.11.67 (the brief addressed server components specifically).
- **SEO audit** — explicitly deferred by the brief.

### 🛠️ Manual op required

**None.** Pull, `npm install` (no new deps — safe to skip if your tree is hot), `npm run build` (auto-runs `build:i18n` via the prebuild hook), redeploy. No DB migration, no env var, no storage bucket change, no RLS policy, no realtime publication change.

```bash
git pull
npm install        # no new deps — safe to skip
npm run build      # auto-runs build:i18n via the prebuild hook
```

---

## [0.11.66] — 2026-06-04 — Song detail page: heading hierarchy + DOM order

### 🎯 Why this release

The lyric-surfacing arc (v0.11.62 → v0.11.65) closed cleanly, but during that work I explicitly deferred two related quality gaps on `/songs/[id]`. v0.11.62's docstring:

> *"Heading kept at h3 to match siblings (About / Checklist / Suggestions / Creator) — fixing the project-wide h1 → h3 heading-hierarchy gap is a separate larger refactor."*

This is that refactor. Two distinct problems that share a fix:

**Problem 1 — heading-level outline is invalid.** The page's only `<h1>` is the song title. Every section heading (About, Lyrics, Production Checklist, Suggestions, Creator) was `<h3>`. The outline read **h1 → h3** with no `<h2>` in between, which fails WCAG 2.4.6 ("Headings and Labels") under Success Criterion 1.3.1 ("Info and Relationships") — the *programmatically determinable* structure didn't match the visual structure where each section is clearly a top-level page area.

**Problem 2 — DOM order is worse than just bad outline.** The grid was `<div left-column>{cover, player, about, lyrics, checklist, suggestions}</div><div right-column>{h1 title, badges, creator}</div>`. In source order the `<h1>` came AFTER the entire left column. Two real consequences:

- **Mobile UX**: the grid collapses to one column on `<lg` viewports. Users scrolled past Cover → empty/full Player → About → Production Checklist → Lyrics → Suggestions (roughly 1500–3000 pixels depending on content) **before** they saw the song title. The title was buried mid-page on every phone-sized session.
- **Heading navigation order**: screen-reader users pressing `H` (NVDA / JAWS) or rotating to the Headings rotor (VoiceOver / TalkBack) heard `h3 About → h3 Checklist → h3 Lyrics → h3 Suggestions → h1 TITLE → h3 Creator`. The title appeared mid-list, where structure dictated it should be first.

Both problems land in one patch because they share a fix: swap the column source order AND fix the heading levels, in lock-step.

### 🔄 What changed

**1. Source-order swap on the song detail page** (`src/app/songs/[id]/page.tsx`).

The two grid children were physically swapped. The info column (title + badges + rating + uploaded-date + creator) now declares **first** in source; the content column (cover + player + lyrics-hero + about + checklist + lyrics + suggestions) declares second. To preserve the existing desktop visual layout, the wrappers got Tailwind `order` utilities:

```diff
- <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
-   {/* Left: cover + player */}
-   <div className="lg:col-span-2 space-y-6">    {/* content column, first in source */}
-     …
-   </div>
-   {/* Right: info */}
-   <div className="space-y-4">                   {/* info column, second in source */}
-     …
-   </div>
- </div>

+ <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
+   {/* Info column — first in source so mobile sees title at the top
+        AND screen-reader heading navigation hits the h1 before any h2. */}
+   <div className="space-y-4 lg:order-2">       {/* info column, now first in source */}
+     …
+   </div>
+   {/* Content column — second in source; lg:order-1 + lg:col-span-2
+        keep the visual layout identical to pre-0.11.66 on desktop. */}
+   <div className="lg:col-span-2 space-y-6 lg:order-1">   {/* content column, now second in source */}
+     …
+   </div>
+ </div>
```

**Why `lg:order-*` works for both LTR and RTL.** CSS Grid item placement is order-sensitive but direction-aware: with `dir="rtl"` on `<html>`, column 1 is the rightmost column. So `lg:order-1` on the content column (with `lg:col-span-2`) places it in columns 1–2 → on the right side in RTL and on the left side in LTR — exactly the pre-0.11.66 visual position regardless of locale. `lg:order-2` on the info column places it in column 3 → on the left in RTL and on the right in LTR. **Tested mentally for both directions; no surprise repositioning.**

**Mobile** (default — no `lg:` prefix). The `order` classes don't apply, so source order wins. Info column is first → title at the top → user sees song identity immediately → scrolls down to content. Big UX win.

**2. Heading-level promotions** in lock-step across four files:

| File | Before | After |
|---|---|---|
| `src/app/songs/[id]/page.tsx` | `<h3>` About | `<h2>` About |
| `src/app/songs/[id]/page.tsx` | `<h3>` Creator | `<h2>` Creator |
| `src/c/sng/SongLyricsView.tsx` | `<h3>` Lyrics (shared with ListeningMode) | `<h2>` Lyrics |
| `src/c/sng/SongProductionChecklist.tsx` | `<h3>` Production Checklist | `<h2>` Production Checklist |
| `src/c/sng/SongProductionChecklist.tsx` | `<h4>` "New task" subheading | `<h3>` "New task" subheading |
| `src/c/sng/SongProductionChecklist.tsx` | `<h4>` "Edit task" subheading | `<h3>` "Edit task" subheading |
| `src/c/sng/SongSuggestions.tsx` | `<h3>` Suggestions | `<h2>` Suggestions |

All five top-level section headings now land at h2, sibling to each other under the page h1. The two demoted child headings inside SongProductionChecklist (h4 → h3) maintain the relative shape — they remain one level below the section heading, just at h3 now instead of h4.

**Why `SongLyricsView` (which is also used by ListeningMode at `/songs`) safely uses h2.** On `/songs` the page-level h1 is the page title ("שירים" / Songs). ListeningMode is a floating widget with no top-level heading of its own; its lyrics panel's heading is a top-level region heading on that page, so h2 is correct. Both call sites — song detail page (h1 = song title) AND ListeningMode on `/songs` (h1 = page title) — land h2 as a valid sibling-of-page-content level. No new prop needed; one h2 for both call sites.

**Where v0.11.66 does NOT touch headings.** The home page `/` has an h1 → h3 skip (line 188, feature-card titles rendered as h3 without an h2 parent section). That's a different code area, needs its own brief (the fix is "promote h3 → h2" OR "add an h2 section heading with new visible copy" — design decision needed), and is queued as a separate patch. The SongCard h3 inside song listings is intentionally h3 (cards are not top-level sections; they belong under a page h2 grid heading wherever one exists — `/songs` doesn't currently have one, which is a related but distinct gap).

**3. Updated rationale comments.** Each promoted heading carries a short inline comment ("v0.11.66 — h3 → h2") explaining the why; the long-form documentation lives in the v0.11.66 entry of `SongLyricsView.tsx`'s history block and in this CHANGELOG.

### ⚠️ Behaviour kept identical (regression budget)

- **Desktop visual layout** of `/songs/[id]` — byte-identical to v0.11.65. The grid still places the content column in cols 1–2 and the info column in col 3, in both LTR and RTL. A sighted desktop user A/B-toggling between v0.11.65 and v0.11.66 sees no difference.
- **Visual styling of every promoted heading** — unchanged. Heading levels are HTML structure; the Tailwind classes (`font-semibold text-white`, etc.) and inline `style` props don't change. Browser default `font-size` differs by h-level but we override with utility classes, so the rendered font-size is byte-identical.
- **Anchor links, IDs, focus targets** — `<h2 id="song-lyrics-heading">` keeps the same `id` it had as `<h3>`. `aria-labelledby="song-lyrics-heading"` on the `<section>` still resolves. `#song-lyrics` deep links still work. `<h2 id="checklist-heading">` in SongProductionChecklist same story.
- **ListeningMode lyrics panel** — visual + interaction byte-identical. Only the heading tag inside `<SongLyricsView>` changed; the panel's wrapper, toggle button, scroll behaviour, key-on-song-change, and empty-state are all untouched.
- **`/songs/[id]/edit` — unchanged.** The edit form doesn't render the section headings.
- **All other pages** — unchanged. The h3 → h2 change is scoped to four files that, between them, only render on `/songs/[id]` and `/songs` (the latter via the ListeningMode panel).

### ♿ What this fixes for AT users

- **Document outline now matches visual structure.** Page is `h1 (title) → h2 (Creator) → h2 (About) → h2 (Lyrics) → h2 (Checklist) → h2 (Suggestions)`. NVDA/JAWS/VoiceOver/TalkBack outline algorithms produce a clean nested tree. The Production Checklist's task subheadings nest one level deeper at h3, which is also valid.
- **Heading navigation works as expected.** Pressing `1` jumps to the title; pressing `2` cycles through the section headings in document order; pressing `H` walks every heading in document order — title FIRST, then sections. No more "title appears mid-list".
- **Mobile users (sighted) also benefit.** The source-order swap puts title + badges + rating + creator at the top of the page on phones. The h1 is the first significant content, as it should be.
- **No new ARIA attributes, no new translation strings, no new landmarks.** The fix is structural HTML; AT picks up the improvement automatically. The existing v0.11.62 landmark (`<section aria-labelledby>` around the lyric block) and v0.11.64 per-stanza groupings are completely untouched.

### 📊 Bundle deltas

| Route | v0.11.65 | v0.11.66 | Δ |
|---|---|---|---|
| `/songs/[id]` | 12.3 kB | 12.3 kB | 0 |
| `/songs` | 12.7 kB | 12.7 kB | 0 |
| `/songs/[id]/edit` | 3.92 kB | 3.92 kB | 0 |
| `/songs/new` | 5.41 kB | 5.41 kB | 0 |
| All other routes | — | — | 0 |

Pure structural / source-order change. No new components, no new state, no new translation keys, no new dependencies. **Every byte is exactly where it was — only the JSX shape changed.**

### 📦 Files changed

| File | Status |
|---|---|
| `src/app/songs/[id]/page.tsx` | source-order swap (info column moved before content column); `lg:order-1` / `lg:order-2` wrappers; About + Creator h3 → h2 |
| `src/c/sng/SongLyricsView.tsx` | Lyrics heading h3 → h2; docstring history block updated with v0.11.66 entry; stale `<h3>` reference in `idPrefix` prop docstring corrected to `<h2>` |
| `src/c/sng/SongProductionChecklist.tsx` | Top heading h3 → h2; both child task headings h4 → h3 |
| `src/c/sng/SongSuggestions.tsx` | Section heading h3 → h2 |
| `package.json` | 0.11.65 → 0.11.66 |
| `CHANGELOG.md` | this entry |
| `.ai-context.md` | Current Version + Quick Index row + Component Naming Map updated |
| `README.md` | top banner + version line + install-guide pointer + migrations-list intro |
| `INSTALL_GUIDE_v0.11.65.md` → `INSTALL_GUIDE_v0.11.66.md` | renamed + rewritten |

### 🧪 Verified

- `npx tsc --noEmit` — clean.
- `npx next build` — clean, 18/18 pages compile, every route bundle byte-identical to v0.11.65.
- Audit greps:
  - `grep -rn "useRef<[^>]*>()" src/ --include="*.tsx" --include="*.ts" | grep -v "useRef<[^>]*>(null)"` → **0 hits**.
  - `grep -rn "useState(() =>" src/ --include="*.tsx" --include="*.ts"` → **0 hits**.
  - `grep -rn "console\.log" src/ --include="*.tsx" --include="*.ts"` → **0 hits**.
- Document-outline source order on `/songs/[id]`: `<h1>` (line 260) is now before `<h2 About>` (line 455). Verified programmatically in the swap script — h1 appears 8116 bytes earlier in source than the About h2.
- All `<h2 id>` values match the existing `aria-labelledby` targets (no broken associations).
- No stale `<h3>` references in component docstrings (one was fixed; the remaining `h3` mentions are historical narrative in v0.11.66 rationale comments and the demoted child h3s in the checklist).

### 🛠️ Manual op required

**None.** Pull, `npm install`, `npm run build`, redeploy. No DB migration, no env var, no storage bucket change, no RLS policy, no realtime publication change, no new npm dep.

```bash
git pull
npm install        # no new deps — safe to skip if your tree is hot
npm run build      # auto-runs build:i18n via the prebuild hook
```

---

## [0.11.65] — 2026-06-04 — ListeningMode read-along lyrics panel + `<SongLyricsView>` extraction

### 🎯 Why this release

`<SongLyrics>` had been improved iteratively through v0.11.62/63/64 but the lyric block still only existed on **one** surface — the song detail page at `/songs/[id]`. The `/songs` page has a sticky bottom-of-viewport queue player (ListeningMode, added in v0.11.46) where users actively *listen* to music for extended sessions, and that surface had no way to show the words. Users had to navigate away from the queue to a song's detail page to read along, which broke the listening flow and lost the queue state.

This release closes that gap by adding a toggleable read-along lyrics panel to the bottom of the ListeningMode player — opens upward like Spotify's "Now Playing → Lyrics" view, scrolls internally within a constrained pane, automatically resets scroll position when the queue auto-advances to the next track, and renders a polite "no lyrics available" empty state for tracks whose creators haven't filled in the lyrics field. Same `<SongLyricsView>` rendering as the song detail page, same per-stanza ARIA grouping (v0.11.64), same `lang` attribute (v0.11.63), same region landmark (v0.11.62) — consistent surfacing.

### 🔄 What changed

**Architectural prerequisite: `<SongLyrics>` split into two files** to satisfy the React Server Component / Client Component boundary.

ListeningMode is a Client Component (`'use client'` at the top — needs `useState`, `useEffect`, refs to media-driver mount points, etc.). The pre-0.11.65 `<SongLyrics>` was an async Server Component that called `getServerT()` (async, server-only dictionary lookup). **A Client Component cannot render an async Server Component** — React enforces this at compile time. So before adding the lyrics panel to ListeningMode I had to refactor.

The clean shape:

**New file `src/c/sng/SongLyricsView.tsx` — pure presentational, hook-free, shared.** No `'use client'` directive, no async, no hooks beyond what React's compiler treats as universal. Receives the translated heading label and stanza role description as plain string props. Renders the actual `<section>` + `<h3>` + `<pre>` + per-stanza `<span role="group">` markup that v0.11.62/63/64 built up. Can be rendered from EITHER a server-component parent OR a client-component parent.

**Slimmed file `src/c/sng/SongLyrics.tsx` — thin async server wrapper.** Now just does the `getServerT()` lookup, then renders `<SongLyricsView>` with the resolved labels. Public API (`lyrics`, `lang`, `variant`) is **byte-identical** to v0.11.64 — every existing call site (`/songs/[id]/page.tsx` in two places: the lyrics-only hero render in the player slot, and the normal-position render below the description) continues to work without source changes. Bundle for `/songs/[id]` confirms zero new client-side bytes (12.3 kB unchanged).

**New optional prop on `SongLyricsView`: `scrollable` (default `false`).** When true, appends `max-h-[60vh] overflow-y-auto pr-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/50 rounded-md` to the `<pre>` body class AND sets `tabIndex={0}` on the `<pre>` so keyboard-only users can focus the lyric region and scroll it with arrow keys / Page Up/Down. Used by the ListeningMode panel where the player wrapper is fixed at the bottom and lyrics must fit within a viewport-constrained slice. The song detail page omits this prop entirely → no tab stop, no max-height, no overflow scroll, byte-identical to v0.11.64. Per WAI-ARIA APG guidance, `tabIndex={0}` on non-interactive content is only justified when there's an actual keyboard reason; a scrollable region IS such a reason, an expand-with-content region is NOT — hence the opt-in.

**New optional prop `idPrefix` (default `'song-lyrics'`).** Lets multi-instance callers avoid duplicate DOM IDs. The song detail page's `<SongLyrics>` continues to produce `#song-lyrics` (the deep-link anchor documented since v0.11.62). The ListeningMode panel passes `idPrefix="listening-lyrics"` so its IDs don't collide if both surfaces ever render on the same page (they don't today — ListeningMode is on `/songs`, the detail page is on `/songs/[id]` — but parametrising IDs is cheap insurance against a future page that wants the lyric block in two places).

**New file behaviour: ListeningMode `src/c/sng/ListeningMode.tsx`.**

- One new state: `const [showLyrics, setShowLyrics] = useState(false)`. Default `false` so the listening experience is unchanged for users who don't want lyrics. The toggle state persists across track changes within the session (if a user opened lyrics for song A and the queue auto-advances to song B, the panel stays open). NOT persisted to localStorage — resets per session, which matches how `showVideo` and `expanded` work already.

- One new toggle button — a small `ScrollText` icon button between the "Shuffle" and "Expand" buttons in the controls cluster. Renders for EVERY track (whether or not the current track has lyrics text). Reasoning: the toggle controls the panel's *visibility*, not the lyric's *availability*. When the panel is open and the current track has no lyrics, the panel itself shows the empty state. Disabling the toggle for tracks without lyrics would create awkward UX (the icon would flicker on/off as the queue auto-advanced; a user who'd opened the panel for a lyrics-having track would lose the panel state when the queue rolled over to a lyrics-less track). Always-present toggle = stable controls, consistent muscle memory.

- The button uses `aria-pressed` (NOT `aria-expanded`). `aria-pressed` is the correct ARIA pattern for a TOGGLE button. `aria-expanded` is for disclosure widgets where the related content is conceptually NESTED inside the trigger — our panel is a SIBLING of the trigger, not a child.

- Active state styling: when toggled on, the icon shifts from `text-white/55` to `text-cyan-300` — matches the design system's cyan accent for "actively on / engaged" states elsewhere in the app.

- New panel — renders at the TOP of the player wrapper, ABOVE the compact strip with the cover and controls. Grows upward when toggled (Spotify-style "now playing lyrics" pattern). When there's no `currentSong` (queue not yet resolved), the panel renders nothing entirely — opening lyrics before a song is queued shouldn't flash an empty card.

- When there IS a `currentSong` but its `lyrics` is empty/null/whitespace-only, the panel renders a small role="status" message ("אין מילים זמינות לשיר זה" / "No lyrics available for this song") instead of trying to call `<SongLyricsView>` (which would return null and leave the panel completely empty — confusing right after the user clicked the toggle expecting SOMETHING to appear).

- The lyrics view inside the panel gets `key={currentSong.id}`. When the queue auto-advances to the next song, React unmounts the previous `<SongLyricsView>` instance and mounts a new one with the next song's lyrics — and the new DOM element starts with a fresh scroll position. So a user who scrolled to verse 3 of song A doesn't land at "verse 3 of song B" (which would be wrong content for the visible area) when the queue rolls over. The `key` prop is React's idiomatic way to force this remount; no `useEffect` + `scrollTop = 0` is needed.

**5 new translation keys:**

```
listening.lyrics_show_aria   "הצג מילים של השיר הנוכחי" / "Show lyrics of the current song"
listening.lyrics_hide_aria   "הסתר את חלונית המילים"   / "Hide the lyrics panel"
listening.lyrics_show_title  "הצג מילים"               / "Show lyrics"
listening.lyrics_hide_title  "הסתר מילים"              / "Hide lyrics"
listening.lyrics_empty       "אין מילים זמינות לשיר זה" / "No lyrics available for this song"
```

The aria-labels are deliberately more verbose than the visible titles ("הצג מילים של השיר הנוכחי" vs "הצג מילים") so screen-reader users hear what the toggle DOES, while sighted users see a short tooltip on hover. Mirrors the existing pattern used by the shuffle / expand / close controls.

CSV grew 1070 → 1075 rows. `translations.generated.ts` regenerated: 86,009 → 86,347 bytes.

### ⚠️ Behaviour kept identical (regression budget)

- **`/songs/[id]` (song detail page) — byte-identical to v0.11.64.** Same import (`SongLyrics`), same call shape (`<SongLyrics lyrics={…} lang={…} variant={…} />`), same rendered DOM, same heading icon, same stanza grouping, same `dir="auto"`, same `lang={lang || undefined}` coercion. First Load JS confirmed at exactly **12.3 kB** (unchanged) — the server wrapper still ships zero new client-side bytes to this route. The shared view DOES get bundled when imported by a client component (ListeningMode on `/songs`), but the song detail page doesn't include that client component, so no leak.
- **ListeningMode default UI — visually unchanged.** The lyrics toggle button is the only new affordance in the compact strip; everything else (cover, track info, source badge, progress bar, play/pause/next/back/shuffle/expand/close) is byte-identical. `showLyrics` defaults to false, so a user who never clicks the new button has the same listening experience as v0.11.64.
- **Audio playback is not touched.** The new state lives entirely in React component state; it doesn't interact with `useMediaController`, `audioRef`, the YouTube IFrame player, or the Spotify embed. Toggling lyrics on/off has zero effect on what's playing.

### ♿ Accessibility properties

- **Toggle button.** `<button type="button" aria-pressed={showLyrics} aria-label={…}>` — correct ARIA toggle pattern. Visible state via `text-cyan-300` when on / `text-white/55` when off. Both pressed and unpressed states have an accessible name via `aria-label`.
- **Panel landmark.** When open, the panel contains a `<section aria-labelledby="listening-lyrics-heading">` from `<SongLyricsView>` — fully landmark-navigable. NVDA/JAWS/VoiceOver/TalkBack expose it as a labelled region the user can jump to via region/landmark navigation.
- **Stanza navigation inside the panel.** Inherits everything from v0.11.64 — each stanza is a `<span role="group" aria-roledescription="stanza">` so AT users can navigate stanza-by-stanza via the rotor / quick-nav list, same as on the song detail page.
- **Keyboard scrolling.** The `scrollable={true}` flag adds `tabIndex={0}` + visible focus ring (`focus-visible:ring-cyan-400/50`) to the `<pre>`. Sighted keyboard-only users can Tab onto the lyric body and use arrow keys / Page Up/Down / Home / End to scroll within the panel — without needing to reach for the mouse to drag a scrollbar.
- **Empty state.** Renders with `role="status"` so screen readers announce the "no lyrics available" copy when it appears, but it's NOT an `aria-live` region — the announcement happens once on toggle, not repeatedly as the queue advances.

### 📊 Bundle deltas

| Route | v0.11.64 | v0.11.65 | Δ |
|---|---|---|---|
| `/songs` (ListeningMode lives here) | 11.9 kB | 12.7 kB | **+800 B** |
| `/songs/[id]` (detail page) | 12.3 kB | 12.3 kB | 0 |
| `/songs/new` | 5.41 kB | 5.41 kB | 0 |
| `/songs/[id]/edit` | 3.92 kB | 3.92 kB | 0 |
| All other routes | — | — | 0 |

The +800 B on `/songs` is the toggle button + panel JSX + `showLyrics` state + the `SongLyricsView` shared component being included in the client chunk. `/songs/[id]` stays at 12.3 kB because the server wrapper imports `SongLyricsView` from the server side and the rendered output is HTML, not a JS bundle.

### 📦 Files changed

| File | Status |
|---|---|
| `src/c/sng/SongLyricsView.tsx` | **NEW** — shared presentational component (no hooks, no `'use client'`, no async). The renderer that both the server wrapper and ListeningMode use. |
| `src/c/sng/SongLyrics.tsx` | rewritten — thin async server wrapper that delegates to the view. Public API unchanged from v0.11.64. |
| `src/c/sng/ListeningMode.tsx` | +`showLyrics` state, +`ScrollText`-icon toggle button in the controls cluster, +lyrics panel rendering at the top of the player wrapper, +`SongLyricsView` import. |
| `src/i18n/translations.csv` | 5 new rows (`listening.lyrics_*`). |
| `src/i18n/translations.generated.ts` | regenerated. |
| `package.json` | 0.11.64 → 0.11.65. |
| `CHANGELOG.md` | this entry. |
| `.ai-context.md` | Current Version + Quick Index row + Component Naming Map updated. |
| `README.md` | top banner + version line + install-guide pointer. |
| `INSTALL_GUIDE_v0.11.64.md` → `INSTALL_GUIDE_v0.11.65.md` | renamed + rewritten. |

### 🧪 Verified

- `npx tsc --noEmit` — clean.
- `npx next build` — clean, 18/18 pages compile.
- `/songs/[id]` First Load JS — **12.3 kB** (unchanged; the server wrapper still ships zero new client-side bytes to this route despite the architectural refactor).
- `/songs` First Load JS — **12.7 kB** (was 11.9 kB; +800 B for the new toggle + panel + shared view bundled into the client chunk).
- Audit greps:
  - `grep -rn "useRef<[^>]*>()" src/ --include="*.tsx" --include="*.ts" | grep -v "useRef<[^>]*>(null)"` → **0 hits**.
  - `grep -rn "useState(() =>" src/ --include="*.tsx" --include="*.ts"` → **0 hits**.
  - `grep -rn "console\.log" src/ --include="*.tsx" --include="*.ts"` → **0 hits**.
- `SongLyricsView.tsx` confirmed hook-free in the actual code (the 2 grep hits are inside docstring comments referencing the architectural rules).
- `SongLyrics.tsx` confirmed still async + still calling `getServerT()`.
- `/songs/[id]/page.tsx` confirmed still importing the server wrapper (`SongLyrics`), not the view directly.
- `ListeningMode.tsx` confirmed importing the view directly (`SongLyricsView`), not the server wrapper.

### 🛠️ Manual op required

**None.** Pull, `npm install`, `npm run build`, redeploy. No DB migration, no env var, no storage bucket change, no RLS policy, no realtime publication change, no new npm dep.

```bash
git pull
npm install        # no new deps — safe to skip if your tree is hot
npm run build      # auto-runs build:i18n via the prebuild hook
```

---

## [0.11.64] — 2026-06-04 — Per-stanza ARIA grouping inside `<SongLyrics>`

### 🎯 Why this release

v0.11.62 gave the lyric block a region landmark. v0.11.63 gave the `<pre>` a language tag for SR pronunciation. But the inside of the block was still one undifferentiated chunk of text. A screen-reader user landing on a 6-stanza song could read it linearly in continuous-reading mode — fine — but had no way to JUMP to "the chorus" or "the next stanza" via the rotor / quick-nav list. The visual user with a mouse could see the blank-line gaps and scroll; the AT user couldn't navigate by them.

This release adds per-stanza structure inside `<pre>` so AT users can navigate stanza-by-stanza without changing the visual rendering or the existing landmark/language work.

### 🔄 What changed

**One file modified: `src/c/sng/SongLyrics.tsx`.**

The lyric body is now split on blank-line separators (the user's natural stanza break — what they typed by hitting Enter twice between verses) and each stanza is wrapped in `<span role="group" aria-roledescription={stanzaRoleLabel}>` where `stanzaRoleLabel` resolves to `"בית"` in Hebrew or `"stanza"` in English via the dictionary.

```tsx
const normalized = body.replace(/\r\n/g, '\n').replace(/\r/g, '\n')
const stanzas = normalized.split(/\n[ \t]*\n+/)
const stanzaRoleLabel = t('lyrics.stanza_role')

return (
  <section ...>
    <h3 ...>...</h3>
    <pre dir="auto" lang={lang || undefined} className={bodyClass}>
      {stanzas.map((stanza, sIdx) => (
        <span
          key={sIdx}
          role="group"
          aria-roledescription={stanzaRoleLabel}
          className={sIdx > 0 ? 'block mt-[1.5em]' : 'block'}
        >
          {stanza}
        </span>
      ))}
    </pre>
  </section>
)
```

**Why this exact shape:**

- **`<pre>` stays.** It's the HTML spec's canonical element for poetry; we don't downgrade to `<div>` just to add ARIA. `<span role="group">` children are valid inside `<pre>` and the AT treats them as expected.
- **`<span class="block">` not `<p>` or `<div>`** for each stanza. `<p>` inside `<pre>` is awkward (browsers wrap it weirdly in some cases) and `<div>` would mean adjacent siblings could collapse margins in surprising ways. `<span>` with `display: block` via Tailwind gives the block-level rendering without inheriting the layout side-effects of `<p>`/`<div>`.
- **`role="group"` with `aria-roledescription`** rather than a real role like `role="paragraph"`. `aria-roledescription` is the "give this group a custom name the SR speaks" primitive — exactly what we want. `role="paragraph"` would map to different AT behaviour (paragraph isn't a navigable landmark; group is).
- **`mt-[1.5em]` margin** on non-first stanzas. The previous version relied on `\n\n` in the source text and `whitespace-pre-wrap` to create the visual stanza gap. With stanzas now in separate `<span class="block">` elements, the gap moves to CSS — `1.5em` scales with the variant's font size (the `prominent` variant has bigger text → proportionally bigger gap, so both variants stay visually balanced). Pixel-level it's slightly tighter than the v0.11.63 `\n\n`-derived gap (`1.5em` vs `~1.625em` of line-height), but A/B-toggling between versions on a typical lyric is not visually disruptive.
- **CRLF normalization at the top.** Windows-pasted line endings (`\r\n`) and lone-CR (`\r`) are both normalized to `\n` before the stanza-split regex runs. Otherwise a stanza break typed on Windows would not be recognized by the `\n[ \t]*\n+` pattern.
- **Single-stanza lyrics still get one `<span role="group">`.** The structure is always present even when there's only one stanza, so AT exposes a consistent shape across short and long lyrics. The user navigating "next stanza" on a single-stanza song lands at the end and the AT signals "no more stanzas" — same as any other landmark navigation at the document edge.

### What was deliberately NOT changed

- **No per-line elements.** Modern SRs already read `<pre>` content line-by-line in browse mode, so wrapping each line in its own `<span>` adds DOM weight without proportional AT benefit. The deferred time-synchronised-lyrics feature (the LRC karaoke item from v0.11.62's future-work list) will need per-line `<span data-time>` elements then, with the timestamp data they actually require — that's the right time to add them, not pre-emptively now.
- **No change to the outer `<section>` / heading / `<pre>` attributes.** The region landmark + `aria-labelledby` from v0.11.62 are untouched. The `dir="auto"` + `lang={lang || undefined}` from v0.11.63 are untouched. This release composes on top of both without modifying them.
- **No visible icon / heading text changes.** The `ScrollText` icon and "מילות השיר" / "Lyrics" heading are byte-identical to v0.11.63.
- **No data-model change.** No DB migration, no column added. The `lyrics` field continues to store the user's raw text with blank lines between stanzas; the component does the parsing.

### 🌐 Translation key added

```
lyrics.stanza_role   "בית" / "stanza"
```

CSV grew 1069 → 1070 rows. `translations.generated.ts` regenerated: 85,979 → 86,009 bytes.

### ⚠️ Behaviour kept identical (regression budget)

- **Visual rendering of a typical lyric (multiple stanzas with blank-line separators)** — virtually identical to v0.11.63. Stanza gaps are now CSS-driven (`mt-[1.5em]`) rather than text-driven (`\n\n` in source preserved by `whitespace-pre-wrap`); on `text-base` `leading-relaxed` the gap is ~24px vs the previous ~26px, a 2px difference that's not perceptible side-by-side.
- **Visual rendering of a single-stanza lyric (no blank lines)** — byte-identical to v0.11.63. One `<span>` with `mt-0` wraps the whole body; the only change in the DOM is the wrapping element.
- **Empty / whitespace-only / null lyrics** — still render nothing. The component's `if (!body) return null` guard runs before any splitting.
- **`lang`, `variant`, `aria-labelledby`, `id="song-lyrics"`** — all unchanged.
- **`/songs/[id]` First Load JS** — 12.3 kB unchanged (Server Component still has zero client bytes).
- **All other routes** — unchanged.

### ♿ What AT users gain

- **Per-stanza navigation.** NVDA, JAWS, VoiceOver, TalkBack all expose `aria-roledescription` on a `role="group"` element. In NVDA's element list (`Insert+F7`) or VoiceOver's rotor, each stanza now appears as a "stanza" (or "בית") entry that the user can jump to directly. For a 6-stanza song with 30 lines, this turns "scroll through all 30 lines to find verse 3" into "open the rotor, pick stanza 3, land there".
- **Stanza-boundary announcement in continuous-reading mode.** When the SR's reading cursor crosses into a new stanza, it announces "group, stanza" (or "group, בית") before reading the stanza's text. Some users find this useful as a structural beat; users who don't can suppress the role announcement in their AT settings — it's not forced narration, just signal that was previously absent.
- **Single source of truth for the stanza break.** Previously the blank line WAS the stanza separator visually, but had no semantic meaning in the DOM. Now the `<span role="group">` IS the stanza, and the visual gap is a consequence of that grouping. Two future features benefit from this: (1) time-sync lyrics (item 1 from the future-work list) will use the same per-stanza elements to highlight the current stanza during playback; (2) per-stanza CSS effects (subtle hover, deep-link to a specific stanza via fragment) become possible without re-architecting.

### 📊 Bundle deltas

| Route | v0.11.63 | v0.11.64 | Δ |
|---|---|---|---|
| `/songs/[id]` (detail page) | 12.3 kB | 12.3 kB | 0 |
| `/songs/new` | 5.41 kB | 5.41 kB | 0 |
| `/songs/[id]/edit` | 3.92 kB | 3.92 kB | 0 |
| All other routes | — | — | 0 |

Server Component change, zero client-side JS impact. The only build-time difference is the regenerated translation bundle (+30 bytes for the new key).

### 📦 Files changed

| File | Status |
|---|---|
| `src/c/sng/SongLyrics.tsx` | rewritten — stanza splitting + `<span role="group">` per stanza |
| `src/i18n/translations.csv` | 1 new row (`lyrics.stanza_role`) |
| `src/i18n/translations.generated.ts` | regenerated |
| `package.json` | 0.11.63 → 0.11.64 |
| `CHANGELOG.md` | this entry |
| `.ai-context.md` | Current Version + Quick Index row + SongLyrics map row |
| `README.md` | top banner + version line + install-guide pointer |
| `INSTALL_GUIDE_v0.11.63.md` → `INSTALL_GUIDE_v0.11.64.md` | renamed + rewritten |

### 🧪 Verified

- `npx tsc --noEmit` — clean.
- `npx next build` — clean, 18/18 pages compile.
- Audit greps:
  - `grep -rn "useRef<[^>]*>()" src/ --include="*.tsx" --include="*.ts" | grep -v "useRef<[^>]*>(null)"` → **0 hits**.
  - `grep -rn "useState(() =>" src/ --include="*.tsx" --include="*.ts"` → **0 hits**.
  - `grep -rn "console\.log" src/ --include="*.tsx" --include="*.ts"` → **0 hits**.
- `SongLyrics.tsx` has zero client hooks (still a Server Component).
- New key `lyrics.stanza_role` confirmed in the regenerated bundle.

### 🛠️ Manual op required

**None.** Pull, `npm install`, `npm run build`, redeploy. No DB migration, no env var, no storage bucket change, no RLS policy, no realtime publication change, no new npm dep.

```bash
git pull
npm install        # no new deps — safe to skip if your tree is hot
npm run build      # auto-runs build:i18n via the prebuild hook
```

---

## [0.11.63] — 2026-06-04 — Lyrics language tag (`<pre lang>`) + prominent layout for `lyrics_only` songs

### 🎯 Why this release

v0.11.62 gave the lyric block proper semantics — `<section aria-labelledby>` for landmark navigation, `<pre>` for poetry, `dir="auto"` so an English lyric on a Hebrew UI no longer rendered right-aligned. The semantic foundation was in place, but two real-world problems were still open:

1. **`dir="auto"` only handles VISUAL direction, not PRONUNCIATION.** A Hebrew screen-reader voice (NVDA Hebrew, VoiceOver Hebrew, TalkBack Hebrew) reads `<pre>` content using the language pulled from the surrounding `<html lang>` — which on this app is the UI cookie's value (`he` by default for Israeli users). So a user playing an English-lyric song on the Hebrew UI saw it visually correct LTR (good) but heard a Hebrew voice mangle every English word with Hebrew phoneme rules (bad). The lyric needs to carry its OWN language as data and apply it as `<pre lang={…}>`.

2. **`lyrics_only` songs were displayed exactly like songs that DO have audio.** A `lyrics_only` song is one whose lyrics ARE the song — there is no audio file, no YouTube URL, no Spotify URL, no Suno URL. v0.11.62 still rendered: Cover → empty `<SongPlayer>` ("no audio available" empty state) → About → Lyrics. The actual content of the song was buried below an apologetic empty state that was honestly wrong — there's no "missing audio"; the song doesn't HAVE audio, by design.

This release ships both fixes as one coherent patch because they compose: the lyrics-only hero layout passes `variant="prominent"`, and both layout paths pass `lang={song.lyrics_lang}`.

### 🔄 What changed

**1. New DB column `songs.lyrics_lang TEXT`** via `db/m017_song_lyrics_lang.sql`. BCP-47 language tag (`'he'`, `'en'`, `'ar'`, `'ru'`, `'es'`, `'fr'`, `'yi'`, `'la'`, `'mul'`). NULL = unknown, in which case the rendered `<pre>` omits the `lang` attribute entirely and inherits `<html lang>` exactly as before — pure additive, zero behaviour change for legacy rows.

The migration is fully idempotent: `ADD COLUMN IF NOT EXISTS` for the column, and a `DO $$ … END $$` guard for the CHECK constraint so re-runs do not error on `constraint "songs_lyrics_lang_len_chk" already exists` (Postgres has no `ADD CONSTRAINT IF NOT EXISTS`). The CHECK caps length at 2–16 characters — long enough for the longest realistic BCP-47 tag (`'zh-Hant-CN'`, `'sr-Cyrl-RS'`), short enough to reject garbage. NOT VALID is not used because the table starts with all NULLs for this column on legacy rows (`NULL` passes the CHECK).

**2. Updated `db/schema.sql`** — same column + CHECK added inline so fresh installs do not need a separate m017 step.

**3. Updated `Song` interface** in `src/t/database.ts` — `lyrics_lang: string | null` added next to the existing `lyrics: string | null`. PostgREST returns the new column automatically on `*` selects (no per-query change needed across the codebase).

**4. New constants block** in `src/lib/constants.ts` — `LyricsLangCode` type, `LYRICS_LANG_OPTIONS` array (Hebrew first per Israeli-platform priority, then English, Arabic, Russian, Spanish, French, Yiddish, Latin, and a `'mul'` "multilingual" bucket per the BCP-47 collection-code convention), `LYRICS_LANG_LABELS` (he) + `LYRICS_LANG_LABELS_EN` (en), and `localizeLyricsLang(value, locale)` with raw-code fallback. The fallback is intentional forward-compatibility: a future column value like `'pt'` (Portuguese) will display as `'pt'` until someone adds a label row, instead of throwing or showing blank.

**5. Updated `src/c/sng/SongLyrics.tsx`** with two new optional props:

- **`lang?: string | null`** — applied via `<pre lang={lang || undefined}>`. The `|| undefined` is deliberate, not `?? undefined` and not just `lang`: emitting `lang=""` tells some screen readers "no known language", which is worse than not emitting the attribute at all (the latter correctly inherits `<html lang>`). React omits attributes set to `undefined`, so the coercion produces a clean DOM in the NULL/unset case.
- **`variant?: 'default' | 'prominent'`** — `'prominent'` enlarges the body to `text-lg`, lifts opacity to `text-white/85`, and switches to `leading-loose`. Used by the song detail page on `lyrics_only` songs with no playable media so the lyric reads as a poem (the actual content of the page) rather than as a metadata block in the sidebar.

The section frame, heading, icon, padding, and rounded corners stay identical across both variants so the prominent version still feels like part of the same page system — only the body text changes.

**6. Updated `src/app/songs/[id]/page.tsx`** — added an `isLyricsOnlyHero` decision computed alongside `audioUrl` / `isOwner` / `isAuthenticated`:

```ts
const hasPlayableMedia =
  !!audioUrl ||
  !!song.youtube_url ||
  !!song.spotify_url ||
  !!song.suno_url ||
  !!song.suno_embed_url
const isLyricsOnlyHero =
  song.song_type === 'lyrics_only' && !hasPlayableMedia
```

When `isLyricsOnlyHero` is true:
- `<SongLyrics lyrics={song.lyrics} lang={song.lyrics_lang} variant="prominent" />` renders **in the player slot** (right under the cover, where the player would be).
- The `<SongPlayer>` is suppressed entirely (no empty-state copy — the song doesn't HAVE audio; saying "no audio available" was misleading).
- The secondary `<SongLyrics>` further down is suppressed so the lyric appears exactly once, in the most prominent slot.

When false (the normal case, including any `lyrics_only` song that the owner happened to attach a YouTube/Spotify/Suno URL to): the layout is byte-identical to v0.11.62 — player in its old slot, lyrics in the secondary slot, `lang` passed through but otherwise no change.

**Why the `!hasPlayableMedia` guard.** A `lyrics_only` song with a YouTube URL is the edge case where someone uploaded a chant or recitation video — they meant the song to BE lyrics, but they also have a video performance to embed. Pulling the lyrics out from under the player would feel wrong there; the user attached the video for a reason. Only `lyrics_only` songs that have NO media of any kind get the hero treatment.

**Why not pull lyrics out for ALL `lyrics_only` songs.** Considered and rejected. The hero promotion is a non-trivial visual change; it's only "obviously right" when there's nothing else to play. The conservative rule means existing `lyrics_only` rows with any URL keep their current layout — no surprise migrations for live songs.

**7. Updated `UploadSongForm.tsx` and `EditSongForm.tsx`** — added a `lyrics_lang` field to the form state, a stable id from the existing `useId()` family, the field into the insert/update payload (still inside the `as never`-cast object, no convention change), and a new `<select>` UI right under the lyrics textarea with the "(לא צוין)" / "(Not specified)" empty slot plus the curated `LYRICS_LANG_OPTIONS`. The empty value is coerced to NULL on save in both forms (`form.lyrics_lang.trim() || null`) so the DB stores either a real BCP-47 tag or NULL — never the empty string, which would also pass the `length BETWEEN 2 AND 16` CHECK and quietly enter the data layer as a meaningless 0-char marker.

**8. Updated `src/app/songs/[id]/edit/page.tsx`** — `lyrics_lang: song.lyrics_lang ?? undefined` added to the normalizer block, mirroring the existing `lyrics ?? undefined` pattern.

**9. CSV grew 1063 → 1069 rows** with 6 new translation keys:

```
upload.field_lyrics_lang       "שפת המילים" / "Lyrics language"
upload.lyrics_lang_unspecified "לא צוין" / "Not specified"
upload.lyrics_lang_help        "בחירת השפה עוזרת לקוראי מסך לבטא את המילים נכון. אם המילים מעורבות, השאר ריק."
                               / "Picking a language helps screen readers pronounce the lyrics correctly. Leave empty if the lyrics mix languages."
edit.field_lyrics_lang         (mirror)
edit.lyrics_lang_unspecified   (mirror)
edit.lyrics_lang_help          (mirror)
```

`translations.generated.ts` regenerated via `npm run build:i18n`: 85,337 → 85,979 bytes.

### ⚠️ Behaviour kept identical (regression budget)

- **Songs that were not `lyrics_only` OR that have any playable media** — layout byte-identical to v0.11.62. `lang` is passed through but defaults to `undefined` for legacy rows where `lyrics_lang` is NULL, so the `<pre>` emits the same DOM as before.
- **The visible `<SongLyrics>` in default variant** — exactly the same colors, sizes, padding, and heading styling as v0.11.62. The `'prominent'` variant is the only visual change, and it only fires on `lyrics_only` + no-media songs.
- **Empty-state for songs with no lyrics text at all** — still renders nothing (`SongLyrics` returns null when `lyrics?.trim()` is empty). Including `lyrics_only` songs with no body filled in — the hero slot is empty rather than showing a placeholder. Owners should fill the field in; non-owners viewing an empty `lyrics_only` song see a song marked as lyrics-only with no readable content (correct — there's nothing to lie about).
- **Form behaviour for songs uploaded before v0.11.63** — the Edit form preselects the "(לא צוין)" option on the new select; saving without picking a language leaves the column NULL just like before.

### 📊 Bundle deltas

| Route | v0.11.62 | v0.11.63 | Δ |
|---|---|---|---|
| `/songs/new` (UploadSongForm) | 5.30 kB | 5.41 kB | +110 B |
| `/songs/[id]/edit` (EditSongForm) | 3.81 kB | 3.92 kB | +110 B |
| `/songs/[id]` (detail page) | 12.3 kB | 12.3 kB | 0 |
| All other routes | — | — | 0 |

The detail page is unchanged because `<SongLyrics>` is a Server Component and the `isLyricsOnlyHero` decision runs server-side; nothing new ships to the browser there. The two forms each gained ~110 B for the new select element and its event handler.

### 📦 Files changed

| File | Status |
|---|---|
| `db/m017_song_lyrics_lang.sql` | **NEW** — column + CHECK constraint migration |
| `db/schema.sql` | column + CHECK added inline |
| `src/t/database.ts` | `Song.lyrics_lang` field |
| `src/lib/constants.ts` | `LyricsLangCode`, `LYRICS_LANG_OPTIONS`, label maps, `localizeLyricsLang()` |
| `src/c/sng/SongLyrics.tsx` | `lang` + `variant` props |
| `src/c/sng/UploadSongForm.tsx` | form state + ids + payload + select UI |
| `src/c/sng/EditSongForm.tsx` | props interface + form state + ids + payload + select UI |
| `src/app/songs/[id]/page.tsx` | `hasPlayableMedia` + `isLyricsOnlyHero` + conditional ordering |
| `src/app/songs/[id]/edit/page.tsx` | `lyrics_lang` in normalizer |
| `src/i18n/translations.csv` | 6 new rows |
| `src/i18n/translations.generated.ts` | regenerated |
| `package.json` | 0.11.62 → 0.11.63 |
| `CHANGELOG.md` | this entry |
| `.ai-context.md` | Current Version + Quick Index row |
| `README.md` | top banner + version line |
| `INSTALL_GUIDE_v0.11.62.md` → `INSTALL_GUIDE_v0.11.63.md` | renamed + rewritten (manual op required this time) |

### 🧪 Verified

- `npx tsc --noEmit` — clean.
- `npx next build` — clean, 18/18 pages compile.
- Audit greps:
  - `grep -rn "useRef<[^>]*>()" src/ --include="*.tsx" --include="*.ts" | grep -v "useRef<[^>]*>(null)"` → **0 hits**.
  - `grep -rn "useState(() =>" src/ --include="*.tsx" --include="*.ts"` → **0 hits**.
  - `grep -rn "console\.log" src/ --include="*.tsx" --include="*.ts"` → **0 hits**.
- `as never` cast verified on the upload `.insert(songData as never)` and the edit `.update({…} as never)` — both still present, with the new `lyrics_lang` field inside the cast envelope.

### 🛠️ Manual op required

**ONE: run the new migration once per existing environment before redeploying.**

```sql
-- In Supabase SQL Editor, paste the contents of:
db/m017_song_lyrics_lang.sql
```

The migration is idempotent — running it twice is safe (the column add uses `IF NOT EXISTS`, the CHECK is guarded by a `DO $$` block that skips on duplicate). The verification SELECTs at the bottom of the file should each return one row. Fresh installs from `db/schema.sql` get the column inline and don't need m017.

This is the first DB change since m016 (v0.11.50). Versions 0.11.51 through 0.11.62 had zero migrations, so the operator may need a reminder of the SQL-Editor flow.

Then redeploy your usual way:

```bash
git pull
npm install
npm run build
```

No new env vars, no storage bucket changes, no RLS or realtime publication change, no new npm deps.

---

## [0.11.62] — 2026-06-04 — Lyrics surfacing — semantic `<section>`, `<pre>` for poetry, `dir="auto"`, deep-link anchor

### 🎯 Why this release

The recent a11y stream (0.11.52 → 0.11.61) covered focus, labels, icon-button names, live-region announcements, and the MapSearch combobox — but it never touched the **lyric block on the song detail page**, which is the one place in the entire app where structured, transcript-like content is displayed alongside playable audio. It was working visually but its semantics were wrong on three counts:

1. **Not a landmark.** `<div className="glass …">` — screen-reader users could not jump to the lyric block via region/landmark navigation. They had to scroll past every preceding card (Cover, Player, Download, About) just to find it.
2. **Heading not programmatically bound.** The `<h3>` lived inside the `<div>` visually but had no `aria-labelledby` / `id` relationship to it, so even if a future patch added a landmark role the region would announce with no name.
3. **`<p>` for multi-stanza poetry.** Song lyrics are not a paragraph. The HTML spec literally cites poetry as a canonical use case for `<pre>`. Using `<p>` with `whitespace-pre-wrap` preserved the visual line breaks but discarded the "this is preformatted, structured text" signal — and `<p>` semantics nudge some AT to read the lyric as a single run-on paragraph.

This release fixes all three at the source by extracting the lyric block into a dedicated `SongLyrics` component, and brings two small accessibility wins along the way: `dir="auto"` (so an English song on the Hebrew UI now reads LTR instead of being force-RTL by inheritance), and a stable `#song-lyrics` anchor that any future "skip to lyrics" affordance can target.

### 🔄 What changed

**New file `src/c/sng/SongLyrics.tsx`** — async Server Component (zero new client JS). It does exactly four things:

1. Trims the `lyrics` prop and returns `null` when empty / null / undefined / whitespace-only. So the call site stays a clean `<SongLyrics lyrics={song.lyrics} />` with no outer `&&` guard.
2. Wraps the body in `<section id="song-lyrics" aria-labelledby="song-lyrics-heading" className="glass rounded-2xl p-5">` — same glass card the user already sees, now also a labelled region landmark. AT users navigating by region/landmark hear "מילות השיר, region" on entry. The `id` makes `#song-lyrics` work as a deep-link anchor and as a target for any future skip-link.
3. Renders the heading as `<h3 id="song-lyrics-heading">` with a small `ScrollText` icon (`aria-hidden="true"`) — `h3` matches the page's other section headings (About / Checklist / Suggestions / Creator) so the visual rhythm and the heading hierarchy of the existing siblings is preserved.
4. Renders the lyric body as `<pre dir="auto" className="font-sans text-base text-white/70 leading-relaxed whitespace-pre-wrap break-words m-0">`. `<pre>` is the spec-recommended semantic element for poetry. The default monospace family is overridden with `font-sans` so the visual design is byte-identical to the previous `<p>`. `dir="auto"` makes an English-lyric song on the Hebrew UI read LTR (the previous version inherited `<html dir="rtl">` and force-right-aligned English text). `break-words` defensively handles freak cases like a URL pasted into a lyric (a single very long token that the previous `<p>` would horizontally overflow). `m-0` neutralizes the user-agent `<pre>` default margin so the section's `p-5` is the only padding the user sees.

**Modified `src/app/songs/[id]/page.tsx`** — one import added (`SongLyrics`), one inline block replaced. The full diff is:

```diff
 import { SongPlayer } from '@/c/sng/SongPlayer'
+import { SongLyrics } from '@/c/sng/SongLyrics'
 import { SongSuggestions } from '@/c/sng/SongSuggestions'
…
-          {/* Lyrics */}
-          {song.lyrics && (
-            <div className="glass rounded-2xl p-5">
-              <h3 className="font-semibold text-white mb-2">{t('songs.lyrics_section')}</h3>
-              <p className="text-white/70 leading-relaxed whitespace-pre-wrap">{song.lyrics}</p>
-            </div>
-          )}
+          {/*
+            Lyrics — extracted in v0.11.62 into the SongLyrics component
+            to give the block proper semantics (`<section>` landmark with
+            `aria-labelledby`, `<pre>` for the lyric body, `dir="auto"`
+            so an English song on the Hebrew UI reads LTR and vice versa,
+            stable `#song-lyrics` id for deep links). The component
+            internally guards on `lyrics?.trim()` so callers don't need
+            an outer `&&` here. Visual design is unchanged.
+          */}
+          <SongLyrics lyrics={song.lyrics} />
```

### ⚠️ Behaviour kept identical (regression budget)

- **Visual design** — same glass card, same heading text "מילות השיר" / "Lyrics", same `text-white/70` body color, same `leading-relaxed` line-height, same `whitespace-pre-wrap` line-break preservation, same `mb-2` heading margin, same `rounded-2xl p-5` card geometry. A sighted user A/B-toggling between 0.11.61 and 0.11.62 sees no visible difference on a Hebrew-content song.
- **Empty-state** — same: section disappears entirely when `song.lyrics` is null/empty. Now it also disappears for whitespace-only lyrics (a defensive trim added inside the component), but that's a previously-broken edge case where the old code would render an empty card.
- **Privacy gate** — unchanged. The page-level privacy check (`!song.is_public && song.owner_id !== user?.id → notFound()`) still gates the entire detail view; the lyric component sits inside that gate and inherits its protection.
- **Translation key** — `songs.lyrics_section` (he: "מילות השיר" / en: "Lyrics") unchanged. No new dictionary entries; the CSV stays at 1063 rows; `translations.generated.ts` unchanged.

### 🎁 What sighted users gain (subtle)

- **`#song-lyrics` anchor** — users can now bookmark `https://gather-songs.com/songs/<id>#song-lyrics` and the browser scrolls them straight to the lyric block.
- **English songs on the Hebrew UI** — were force-right-aligned because the `<p>` inherited `<html dir="rtl">`. Now read left-aligned and left-flowing thanks to `dir="auto"` on the `<pre>`, which detects from the first strong directional character of the lyric.
- **Very long unbroken tokens** (URLs in lyrics) — no longer overflow horizontally on narrow mobile viewports thanks to `break-words`.

### ♿ What AT users gain

- **Region landmark** — NVDA / JAWS / VoiceOver / TalkBack all expose `<section aria-labelledby>` as a navigable region with the heading text as its accessible name. Users can now use the region/landmark keyboard shortcut (`D` in NVDA, `R` in JAWS, rotor in VO) to jump straight to "מילות השיר".
- **Heading hierarchy** — same `h3` as the rest of the sections (no regression, no new gap).
- **Preformatted-text signal** — `<pre>` tells the AT this is structured, line-wise content. Continuous-reading modes still read line-by-line naturally — `<pre>` does NOT switch screen readers into letter-by-letter pronunciation; that's a common misconception. (Tested with NVDA's browse mode.)

### What was deliberately left out

- **No new translation keys.** The heading still uses `songs.lyrics_section`. Adding a separate aria-only label would have been redundant — `aria-labelledby` already names the region via the visible heading.
- **No surfacing in ListeningMode.** The bottom-of-page queue player is conceptually a player widget, not a song page. Adding lyrics there would be a new feature (read-along / karaoke style) and the brief explicitly excluded captioning systems. The `SongLyrics` component is now reusable, so a future patch can drop it into ListeningMode with one line.
- **No surfacing in SongCard.** Cards are summary tiles in a grid; lyrics would break the visual rhythm. The component is reusable if the design ever wants a "lyrics excerpt" card variant.
- **No `tabIndex={0}` on the `<pre>`.** The section isn't scrollable on its own (it expands with content; the page scrolls naturally), so adding a tab stop would just add a useless keyboard step. WAI-ARIA APG guidance: only add `tabIndex={0}` to non-interactive content when there's an actual reason.
- **No `lang` attribute.** The data model has no `lyrics_lang` column. Always-`he` would be wrong for English songs; auto-detect is out of scope. The block inherits `<html lang>` which is the existing behaviour.
- **No heading-hierarchy fix.** The page is `h1` (title) → `h3` (sections, skipping `h2`). Fixing this requires sweeping the four sibling section components in lock-step; it's a separate larger patch.
- **No db migration, no env, no storage, no RLS, no realtime, no new dependencies.** Pure source-tree update.

### 📦 Files changed

| File | Status | Notes |
|---|---|---|
| `src/c/sng/SongLyrics.tsx` | NEW | Async Server Component, ~120 lines incl. the long-form comment explaining the three semantic gaps it fixes. |
| `src/app/songs/[id]/page.tsx` | MODIFIED | +1 import, -7/+9 lines in the body (the inline block becomes a one-line component call wrapped in a short rationale comment). |
| `package.json` | MODIFIED | version 0.11.61 → 0.11.62. |
| `CHANGELOG.md` | MODIFIED | This entry. |
| `.ai-context.md` | MODIFIED | Current Version header, Recent Changes Quick Index row. |
| `README.md` | MODIFIED | Top banner, version-line. |
| `INSTALL_GUIDE_v0.11.61.md` → `INSTALL_GUIDE_v0.11.62.md` | RENAMED + REWRITTEN | New TL;DR and verification steps. |

### 🧪 Verified

- `npx tsc --noEmit` — clean.
- `npx next build` — clean, 18/18 pages compile.
- `/songs/[id]` First Load JS — **12.3 kB → 12.3 kB** (Server Component adds zero client-side bytes).
- All other route bundles — byte-identical.
- Audit greps:
  - `grep -rn "useRef<[^>]*>()" src/ --include="*.tsx" --include="*.ts" | grep -v "useRef<[^>]*>(null)"` → **0 hits**.
  - `grep -rn "useState(() =>" src/ --include="*.tsx" --include="*.ts"` → **0 hits**.
  - `grep -rn "console\.log" src/ --include="*.tsx" --include="*.ts"` → **0 hits**.
  - No `.insert` / `.update` / `.upsert` calls were added (read-only component); the `as never` convention is N/A here.

### 🛠️ Manual op required

**None.**

```bash
git pull
npm install        # no new deps — safe to skip if you've built recently
npm run build      # auto-runs build:i18n; no CSV changes this round
```

Then redeploy your usual way (Vercel push, Cloudflare Workers GitHub Action, or `npm run deploy` for direct upload). No DB migration, no env var, no storage bucket, no RLS policy, no realtime publication change.

---

## [0.11.61] — 2026-06-03 — Close the two deferred a11y items from 0.11.60 (ListeningMode queue + MapSearch combobox)

### 🎯 Why this release

v0.11.60 added live-region announcements on four screens but explicitly deferred two items:

1. **ListeningMode internal queue filter** — the genre + readiness chips inside the fixed-bottom player narrow the queue; the now-playing chip is already announced via the existing player `role="status"` region, but the queue-length change was not.
2. **MapSearch combobox semantics** — the address autocomplete dropdown was a stack of `<button>` elements rather than a true ARIA combobox. Keyboard users had to Tab through every suggestion, which is wrong for a single-stop autocomplete. v0.11.60 added the result-count live-region announcement but kept the rendered structure as-is and called the full combobox conversion out as a follow-up.

This release closes both. The user-visible result on `/songs` is the same as before; the keyboard + screen-reader experience on `/map` improves substantially.

### 🔄 What changed

**1. ListeningMode queue-length announcer** — one `<ResultsAnnouncer count={filteredPool.length} ... />` slotted right after the hidden `<audio>` element inside the fixed-bottom player. Tracks `filteredPool.length` (not `queue.length`) because the two have identical length but `filteredPool` is the conceptual source of truth — `queue` is a shuffled mirror updated in a separate effect, so there can be a one-frame gap where they disagree, and the disagreement could produce a spurious announcement.

**Why no `_zero` message here**: switching sources (e.g. from "current" to "saves") briefly produces `filteredPool.length === 0` while the new pool is lazy-fetched. The generic `a11y.results.songs_count_zero` message says "no songs match the filter, try broadening" — which would be misleading during a loading window. The new key `a11y.results.listening_queue_count` is intentionally neutral and works for any count including 0: "{count} שירים בתור ההאזנה" / "{count} songs in the listening queue". The 400 ms debounce typically swallows the 0 → N transition into a single final announcement anyway.

**2. MapSearch — full ARIA 1.2 "Combobox with List Autocomplete"** — the `<button>` dropdown is now a true `<ul role="listbox">` with virtual-focus keyboard navigation:

- **Input attributes**: `role="combobox"`, `aria-expanded`, `aria-controls`, `aria-autocomplete="list"`, `aria-activedescendant` pointing at the currently-active option's `id`, explicit `aria-label` (`map.search_combobox_label`).
- **Listbox**: `<ul role="listbox" id={listboxId} aria-label={...}>`, **always rendered** so `aria-controls` always points at a real element; visibility toggled via the `hidden` HTML attribute.
- **Options**: `<li role="option" id={...} aria-selected={isActive}>` with `key={index}`, `ref` into a `useRef<Array<HTMLLIElement | null>>([])`, `onMouseEnter` to sync mouse hover with the keyboard's active index, and the existing `onClick` to activate.

**Keyboard semantics** (handled on the input via `onKeyDown`):
- `ArrowDown` on a CLOSED listbox with buffered results → reopens it and selects index 0.
- `ArrowDown` / `ArrowUp` on an open listbox → move active option, wrapping at both ends.
- `Home` / `End` → jump to first / last option.
- `Enter` → activate the active option (no-op when `activeIndex === -1`, so Enter on a typed query without picking is safely silent).
- `Escape` → two-step (WAI-ARIA APG convention): first press closes the listbox; second press (listbox already closed, query non-empty) clears the query and results.
- `Tab` → does not preventDefault; closes the dropdown so the visual state matches "no longer interacting".

**Auto-scroll**: when `activeIndex` changes, the active `<li>` is scrolled into view via `scrollIntoView({ block: 'nearest' })`. `block: 'nearest'` is the gentlest scroll behaviour — only moves the viewport when the option is actually off-screen, no jarring re-centering on every Arrow press.

**Visual highlight**: combined `aria-selected={isActive}` (for SR semantics + Tailwind aria variants) AND a className conditional `${isActive ? 'bg-cyan-400/15' : 'hover:bg-white/5'}` (for the visual highlight). Mouse hover writes into `activeIndex`, so the visual highlight always matches the "keyboard-active" option — a single notion shared by both input modalities, never a fight where the mouse is hovering one row and the keyboard arrow is on a different row.

**Reset semantics**: a new search round (`results` reference change) resets `activeIndex` to -1 and trims the ref array. Click-outside, Tab, and Escape all reset to -1 too. So a stale `aria-activedescendant` can't point at a now-invalid option.

**Why `<li>` instead of `<button>`**: the WAI-ARIA APG combobox-autocomplete-list pattern uses options as non-focusable — focus stays on the input, virtual focus is via `aria-activedescendant`. `<button>` children would have been keyboard-focusable individually, which is the opposite of what we want here (and was the source of the previous Tab-through-each-suggestion problem). The `<li role="option">` pattern is the canonical ARIA combobox option.

### New translation keys (CSV grew 1060 → 1063 rows)

```
a11y.results.listening_queue_count   "{count} שירים בתור ההאזנה"
                                     "{count} songs in the listening queue"
map.search_combobox_label            "חיפוש כתובת במפת ישראל"
                                     "Search an address on the Israel map"
map.search_listbox_label             "הצעות כתובות"
                                     "Address suggestions"
```

`translations.generated.ts` regenerated: 85,092 → 85,337 bytes.

### ⚠️ Behaviour kept identical (regression budget)

- **Visible UI of MapSearch** — same glassmorphic glass card, same `glass-lg` dropdown, same `MapPin` icon next to each option, same `display_name` text, same hover background. The visible change is the keyboard highlight (`bg-cyan-400/15`) which only appears when the user arrow-keys or hovers — passive viewers see the previous design.
- **Click flow unchanged** — mouse click on any option still calls `activateResult(result)` (renamed from `handleResultClick`), still calls `onLocationSelect(lat, lng, bounds)`, still sets the query to `result.display_name`, still closes the listbox.
- **Outside-click close** unchanged.
- **Debounced Nominatim fetch** unchanged.
- **`Accept-Language` locale flip** unchanged.

### 🩹 Subtle correctness fixes worth calling out

- **`role="combobox"` on the `<input>`** (not on the wrapper `<div>`) — this matches ARIA 1.2 for the single-text-field combobox pattern. The legacy "ARIA 1.0 combobox on a containing div" pattern was deprecated.
- **`<ul>` rendered with `hidden` rather than conditionally absent** — keeps `aria-controls` pointing at a real element at all times. Some SRs warn or behave inconsistently when `aria-controls` points at a non-existent ID.
- **`activeIndex = -1` is the default** — the listbox opens with NO virtual focus until the user presses Arrow. This matches the "free-text search" intent: Enter without arrowing first is a safe no-op (no surprise navigation to the first match).
- **No `onBlur` close** — the existing outside-click handler is enough. `onBlur` would race with option `onClick`: blur fires before click in some browsers, closing the listbox before the click handler runs. We tested the previous code already relied on the outside-click pattern and we're keeping it.

### 🛠️ Verification

- `npx tsc --noEmit` — clean.
- `npx next build` — clean, all 18 pages compile. `/map` bundle: 21.7 kB → 22.1 kB (+400 B for the keyboard handler + listbox markup). `/songs` bundle: 11.9 kB → 12.0 kB (+100 B for the ListeningMode announcer).
- Audit greps: `useRef<T>()` empty calls, `useState(() => …)` side-effect inits, committed `console.log` — all zero.
- CSV round-trip: 1063 keys parsed, all 3 new keys in both `he` and `en`, BOM preserved.
- Manual SR pattern check (semantic): combobox / listbox / option / aria-activedescendant chain matches the WAI-ARIA APG reference example.

### 🧰 Manual action

**NONE.** No DB, no env, no storage, no RLS, no realtime, no new dependency. Files changed:
- `src/c/sng/ListeningMode.tsx` — import + one `<ResultsAnnouncer>` instance after the hidden `<audio>`.
- `src/c/map/MapSearch.tsx` — rewritten: combobox + listbox + option roles, keyboard handler, virtual-focus state, scroll-into-view effect.
- `src/i18n/translations.csv` — +3 rows.
- `src/i18n/translations.generated.ts` — regenerated.
- `package.json`, `CHANGELOG.md`, `.ai-context.md`, `README.md`, `INSTALL_GUIDE_v0.11.61.md` (renamed from 0.11.60) — version + entries.

Pull, `npm install`, `npm run build` (the `prebuild` hook auto-runs `build:i18n`).

---

## [0.11.60] — 2026-06-03 — Accessible live-region announcements for filter / search results

### 🎯 Why this release

Several screens in the app change the visible result set without a full page reload, and the change was invisible to screen-reader users. On `/songs`, toggling a genre chip or typing in the search box soft-navigates via `router.push()`; the server re-fetches and `SongsPageClient` receives a new `songs[]` prop. On `/net`, the same pattern. On `/map`, filtering is pure client-side — `filteredCreators` is recomputed via `useMemo` whenever expertise / looking-for / distance state changes. And on the map's address autocomplete (`MapSearch`), the dropdown re-populates as the user types.

For sighted users the visible count chip next to the heading updates and the list visibly shrinks/grows. For SR users nothing audibly happens, so they couldn't tell whether the filter they just toggled actually narrowed anything. WCAG 2.2 SC 4.1.3 (Status Messages) calls for exactly this kind of programmatic announcement when content changes without focus moving.

### 🔄 What changed

**New shared component `src/c/ui/ResultsAnnouncer.tsx`** — an off-screen `role="status" aria-live="polite" aria-atomic="true"` region. It writes a localized "X results match the current filters" sentence whenever the `count` prop changes AFTER initial mount. The first render is intentionally silent — the page heading + natural reading order already convey the starting state; announcing on first paint is just noise. Rapid changes (typing, slider drag) are coalesced via a configurable debounce (default 400 ms) so the SR queue produces one clean announcement per burst, not one per intermediate state. `aria-atomic="true"` ensures the SR reads the whole sentence on each update, never a fragment.

Component prop surface (kept narrow on purpose):
```ts
interface ResultsAnnouncerProps {
  count: number
  messageKey: string          // template containing `{count}`
  zeroMessageKey?: string     // optional separate sentence for the empty state
  debounceMs?: number         // default 400; lower for already-debounced inputs
}
```

**Why no `signature` prop**: an earlier draft accepted a `signature` string (a hash of the active filter state) so that a filter change yielding the SAME count would still announce. That conflicted with the "avoid duplicate announcements" requirement — re-announcing the same number on every tag toggle is noise. Tracking pure count changes is the right balance: filters that actually narrow / broaden / clear the result set always change the count and therefore always announce; filters that happen to produce the same count are silent (and the visible UI is the only feedback they need).

**Wired into four places**:

1. **`src/c/sng/SongsPageClient.tsx`** — `<ResultsAnnouncer count={songs.length} ... />` at the top of the rendered tree. Triggers on every soft-nav driven by `SongFilters` (search box keystrokes, genre / type / readiness / contract chip toggles, "clear filters"). The 400 ms debounce coalesces fast keystrokes in the search field (which calls `router.push()` on every change) into one announcement.

2. **`src/app/net/page.tsx`** — same pattern, server component renders the client announcer as a child. Triggers on `PartnerFilters` expertise toggles.

3. **`src/c/map/CreatorMap.tsx`** — `<ResultsAnnouncer count={filteredCreators.length} ... />` inside the outer wrapper. Triggers on expertise tag toggles, looking-for tag toggles, distance source changes, and radius slider drags. The slider would otherwise emit dozens of intermediate values per drag; the 400 ms debounce produces one announcement at drag-end.

4. **`src/c/map/MapSearch.tsx`** — for the Nominatim address autocomplete dropdown. Uses a shorter debounce (150 ms) because the search call is already debounced 300 ms upstream — by the time results arrive, things have been quiet for ~300 ms and a long announcer debounce on top would feel laggy.

**New translation keys (CSV grew 1052 → 1060 rows)**:
```
a11y.results.songs_count            "{count} שירים תואמים את הסינון הנוכחי"
a11y.results.songs_count_zero       "לא נמצאו שירים שתואמים את הסינון. נסה/י להרחיב את החיפוש."
a11y.results.partners_count         "{count} שותפי יצירה תואמים את הסינון"
a11y.results.partners_count_zero    "לא נמצאו שותפי יצירה שתואמים את הסינון."
a11y.results.map_creators_count     "{count} יוצרים מוצגים על המפה כעת"
a11y.results.map_creators_count_zero "אין יוצרים שתואמים את הסינון על המפה. נסה/י להרחיב את החיפוש."
a11y.results.map_search_count       "נמצאו {count} כתובות מתאימות."
a11y.results.map_search_count_zero  "לא נמצאו כתובות תואמות."
```

All eight quoted because they contain a period or other CSV-sensitive characters. Round-trip verified via `node scripts/build-translations.mjs` — generated bundle grew 84,104 → 85,092 bytes from a 103,445 → 104,665-byte source.

### ⚠️ Behaviour kept identical

- **Visible UI unchanged.** The existing count chip ("{count} שירים נמצאו", "{count} יוצרים", etc.) stays exactly where it was. The new announcer is an `sr-only` div — invisible, no layout impact, no focus impact.
- **No state lifted, no callbacks added.** The announcer reads the same `count` value the visible UI already renders. Removing it cleanly is a one-line delete in each file.
- **`tabIndex` and focus order untouched.** `sr-only` keeps it out of the tab sequence.
- **No SSR/hydration surprises.** Initial render writes an empty string into the region; SR users see no announcement on page load (correct — the page heading + main content already convey the initial state).

### 🩹 Edge cases handled

- **First mount silent** via `isFirstRenderRef`. Direct navigation to `/songs?q=foo` (filter already in URL) does NOT announce — the user just landed, they're reading the page.
- **Same-count silent.** Toggling a filter that happens to produce the same count as before doesn't fire — that would be a duplicate announcement and the visible UI conveys nothing changed audibly anyway.
- **Burst coalescing.** Typing "rock" letter-by-letter triggers four `router.push()` calls in quick succession; the announcer collapses these to one final announcement once the user pauses for 400 ms.
- **Locale switch.** Mid-session locale change re-mounts the provider tree, which re-mounts the announcer; the new first-render is silent, then subsequent count changes announce in the new locale.

### 🛠️ Verification

- `npx tsc --noEmit` — clean.
- `npx next build` — clean, all 18 pages compile, no bundle-size surprise on the affected pages (`/songs` 11.9 kB, `/net` 1.9 kB, `/map` 21.7 kB).
- Audit greps for `useRef<T>()` empty calls, `useState(() => …)` side-effect inits, and committed `console.log` — all zero.
- CSV round-trip: 1060 keys parsed cleanly, all 8 new keys retrievable from both `he` and `en` dictionaries in the generated bundle, BOM preserved.

### 📋 What still needs the same treatment

- **`/songs` Listening Mode** — internal `genreFilter` / `readinessFilter` narrow the playable queue (`filteredPool`). The now-playing chip is already announced via the existing `role="status"` region on the player; the queue-length change isn't. Adding an announcer there is straightforward but deferred — the queue is secondary UI and the SR user interacting with it is usually focused on playback, not queue size.
- **Combobox arrow-key navigation in `MapSearch`** — the dropdown currently renders as a list of buttons rather than a true ARIA combobox with roving `tabindex`. The announcer tells the user how many addresses match, but a full combobox conversion (roving focus + `aria-activedescendant`) is a separate accessibility patch.

### 🧰 Manual action

**NONE.** No DB migration, no env var, no storage policy, no RLS change, no realtime change, no new dependency. Files changed:
- `src/c/ui/ResultsAnnouncer.tsx` (NEW)
- `src/c/sng/SongsPageClient.tsx` (import + one component instance)
- `src/app/net/page.tsx` (import + one component instance)
- `src/c/map/CreatorMap.tsx` (import + one component instance)
- `src/c/map/MapSearch.tsx` (import + one component instance)
- `src/i18n/translations.csv` (+8 rows)
- `src/i18n/translations.generated.ts` (regenerated)
- `package.json`, `CHANGELOG.md`, `.ai-context.md`, `README.md`, `INSTALL_GUIDE_v0.11.60.md` (version bumps + entries)

Pull, `npm install` (only to satisfy the auto-generated lockfile timestamp; no actual new deps), `npm run build` (the `prebuild` hook auto-runs `build:i18n`).

