# Historical Hotfixes — Full Detail

> **Provenance**: this file consolidates the pre-0.11.60 case studies
> for 0.11.18, 0.11.25, 0.11.26, 0.11.32, and 0.11.34. It was
> originally the second half of `.ai-context-archive-2026Q2.md`,
> split during v0.11.82 docs reorg per Convention #22.
>
> **What lives here**: deep-dive case studies for pre-0.11.60
> incidents. Each covers the symptom, the root cause, the fix, and
> the lesson — the same shape as the modern Root-Cause Log entries
> in `docs/root-cause-log/entries.md`, just from an earlier era.
>
> **What does NOT live here**: modern (post-0.11.59) root-cause
> entries. Those live in [../../root-cause-log/entries.md](../../root-cause-log/entries.md).
>
> **How to search**: `grep` for the version number (`0.11.18`,
> `0.11.25`, `0.11.26`, `0.11.32`, `0.11.34`) or the symptom
> string. Each case study is prefixed by an H3 identifying the
> release.
>
> **Immutability**: per Convention #22, entries in this file are
> never edited. If a historical case is wrong, the correction goes
> in a new release note that references the original.

---

### 0.11.34 — Workers Builds Build-Command Hotfix

**Trigger:** v0.11.33 deployed successfully in sandbox via
`npx opennextjs-cloudflare build` and via the shipped GitHub Actions
workflow, but the user's actual deploy ran on **Cloudflare Workers
Builds** (the dashboard's "Connect to Git" feature) which I hadn't
explicitly tested.

**Failure mode:** Workers Builds runs build and deploy as two separate
steps:

```
Executing user build command: npm run build         ← next build (only)
✓ Compiled successfully — produces .next/

Executing user deploy command: npx wrangler deploy
OpenNext project detected, calling `opennextjs-cloudflare deploy`
ERROR Could not find compiled Open Next config
```

`wrangler@4.95+` auto-detects OpenNext projects (presence of
`open-next.config.ts` or `wrangler.jsonc` main pointing to
`.open-next/worker.js`) and reroutes `wrangler deploy` to
`opennextjs-cloudflare deploy`, which requires `.open-next/` to
already exist. But `next build` alone doesn't produce `.open-next/` —
that's what `opennextjs-cloudflare build` does (it runs `next build`
internally as step 1, then transforms the output as step 2).

**Why this didn't surface in my testing:** I ran the full
`opennextjs-cloudflare build` in sandbox. The GitHub Actions workflow
in `.github/workflows/deploy-cloudflare.yml` also explicitly runs
`npx opennextjs-cloudflare build` before deploy. Only Workers Builds
defaults to the wrong command.

**Code fix:**
- `package.json` — added `"build:cloudflare": "opennextjs-cloudflare build"`
  as a named script. Single source of truth for the right build command;
  the user (or future-me) can refer to `npm run build:cloudflare` and not
  have to remember the underlying CLI invocation.

**Documentation fix:**
- INSTALL_GUIDE A.7 rewritten with explicit two-path documentation —
  Workers Builds vs GitHub Actions — and a warning not to run both
  simultaneously.
- A hotfix banner added at the top of INSTALL_GUIDE for anyone
  upgrading from 0.11.33.

**Manual op user must perform (one-time):**
- Cloudflare dashboard → Workers & Pages → gather-songs → Settings →
  Build → Build command: change `npm run build` to
  `npx opennextjs-cloudflare build`.

**Pitfalls to remember:**
- Wrangler's OpenNext auto-detection makes the failure mode confusing:
  the user explicitly configures `wrangler deploy` as the deploy
  command, but a different command actually runs under the hood. The
  error message correctly says "did you run the build command?" but
  doesn't say WHICH build command. Future debugging tip: read
  `wrangler.jsonc` for `main:` to see what file the deploy expects.
- `next build` and `opennextjs-cloudflare build` are NOT
  interchangeable — the latter is a superset. Don't conflate them in
  documentation or in CI configs.

### 0.11.33 — Netlify → Cloudflare Workers (OpenNext)

**Trigger:** user wanted to move from Netlify to "Cloudflare Pages" and
described a SPA-refresh-404 concern. That concern was a category error —
Gather Songs is full SSR Next.js, not a SPA. The real concern was that
Cloudflare doesn't run Next.js SSR out of the box.

**Research outcome (May 2026):**
- `@cloudflare/next-on-pages` (the Pages-targeted adapter) is now
  **deprecated** on npm. Latest publish Sept 2025. Cloudflare's own
  docs recommend the new path.
- `@opennextjs/cloudflare` hit 1.0 GA in Feb 2026 and is officially
  the preferred adapter. Builds for **Workers** (not Pages, though
  the two products are merging as "Workers & Pages").
- Edge runtime support for Next.js features is increasingly
  constrained; Cloudflare's framework page now positions Workers +
  Node.js runtime as the future.

**Decision:** OpenNext + Workers. Forces the user to migrate their
Cloudflare dashboard project from Pages to Workers (10-min UI task,
re-entering the same env vars), but avoids building on a deprecated
adapter and avoids touching the 19 server files we'd need
`runtime = 'edge'` on with next-on-pages.

**Code changes:**
- Added `wrangler.jsonc`, `open-next.config.ts`,
  `.github/workflows/deploy-cloudflare.yml`
- Removed `netlify.toml`
- `package.json`: removed `@netlify/plugin-nextjs`; added
  `@opennextjs/cloudflare@^1.0.0` and `wrangler@^4.0.0`; added scripts
  `preview`, `deploy`, `upload`, `cf-typegen`
- `next.config.ts`: `images.unoptimized: true` (Workers don't run
  Next's image service); `initOpenNextCloudflareForDev()` call so
  `getCloudflareContext()` works in `next dev`
- `.gitignore`: `.open-next/`, `.wrangler/`, `cloudflare-env.d.ts`
- **Zero changes to `src/`.** OpenNext handles runtime translation.

**Verified end-to-end:** `npx opennextjs-cloudflare build` produced
a Worker bundle + 44 static assets without error. The Next.js build
itself remained identical (17 routes, same sizes).

**Manual ops the user must do (documented in INSTALL_GUIDE_v0.11.33):**
1. Create a Workers project in Cloudflare dashboard (delete or ignore
   the old Pages project)
2. Set env vars on the new Workers project (same 3 keys)
3. Add 4 GitHub repo secrets so the GitHub Actions workflow can deploy
4. Push to `main` to trigger the first deploy

**Pitfalls to remember next iteration:**
- If someone adds `runtime = 'edge'` anywhere, the OpenNext build will
  reject it. There's an audit grep in the release procedure.
- Worker size limit: 3 MiB free / 10 MiB paid. Keep an eye on bundle
  size as features grow.
- Env vars must be set in BOTH places (GitHub for build, Cloudflare
  dashboard for runtime). Updating only one looks fine at deploy time
  and breaks at first request.

### 0.11.32 — Map Regression + Full Notification System

**Two problems addressed:**

1. **Map regression: no markers, no city-search focus.** Introduced in
   0.11.31 when clustering was added. Root cause discovered by reading
   `node_modules/leaflet.markercluster/dist/leaflet.markercluster-src.js`:
   the UMD wrapper passes ONLY `exports` to the factory, and inside the
   factory `L` is a free variable that resolves to `window.L`. With
   `import('leaflet')` we got the module but never published it as a
   global — so the plugin threw `ReferenceError: L is not defined` on
   its first executable line. Init aborted after tiles rendered. Refs
   stayed null. Markers effect saw `mapReady=false` and never ran.
   `handleLocationSelect` saw `mapInstanceRef.current=null` and bailed.
   **Fix:** before importing markercluster, set
   `;(window as any).L = ((Lmod as any).default ?? Lmod)`. The
   `default ?? Lmod` unwrap is required separately because webpack's
   ESM-from-CJS interop snapshots namespace properties at init time;
   plugin-added properties like `markerClusterGroup` only show up on
   `default`. Defense-in-depth: if `L.markerClusterGroup` is still not
   a function for any reason, fall back to `L.layerGroup()` so markers
   at least appear (degraded, but visible).

2. **No notification UX for inbound messages.** Before 0.11.32 the user
   had no way to tell that a message had arrived unless they happened
   to be in the open inbox at the moment of the realtime event. The
   schema already had a `notifications` table but nothing wrote to it.
   **Built end-to-end:**
   - `m007_message_notification_trigger.sql` — SECURITY DEFINER trigger
     `create_message_notification()` writes a `new_message` notification
     for every `messages` INSERT. Exception-guarded so notification
     failure can't cascade into message failure. Uses `search_path`
     per the m003 root-cause convention.
   - `m008_notifications_realtime.sql` — adds `notifications` to
     `supabase_realtime` and sets REPLICA IDENTITY FULL.
   - `src/c/lay/Navbar.tsx` — numeric badges next to "Messages" and
     "Personal Area" in the user dropdown; cyan dot on the avatar button;
     dot on the mobile hamburger icon; realtime INSERT subscription on
     both `messages` (filter `recipient_id=eq.<uid>`) and
     `notifications` (filter `user_id=eq.<uid>`); optimistic reset to 0
     when user navigates to `/inbox` or `/dash`.
   - `src/app/layout.tsx` — fetches both `count: 'exact'` totals in
     parallel with the profile and passes them as Navbar props.
   - `src/c/msg/DashboardClient.tsx` — new client island for the
     notifications panel. Mark-all-as-read + per-item mark-and-navigate
     + realtime INSERT subscription. Icon and accent per `type`;
     `targetHref()` decides the destination per notification type.
   - `src/app/dash/page.tsx` — rewritten to surface both panels plus
     a new "Unread Messages" priority stat in the top grid; also adds
     a "Recent Messages" server-rendered panel that shows last 8
     in/out messages with direction arrows, each linking to
     `/inbox?to=<other-user-id>`.

**Files added:**
- `db/m007_message_notification_trigger.sql`
- `db/m008_notifications_realtime.sql`
- `src/c/msg/DashboardClient.tsx`

**Files updated:**
- `src/c/map/CreatorMap.tsx` (window.L + default-unwrap + fallback)
- `src/c/lay/Navbar.tsx` (badges + realtime + optimistic reset)
- `src/app/layout.tsx` (unread counts)
- `src/app/dash/page.tsx` (panels + stat)
- `package.json` (0.11.32)

**Manual step required:** Run `m007` AND `m008` in Supabase → SQL Editor.
m007 makes counts correct on navigation; m008 makes the badge live.

### 0.11.31 — Messaging End-to-End + Guest Context + Map Clustering

**Three problems fixed at once:**

1. **"Send Message" from the map and partner-search was a dead-end for
   authenticated users.** The popup linked to `/inbox?to=<id>` since
   day one, but neither the inbox page nor `MessagesClient` read the
   `to` parameter. The deep-link landed on "no conversations" with no
   compose UI. Root-cause class: a cross-page deep link is only useful
   if the destination both parses the param AND renders a usable
   "exists-but-empty" state. Fixed by reading `?to=` in
   `src/app/inbox/page.tsx` (UUID *or* username), passing
   `initialRecipient` to `MessagesClient`, and rendering a "draft
   conversation" placeholder in the sidebar plus a friendly empty
   thread that's ready to type into.

2. **Guests clicking "Contact" saw no Hebrew explanation.** The link
   already carried `reason=contact`, but `AuthModalTrigger` only used
   `reason` when there was also an `error=` code from the OAuth
   callback. Fixed with a separate `mapAuthReason()` table and an
   `initialInfo` prop on `AuthModal` that renders in cyan (informational)
   distinct from the red `initialError`. The trigger was also moved
   from the home page to the root layout (for unauthenticated visitors)
   so `?auth=login&reason=…` works from every route.

3. **Map symbology depended on color only and dense areas
   overlapped.** All markers were the same circle; only the gradient
   changed per category. Fixed by introducing distinct **shapes**
   (circle / hexagon / squircle / diamond / pentagon) on top of color,
   plus inline SVG icons per category, AND by adding
   `leaflet.markercluster` so dense Tel Aviv / Jerusalem areas
   collapse into a single counting badge that splits on zoom.

**Realtime added:** `MessagesClient` subscribes to `INSERT` events on
`public.messages` filtered by `recipient_id`. Outgoing messages are
appended locally after `insert().select()`. Mark-as-read fires when a
thread is opened with unread incoming messages. Subscription only
works when `messages` is a member of `supabase_realtime` —
**`db/m006_messages_realtime.sql` is a mandatory manual step**.

**Files added:**
- `db/m006_messages_realtime.sql` — adds `public.messages` to the
  realtime publication + REPLICA IDENTITY FULL. Idempotent.

**Files rewritten:**
- `src/c/msg/MessagesClient.tsx` (initialRecipient, draft conversations,
  realtime, mark-as-read, unread badges, mobile 2-pane layout, send
  error UI).
- `src/c/map/CreatorMap.tsx` (markercluster integration + shape-per-
  category constants).

**Files updated:**
- `src/app/layout.tsx` (markercluster CSS + global AuthModalTrigger).
- `src/app/page.tsx` (removed duplicate trigger — now global in layout).
- `src/app/inbox/page.tsx` (reads `?to=…` + redirect with
  `reason=contact&to=…` when guest).
- `src/app/net/page.tsx` (guest link → `?auth=login&reason=contact&to=…`).
- `src/c/auth/AuthModal.tsx` (+initialInfo prop, cyan info banner).
- `src/c/auth/AuthModalTrigger.tsx` (+mapAuthReason for non-error gates).
- `package.json` (+leaflet.markercluster + types, version bump).

**Manual step required:** Run `db/m006_messages_realtime.sql` once in
Supabase → SQL Editor. Without it, sending works but incoming messages
won't appear live (still appear on refresh).

### 0.11.27 — Guest UX + Audio Access for Anon

**Three problems fixed at once:**

1. **Anon users couldn't listen to uploaded audio files** — only YouTube/Spotify embeds worked. Root cause: the `song-files` storage bucket required `auth.uid() IS NOT NULL` for SELECT, so `createSignedUrl()` failed for anon. Fixed by replacing the policy with one that allows SELECT when the file is attached to a public song (see migration `m002`).

2. **No tooltips/banners explaining why actions were blocked.** Users had no way to know that registering would unlock them. Fixed by creating `GuestPrompt` component, used everywhere a block exists (rating, saving, suggestions, downloads, messaging from map).

3. **`useState(() => …)` in `SetLocationModal.tsx`** — should have been `useEffect`. Fixed alongside a `useCallback` wrap and state reset on close.

**Files added:**
- `src/c/ui/GuestPrompt.tsx` (the cross-feature primitive)
- `src/c/sng/SongRatingControl.tsx` (interactive rating with guest variant)
- `src/c/sng/SongDownloadButton.tsx` (download button + guest banner)
- `db/m002_public_song_files_select.sql` (idempotent migration)

**Manual step required:** Run `db/m002_public_song_files_select.sql` in Supabase SQL Editor. Without this, the build passes but anon users still can't listen to uploaded songs.

### 0.11.26 — Supabase `.update()` Type Error in SetLocationModal

`@supabase/supabase-js@2.49+` has a type-inference issue. When `createBrowserClient<Database>()` is used with a custom `Database` type, the inferred payload type for `.update()`/`.insert()`/`.upsert()` collapses to `never` in some cases. The project's established workaround is `as never` cast — used on 12 of 13 write calls. `SetLocationModal.tsx` was the only file missing it.

**Fix:** Added `as never` cast to match project convention. All 13 write calls are now consistent.

### 0.11.25 — useRef Build Error

`@types/react@19` removed the zero-argument overload of `useRef`. Any `useRef<T>()` call where `T` does not include `undefined` is now a type error.

**Fix:** changed `useRef<NodeJS.Timeout>()` to `useRef<NodeJS.Timeout | null>(null)` in `src/c/map/MapSearch.tsx`. All other `useRef` calls in the codebase already pass `null` and are unaffected.

---
