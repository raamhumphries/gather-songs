# 🎵 Gather Songs — Full Setup Guide

**Version 0.11.146** | Next.js 16 + Supabase + **Cloudflare Workers (OpenNext)**

> 🇮🇱 **Israeli Music Creators Platform** — Hebrew-first RTL, English at `/en/…`
> via middleware rewrite.

---

## 📍 Where things are

- **Setup guide** (this file, below) — Step 1 Supabase, Step 2 GitHub,
  Step 3 Cloudflare Workers, Step 4 local dev.
- **[`docs/INDEX.md`](./docs/INDEX.md)** — master navigator for the
  full project documentation (what changed in v0.11.82).
- **[`docs/changelog/INDEX.md`](./docs/changelog/INDEX.md)** — full
  release history, one file per release.
- **[`docs/operational/status-board.md`](./docs/operational/status-board.md)** —
  🧭 where the project stands: done / what Claude does next / what
  waits on the operator (v0.11.86, Convention #24).
- **[`docs/operator-tasks/`](./docs/operator-tasks/)** — permanent
  step-by-step guides for the operator's pending tasks (`OT-N`), and `WORKDAY.md` — all of them in one batch day.
- **[`docs/changelog/v0-11-146.md`](./docs/changelog/v0-11-146.md)** —
  latest release notes (PW-2: the recovery link that came back in a fragment).
- **[`INSTALL_GUIDE_v0.11.146.md`](./INSTALL_GUIDE_v0.11.146.md)** —
  upgrade guide for existing operators (this release: deploy and retest the reset link; OT-25 from 0.11.144 is still a two-minute safety net).
- **[`CONTINUATION_PROMPT_v0.11.146.md`](./CONTINUATION_PROMPT_v0.11.146.md)** —
  handoff for a new AI chat: context, where things are, what's next.

> Historical release notices that used to live at the top of this
> file have moved to `docs/changelog/` per Convention #22 (history
> is split, not shortened; see
> [`docs/conventions/documentation.md`](./docs/conventions/documentation.md)).

---

## Step 1 — Supabase (Database and Auth)

### 1.1 Create a Project
1. [supabase.com](https://supabase.com) → **New Project**
2. Name: `gather-songs` | Region: **West EU (Ireland)**
3. Wait ~2 minutes

### 1.2 Run the Schema
**SQL Editor → New query** → open `db/schema.sql` → copy all → **Run**

### 1.3 Run Migrations
After the schema, run **each** `db/m*.sql` file **separately** in order (fresh install: only `m003`+`m006`+`m007`+`m008`+`m009`+`m010`+`m011`+`m012`+`m013`+`m014`+`m015`+`m016`+`m017`+`m018`+`m019` — v0.11.89 added `m018`, which this list had been missing since v0.11.74; upgrading from 0.11.88 → 0.11.89: only `m019` (guide: `docs/operator-tasks/OT-6-run-m019.md`); upgrading from 0.11.65 → 0.11.66: **no new migration** — 0.11.66 is a pure source-tree update (heading hierarchy + DOM order on the song detail page); upgrading from 0.11.64 → 0.11.65: **no new migration** — 0.11.65 is a pure source-tree update (split `<SongLyrics>` + ListeningMode panel); upgrading from 0.11.63 → 0.11.64: **no new migration** — 0.11.64 is a pure source-tree update inside `<SongLyrics>`; upgrading from 0.11.62 → 0.11.63: only `m017`; upgrading from 0.11.50 → 0.11.62: **no new migration** — every release in that window was pure source-tree; upgrading from 0.11.49 → 0.11.50: only `m016`; upgrading from 0.11.47 → 0.11.49: **no new migration** — 0.11.48 and 0.11.49 are both pure client-side; upgrading from 0.11.46 → 0.11.49: **no new migration**; upgrading from 0.11.45 → 0.11.49: **no new migration**; upgrading from 0.11.44 → 0.11.49: only `m015`):

| File | Purpose |
|---|---|
| `m001.sql` | `handle_new_user` trigger (auto profile creation) |
| `m002_public_song_files_select.sql` | Guests can listen to public songs |
| `m003_fix_handle_new_user.sql` | Critical `search_path` fix for trigger |
| `m004_song_lyrics.sql` | `lyrics` column in songs table |
| `m005_suggestion_file_enum.sql` | `file` value in suggestion enum |
| `m006_messages_realtime.sql` | Realtime for messages table (0.11.31) |
| `m007_message_notification_trigger.sql` | Auto-creates a notification for each incoming message (0.11.32) |
| `m008_notifications_realtime.sql` | Realtime for notifications table (0.11.32) |
| `m009_lock_song_immutable_fields.sql` | New in 0.11.40 — BEFORE UPDATE trigger that silently restores `songs.created_at` and `songs.owner_id` from the OLD row, so no client write path can rewrite the upload date or transfer ownership. |
| `m010_creator_teams.sql` | New in 0.11.41 — adds `creator_teams` and `creator_team_members` tables with full RLS (owner-only) and an owner-lock trigger. Backs the Team Selection feature on the Creator Map. |
| `m011_song_suggestion_notification_trigger.sql` | New in 0.11.42 — AFTER INSERT trigger on `song_suggestions` that creates a `new_suggestion` notification for the song owner. Title carries the song name; body carries the author + content-type + preview. |
| `m012_song_rating_notification_trigger.sql` | New in 0.11.42 — AFTER INSERT trigger on `song_ratings` that creates a `new_rating` notification for the song owner. INSERT-only by design (re-rating goes through UPDATE and intentionally doesn't re-notify). |
| `m013_creator_reviews.sql` | New in 0.11.42 — creates the `creator_reviews` table (public 1–5 star + ≤1000-char text reviews of creator profiles), the cached `profiles.average_review` + `profiles.review_count` columns, three triggers (updated_at, stats aggregator, notification), four RLS policies, and adds the table to the `supabase_realtime` publication. Also adds `'new_creator_review'` to `notification_type_enum` — that statement runs OUTSIDE a transaction (Postgres requirement); the file handles the split correctly when pasted whole. |
| `m014_song_production_checklist.sql` | New in 0.11.43 — adds the `checklist_status_enum` (pending / in_progress / done) and the `song_production_checklist` table that holds the owner-managed list of professionals + production steps for each song. Includes three indexes (primary access pattern, future "tasks assigned to me", future open-task dashboard), an `updated_at` trigger, and **four strict owner-only RLS policies**: SELECT inherits the parent song's `is_public` (public songs' checklists are publicly visible — transparency signal; private songs' checklists are owner-only); INSERT / UPDATE / DELETE all require an EXISTS sub-select on `songs.owner_id = auth.uid()`. No new buckets, no env vars. |
| **`m015_song_suno_url.sql`** | **New in 0.11.45** — adds the nullable `suno_url TEXT` column to `public.songs` so the upload + edit flows can store a Suno share URL alongside `youtube_url` and `spotify_url`. Idempotent (`ADD COLUMN IF NOT EXISTS`). No constraints beyond the column type — URL shape is validated client-side by the fail-soft `getSunoEmbedUrl()` helper. The existing `songs_update_own` RLS policy and the `m009` immutable-field lock both work transparently for the new column (Suno URL is editable by the owner; the lock only covers `created_at` + `owner_id`). No new buckets, no new env vars, no realtime publication change. |
| **`m016_song_suno_embed_url.sql`** | **New in 0.11.50** — adds the nullable `suno_embed_url TEXT` column to `public.songs`. Pairs with the existing `suno_url`: page URL stays in `suno_url` (powers the "פתח ב-Suno" link), embed URL goes in `suno_embed_url` (powers the in-page Suno iframe player). Required because Suno's `/embed/{id}?...` URL carries a signed token in the query string that the page URL doesn't have, and the CDN-audio fallback used in 0.11.47–0.11.49 is region/account-sensitive. Idempotent (`ADD COLUMN IF NOT EXISTS`). No data backfill — pre-existing single-URL Suno songs keep playing through the legacy CDN path. RLS, immutable-field lock, and realtime publication are all unaffected. |
| **`m017_song_lyrics_lang.sql`** | **New in 0.11.63** — adds the nullable `lyrics_lang TEXT` column to `public.songs` plus a length CHECK (`BETWEEN 2 AND 16` — comfortably accommodates the longest realistic BCP-47 tags like `'zh-Hant-CN'`). Drives the `<pre lang={…}>` attribute on the song detail page so screen-reader voices pronounce the lyrics in the correct language. Fully idempotent — column add uses `IF NOT EXISTS`, CHECK constraint is wrapped in a `DO $$ … END $$` block guarded by a `pg_constraint` lookup so re-runs don't error on the existing-constraint case. NULL = unknown (component omits the `lang` attribute; lyric inherits `<html lang>` exactly as before — pure additive for legacy rows). No data backfill — existing rows get NULL, owners can pick the language when they edit the song. RLS unchanged (`songs_update_own` covers the new column); immutable-field lock unaffected (`m009` only locks `created_at` + `owner_id`); realtime publication unaffected (adding a column to a published table does NOT require re-publishing). No new buckets, no env vars. |
| **`m018_profiles_rls_hardening.sql`** | **New in 0.11.74** — moves owner-only profile fields (phone, map coordinates, public-contact flags) to a new `profile_private` table with self-only RLS, adds the `update_my_map_location` RPC and the `public_map_creators` view. Wrapped in BEGIN/COMMIT with a backfill verification. _(Row added in 0.11.89 — the table had been missing it.)_ |
| **`m019_fix_rating_stats_and_profile_cover.sql`** | **New in 0.11.89** — fixes ratings: the two stats triggers (`update_song_rating_stats`, `update_creator_review_stats`) become `SECURITY DEFINER SET search_path = public, pg_temp` so the rater's write of another user's aggregates is no longer filtered by RLS; recomputes every stored average/count; adds `profiles.cover_url` for the profile banner. One transaction, idempotent. Root cause: `docs/root-cause-log/entries.md` §0.11.89-A. |

> All migrations are idempotent — safe to run again in an existing environment.

### 1.4 Create Storage Buckets
**Storage → New bucket** — create 4 buckets:

| Name | Public |
|---|---|
| `avatars` | ✅ Yes |
| `song-covers` | ✅ Yes |
| `song-files` | ❌ No |
| `suggestion-files` | ❌ No |

### 1.5 Run Storage Policies
**SQL Editor → New query** → open `db/pol.sql` → **Run**

### 1.6 Enable Google OAuth
**Authentication → Providers → Google → Enable**

To create credentials:
1. [console.cloud.google.com](https://console.cloud.google.com) → New Project → `gather-songs`
2. **APIs & Services → OAuth consent screen → External → Create**
3. **Credentials → Create Credentials → OAuth Client ID → Web Application**
4. **Authorized redirect URIs:**
   ```
   https://[PROJECT-REF].supabase.co/auth/v1/callback
   ```
   (PROJECT-REF = Supabase → Settings → General → Project ID)
5. Save → copy **Client ID** + **Client Secret** → return to Supabase → Google Provider → paste → **Save**

### 1.7 Redirect URLs
**Authentication → URL Configuration:**
- **Site URL:** `https://gather-songs.com`
- **Redirect URLs** (add both):
  ```
  https://gather-songs.com/auth/callback
  http://localhost:3000/auth/callback
  ```

### 1.8 Save your API Keys
**Settings → API:**
- **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
- **anon public** → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- **service_role** → `SUPABASE_SERVICE_ROLE_KEY` ⚠️ Secret

---

## Step 2 — GitHub

### 2.1 Create Repository
[github.com/new](https://github.com/new) → Name: `gather-songs` → **Private** → **Create**

### 2.2 Push the Code
Open Terminal in the project directory:
```bash
git init
git add .
git commit -m "Initial commit - Gather Songs v0.4.0"
git remote add origin https://github.com/USERNAME/gather-songs.git
git branch -M main
git push -u origin main
```

---

## Step 3 — Cloudflare Workers (Deploy)

> This section is a **summary**. Full screen-by-screen instructions are in `INSTALL_GUIDE_v0.11.68.md`.

### 3.1 Create Worker
[dash.cloudflare.com](https://dash.cloudflare.com) → **Workers & Pages → Create → Workers (not Pages!) → Name: `gather-songs`**

### 3.2 Add Environment Variables to the Worker
**Settings → Variables and Secrets → Add:**

| Key | Type | Value |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Variable | `https://xxxx.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Variable | `eyJhbGci...` (anon key) |
| `SUPABASE_SERVICE_ROLE_KEY` | **Secret** | `eyJhbGci...` (service role, optional) |

**Optional — Sentry (browser-side error monitoring, v0.11.80)**. Add these 6 to enable Sentry; leave them out to skip monitoring entirely (the app runs identically without them):

| Key | Type | Value | Where to find it |
|---|---|---|---|
| `NEXT_PUBLIC_SENTRY_DSN` | Variable | `https://...@o000000.ingest.sentry.io/...` | Sentry → Settings → Client Keys (DSN) |
| `NEXT_PUBLIC_SENTRY_ENVIRONMENT` | Variable | `production` | hardcoded |
| `NEXT_PUBLIC_SENTRY_RELEASE` | Variable | `0.11.80` | match the deployed app version |
| `SENTRY_AUTH_TOKEN` | **Secret** | `sntrys_xxxxx...` | Sentry → Settings → Auth Tokens → Create New Token (scopes: `project:releases` + `project:write`) |
| `SENTRY_ORG` | Variable | your org slug | Sentry → Settings → General Settings |
| `SENTRY_PROJECT` | Variable | your project slug | Sentry → Settings → Projects |

See `INSTALL_GUIDE_v0.11.80.md` for the full step-by-step Sentry setup (in Hebrew + English).

### 3.3 Add 4 Secrets to GitHub
**GitHub repo → Settings → Secrets and variables → Actions:**

| Secret | Source |
|---|---|
| `CLOUDFLARE_API_TOKEN` | dash.cloudflare.com/profile/api-tokens → "Edit Cloudflare Workers" |
| `CLOUDFLARE_ACCOUNT_ID` | Cloudflare → Workers & Pages → right sidebar |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Settings → API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Settings → API |

If you enabled Sentry source-map upload, also add `SENTRY_AUTH_TOKEN` + `SENTRY_ORG` + `SENTRY_PROJECT` to GitHub Secrets — same values as in 3.2.

### 3.4 Deploy

**If you set up Git integration in the Cloudflare dashboard ("Workers Builds")** — change the **Build command** to `npx opennextjs-cloudflare build` (not `npm run build`). This is critical — without it the deploy will fail with `ERROR Could not find compiled Open Next config`. Full explanation in INSTALL_GUIDE.

**If using GitHub Actions only** — pushing to `main` automatically triggers the workflow `.github/workflows/deploy-cloudflare.yml` which handles everything correctly. No settings to change.

After 2–3 minutes you will receive a URL:

```
https://gather-songs.<your-account>.workers.dev
```

Alternative for manual deploy from your machine: one-time `wrangler login`, then `npm run deploy` each time.

### 3.5 Update Redirect URL in Supabase
Supabase → Authentication → URL Configuration → add your Worker URL:
```
https://gather-songs.<your-account>.workers.dev/auth/callback
```

### 3.6 Connect Custom Domain
**Workers → gather-songs → Settings → Domains & Routes → Add Custom Domain → `gather-songs.com`**

Cloudflare will handle DNS automatically if the domain is already on Cloudflare. Otherwise:
```
CNAME @   gather-songs.<your-account>.workers.dev
```

SSL is automatic.

### 3.7 Update Site URL
Supabase → Authentication → URL Configuration:
- **Site URL:** `https://gather-songs.com`

### 3.8 Error monitoring & logs (v0.11.80)

After deploy, the project has two observability surfaces — one for the server and one for the browser. Both are **optional**: if you skip the Sentry env vars above, the browser side stays silent and only the server side runs.

**Server side (always on)** — Cloudflare Workers Observability is already enabled in `wrangler.jsonc` via `observability: { enabled: true }`. To view server-side logs and errors:

1. Cloudflare Dashboard → **Workers & Pages** → `gather-songs` → **Logs** tab.
2. The default view shows the live invocation stream: every request, every `console.log` / `console.error`, every unhandled exception, with the URL, status code, CPU time, and user agent.
3. Use the search field at the top to filter (e.g. `level=error` or a substring of a stack trace).

**Browser side (only when Sentry env vars are set)** — Sentry catches client-side render errors and exceptions in event handlers. After Sentry is wired (see 3.2 + the full step-by-step in `INSTALL_GUIDE_v0.11.80.md`):

1. sentry.io → your project → **Issues** tab.
2. Each issue groups together every event with the same fingerprint (same error, same stack frame). The page shows recurrence count, affected users, first/last seen, full stack trace mapped back to your source code, and the breadcrumb trail (what the user did before the error).
3. Per Sentry's free tier, the first 5,000 events/month are free.

**Privacy posture**: the Sentry layer ships under a privacy redaction wrapper that scrubs `email`, `phone`, `lyric*`, `password`, `token`, `cookie`, `authorization`, `session`, and API-key headers from every event before transmission. Session Replay is forbidden by design (would capture Hebrew lyric text the platform is supposed to protect). Performance tracing is off. The DSN is public by Sentry's design — only the `SENTRY_AUTH_TOKEN` is secret.

---

## Step 4 — Local Development (Optional)

```bash
# Create .env.local
cp .env.local.example .env.local
# Fill in the values

npm install
npm run dev
# → http://localhost:3000
```

---

## Automatic Deploy (After Setup)

Every push to GitHub triggers an automatic deploy:
```bash
git add .
git commit -m "Description of change"
git push
```

---

## Page Map

| URL | Description | Requires Login |
|---|---|---|
| `/` | Home + recent songs | ❌ |
| `/songs` | Discover songs with filters | ❌ |
| `/songs/[id]` | Song + player + suggestions | ❌ |
| `/songs/new` | Upload a song | ✅ |
| `/songs/[id]/edit` | Edit a song | ✅ Owner |
| `/net` | Find collaborators | ❌ |
| `/map` | Creator map | ❌ |
| `/write` | Draft editor | ✅ |
| `/dash` | Personal dashboard | ✅ |
| `/mine` | My songs | ✅ |
| `/favs` | Saved songs | ✅ |
| `/inbox` | Messages | ✅ |
| `/deals` | Contracts guide A-E | ❌ |
| `/pro/[username]` | Creator profile | ❌ |
| `/pro/[username]/edit` | Edit profile | ✅ |
| `/about` | About | ❌ |
| `/tos` | Terms of use | ❌ |
