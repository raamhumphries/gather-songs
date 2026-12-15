# Open Issues (Not Code Bugs)

> **Extracted from `.ai-context.md` during v0.11.82 docs reorg.** These are blockers, missing prerequisites, or operational tasks that require the maintainer to act — not bugs in the code. Track additions here whenever a code path needs an external dependency (a Supabase project, an OAuth config, an env var from a third-party service).

> **v0.11.86** — every issue here is an operator task (👤) with a
> permanent step-by-step guide under [`../operator-tasks/`](../operator-tasks/)
> and a row on [`status-board.md`](./status-board.md). Per operator
> request, these are **deferred**: releases keep working on Claude-only
> items and do not wait on them.

---

### ✅ Ratings never update averages / counts — creator AND song (reported v0.11.88) — OT-6 — RESOLVED 2026-12-15
**Closed: the operator ran `m019` on 2026-12-15** and the recompute took
effect — `verify-all-done.sql` returned "ratings are counted now = yes",
and the one creator review in the database, stored since before the fix and
never counted, now shows a `review_count` of 1. Root cause: §0.11.89-A.
Original note:
The stats triggers `update_creator_review_stats` (m013) and
`update_song_rating_stats` (schema.sql) run with the rater's privileges
(no `SECURITY DEFINER`) and try to UPDATE another user's `profiles` /
`songs` row; the owner-only UPDATE policies filter that silently. Rating
rows are stored, but averages and counts never change. The fix is a
migration (`m019`, written in v0.11.89) that the operator runs once in the
Supabase SQL Editor — guide OT-6. Details:
[`../design/ui-improvements.md`](../design/ui-improvements.md).

### ✅ Creator map shows "API KEY REQUIRED" instead of a basemap (reported v0.11.88) — U-1 — RESOLVED in v0.11.89
Fixed in code (keyless OpenStreetMap + failover, `src/c/map/basemaps.ts`;
§0.11.89-B); live once v0.11.89 is merged. Original note:
CARTO's basemap CDN (`basemaps.cartocdn.com/dark_all/…`, used by
`src/c/map/useLeafletMap.ts`) now serves an "API KEY REQUIRED" tile for
keyless requests, so the map shows markers on a placeholder pattern. Not
an operator task: the fix is Claude-only (status-board **U-1**, switch to
keyless OpenStreetMap tiles). An optional provider key for a nicer dark
style is **OT-5**. Details: [`../design/ui-improvements.md`](../design/ui-improvements.md).

### Email delivery not yet confirmed — Resend + DNS + Supabase SMTP (v0.11.85) — OT-1
The v0.11.85 code (resend-confirmation button + spam hint) is live, but real email delivery depends on operator setup that has not been confirmed done: Resend account, `gather-songs.com` DNS records in Cloudflare (DNS only / grey cloud), Supabase SMTP settings, "Confirm email" ON, Hebrew templates installed. Until then, email signups see "check your email" and no email arrives (Supabase's built-in dev SMTP is 4/hour and non-production). Diagnosis: [`../root-cause-log/entries.md`](../root-cause-log/entries.md) §0.11.85-A. Guide: [`../operator-tasks/OT-1-email-delivery-resend.md`](../operator-tasks/OT-1-email-delivery-resend.md). Google sign-in is unaffected by this (but see OT-2 below).

### Vitest stubs need a `gather-songs-test` Supabase project (v0.11.77) — OT-3
`src/test/profile-trigger.test.ts` and `src/test/rls-isolation.test.ts` are stubs with all `it.skip`. They document the invariants we want to enforce (handle_new_user trigger seeds both `profiles` AND `profile_private`; cross-user RLS isolation across profile_private / songs / messages / profiles) but can't run without a real Supabase. Action required: provision a dedicated Supabase project (or Supabase Local Dev container), apply `db/m*.sql` to it, wire `TEST_SUPABASE_URL` + `TEST_SUPABASE_SERVICE_KEY` via `.env.test` (gitignored), then un-skip the tests in dependency order — `profile-trigger` first (since RLS tests rely on the trigger having seeded the rows). The two stub files contain commented prerequisites for whoever does this. Guide (v0.11.86): [`../operator-tasks/OT-3-test-supabase-project.md`](../operator-tasks/OT-3-test-supabase-project.md).

### Google OAuth login works only for the project owner — OT-2
Most likely cause: Google Cloud OAuth Consent Screen is in **Testing** mode (whitelists test users only). Action required in Google Cloud Console + Supabase Auth Redirect URLs. The exact steps used to live in `INSTALL_GUIDE_v0.11.35.md` (since rotated out); as of v0.11.86 they live permanently in [`../operator-tasks/OT-2-google-oauth-publish.md`](../operator-tasks/OT-2-google-oauth-publish.md).

This is **not** in code — `AuthModal.tsx` uses the standard Supabase OAuth flow and works correctly.
