# INSTALL GUIDE — v0.11.74 (PATCH SECURITY)

> **Type:** Security patch release.
> **Manual op required:** YES — one DB migration (`db/m018_profiles_rls_hardening.sql`).
> **DB backup recommended:** YES, before running the migration.
> **Env / buckets / storage policies / new dependencies:** NONE.
> **Upgrading from 0.11.73 → 0.11.74:** run migration m018, then deploy frontend.

This release closes four security findings from an external code review. It is the highest-priority release since the project went to production: all four fixes block real exploit paths. **Do NOT delay this deployment** if your environment is currently live.

---

## What this patch does

| # | Issue | What changes |
|---|---|---|
| 1a | Anon could SELECT `phone` / `map_lat` / `map_lng` from `profiles` even when the user did NOT opt in (the WHERE filter was application-side only). | Splits sensitive columns to a new owner-only `profile_private` table; replaces the `/map` page's vulnerable query with a `public_map_creators` view that enforces opt-in at the DB level; adds an `update_my_map_location()` RPC for atomic two-table UPDATEs. |
| 1b | `/auth/callback?next=<anything>` was unsanitised — an attacker could craft a phishing link that bounces users to `evil.com` after sign-in. | New shared validator `src/lib/auth-redirect.ts::sanitizeAuthRedirect()`; applied at read AND at composition; in-page modal uses the same helper now. |
| 1c | CreatorMap popup embedded `avatar_url` into `style="background:url('...')"`; `escapeHtml` didn't escape `'` and didn't reject `javascript:` URLs. | Extended `escapeHtml` with `'` → `&#x27;`; new `safeUrlForCss(raw)` URL-scheme validator gating the CSS embed. |
| 1d | `ListeningMode` rendered `t('listening.queue_size')` via `dangerouslySetInnerHTML` (the translation embedded `<strong>{count}</strong>`). A malicious or careless CSV edit could inject HTML. | Translation split into `listening.queue_prefix` + `_suffix` rows; native `<strong>{count}</strong>` JSX node between them; `dangerouslySetInnerHTML` removed. |

---

## Step-by-step

### 1. Take a DB backup

Open your Supabase project → **Database → Backups → Create backup**. Wait until the backup completes (1–2 minutes for small DBs).

The migration is wrapped in `BEGIN ... COMMIT` with an internal `RAISE EXCEPTION` verification block, so partial failures roll back automatically. The backup is belt-and-braces for any data-moving migration; it costs essentially nothing and protects against the rare cases the transaction can't catch (e.g., a Supabase outage mid-COMMIT).

### 2. Run the migration

Open **Supabase Dashboard → SQL Editor → New query**.

Paste the entire contents of `db/m018_profiles_rls_hardening.sql` and click **Run**. Expected output: `Success. No rows returned.` (the migration ends with `COMMIT;` and no SELECT).

If you see a `RAISE EXCEPTION` line in the error output, the verification block triggered (row count mismatch between `profiles` and `profile_private`). The migration rolled back; the DB is in its pre-migration state. Investigate the cause (most likely an unusual RLS hardening on `profile_private` blocking the seed INSERT) and re-run. The migration is idempotent — running it again after a failure is safe.

### 3. Verify the migration succeeded

Run these four queries one by one in the SQL Editor. Each should return what's noted in the comment.

```sql
-- (1) Row counts match
SELECT
  (SELECT COUNT(*) FROM public.profiles)        AS profiles_count,
  (SELECT COUNT(*) FROM public.profile_private) AS private_count;
-- Expect both numbers EQUAL.

-- (2) Sensitive columns are gone from profiles
SELECT column_name FROM information_schema.columns
 WHERE table_schema = 'public' AND table_name = 'profiles'
 ORDER BY ordinal_position;
-- Expect: id, username, display_name, bio, avatar_url, city,
--         website_url, youtube_url, spotify_url, instagram_url,
--         soundcloud_url, show_on_map, average_review, review_count,
--         created_at, updated_at
-- (NO phone, NO email_public, NO phone_public, NO map_lat, NO map_lng,
--  NO map_location_label)

-- (3) The view is queryable from anon
SET ROLE anon;
SELECT count(*) FROM public.public_map_creators;
RESET ROLE;
-- Expect a non-negative number (0 if no users have opted in yet).

-- (4) profile_private RLS denies anon SELECT
SET ROLE anon;
SELECT count(*) FROM public.profile_private;
RESET ROLE;
-- Expect: 0  (RLS filters every row out — anon never has auth.uid()).
```

If any verification fails, **DO NOT deploy the frontend** until you resolve the issue. The frontend depends on `public_map_creators` existing and being readable, AND on `profile_private` being populated (the `update_my_map_location` RPC's upsert covers missing rows defensively, but the map page's self-fetch expects a row to be there).

### 4. Deploy the frontend

```bash
git pull
npm install           # no new dependencies, but lockfile may have moved
npm run build         # local sanity check (optional)
npm run deploy        # or your usual deploy command
```

Cloudflare Workers Builds dashboard users: no change to the Build command; the project still builds via `npm run build:cloudflare` (set in v0.11.55).

---

## What did NOT change

| Surface | Status |
|---|---|
| Environment variables | unchanged (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`; `SUPABASE_SERVICE_ROLE_KEY` still optional) |
| Storage buckets | unchanged (`avatars`, `song-covers`, `song-files`, `suggestion-files`) |
| Storage policies (`db/pol.sql`) | unchanged |
| Supabase realtime publications | unchanged |
| External services (Nominatim, Suno CDN, YouTube IFrame, Spotify embed) | unchanged |
| Dependencies (`package.json`) | unchanged |
| RLS on tables other than `profiles` and the new `profile_private` | unchanged |
| Translations (besides the queue_prefix/suffix split) | unchanged |
| Bundle sizes per route | byte-identical to v0.11.73 |

---

## Rollback procedure (if you must)

Option A is designed as a one-way architectural improvement; rollback is a manual recovery path, not a routine operation.

If you absolutely need to revert v0.11.74 to v0.11.73:

1. Restore the DB backup taken in Step 1. This restores `profiles` to its pre-migration shape (with all six sensitive columns back) and removes the new `profile_private` table, the `public_map_creators` view, and the `update_my_map_location` RPC. Note that any rows inserted into `profile_private` after the migration AND not present in the backup will be lost.
2. Deploy the v0.11.73 frontend from `gather-songs-v0_11_73.zip` (or `git checkout v0.11.73`).
3. The four security holes are now open again. This is a stopgap; the patch must be re-applied.

Asymmetric rollback (DB only OR frontend only) is NOT supported and will produce 500 errors on `/map` and the profile edit form. Either roll BOTH back together OR roll forward.

---

## Open follow-ups carried to v0.11.75

These were originally planned for v0.11.74 but got bumped by the security patch:

- **v0.11.75** — Locale-aware in-app `<Link>` references (`<Link href="/songs">` on `/en/...` should auto-prefix to `/en/songs`).
- **v0.11.76** — Documentation archive split (`CHANGELOG.md`, `.ai-context.md` grew large enough that an archive file would help LLM context usage).
- **v0.11.77** — Error monitoring + Vitest test scaffold.
- **v0.11.78** — File splitting refactor (`CreatorMap.tsx`, `ListeningMode.tsx`).
- **v0.11.79+** — Profile dynamic OG images and other feature work.

See `.ai-context.md`'s Quick Index for the longer-term roadmap.
