# INSTALL GUIDE — v0.11.77

**Version:** 0.11.77 — EN-button hotfix + Vitest scaffold
**Released:** 2026-06-06
**Manual op:** NONE
**DB migration:** NONE
**Env vars:** NONE new
**Storage policy changes:** NONE
**New dependencies:** YES (devDependencies only — vitest + supporting packages)

---

## What this release contains

Two coordinated pieces of work shipped together:

**(A) Hotfix — language switch button.** A user reported the EN button on the language selector "does nothing" — clicking left the page unchanged, with no visible response. Root cause: v0.11.72's `setLocale` combined a Server Action with `router.push` inside React 19's `startTransition(asyncFn)`. On Cloudflare Workers via OpenNext, that combo can leave the transition pending forever, locking the button in its disabled state. Documented as §0.11.77-A in the Root-Cause Log.

The fix in `src/i18n/I18nProvider.tsx` rewrites `setLocale` to bypass every layer that was implicated:

  - Cookie written directly via `document.cookie` (the cookie is `HttpOnly:false` by design).
  - Navigation via `window.location.assign(url)` instead of `router.push` — full page reload, guaranteed to work across every environment.
  - Plain `useState` for the loading state instead of `useTransition`.

Trade-off: a full page reload (~100-300ms) replaces the RSC swap. For a deliberate, rare action like language switching, this is acceptable in exchange for guaranteed-to-work reliability.

**(B) Vitest test scaffold.** Establishes the test discipline baseline so future regressions can be caught before they ship.

  - `vitest.config.ts` — happy-dom environment, `@` aliased to `./src`.
  - `src/test/setup.ts` — minimal, `vi.clearAllMocks()` between tests.
  - `src/test/migration-idempotency.test.ts` — 19 passing tests; static SQL inspection across all 18 migration files in `db/m*.sql`.
  - `src/test/locale-path.test.ts` — 16 passing tests; pins the contract of `localePath()` from `src/lib/seo.ts`.
  - `src/test/profile-trigger.test.ts` — STUB; 3 `it.skip` tests documenting the handle_new_user trigger invariants.
  - `src/test/rls-isolation.test.ts` — STUB; 13 `it.skip` tests organised by table.

The two stub files need a `gather-songs-test` Supabase project to un-skip — logged as a new Open Issue in `.ai-context.md`.

---

## Upgrade steps (from v0.11.76)

1. Pull the release:
   ```bash
   git pull
   ```

2. Install the new devDependencies (vitest stack):
   ```bash
   npm install
   ```

3. Build:
   ```bash
   npm run build
   ```

4. (Optional but recommended) run the test suite to verify it works locally:
   ```bash
   npm test
   ```
   Expected output: 35 passed (19 migration-idempotency + 16 locale-path) / 16 skipped (the two stub files) / 0 failed.

5. Deploy via the usual `npm run deploy` (Cloudflare) or your platform's flow.

---

## Verification after deploy

**Manual smoke-test the hotfix:**

1. Open the deployed site in a fresh browser window (or incognito).
2. Land on the Hebrew home page (`/`).
3. Click the **EN** button in the LanguageSelector (Navbar header on desktop, hamburger menu on mobile).
4. Expected behaviour:
   - URL changes from `/` to `/en` (visible in address bar).
   - Page content switches to English (header, hero copy, footer).
   - `<html lang="en" dir="ltr">` (visible in browser DevTools).
5. Click **HE** to return — URL goes back to `/`, page renders in Hebrew, `<html lang="he" dir="rtl">`.

**If the smoke-test fails**: open browser DevTools → Network tab → record a Hard Reload of the page, then click EN. The Network tab should show:
  - A GET request to `/en` (the full-page navigation we use now).
  - Response status 200.
  - Response cookie `gather_locale=en`.
  - The HTML response carries `<html lang="en" dir="ltr">`.

If any of these is missing, file an issue with the Network tab export.

**Test suite verification (optional):**
```bash
npm test
```
Expected:
```
 ✓ src/test/migration-idempotency.test.ts (19 tests)
 ✓ src/test/locale-path.test.ts (16 tests)
 ↓ src/test/rls-isolation.test.ts (13 tests | 13 skipped)
 ↓ src/test/profile-trigger.test.ts (3 tests | 3 skipped)

 Test Files  2 passed | 2 skipped (4)
      Tests  35 passed | 16 skipped (51)
```

---

## Rollback

If something goes wrong after deploy:

```bash
git checkout v0.11.76
npm install
npm run build
# deploy
```

No data migration was performed in v0.11.77, so rolling back the code is safe — there's no schema state to undo. The locale cookie that v0.11.77 writes (via `document.cookie`) has the exact same name/value/attributes as the cookie v0.11.76's Server Action wrote, so users' existing cookies remain valid across the rollback.

---

## Deferred to v0.11.78

The original v0.11.77 brief asked for two things: monitoring + tests. The test scaffold shipped; monitoring was deliberately deferred because the PROMPT mandates a research-driven comparison of six providers (Sentry / Highlight / Axiom / Better Stack / Baselime / Hyperdx) plus the operator's choice before any integration. That work moves to v0.11.78 as primary brief.
