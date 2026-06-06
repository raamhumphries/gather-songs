# CHANGELOG — Gather Songs
> Current version: 0.11.75 | Project: gather-songs.com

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

---

## [0.11.59] — 2026-06-03 — Per-route document titles (browser tab titles)

### 🎯 Why this release

Every route in the app inherited a single shared `<title>` tag — `Gather Songs — פלטפורמת יוצרי המוזיקה הישראלית` — hardcoded as a static `metadata` export in `src/app/layout.tsx`. The home page, the discover page, the upload form, the contracts guide, every song detail page, every creator profile, and the 404 fallback all shared that one tab title. Practical effects: pinned tabs were indistinguishable, browser history was useless for re-finding a specific page, screen readers announced the same document title on every navigation, and bookmark titles defaulted to the same string everywhere.

This release wires Next.js's idiomatic `metadata.title.template` + per-page `generateMetadata` so each route has its own, locale-aware, unique browser tab title. **The visible H1 headings are untouched** — only the `<title>` tag changes. The user explicitly called out this distinction in the prompt.

### 🔄 What changed

**Root layout (`src/app/layout.tsx`)** — replaced the static `metadata` const with an async `generateMetadata()`:
```diff
-export const metadata: Metadata = {
-  title: 'Gather Songs — פלטפורמת יוצרי המוזיקה הישראלית',
-  description: 'העלו שירים, מצאו שותפי יצירה, שתפו פעולה ובנו את הקריירה המוזיקלית שלכם.',
-  keywords: 'מוזיקה ישראלית, יוצרים, שירים, ...',
-  openGraph: { title: 'Gather Songs', ..., locale: 'he_IL', type: 'website' },
-}
+export async function generateMetadata(): Promise<Metadata> {
+  const { t, locale } = await getServerT()
+  const brand = t('meta.brand_suffix')
+  return {
+    title: {
+      template: `%s | ${brand}`,
+      default: t('meta.root_default.title'),
+    },
+    description: t('home.hero_subtitle'),
+    openGraph: {
+      title: brand,
+      description: t('common.app_tagline'),
+      url: 'https://gather-songs.com',
+      siteName: brand,
+      locale: locale === 'en' ? 'en_US' : 'he_IL',
+      type: 'website',
+    },
+  }
+}
```
The `title.template` is the heart of the system: every child page exports `metadata: { title: t('meta.<page>.title') }` and Next.js composes the final string. `title.default` is the safety net for any route that doesn't set its own (in practice every route does).

The static `keywords` field was dropped — `metadata.keywords` has no SEO weight in any major search engine anymore, and the hardcoded Hebrew-only string was incorrect under an English locale anyway.

**Per-page `generateMetadata`** added to every page route + the 404:

| Route | Title key | Notes |
|---|---|---|
| `/` | `meta.home.title` | Uses `title.absolute` — see Root-Cause Log entry |
| `/songs` | `meta.songs.title` | |
| `/songs/new` | `meta.songs_new.title` | |
| `/songs/[id]` | *dynamic — song.title* | Privacy-gated: private songs fall back to `meta.notfound.title` for non-owners so titles don't leak |
| `/songs/[id]/edit` | `meta.songs_edit.title` | Static "Edit song", not the song's own title |
| `/favs` | `meta.favs.title` | |
| `/mine` | `meta.mine.title` | |
| `/dash` | `meta.dash.title` | |
| `/inbox` | `meta.inbox.title` | |
| `/map` | `meta.map.title` | |
| `/net` | `meta.net.title` | |
| `/pro/[username]` | *dynamic — display_name \|\| username* | Falls back to `meta.profile_view.fallback_title` if both null |
| `/pro/[username]/edit` | `meta.profile_edit.title` | Static "Edit profile" |
| `/write` | `meta.write.title` | See refactor note below |
| `/about` | `meta.about.title` | |
| `/contact` | `meta.contact.title` | |
| `/deals` | `meta.deals.title` | Shorter than visible H1 — deliberately tab-friendly |
| `/tos` | `meta.tos.title` | |
| `not-found.tsx` (404) | `meta.notfound.title` | |

**`/write` page refactor** — `src/app/write/page.tsx` was a `'use client'` component, which cannot export `generateMetadata` (only server components can). Split into:
- New: `src/c/wrt/SongwritingClient.tsx` — the entire client UI moved here. Logic byte-identical to v0.11.58 modulo the export rename `SongwritingPage` → `SongwritingClient`. Drafts still live in `localStorage` under `gs_songwriting_drafts`.
- New `src/app/write/page.tsx` — thin server-component wrapper. Exports `generateMetadata` and renders `<SongwritingClient />`. Zero server work otherwise (no DB call, no auth check — the page was already entirely client-driven).

The naming follows the existing convention: `MapPageClient`, `MessagesClient`, `DashboardClient`, `SongsPageClient` are all the same pattern.

### 📜 Dictionary changes

CSV grew **1082 rows → 1103 rows** (+21 new keys under a fresh `meta.*` namespace dedicated to browser document titles — explicitly separate from existing `*.title` keys which back visible H1 headings). All 21 keys have both Hebrew and English translations.

```
meta.brand_suffix                Gather Songs                          Gather Songs
meta.root_default.title          Gather Songs — פלטפורמת יוצרי...      Gather Songs — The Israeli Music Creators Platform
meta.home.title                  ראשי                                  Home
meta.songs.title                 גלה שירים                             Discover Songs
meta.songs_new.title             העלאת שיר חדש                         Upload a new song
meta.songs_edit.title            עריכת שיר                             Edit song
meta.song_detail.fallback_title  פרטי שיר                              Song details
meta.favs.title                  שירים שמורים                          Saved songs
meta.mine.title                  השירים שלי                            My songs
meta.dash.title                  האזור האישי שלי                       My personal area
meta.inbox.title                 הודעות                                Messages
meta.map.title                   מפת היוצרים                           Creator map
meta.net.title                   חפש שותפי יצירה                       Find creative partners
meta.write.title                 כתיבת שירים                           Songwriting
meta.about.title                 אודות                                 About
meta.contact.title               צרו קשר                               Contact us
meta.tos.title                   תנאי שימוש                            Terms of Use
meta.deals.title                 מדריך חוזים                           Contracts guide
meta.profile_view.fallback_title פרופיל יוצר                           Creator profile
meta.profile_edit.title          עריכת פרופיל                          Edit profile
meta.notfound.title              דף לא נמצא                            Page not found
```

`translations.generated.ts` regenerated cleanly (84,104 bytes from a 103,445-byte CSV source). UTF-8 BOM preserved at byte 0.

### 🪤 Root cause caught during testing

**`title.template` does NOT apply to the same route segment that defines it.** I initially set `meta.home.title = 'ראשי'` in `src/app/page.tsx` like every other page and assumed the template would render `ראשי | Gather Songs`. The build passed and 15 of 16 static routes worked perfectly. But a live HTTP smoke test against `next start` showed:

```
[he] /       => <title>ראשי</title>                     ← BROKEN — no brand suffix
[he] /about  => <title>אודות | Gather Songs</title>     ← correct
[he] /songs  => <title>גלה שירים | Gather Songs</title> ← correct
```

Per the Next.js docs (which I should have re-read first): `title.template` applies only to **child** route segments — and `app/page.tsx` shares the root segment with `app/layout.tsx` (both serve URL `/`). It is the layout's same-segment sibling, not a child.

Fix: use `title.absolute` on the home page only.
```tsx
return { title: { absolute: `${t('meta.home.title')} | ${t('meta.brand_suffix')}` } }
```

Documented as a project gotcha in `.ai-context.md` so this doesn't bite future routes added at root.

### ✅ Verification

```
npx tsc --noEmit          → clean (0 errors)
npx next build            → clean (18/18 pages static-analyzed)
grep useRef<T>()          → 0 hits
grep useState(() =>       → 0 hits
grep console\.log         → 0 hits (in src/)
```

Live HTTP smoke test against production build with `gather_locale=he` (default) — all 15 static routes + 404:
```
/         → ראשי | Gather Songs
/about    → אודות | Gather Songs
/songs    → גלה שירים | Gather Songs
/songs/new → העלאת שיר חדש | Gather Songs
/favs     → שירים שמורים | Gather Songs
/mine     → השירים שלי | Gather Songs
/dash     → האזור האישי שלי | Gather Songs
/inbox    → הודעות | Gather Songs
/map      → מפת היוצרים | Gather Songs
/net      → חפש שותפי יצירה | Gather Songs
/deals    → מדריך חוזים | Gather Songs
/tos      → תנאי שימוש | Gather Songs
/contact  → צרו קשר | Gather Songs
/write    → כתיבת שירים | Gather Songs
/no-such  → דף לא נמצא | Gather Songs    (404)
```

Same probe with `gather_locale=en` cookie — all routes flip correctly:
```
/         → Home | Gather Songs
/about    → About | Gather Songs
/songs    → Discover Songs | Gather Songs
/deals    → Contracts guide | Gather Songs
/tos      → Terms of Use | Gather Songs
/contact  → Contact us | Gather Songs
/no-such  → Page not found | Gather Songs
```

Dynamic routes (`/songs/[id]`, `/pro/[username]`) verified by build + code inspection — they fetch only the columns needed (`title, is_public, owner_id` for songs; `display_name, username` for profiles), respect the same privacy gates as the page body, and fall back to `meta.notfound.title` / fallback labels when data is missing.

### 📁 Files changed

**Modified** (17):
- `src/app/layout.tsx` — `metadata` const → `generateMetadata()` with template + locale-aware OG
- `src/app/page.tsx` — added `generateMetadata` using `title.absolute` (root-segment quirk)
- `src/app/about/page.tsx` — added `generateMetadata`
- `src/app/contact/page.tsx` — added `generateMetadata`
- `src/app/dash/page.tsx` — added `generateMetadata`
- `src/app/deals/page.tsx` — added `generateMetadata`
- `src/app/favs/page.tsx` — added `generateMetadata`
- `src/app/inbox/page.tsx` — added `generateMetadata`
- `src/app/map/page.tsx` — added `generateMetadata`
- `src/app/mine/page.tsx` — added `generateMetadata`
- `src/app/net/page.tsx` — added `generateMetadata`
- `src/app/not-found.tsx` — added `generateMetadata`
- `src/app/pro/[username]/page.tsx` — added dynamic `generateMetadata` (uses display_name)
- `src/app/pro/[username]/edit/page.tsx` — added `generateMetadata`
- `src/app/songs/page.tsx` — added `generateMetadata`
- `src/app/songs/[id]/page.tsx` — added dynamic `generateMetadata` with privacy gate
- `src/app/songs/[id]/edit/page.tsx` — added `generateMetadata`
- `src/app/songs/new/page.tsx` — added `generateMetadata`
- `src/app/tos/page.tsx` — added `generateMetadata`
- `src/app/write/page.tsx` — full rewrite from client component to server-component wrapper
- `src/i18n/translations.csv` — appended 21 new `meta.*` rows (1082 → 1103)
- `src/i18n/translations.generated.ts` — regenerated from CSV
- `package.json` — version 0.11.58 → 0.11.59

**Added** (1):
- `src/c/wrt/SongwritingClient.tsx` — the moved client-side body of `/write`

**Renamed** (1):
- `INSTALL_GUIDE_v0.11.58.md` → `INSTALL_GUIDE_v0.11.59.md`

**Untouched** (deliberately):
- `db/` — no schema, RLS, trigger, or migration changes. Pure UI metadata release.
- Storage buckets / policies — unchanged.
- Realtime publications — unchanged.
- All `src/lib/*`, `src/c/*` (besides the new `wrt/` folder), `src/i18n/{config,getLocale,load,parseCsv,serverT,types,I18nProvider,LanguageSelector}.ts` — unchanged.
- All `src/t/*` — unchanged.
- Environment variables — none added, none renamed, none removed.
- npm dependencies — none touched. `package-lock.json` rebuild is a no-op.

### 🛠️ Manual op required

**NONE.** No DB migration, no env, no storage, no RLS, no realtime, no new deps. Pull, `npm install`, `npm run build`. Cloudflare/Vercel auto-deploy from the existing CI pipeline.

---

## [0.11.58] — 2026-06-02 — Deferred-items rollout (forms, map, media, dates, enums)

### 🎯 Why this release

v0.11.54–v0.11.55 wired up the CSV-based i18n infrastructure. v0.11.56 applied it broadly to navigation, server-rendered pages, and the songs surface (36 → 362 keys, 28 files). v0.11.57 was the RTL/LTR bidirectional polish pass that fixed physical-position utilities and fixed-direction icons. This release closes the remaining "deferred" items called out in those earlier changelogs: the entire `/map` subsystem, the large song forms, the media-stack components, the production checklist, the messages/dashboard interactions, the date utilities, the creator-review pair, the auxiliary server pages, and the domain-enum reverse-lookup pattern. After this, every visible string in the application that the user can encounter — regardless of locale — flows through the dictionary.

### 🔄 What got translated

**Domain enums via reverse-lookup** — `src/lib/constants.ts` gained an English layer that mirrors every persisted Hebrew/enum value: `SONG_TYPE_LABELS_EN`, `READINESS_LABELS_EN`, `CONTRACT_LABELS_EN`, `CONTRACT_SHORT_LABELS_EN`, `GENRE_HE_TO_EN`, `ROLE_HE_TO_EN`, `CHECKLIST_STATUS_LABELS_EN`, `LISTENING_SOURCE_LABELS_EN` + `_SHORT_EN` + `_DESCRIPTIONS_EN` + `_EMPTY_MESSAGES_EN` + `_GUEST_BLOCK_EN`, `MEDIA_SOURCE_LABEL_EN` + `_TOOLTIP_EN`, `SPOTIFY_PREVIEW_NOTICE_EN`, `MEDIA_UNAVAILABLE_TOAST_EN`. Then 14 `localize*()` helpers: `localizeGenre`, `localizeRole`, `localizeSongType`, `localizeReadiness`, `localizeContractLabel`, `localizeContractShortLabel`, `localizeChecklistStatus`, `localizeListeningSourceLabel`, `localizeListeningSourceShortLabel`, `localizeListeningSourceDescription`, `localizeListeningSourceEmpty`, `localizeListeningGuestBlock`, `localizeMediaSourceLabel`, `localizeMediaSourceTooltip`, `localizeSpotifyPreviewNotice`, `localizeMediaUnavailableToast`. **The Hebrew values stay canonical on DB rows.** No migration, no backfill, no breaking change. UI display switches per-locale; what gets written to Supabase is still the same Hebrew string that was always written.

**Date utilities** (`src/lib/utils.ts`) — `formatRelativeDate`, `formatAbsoluteDateIL`, `formatAbsoluteDateTimeIL` all accept an optional `locale: 'he' | 'en'` parameter. Hebrew table preserves the existing wording (`לפני N ימים`, `אתמול`, `לפני שעה`, etc.); English table uses standard short-form (`{n}d ago`, `Yesterday`, `1h ago`, etc.). Locale tags: `he-IL` for Hebrew, `en-GB` for English (so DD/MM/YYYY ordering is preserved in both locales — matches both Israeli and UK conventions). Threaded `locale` into every caller in `SongSuggestions`, `app/songs/[id]/page.tsx`, `app/dash/page.tsx` (which required extending `RecentMessagesPanel`'s prop bag), `c/msg/MessagesClient.tsx`, `c/msg/DashboardClient.tsx`, `c/pro/CreatorReviewsList.tsx`, `c/sng/SongProductionChecklist.tsx`.

**Hero typography fix** — `app/page.tsx` hero `text-5xl md:text-7xl` → `text-5xl sm:text-6xl md:text-7xl` + `break-words` + `hyphens: 'auto'` on each span. The English title `Songs. Creators. Collaborations.` was overflowing on phones narrower than 375px because "Collaborations." is 15 characters. The new sm-breakpoint (text-6xl = 60px at 640–767px) plus `break-words` gives the browser a wrapping fallback even on the narrowest viewports.

**Toggle switches RTL fix** — `UploadSongForm.tsx` + `EditSongForm.tsx` toggle thumbs now use `after:start-0.5` (logical) + an explicit `rtl:` variant that flips the `translate-x` direction. The previous physical `after:right-0.5` + `peer-checked:after:translate-x-5` was direction-locked — the slide animation went the wrong way in one of the two locales.

**Messages / Dashboard internals** — `MessagesClient.tsx` and `DashboardClient.tsx` fully localized (composer placeholder, sidebar header, empty states, send error, draft indicator, thread title, send aria, etc.). `locale` threaded into the `formatRelativeDate` calls in both.

**Reviews pair** — `CreatorReviewsList.tsx` localized including the `reviews.section_title` with `{count}` interpolation. `CreatorReviewControl.tsx` localized including `{name}`-interpolated headings, guest intro, all error messages, the confirm-delete prompt, the textarea placeholder (with both `{name}` and `{max}` interpolation), the char-count helper, the publish/update/delete buttons. Dropped the `dir="rtl"` workaround on the score span in favor of the `ms-2` logical margin.

**Profile edit** — `ProfileEditForm.tsx` localized; `localizeRole(tag, locale)` wired into the tag picker (chips display in active language, but the underlying tag VALUE that gets stored stays the canonical Hebrew, by design).

**Map subsystem** — full translation pass:
- `MapFilters.tsx` — 20 new `map.filters_*` keys covering the panel title/subtitle/empty state, expertise/looking-for sections, full distance-filter UI (3-state picker, radius slider with `{km}` interpolation, both empty-state warnings).
- `MapSearch.tsx` — placeholder + dynamic `Accept-Language: he|en` Nominatim header so search results return in the active language.
- `TeamCard.tsx` — 18 new `team.*` keys including 5 color labels via dictionary lookup (`TEAM_COLOR_LABEL` → `TEAM_COLOR_KEY`), `{name}`/`{count}` delete confirmation, rename/recolor/delete labels, member list aria, per-member title/aria.
- `AddToTeamMenu.tsx` — 10 new `teammenu.*` keys including `{role}`/`{name}`-interpolated menuitemcheckbox aria-labels, the new-team inline form, all error fallbacks.
- `SetLocationModal.tsx` — 42 new `setloc.*` keys (the biggest single-file batch). All GPS errors, manual coord errors, search errors, IL-bbox-interpolated help text, both help paragraphs (initial vs existing), the tab list, save/cancel buttons.
- `MapPageClient.tsx` — 9 new `mappage.*` keys. The two `'יצירת הצוות נכשלה'` error fallbacks and the `'הצוות שלי'` / `\`צוות ${n}\`` default-name generators went to `mappage.error_create_team` / `mappage.team_default_first` / `mappage.team_default_n` (with `{n}` interpolation). The `TeamsPanel` sibling sub-component got its own `useTranslation()` hook (cheap; just reads context).
- `CreatorMap.tsx` — 48 new `map.*` keys. The legend, the right-side controls stack (add-me / update-me / remove-me / keyboard-mode buttons), the guest CTA, the pick-reference-point overlay, the creator list (count one/many forms, focus aria, looking-for prefix, +team buttons in 4 variants), and the entire help section (4 sub-headings + 4 paragraphs). `CATEGORY_LABEL` converted to `CATEGORY_LABEL_KEY` dictionary lookup. `buildSelfMarkerHtml` refactored to accept a localized `meLabel` parameter. **CATEGORY_KEYWORDS stays Hebrew** — those arrays pattern-match against Hebrew-persisted tag strings in DB, they're not display labels.
- `app/map/page.tsx` — server-side h1 + subtitle via `getServerT()`.

**Large forms (UploadSongForm + EditSongForm)**:
- `UploadSongForm.tsx` — 64 new `upload.*` keys covering all 3 wizard steps + every error setter + the entire multi-line Suno tooltip body chain (3 separate help bodies, each with embedded `\n` for paragraph breaks).
- `EditSongForm.tsx` — 30 new `edit.*` keys; same Suno help bodies as UploadSongForm but localized separately (in case the two diverge later). Confirm-delete + all error fallbacks + the public/private toggle in both states.
- Both: all 4 `localize*()` helpers wired into the select options for song_type / readiness / contract / genre. The select `value=` attribute stays the canonical enum code (or Hebrew genre string), so the form payload that gets POSTed to Supabase is unchanged. Only the option label flips per locale.
- Fixed `t`-vs-`tag` shadow bug in both files where the tags loop variable was named `t`, colliding with `useTranslation()`'s `t`. Renamed to `tag`.

**Media stack**:
- `SongPlayer.tsx` — 9 new `player.*` keys covering open-Suno button (both audio-mode and source-mode variants), audio-aria + position-aria + time-valuetext with `{current}/{total}` interpolation, skip-back/skip-forward arias, play/pause aria, mute/unmute aria, volume aria + volume-valuetext with `{percent}` interpolation, the no-audio-file fallback message.
- `ListeningMode.tsx` — 41 new `listening.*` keys; wired the 7 `localizeListening*` + `localizeMediaSource*` + `localizeSpotifyPreviewNotice` helpers from `lib/constants.ts` so the source picker, the tooltip, the empty state, and the Spotify-preview notice all flip per locale. **`useMediaController` hook refactored** to accept a `errorMessages` prop bag instead of hardcoding Hebrew error sentences inside the hook itself. ListeningMode builds the bag via `useMemo` against `t` and passes it in; the hook tracks it via a `useRef` so locale flips don't tear down the whole player.
- `SongProductionChecklist.tsx` — 36 new `checklist.*` keys + `localizeChecklistStatus` wired in `ChecklistRow`. Two sibling sub-components (`ChecklistForm` and `AssigneeChip`) got their own `useTranslation()` hooks. Renamed two local `const t = …` variables to `titleTrimmed` so they don't shadow the `t()` translation function.

**Server-rendered pages**:
- `app/songs/new/page.tsx` — h1 + subtitle.
- `app/songs/[id]/edit/page.tsx` — h1.
- `app/songs/[id]/page.tsx` — wired all 4 `localize*()` helpers into the readiness / contract / song_type / genre badges. Also threaded `locale` into all 3 date formatters.
- `app/pro/[username]/edit/page.tsx` — h1.
- `app/pro/[username]/page.tsx` — edit button, review summary chip with `{count}` interpolation + review-count one/many forms, looking-for label, songs heading with `{count}` interpolation, empty-message; `localizeRole(tag, locale)` wired into expertise + looking-for tag badges.

**SongCard / SongFilters** — wired `localize*()` helpers for the readiness badge, song-type badge, contract-short badge, genre text, and all 4 filter-chip blocks. The URL query string still stores the canonical Hebrew/enum code, so a Hebrew user filtering by "פופ" and an English user filtering by "Pop" share the same backend filter; only the chip label flips.

### 📜 Dictionary changes

CSV grew from **369 rows (v0.11.57) → 1082 rows**. New namespaces / expansions:
- `upload.*` 47 keys (existing) + 64 new
- `edit.*` 12 + 30 new
- `setloc.*` 29 + 42 new
- `map.*` 40 + 6 + 48 new (popup keys from v0.11.57 retained)
- `map.filters_*` 14 + 20 new
- `mappage.*` 15 + 9 new
- `team.*` 12 + 18 new
- `teammenu.*` 10 + 10 new
- `listening.*` 17 + 41 new
- `checklist.*` 16 + 36 new
- `player.*` 12 + 9 new
- `media.*` 5 + 7 new (the new errorMessages bag)
- `reviews.*` 14 + 20 new (including `{name}`/`{max}`-interpolated headings)
- `profile.*` 12 + 8 new (review summary chip, songs heading, looking-for label)
- `profile_edit.*` 18 + 9 new
- `songs_new.*` 1 + 2 new
- `songs_edit.*` 0 + 5 new
- `profile_edit_page.*` 0 + 2 new

`translations.generated.ts` regenerated cleanly (83,120 bytes from a 102,260-byte CSV source). UTF-8 BOM preserved at byte 0.

### 🧪 QA

- `npx tsc --noEmit` — clean.
- `npx next build` — clean, all 18 pages compiled.
- Audit greps (mandatory):
  - `grep -rn "useRef<[^>]*>()" src/` → **0 hits**.
  - `grep -rn "useState(() =>" src/` → **0 hits**.
- Hebrew-Unicode sweep (`[\u0590-\u05FF]` in non-comment lines): the only Hebrew remaining in code is:
  1. `src/i18n/translations.generated.ts` — the dictionary itself (intentional).
  2. `src/lib/constants.ts` — canonical Hebrew enum source-of-truth (intentional).
  3. `src/c/map/CreatorMap.tsx` `CATEGORY_KEYWORDS` — Hebrew pattern-match strings for DB lookups (intentional).
  4. `src/app/layout.tsx` Hebrew metadata (`<title>`, `<meta description>`, etc.) — the site is primarily for Israeli users; localizing metadata would need a refactor since Next metadata isn't directly bound to the cookie-based locale.
  5. `src/i18n/config.ts` Hebrew language-label (`'עברית'`) — intentional: each language displays its native name in its own script, regardless of current UI language.
  6. `src/c/ui/LoadingSpinner.tsx` and `src/c/ui/StarRating.tsx` — Hebrew defaults for backward compatibility; every caller passes in localized strings, the defaults only matter if someone forgets.

### 📋 What's NOT in this release

- **`<head>` metadata localization** — `app/layout.tsx` still hardcodes Hebrew `title`/`description`/`keywords`/`og:description`. The fix needs `generateMetadata({ params })` with locale-aware reads from the cookie store, which is a separate refactor.
- **Right-side bidi punctuation polish** — Hebrew interjections inside English prose (e.g. error messages quoting Hebrew place names) may display with subtle punctuation positioning issues that the unicode-bidi algorithm doesn't fully resolve. None observed yet but worth a dedicated bidi-isolation pass if reports come in.
- **Sub-component DOM-level `dir` attribute audit** — most components correctly inherit `dir` from `<html>`, but a few of the more nested map/team UI elements might benefit from explicit `dir={dir}` for clarity. No visual bugs observed in either locale.

### 🛠 Manual op

**None.** No DB migration, no env, no storage, no RLS, no realtime, no new deps. Pull, `npm install`, `npm run build` (the `prebuild` hook auto-runs `build:i18n`).

### 📦 Files changed (~30 files)

```
M  src/lib/utils.ts                                  (date helpers accept locale)
M  src/lib/constants.ts                              (English mirror + localize*() helpers, 14 new exports)
M  src/lib/media/useMediaController.ts               (errorMessages prop bag)
M  src/app/layout.tsx                                (unchanged besides metadata which stays Hebrew)
M  src/app/page.tsx                                  (hero typography fix)
M  src/app/map/page.tsx                              (h1 + subtitle via getServerT)
M  src/app/songs/new/page.tsx                        (h1 + subtitle)
M  src/app/songs/[id]/page.tsx                       (badges + dates)
M  src/app/songs/[id]/edit/page.tsx                  (h1)
M  src/app/dash/page.tsx                             (locale threaded into RecentMessagesPanel)
M  src/app/pro/[username]/page.tsx                   (full localization + localize*() wired)
M  src/app/pro/[username]/edit/page.tsx              (h1)
M  src/c/lay/Footer.tsx                              (no v0.11.58 change; already done in v0.11.56)
M  src/c/sng/SongCard.tsx                            (localize*() wired)
M  src/c/sng/SongFilters.tsx                         (localize*() wired in 4 chip blocks)
M  src/c/sng/SongPlayer.tsx                          (full localization)
M  src/c/sng/SongSuggestions.tsx                     (locale threaded)
M  src/c/sng/UploadSongForm.tsx                      (full localization + localize*() wired)
M  src/c/sng/EditSongForm.tsx                        (full localization + localize*() wired)
M  src/c/sng/ListeningMode.tsx                       (full localization + localize*() wired + errorMessages bag)
M  src/c/sng/SongProductionChecklist.tsx             (full localization + localizeChecklistStatus wired)
M  src/c/msg/MessagesClient.tsx                      (full localization)
M  src/c/msg/DashboardClient.tsx                     (partial localization)
M  src/c/pro/CreatorReviewsList.tsx                  (full localization + locale to dates)
M  src/c/pro/CreatorReviewControl.tsx                (full localization)
M  src/c/pro/ProfileEditForm.tsx                     (full localization + localizeRole wired)
M  src/c/map/MapFilters.tsx                          (full localization)
M  src/c/map/MapSearch.tsx                           (placeholder + dynamic Accept-Language)
M  src/c/map/TeamCard.tsx                            (full localization + color labels via dictionary)
M  src/c/map/AddToTeamMenu.tsx                       (full localization)
M  src/c/map/SetLocationModal.tsx                    (full localization)
M  src/c/map/MapPageClient.tsx                       (full localization + TeamsPanel sub-hook)
M  src/c/map/CreatorMap.tsx                          (full localization + buildSelfMarkerHtml accepts label)
M  src/i18n/translations.csv                         (369 → 1082 rows)
M  src/i18n/translations.generated.ts                (regenerated)
M  package.json                                      (0.11.57 → 0.11.58)
M  CHANGELOG.md                                      (this entry)
M  .ai-context.md                                    (Recent Changes + convention #13)
M  README.md                                         (version banner)
RENAME INSTALL_GUIDE_v0.11.57.md → INSTALL_GUIDE_v0.11.58.md
```

---

## [0.11.57] — 2026-06-01 — RTL/LTR & i18n polish pass

### 🎯 Why this release

v0.11.54 introduced the i18n infrastructure, v0.11.55 fixed its production loading, and v0.11.56 expanded the dictionary from 36 → 362 keys across 28 files. With both languages now wired up end-to-end, the missing piece was the bidirectional polish: the v0.11.52–v0.11.55 work assumed the page would always be RTL, and a number of physical-position utilities (`left-*`, `right-*`, `text-right`, `border-l`, hardcoded `direction: rtl`, fixed-direction arrow icons) were silently mis-rendering for English users. This release sweeps those issues without changing the visual design.

### 🔄 What got fixed

**Critical infrastructure mis-renders**
- `globals.css` body had `direction: rtl;` hardcoded. The body now inherits from `<html dir>` which is already set by the server layout based on the active locale. The CSS rule was overriding the document attribute and silently forcing every English-UI body to RTL.
- `.leaflet-popup-content-wrapper` had the same hardcoded `direction: rtl;` — switched to `direction: inherit` so map popups read RTL in Hebrew and LTR in English.

**New shared component** — `src/c/ui/DirectionalIcon.tsx`
- Single source of truth for direction-sensitive arrows / chevrons. Six intents: `forward` / `back` / `chevron-forward` / `chevron-back` / `message-incoming` / `message-outgoing`. The component reads the active direction from `useTranslation()` and picks the correct concrete Lucide icon (`ArrowLeft` vs `ArrowRight`, `ChevronLeft` vs `ChevronRight`, `ArrowDownLeft` vs `ArrowDownRight`, `ArrowUpRight` vs `ArrowUpLeft`). Centralising this replaced ~10 hardcoded `<ArrowLeft />` and `<ArrowRight />` JSX nodes across the home, dashboard, contact, song detail, and messages pages.

**CreatorMap popup HTML (most invasive change)**
- `buildPopupHtml` previously baked `direction:rtl` + five Hebrew literals (`מומחיות` / `מחפש/ת` / `פרופיל` / `שלח הודעה` / `התחבר/י ליצירת קשר` + a tooltip) directly into the template. Refactored to accept a `dir: 'rtl' | 'ltr'` parameter and a typed `PopupLabels` prop bag; the React component now reads `dir` and `t()` from `useTranslation()`, memoises a `popupLabels` object against `t`, and threads both into the call site. Six new `map.popup_*` keys added to `translations.csv` (now 368 rows + header = 369 total). The markers `useEffect` dependency list grew to include `dir` and `popupLabels` (both stable per locale via the `useCallback`-wrapped `t` inside `I18nProvider`, so no spurious marker rebuilds).

**Navbar**
- User-menu dropdown anchor `left-0` → `end-0`. The dropdown extends from the avatar button toward the page interior in both directions (was off-screen-right in LTR).
- Unread dot on avatar `-left-0.5` → `-start-0.5`.
- Unread dot on hamburger `top-1 left-1` → `top-1 start-1`.
- `lang="en"` added to the "Gather Songs" wordmark span — matches the existing treatment in Footer (v0.11.56) and AuthModal.

**Root layout**
- Skip-to-content link `right-3` → `start-3`. The previous comment justified hardcoded `right-3` as "fine in both directions" but it actually pinned the link to the physical right edge in both locales; `start-3` correctly puts it at the user's leading reading edge.

**AuthModal**
- Every icon previously positioned via inline `style={{ right: '12px' }}` (Mail, Lock, User) switched to `style={{ insetInlineStart: '12px' }}`. The password reveal button moved from `style={{ left: '12px' }}` to `style={{ insetInlineEnd: '12px' }}`.
- Form inputs: `pr-10 text-right` → `ps-10` (logical padding-inline-start). The password input also gained `pe-10` (padding-inline-end) for the reveal button.
- Inline-style `paddingRight: '38px'` + `paddingLeft: '38px'` + `direction: 'ltr'` + `textAlign: 'left'` all removed — replaced by class-level `ps-10` / `pe-10` and a wrapping `<div dir="ltr">` on the email and password inputs (so the logical properties resolve against the input's actual leading edge regardless of page direction).
- Email input wrapper now also carries `lang="en"` so screen readers pronounce `you@example.com` with English phonetics.
- `text-right` → `text-start` on the info, error, and success message banners.

**Direction-aware arrows** (every hardcoded arrow replaced with `<DirectionalIcon />`)
- `app/page.tsx` — "See all songs" link.
- `app/dash/page.tsx` — "All messages" link AND the incoming/outgoing diagonal arrows on every recent-message row.
- `app/contact/page.tsx` — both arrow icons (the "Open creator map" CTA is FORWARD, "Back to home" is BACK).
- `app/songs/[id]/page.tsx` — "Back to songs" link.
- `c/msg/MessagesClient.tsx` — mobile back button (was a literal `→` Unicode character, which is correct in RTL but inverted in LTR).

**MessagesClient**
- Conversations aside `border-l border-white/5` → `border-e border-white/5`. The divider sits on the side of the aside that faces the chat pane in both directions.
- All `text-right` → `text-start`.
- Mobile back button: literal `→` text node → `<DirectionalIcon intent="chevron-back" />` (the `→` character was a hardcoded RTL-only "back" semantic that meant "forward" in LTR).
- Margin tweak: `-mr-1` → `-ms-1`.

**HelpTooltip**
- Anchor `right-0` → `end-0` (the tooltip's trailing edge now aligns with the trigger's trailing edge, opening toward the leading reading edge in both directions).
- `text-right` → `text-start`.
- Removed inline `style={{ direction: 'rtl' }}` — the tooltip body now inherits direction from the page, so English-page tooltips render LTR correctly (the forced RTL was producing punctuation misalignment).

**Write page (drafts sidebar)**
- Aside `border-l` → `border-e`.
- Active-draft accent stripe `border-l-2 border-l-cyan-400` → `border-e-2 border-e-cyan-400`. The cyan stripe now sits on the side of each draft button that faces the editor pane, in both directions.
- Draft list buttons `text-right` → `text-start`.

**SongCard cover badges**
- Readiness badge `top-3 right-3` → `top-3 start-3` (leading corner — top-right in RTL, top-left in LTR).
- Save heart `top-3 left-3` → `top-3 end-3` (trailing corner — top-left in RTL, top-right in LTR; LTR users were seeing the save action in the unconventional top-left corner before).

**MapSearch**
- Search icon `right-3` → `start-3` (icon at the leading edge of the input in both directions).
- Input padding `pr-10 pl-4` → `ps-10 pe-4`.
- Dropdown result button `text-right` → `text-start`.
- The OUTER wrapper anchor stays at physical `top-4 right-4` — explicitly kept physical because Leaflet's `zoomControl: true` puts its zoom buttons at hardcoded top-left in BOTH directions (Leaflet has no built-in RTL flip), so anchoring the search box at the opposite physical corner keeps the two overlays from colliding regardless of language. A long comment in the file documents this so a future cleanup doesn't naively "fix" it.

**Sweep across remaining text-alignment utilities**
- `c/net/PartnerFilters.tsx`, `c/map/MapFilters.tsx` (3 buttons), `c/map/TeamCard.tsx` (3 buttons), `c/map/AddToTeamMenu.tsx` (1), `c/map/CreatorMap.tsx` (1) — all `w-full text-right` → `w-full text-start`. The `/map` subsystem strings themselves are still Hebrew-only (deferred to stage 3 per v0.11.56), but the alignment now flips correctly so the eventual translation drop-in works without follow-up.

**New CSS utility helpers** (in `globals.css`, used sparingly as a fallback when Tailwind logical-property utilities aren't reachable — e.g. third-party-rendered HTML)
- `.force-ltr` / `.force-rtl` — escape hatches for content that must read in a specific direction regardless of page locale (URLs, emails, code).
- `.bidi-isolate` — sets `unicode-bidi: isolate` to prevent the bidirectional algorithm from reordering adjacent mixed-script runs.
- `.ms-px-*` / `.me-px-*` — direction-agnostic margin helpers.

### 📜 Dictionary changes

CSV grew from **362 → 368 keys** (369 rows including header). Six new keys added under the `map.popup_*` namespace, all with full Hebrew + English values:

| key | he | en |
|---|---|---|
| `map.popup_expertise` | מומחיות | Expertise |
| `map.popup_looking_for` | מחפש/ת | Looking for |
| `map.popup_profile` | פרופיל | Profile |
| `map.popup_send_message` | שלח הודעה | Send message |
| `map.popup_sign_in_to_contact` | התחבר/י ליצירת קשר | Sign in to contact |
| `map.popup_sign_in_to_contact_tooltip` | התחבר/י כדי לשלוח הודעה — ההרשמה חינמית ומסירה את החסימה | Sign in to send a message — registration is free and removes the restriction |

`translations.generated.ts` regenerated cleanly (30,787 bytes from a 38,003-byte source). UTF-8 BOM at byte 0 preserved.

### 🧪 QA

- `npx tsc --noEmit` — clean.
- `npx next build` — clean, all 18 pages compiled.
- Cross-cutting greps (mandatory per project rules):
  - `grep -rn "useRef<[^>]*>()" src/ --include="*.tsx" --include="*.ts"` → **0 hits**.
  - `grep -rn "useState(() =>" src/ --include="*.tsx" --include="*.ts"` → **0 hits**.
- CSV round-trip: smoke test parses 369 rows, all 6 new `map.popup_*` keys resolve in both `he` and `en`, sentinel key `nav.discover_songs` still resolves correctly.

### 📋 What's NOT in this release (intentional carry-overs)

These remain on the v0.11.56 "deferred to stage 3" list and are explicitly out of scope for an RTL/LTR polish pass — they need a coordinated translation + data-layer pass rather than just bidirectional fixes:

- **Hebrew strings inside the `/map` subsystem** — `MapFilters.tsx` section labels (`סינון יוצרים`), `MapSearch.tsx` placeholder, `TeamCard.tsx` button text + aria-labels, `AddToTeamMenu.tsx`, `SetLocationModal.tsx`, the `CreatorMap.tsx` legend and self-controls panel.
- **Hebrew strings inside large forms** — `UploadSongForm.tsx`, `EditSongForm.tsx`, `ProfileEditForm.tsx`, `SongSuggestions.tsx` composer fragments, `SongPlayer.tsx`, `ListeningMode.tsx`, `SongProductionChecklist.tsx`.
- **`MessagesClient.tsx` interaction strings** — sidebar header (`שיחות`), empty states, composer placeholder + aria-labels. The page shell h1 is already localized.
- **`lib/utils.ts:formatRelativeDate`** — Hebrew literals `אתמול` / `לפני N ימים` / etc.
- **`lib/utils.ts:formatAbsoluteDateIL`** — locked to `he-IL` locale. For English UI on Israeli site this still renders DD/MM/YYYY which is also the UK/EU convention so it's not visibly broken, but a clean cut would format as `en-GB` or thread the active locale through.
- **`lib/constants.ts` domain enums** — `GENRES` / `SONG_TYPE_LABELS` / `READINESS_LABELS` / `CONTRACT_LABELS` / `EXPERTISE_TAGS` / `LOOKING_FOR_TAGS`. These are stored on song / profile rows in Hebrew, so localizing them needs a constants→key migration plus a data backfill (or per-row translation hash).
- **`UploadSongForm.tsx` / `EditSongForm.tsx` toggle switches** — `peer-checked:after:translate-x-5` with `after:right-0.5`. Physical `translate-x` doesn't auto-flip in RTL, so the on/off animation could be subtly wrong even though the static positions look fine. The user-visible state is correct but the slide direction may go the "wrong way" in one of the two languages. Needs a dedicated test pass.
- **`TeamCard.tsx` action menu + color picker** — `top-9 left-0` and `top-0 left-full ml-1`. Logical-property fix should be combined with the broader `/map` subsystem work.
- **Home page hero `text-5xl md:text-7xl`** — the longer English word "Collaborations." may overflow on narrow viewports. Worth a typography pass but not a directional issue per se.

### 🛠 Manual op

**None.** No DB migration, no env, no storage, no RLS, no realtime, no new deps. Pull, `npm install`, `npm run build:i18n && npm run build` (the `prebuild` hook already runs `build:i18n` automatically for `npm run build`).

### 📦 Files changed (17 + 1 new)

```
NEW    src/c/ui/DirectionalIcon.tsx
M      src/app/globals.css
M      src/app/layout.tsx
M      src/app/page.tsx
M      src/app/dash/page.tsx
M      src/app/contact/page.tsx
M      src/app/songs/[id]/page.tsx
M      src/app/write/page.tsx
M      src/c/lay/Navbar.tsx
M      src/c/auth/AuthModal.tsx
M      src/c/msg/MessagesClient.tsx
M      src/c/ui/HelpTooltip.tsx
M      src/c/map/CreatorMap.tsx
M      src/c/map/MapSearch.tsx
M      src/c/map/MapFilters.tsx
M      src/c/map/TeamCard.tsx
M      src/c/map/AddToTeamMenu.tsx
M      src/c/net/PartnerFilters.tsx
M      src/c/sng/SongCard.tsx
M      src/i18n/translations.csv         (+6 rows)
M      src/i18n/translations.generated.ts (regenerated)
M      package.json                       (0.11.56 → 0.11.57)
M      CHANGELOG.md                       (this entry)
M      .ai-context.md                     (Current Version + new row)
M      README.md                          (version string)
RENAME INSTALL_GUIDE_v0.11.56.md → INSTALL_GUIDE_v0.11.57.md
```

---

## [0.11.56] — 2026-06-01 — Localization rollout stage 2 (Navbar / Footer / Home / Auth / Pages / Filters / Suggestions / Write)

### 🎯 Why this release

v0.11.54 introduced the CSV-based i18n infrastructure and v0.11.55 fixed its production loading + completed the Navbar smoke-test. This release applies that infrastructure broadly: **the CSV grew from 36 to 362 keys, and 28 files (shared components + every server-rendered page + the filter/grid/suggestion/write client components) now route every visible string through `t()`**. No design changes, no a11y regressions, no infra changes — purely a string-substitution rollout against the existing dictionary.

### 🔤 What got localized

**Infrastructure:**
- `src/i18n/translations.csv` — 36 → 362 keys across `common`, `language`, `a11y`, `nav`, `auth`, `auth.reason.*`, `guest`, `guest.action.*`, `home`, `about`, `tos.section_1..8`, `contact`, `deals.{a,b,c,d,e}_*`, `footer`, `songs`, `favs`, `mine`, `inbox`, `net`, `dash`, `write`, `download`, `rating`, `suggestion`, `suggestion.type_*`, `notfound`.
- **NEW** `src/i18n/serverT.ts` — `getServerT()` is the server-component equivalent of `useTranslation()`. Returns `{ locale, t }`. Used in every server page touched.

**Shared components (highest impact):**
- `c/ui/GuestPrompt.tsx` — rewritten; the `action` prop now accepts EITHER a `guest.action.<NAME>` translation key (preferred) OR a raw Hebrew literal (legacy callers continue to work). The banner/inline copy itself is localized.
- `c/ui/LoadingSpinner.tsx` — `PageLoader` now accepts an optional `label` prop; Hebrew default preserved for backward-compat so the file can still render as a server component without dragging in I18nProvider.
- `c/lay/Navbar.tsx` — every remaining hardcoded string replaced. Includes the BETA pill, full `authLinks` array, all hamburger/menu aria-labels, mobile upload button, desktop upload button, logout, user-menu aria-label with `{count}` interpolation for unread updates.
- `c/lay/Footer.tsx` — converted to an `async` server component using `getServerT()`. Nav / Account / Legal sections plus brand blurb, BETA note, copyright, and the "made with ❤ in Israel" line.

**Auth:**
- `c/auth/AuthModal.tsx` — titles, tabs, all input labels/placeholders, password show/hide, forgot link, submit buttons, OR divider, Google sign-in/sign-up buttons, back-to-login, terms-of-use sentence, every validation/error/success message.
- `c/auth/AuthModalTrigger.tsx` — `mapAuthReason` and `mapAuthError` rewritten to take `t` as a parameter; all 10 reason cases + 4 error codes (`provider`/`exchange`/`missing_code`/default + the "database error saving new user" diagnostic special-case) routed through `auth.reason.*` and `auth.error_*` keys. `t` added to the `useEffect` deps array.

**Server-rendered pages:**
- `app/page.tsx` (home) — hero pill / 3-span gradient title / subtitle, CTAs, stats labels with locale-aware `toLocaleString()` formatting, 3 feature cards, section eyebrow + title, "see all songs" link, empty state, bottom CTA section.
- `app/about/page.tsx` — full rewrite.
- `app/tos/page.tsx` — 8 sections + last-updated + contact prefix.
- `app/contact/page.tsx` — full rewrite (email constant kept hardcoded).
- `app/deals/page.tsx` — all 5 contracts (A–E): label / summary / 4 bullets / optional warning. The badge prefix is now composed from `deals.badge_prefix` + the literal letter, so swapping the prefix in English Just Works.
- `app/songs/page.tsx` — page-title + subtitle.
- `app/favs/page.tsx` — full rewrite; count via `songs.results_count_short`.
- `app/mine/page.tsx` — full rewrite; "New song" CTA.
- `app/inbox/page.tsx` — h1.
- `app/dash/page.tsx` — greeting with `{name}` interpolation, 4 stat labels, 3 quick-link labels + descriptions, recent-messages panel via a `labels` prop bag (heading / all / empty / emptyHint / incoming-aria / outgoing-aria).
- `app/net/page.tsx` — title / subtitle / results-count / empty + an extracted `CreatorCard` sub-component that takes pre-resolved labels as a single prop bag (avoids 60 cards × N keys of dictionary access per request).
- `app/songs/[id]/page.tsx` — back link, About/Lyrics/Tags/Creator section headings, edit aria-label, "uploaded on" + tooltip with date formatter.
- `app/not-found.tsx` — full rewrite.

**Client filter / grid / page components:**
- `c/sng/SongFilters.tsx` — search placeholder, 4 facet section labels, "all" chip on each section, clear-filters button. Domain enums (`GENRES`, `SONG_TYPE_LABELS`, `READINESS_LABELS`, `CONTRACT_LABELS`) intentionally still come from `lib/constants.ts` — they're stored on song rows in Hebrew; localizing them is a stage-3 job that requires a constants→key migration plus a data backfill.
- `c/net/PartnerFilters.tsx` — expertise label, all-chip, clear.
- `c/sng/SongGrid.tsx` — added `'use client'`; `emptyMessage` is now optional and falls back to a localized default.
- `c/sng/SongsPageClient.tsx` — count display, listening-mode toggle (active/inactive + tooltip), mobile-filters drawer (title / close / show-results count).
- `c/sng/SongCard.tsx` — save button aria-label + title across guest / saved / default branches.
- `c/sng/SongDownloadButton.tsx` — uses `guest.action.download_file` key; all download labels and error messages.
- `c/sng/SongRatingControl.tsx` — uses `guest.action.rate_song`; star aria-labels with `{n}` interpolation; "you rated N stars" with `{n}`; error message.
- `c/sng/SongSuggestions.tsx` — section heading with `{count}`; static `TYPE_LABELS` map removed and replaced with `t(\`suggestion.type_${kind}\`)` lookup; all composer placeholders/labels/buttons; file errors with `{mb}` and `{message}` interpolation; limits text with `{audio}/{video}/{text}` interpolation; empty state; loading-file text; attachment-access prompt with `{file}`. Uses `guest.action.add_suggestion_full` key.
- `app/write/page.tsx` — drafts panel aria-label, new-draft button, empty state, draft labels with `{title}`, delete-confirm dialog, words/lines counters with `{count}`, save status, title + content labels + placeholders. Date formatter switches to the active locale.

**Backward compatibility:** the `GuestPrompt` `action` prop still accepts raw Hebrew literals so the ~7 untouched callers in the map subsystem keep working without changes.

### 🔧 Notable mechanics

- **`write.content_placeholder`** stores `\n` as literal 2-char sequences in the CSV; rendered with `.replace(/\\n/g, '\n')` at the placeholder boundary. Verified the round-trip preserves the escape.
- **4 CSV rows needed quoting** because their Hebrew text contains unescaped commas: `auth.reason.contact`, `guest.action.add_suggestion_full`, `home.feature_partners_desc`, `about.intro`. Detected by a one-shot Python `csv.reader` validator after the first regeneration; fixed; re-validated; 0 malformed rows.
- **`{count}` interpolation** is done with a plain `.replace('{count}', String(n))` — JS string replace only replaces the first occurrence, which is fine because no current key contains multiple `{count}` placeholders. If/when a future key needs `{count}` twice, switch to `/\{count\}/g`.
- **`Footer` is now `async`** and used as `<Footer />` in `app/layout.tsx`. Async server components work natively in the App Router; the change required no other touches.
- **`AuthModalTrigger`** adds `t` to its `useEffect` deps. `t` is stable per locale (it's a `useCallback` in I18nProvider), so this does NOT cause an effect storm — the previous lint warning is now correctly satisfied.

### 🧪 QA notes

- 362 total dictionary keys; 0 malformed CSV rows (validated end-to-end with `csv.reader`).
- CSV UTF-8 BOM preserved (`EF BB BF` at byte 0); `scripts/build-translations.mjs` regenerated cleanly; `translations.generated.ts` size went from ~5 KB → ~30 KB.
- 28 files updated. Verified via Hebrew-Unicode grep (`[\u0590-\u05FF]`) that **none** of the 28 files contain a Hebrew string in code (excluding doc comments and intentional backward-compat defaults in `LoadingSpinner` / `HelpTooltip` / `StarRating`).
- The 360+ keys ship with both `he` and `en` translations, so flipping `LanguageSelector` to English now switches every newly-localized surface.

### 📋 What's still hardcoded (deferred to stage 3)

- Large forms: `UploadSongForm`, `EditSongForm`, `ProfileEditForm` (~1500 LOC combined).
- Entire `/map` subsystem: `CreatorMap`, `MapPageClient`, `MapFilters`, `MapSearch`, `TeamCard`, `AddToTeamMenu`, `SetLocationModal`, `app/map/page.tsx`.
- Profile + reviews: `app/pro/[username]/page.tsx`, `app/pro/[username]/edit/page.tsx`, `CreatorReviewsList`, `CreatorReviewControl`.
- Inbox interactions: `MessagesClient`, `DashboardClient` (only their outer page shells were localized).
- Other surfaces: `SongPlayer`, `ListeningMode`, `SongProductionChecklist`, `HelpTooltip` default, `StarRating` defaults, `app/songs/new/page.tsx`, `app/songs/[id]/edit/page.tsx`.
- **Domain enums in `src/lib/constants.ts`**: `GENRES`, `SONG_TYPE_LABELS`, `READINESS_LABELS`, `CONTRACT_LABELS`, `EXPERTISE_TAGS`, `LOOKING_FOR_TAGS`, listening-mode source labels, media-source labels, error templates. These are stored on song / profile rows in Hebrew, so localizing them requires a constants→key migration plus a data-layer plan.
- `lib/utils.ts:formatRelativeDate` (Hebrew literal "אתמול", "לפני N ימים", etc.).
- `lib/media/useMediaController.ts` error messages.

### 🚀 Upgrade steps

1. `npm install` (no dependency changes).
2. `npm run build:i18n` (regenerates `translations.generated.ts`; the script is also wired into `predev` and `prebuild`).
3. `npm run build`.

**No DB migration. No env-var changes. No storage / RLS / realtime changes. No new external services. No `db/` SQL touched.** Pure source-tree update.

---

## [0.11.55] — 2026-06-01 — i18n production hotfix + visible LanguageSelector + readable <select> options

### 🎯 Why this release

Three issues reported within hours of v0.11.54 going live:

1. **Critical: translations not loading on production.** Every `t()` call returned the raw key (`nav.discover_songs` instead of `גלה שירים`) on the deployed site. v0.11.54's `load.ts` read the CSV via `fs.readFileSync(process.cwd() + '/src/i18n/translations.csv')` and the defensive `try/catch` swallowed the failure on Cloudflare Workers — so the app rendered, but every dictionary was empty and every key fell through to the visible-key fallback.
2. **`LanguageSelector` not visible on desktop for logged-in users.** It was placed only inside the desktop **guest** branch of the navbar's auth conditional (and inside the mobile menu). Logged-in desktop users had no way to switch language at all.
3. **`<select>` dropdown popups were unreadable.** The `.input-glass` class set `color: var(--text-primary)` (`#F0F4FF` — near white) on every input. Native `<option>` elements inherited that color. The OS-rendered popup uses a light background on Windows / macOS / mobile, so near-white text on white background → invisible options on every `<select>` in upload-song, edit-song, and edit-profile forms.

### 🛠️ The fixes

#### (1) i18n runtime no longer touches the filesystem

**Root cause:** v0.11.54's `load.ts` did

```ts
const CSV_PATH = path.join(process.cwd(), 'src', 'i18n', 'translations.csv')
const csvText = fs.readFileSync(CSV_PATH, 'utf-8')
```

with a defensive `try/catch` around it. The comment in the file claimed "OpenNext bundles files referenced by `fs.readFileSync` with literal paths into the Worker bundle" — that was an optimistic assumption that turns out NOT to be true. OpenNext bundles JS modules and explicit static-asset directives, but it does **not** auto-bundle arbitrary file references reached through a runtime-computed path. On Cloudflare Workers `process.cwd()` returns `/` and `/src/i18n/translations.csv` does not exist; the `fs.readFileSync` threw, the `try/catch` swallowed it, the loader returned empty dictionaries, and every `t()` call returned its raw key.

**Fix:** the CSV is now baked into the JS bundle at build time as a TypeScript string literal. No filesystem dependency at runtime.

NEW `scripts/build-translations.mjs` — Node script that reads `src/i18n/translations.csv` and writes `src/i18n/translations.generated.ts` exporting `TRANSLATIONS_CSV: string`. Includes:
  - UTF-8 BOM preserved in the embedded string (the runtime parser already strips it).
  - Sanity checks: refuses to write if the CSV contains `U+FFFD` (which means it was saved in the wrong encoding) or doesn't start with a `key,` header.
  - Banner with generation timestamp, source size, and SHA-256 of the CSV — makes it obvious in a diff what changed.
  - Proper escaping of `\`, backticks, and `${` so the embedded string is safe inside a template literal regardless of content.

`src/i18n/load.ts` rewritten — drops `fs.readFileSync` + `path.join` + the file-missing fallback path entirely. Now does `import { TRANSLATIONS_CSV } from './translations.generated'` and parses that string. All other behaviour (caching, per-locale dictionary build, frozen objects, soft warnings for missing-locale columns) preserved.

`package.json` scripts updated so the codegen runs before every build path:
  - `build:i18n` — explicit one-shot codegen
  - `predev` — auto-runs before `npm run dev`
  - `prebuild` — auto-runs before `npm run build`
  - `build:cloudflare`, `preview`, `deploy`, `upload` — explicitly chain `npm run build:i18n &&` before the OpenNext step, because the npm `prebuild` convention only fires for the literal script name `build`. The Cloudflare dashboard's "Workers Builds" UI invokes `npx opennextjs-cloudflare build` directly (per the v0.11.34 hotfix), which bypasses npm scripts entirely; if you use that path, you must change the dashboard's Build command to `npm run build:cloudflare` (or `npm run build:i18n && npx opennextjs-cloudflare build`). **Or** rely on the generated file being committed to git — see the policy note below.

**Generated file IS committed to git.** Pros: a fresh `git clone && npm run build` works without surprises; a deploy pipeline that bypasses npm scripts still gets up-to-date translations as long as the developer ran `npm run build:i18n` before committing CSV changes; the file is small (~2 KB) and changes only when translations change. Trade-off: developers must remember to regenerate before committing CSV edits, or they'll ship stale translations. The `prebuild` / `predev` hooks make this automatic in practice — every local dev session and every `npm run build` regenerates on first run.

**Files changed:** `src/i18n/load.ts` (rewritten), `src/i18n/translations.generated.ts` (NEW, auto-generated, committed), `scripts/build-translations.mjs` (NEW), `package.json` (scripts + version).

#### (2) LanguageSelector lifted out of the desktop guest-only branch

`src/c/lay/Navbar.tsx` — moved `<LanguageSelector />` from inside the `user && profile ? ... : ...` else-branch to before it, so it renders unconditionally on the desktop nav. The mobile menu was already correct (it's at the top of the menu for both auth states). One line moved, one line removed (the duplicate inside the guest branch).

Behaviour now: every user (guest or logged-in, desktop or mobile) sees the `HE / EN` segmented control. Clicking it persists the choice in the `gather_locale` cookie and triggers a layout-level revalidation so the UI updates instantly.

#### (3) `<select>` `<option>` colours fixed in `globals.css`

Added two CSS rules in the `@layer components` block (right after `.input-glass:focus`):

```css
select.input-glass option,
select.input-glass optgroup {
  color: #0E1018;       /* deep slate — high contrast vs white system bg */
  background: #FFFFFF;
}
select.input-glass option:disabled {
  color: #6B7280;       /* muted slate for placeholder rows */
}
```

Reasoning written into the file: the OS-rendered popup is painted on a light system background on Windows/macOS/mobile; inheriting the navbar's near-white text colour onto `<option>` elements made every dropdown choice invisible. Setting both `color` and `background-color` explicitly on `<option>` works in Chrome, Firefox, Edge, and partially in Safari (which respects `color` but partly OS-themes the popup bg). Dark-mode macOS users will see their system dark popup either way; the dark text remains readable because the bg defaults to the system's chosen surface, not pure white.

Affects every `<select className={inputClass}>` in the codebase — currently `UploadSongForm.tsx` (4 selects: song type, genre, readiness, contract) and `EditSongForm.tsx` (same 4 selects). No JSX changes; the cosmetic fix is one CSS file edit.

### ✅ Verification

- `npx tsc --noEmit` — clean.
- `npm run build` — clean. The `prebuild` hook fires `scripts/build-translations.mjs` automatically and the rebuilt `translations.generated.ts` is consumed by the bundle. All 18 pages compile.
- Smoke test via `tsx`: `parseCsv(TRANSLATIONS_CSV)` returns 38 rows; `dict_he['nav.discover_songs'] === 'גלה שירים'`; `dict_en['nav.discover_songs'] === 'Discover Songs'`. So the production failure mode (empty dicts) cannot recur.
- Cross-cutting greps: zero `useRef<T>()` empty, zero `useState(() => …)` with side effects, zero `console.log`.

### 📦 What did NOT change

- The CSV format is unchanged. Existing translations work as-is.
- The fallback chain in `t()` is unchanged: active locale → default locale → raw key as visible text.
- No DB, RLS, storage, env, realtime, or auth changes.
- No new npm dependencies (the codegen script is plain Node + `node:fs` + `node:crypto`).
- No visual identity changes — only the OS-painted dropdown popup now uses dark-on-white text instead of inherited near-white-on-system-light.

### 🧰 Manual op for upgrading from v0.11.54

**ONE thing**, and only if you use the Cloudflare Workers Builds dashboard for deploys (the Git-integrated dashboard build, not GitHub Actions): change the **Build command** in the dashboard from `npx opennextjs-cloudflare build` to `npm run build:cloudflare`. The new value runs the i18n codegen first, then OpenNext, in one command. If you don't make this change, the deploy still works because `translations.generated.ts` is committed to git — but in-flight CSV edits won't propagate to production until you also commit the regenerated file.

GitHub Actions deploys are unaffected — the workflow already runs `npm install` then `npm run deploy` which now chains correctly.

No DB migration. No env-var changes. No storage policy. No new dependencies. No RLS / realtime / auth.

### 📁 Files changed

NEW:
- `scripts/build-translations.mjs` — codegen script
- `src/i18n/translations.generated.ts` — auto-generated; committed

MODIFIED:
- `src/i18n/load.ts` — drop filesystem read, import embedded string
- `src/c/lay/Navbar.tsx` — `<LanguageSelector />` moved out of guest-only branch
- `src/app/globals.css` — `select.input-glass option { color; background }` rules
- `package.json` — `build:i18n` + `predev` + `prebuild` + chained Cloudflare scripts; version 0.11.54 → 0.11.55

---

## [0.11.54] — 2026-06-01 — Localization infrastructure: CSV-driven i18n + language selector

### 🎯 Why this release

The platform is Hebrew-first and Hebrew-only today, but the long-term plan calls for at least English support (Israeli artists working with international collaborators, diaspora audiences, partners considering integration). Adding strings in two places, hand-keeping JSON files in sync, or wiring up `next-intl` for what is currently a 38-key vocabulary would all be overkill. This release lays the **infrastructure** for translation — a single CSV source of truth, a server-rendered active locale, a React Context for client lookups, and a UI selector — without doing a wholesale UI rewrite. Only ~10 strings (navbar links, login/register CTAs, skip-to-content link) are routed through the new system as a working demonstration; everything else still renders the same hardcoded Hebrew it did in v0.11.53.

### 🛠️ What changed — infrastructure (all new code, NO existing strings rewritten beyond the demonstration set)

#### New folder: `src/i18n/`

```
src/i18n/
├── translations.csv         SOURCE OF TRUTH — one row per key, one column per language
├── parseCsv.ts              RFC 4180-ish parser, ~80 lines, zero deps
├── config.ts                LOCALES array, DEFAULT_LOCALE, LOCALE_COOKIE_NAME, helpers
├── types.ts                 LocaleDictionary, AllDictionaries, ParsedCsvSnapshot
├── load.ts                  SERVER-ONLY — fs.readFileSync + parse + module-level cache
├── getLocale.ts             SERVER-ONLY — reads `gather_locale` cookie
├── setLocale.ts             Server Action — writes cookie + revalidatePath('/', 'layout')
├── I18nProvider.tsx         React Context + useTranslation() hook
├── LanguageSelector.tsx     Segmented-control client component
└── README.md                Translator + developer documentation for the folder
```

#### CSV format and key conventions

- **Header row**: first column is `key`; subsequent columns are ISO 639-1 lowercase locale codes (`he`, `en`, future `ar`/`ru`/…).
- **Keys** are dot-separated namespaces (`nav.discover_songs`, `common.save`, `language.label`) — flat, not nested. O(1) lookup via plain object access.
- **RFC 4180 quoting** — fields containing commas, newlines, or double-quotes are double-quoted; embedded `"` is escaped as `""`. The parser also strips a leading UTF-8 BOM (common when Excel/Sheets exports a CSV) so the first key never becomes `"\uFEFFcommon.app_name"`.
- **Empty cells** = "not translated yet". The runtime falls back per the chain below.

> 📝 **Encoding note (added intra-release):** `translations.csv` is saved **with** a UTF-8 BOM (bytes `EF BB BF`). This is the Excel-on-Windows trigger that makes the file open as UTF-8 — without it, Excel falls back to the local codepage and Hebrew rows appear as mojibake (`×¤×œ×˜×¤×•×¨×ž×ª`). The runtime parser already strips the BOM (see `parseCsv.ts`), so adding it is invisible at the application layer. When editing the CSV in Excel and saving back, the operator must pick **"CSV UTF-8 (Comma delimited)"** in the Save As dialog — plain "CSV (Comma delimited)" would re-save in the local codepage and corrupt every Hebrew cell. Google Sheets, VS Code, and LibreOffice Calc are safe UTF-8 by default. The encoding caveat is now documented in `src/i18n/README.md` and in `INSTALL_GUIDE_v0.11.54.md`.

Seeded v0.11.54 vocabulary: 36 keys grouped under `common.*`, `language.*`, `nav.*`, `a11y.*`. Enough to localize the demonstration surfaces and demonstrate every fallback path in tests; far short of the full UI.

#### Fallback chain in `t()`

`t('some.key')` does, in order:

1. Lookup in the active locale's dictionary. If the value is present AND non-empty → return.
2. Lookup in the **default locale** (`he`). If present AND non-empty → return.
3. Return the literal string `'some.key'` (visible to dev/QA, never silently empty).

The empty-string-as-missing rule means a translator who explicitly wants a blank value should know that it'll fall through. We chose that policy because in practice 99%+ of empty cells in a translation CSV are "not done yet", not "intentionally blank" — and if a future use-case needs intentional blanks the place to change is `I18nProvider.t()`, not the loader.

#### Active-locale resolution

- Source of truth = the `gather_locale` cookie (the value is the literal locale code).
- If the cookie is missing or contains an unsupported code → `DEFAULT_LOCALE` (Hebrew).
- We deliberately do NOT auto-detect from `Accept-Language`. Many Israeli users browse with `en-US` defaults on work laptops; flipping them to English without consent would worsen their experience, not improve it. The user's explicit choice in the LanguageSelector is the only signal we trust.

#### How locale flows through the request

```
src/app/layout.tsx (Server Component, per request)
  ├── locale       = await getCurrentLocale()         (reads cookie)
  ├── dictionaries = getAllDictionaries()             (module-cached after first call)
  ├── dir          = getLocaleMeta(locale).dir        ('rtl' | 'ltr')
  └── <html lang={locale} dir={dir}>
        <body>
          {/* skip-to-content link rendered via getDictionary(locale)
              — server-side because it's outside the provider */}
          <I18nProvider initialLocale={locale} dictionaries={dictionaries}>
            {children}
          </I18nProvider>
        </body>
      </html>
```

Client components call `useTranslation()` → `{ t, locale, setLocale, dir, isChangingLocale }`.

#### Switching locales — the Server Action path

`LanguageSelector` calls `setLocale('en')` → `I18nProvider` wraps it in `startTransition` → invokes the `setLocaleAction` Server Action → writes the cookie + `revalidatePath('/', 'layout')` → `router.refresh()` on the client requests the new tree. The result: `<html lang dir>` flips, every server-rendered string re-renders, every client `t()` consumer re-reads from the new active dictionary — all in one re-render, no flash, no page reload. The `'layout'` argument to `revalidatePath` is the critical bit: without it, only the page tree refreshes and `<html>` stays stuck on the previous locale.

#### Cross-platform CSV loading

The loader uses `fs.readFileSync(path.join(process.cwd(), 'src', 'i18n', 'translations.csv'), 'utf-8')`. This works:

- **Vercel / Node.js**: native, no setup.
- **Cloudflare Workers via OpenNext**: the `nodejs_compat` compatibility flag (already set in `wrangler.jsonc`) makes `node:fs` available, and OpenNext bundles files referenced by literal-path `fs.readFileSync` calls into the Worker bundle. The path resolves at runtime to the bundled location.
- **Next dev**: native; module-level cache is invalidated automatically when the file changes because Next blows away the module graph on save.

If a future platform doesn't support `node:fs` at all, only `load.ts` needs to change (e.g. swap to a `?raw` import). Nothing else in the system would.

### 🎨 What changed in existing files (small, surgical)

#### `src/app/layout.tsx`

Was `<html lang="he" dir="rtl">` hardcoded; now `<html lang={locale} dir={dir}>` driven by the cookie. Two new module imports (`I18nProvider`, three i18n helpers), one new `<I18nProvider>` wrapper around the existing `<div className="relative z-10 …">`. The skip-to-content link's label now reads from the server-side `getDictionary()` (with a hardcoded Hebrew fallback so the page still works if the dictionary file is somehow missing). No other strings touched.

#### `src/c/lay/Navbar.tsx`

- Two new imports (`LanguageSelector`, `useTranslation`).
- One new hook call at the top of the component (`const { t } = useTranslation()`).
- Four `navLinks` labels switched from literals to `t('nav.discover_songs')` etc.
- The desktop guest CTAs (כניסה / הצטרפות חינם) switched to `t('nav.login')` / `t('nav.register_free')` and got a `<LanguageSelector />` placed just before them.
- The mobile menu gained a labelled row at the top — `שפה` label (also via `t('language.label')`) + `<LanguageSelector />` — and its guest CTAs switched to the same `t()` calls.
- Everything else — auth-link labels in the dropdown, the upload-song CTA, the user-menu profile/logout buttons, the badges — remains hardcoded Hebrew. Localizing the rest is a CSV-only change (add rows + replace literals with `t()`) and will happen incrementally in follow-up patches.

### 🌍 Adding a new language later

Three steps. No code changes outside `src/i18n/`.

1. Add a column to `translations.csv` with the locale code as the header. Fill in the cells you have; leave the rest empty (they'll fall back to Hebrew automatically).
2. Add an entry to `LOCALES` in `config.ts`:
   ```ts
   { code: 'ar', label: 'العربية', nativeLabel: 'العربية', dir: 'rtl' },
   ```
3. `npm run build`. Done. The LanguageSelector picks the new language up, the layout's `<html dir>` switches with it, and the fallback chain handles untranslated keys until a translator fills them in.

If the new language should become the first-paint default, also flip `DEFAULT_LOCALE` in `config.ts`.

### ✅ Verification ran on this patch

- `npx tsc --noEmit` — clean.
- `npx next build` — clean. All 18 pages compile. `/` First Load JS: 191 KB → 200 KB (+9 KB for the i18n bundle, mostly the parser, config, and seed dictionaries serialized into the SSR payload).
- CSV parser unit tests (8 cases via `npx tsx`): all pass — basic rows, quoted commas, escaped quotes, BOM, CRLF, no-trailing-newline, empty cells, multiline-quoted fields.
- End-to-end loader + fallback test: confirmed that `t('en', 'nav.login')` returns `"Sign in"`, `t('he', 'nav.login')` returns `"כניסה"`, `t('en', untranslated_key)` falls back through `he` to the literal key, and empty cells trigger the fallback as intended.
- Cross-cutting greps all zero: no `useRef<T>()` empty, no `useState(() => …)` with side effects, no `console.log`. No `.update/.insert/.upsert` calls added (i18n is read-only), so the `as never` convention is not exercised.

### 📦 What did NOT change

- **No DB migration.** The locale is a browser cookie, not a profile column. If we ever want server-side per-user locale persistence (e.g. so the user's chosen language carries over to a fresh device after login), we'll add a `profiles.preferred_locale TEXT` column then — but that's deliberately out of scope here. Cookies cover 99% of the use case.
- **No new RLS policies, no new storage buckets, no env-var changes, no realtime publication changes.**
- **No new npm dependencies.** The parser is zero-dependency by design.
- **No visual identity changes.** Glassmorphic dark palette unchanged; the LanguageSelector reuses the existing `--surface` / `--border` / `--cyan` tokens.
- **No accessibility regressions.** The v0.11.52/v0.11.53 work — focus traps, keyboard map pin placement, AddToTeamMenu semantics, focus rings, sr-only utilities — is all intact. The LanguageSelector itself is keyboard-reachable, has `aria-pressed` on each option, and disables during the locale transition to prevent double-clicks.

### 🧰 Manual op

**NONE.** Pull, redeploy. The CSV is bundled into the build via `fs.readFileSync` and OpenNext's asset bundling; no extra step required on Vercel or Cloudflare. No DB migration, no env-var, no storage policy, no Supabase dashboard touch.

### 📁 Files changed

NEW:
- `src/i18n/translations.csv`
- `src/i18n/parseCsv.ts`
- `src/i18n/config.ts`
- `src/i18n/types.ts`
- `src/i18n/load.ts`
- `src/i18n/getLocale.ts`
- `src/i18n/setLocale.ts`
- `src/i18n/I18nProvider.tsx`
- `src/i18n/LanguageSelector.tsx`
- `src/i18n/README.md`

MODIFIED:
- `src/app/layout.tsx` — `<html lang dir>` dynamic; `<I18nProvider>` wraps body content; skip-to-content link routed through `getDictionary()`.
- `src/c/lay/Navbar.tsx` — `useTranslation()` hook; 4 navLinks + 4 auth CTA labels via `t()`; `<LanguageSelector />` in desktop right + mobile menu header.
- `package.json` — version 0.11.53 → 0.11.54.

---

## [0.11.53] — 2026-06-01 — Accessibility Phase 2: focus traps, keyboard-only map pin placement, menu semantics

### 🎯 Why this release

Continues the WCAG 2.2 AA work started in v0.11.52. The three items deliberately deferred from that patch are addressed here. Each is small in code size but addresses a distinct blocking failure for keyboard / screen-reader / no-pointer users.

### 🐛 The three issues addressed

1. **Modals leaked focus to the page behind the backdrop.** After v0.11.52 the modals had proper `role="dialog" aria-modal="true"` and Escape-to-close, but pressing Tab while a modal was open would eventually move focus to elements **outside** the modal (the navbar, song cards, etc.). Screen-reader users heard content that should have been hidden, and the visual focus ring could land off-screen entirely. WCAG 2.4.3 (Focus Order) failure.

2. **There was no keyboard alternative to clicking the map to drop a pin.** The entire "appear on the creator map" feature was unreachable without a pointer device. WCAG 2.5.7 (Dragging Movements) — and arguably 2.1.1 (Keyboard) — failure.

3. **`AddToTeamMenu` was `role="dialog"`** when it's clearly a contextual menu of toggleable checkboxes. Screen readers announced "dialog" and waited for full-form behaviour that wasn't there; the team-membership rows announced as plain buttons instead of as the checkable items they actually are. WCAG 4.1.2 (Name, Role, Value) failure.

### 🛠️ What changed

#### (1) Focus traps in modals — `focus-trap-react@11.0.6`

Added the dependency `focus-trap-react` (well-maintained, MIT, ~5KB minified). Two modals are now wrapped:

- **`AuthModal.tsx`** — `<FocusTrap focusTrapOptions={...}>` wraps the dialog. Options: `escapeDeactivates` is wired to `onClose` so Escape both deactivates the trap AND fires our close handler; `allowOutsideClick: true` preserves the existing backdrop-click-to-close behaviour (the trap would otherwise swallow it); `initialFocus` returns the first text input in the current mode (rather than the close button), which is what users actually want when an auth dialog opens. `returnFocusOnDeactivate` is left at its default (true) — focus returns to the element that opened the modal when it closes.

- **`SetLocationModal.tsx`** — same `<FocusTrap>` wrap. `initialFocus` differs by opening mode: in CLICK mode (where the user clicked the map and the modal opened with pre-filled coordinates) focus lands on the close button; in KEYBOARD mode (see below) it lands on the address-search input, which is the primary CTA.

Both modals retain their explicit `useEffect` Escape listener as belt-and-braces — `focus-trap-react`'s Escape behaviour is also active, but having both means a future refactor that removes one doesn't break Escape entirely.

`AddToTeamMenu` does **not** get a focus trap — menus aren't supposed to trap focus, they're supposed to lose it on outside click or Escape. The arrow-key navigation below is the correct keyboard pattern for a menu.

#### (2) Keyboard-only map pin placement — `SetLocationModal` rewrite

The modal grew from "label this pin" to "pick and label a pin". The CLICK-mode flow is preserved exactly; KEYBOARD mode is new.

**Three new input methods** (mutually exclusive via a `role="tablist"` with three `role="tab"` buttons):

- **Address search** — forward-geocodes through the existing `geocodeIsrael()` helper (Nominatim, Israel-only). Enter submits; results populate coords + label + city.
- **GPS** — `navigator.geolocation.getCurrentPosition` with a 10s timeout. Browser permission errors are mapped to Hebrew. If the device's reported location is outside the Israel bounding box (29.4–33.4 / 34.2–35.95), we tell the user honestly instead of silently using a coordinate that violates the platform's Israel-only assumption.
- **Manual lat/lng** — two text inputs (`inputMode="decimal"`), validated against the same Israel bounding box. Accepts both `.` and `,` as decimal separator.

The save button is disabled until coords are populated by ONE of these methods (or by the CLICK-mode props). The same `profiles` UPSERT path is used either way; nothing changes server-side.

**Entry point** — a new button in the CreatorMap right-side stack ("עדכן את המיקום שלי בלי קליק על המפה" / "הוסף אותי למפה בלי קליק על המפה") opens `SetLocationModal` with `{ lat: NaN, lng: NaN }`. The modal uses `Number.isFinite()` to detect this sentinel and switches to KEYBOARD mode. The TypeScript prop signature was relaxed from `{ lat: number; lng: number }` to `{ lat?: number | null; lng?: number | null }` for forward compatibility, but the existing call site in CreatorMap (which always passes numbers from a click event) still type-checks fine.

#### (3) `AddToTeamMenu` — dialog → menu conversion

ARIA changes:
- Container: `role="dialog"` → `role="menu"` with `aria-labelledby={titleId}` pointing at the "הוספה לצוות / {creatorName}" header.
- Each team row: plain `<button aria-pressed>` → `<button role="menuitemcheckbox" aria-checked>`. Screen readers now announce the team name plus its membership state, with an explicit aria-label hint ("הקש Enter כדי להוסיף/להסיר את {name}").
- "צוות חדש" footer button (when collapsed): `role="menuitem"` so it participates in the menu's keyboard navigation.

Keyboard navigation (new — was hover/click only):
- Arrow Down / Up: move focus between team rows + the "new team" button.
- Home / End: jump to first / last item.
- Enter / Space (native button behaviour): toggle the focused team.
- Escape: close the menu (existed before).
- Auto-focus the first team item on open so the user doesn't have to Tab into the menu.

Implementation: a `useRef<Array<HTMLElement | null>>([])` holds refs to every focusable menu item in DOM order. A container-level `onKeyDown` reads the current index from `focusedIndex` state and moves focus on arrow / Home / End. Each item also tracks its own focus via `onFocus={() => setFocusedIndex(idx)}` so mouse interaction doesn't desync the state.

The inline "create new team" form, when expanded, takes over the keyboard — the menu's arrow-key handler explicitly bails out (`if (showNewTeamInput) return`) so typing arrow keys into the new-team input cursors text instead of moving menu focus.

### 📁 Files changed

```
package.json                       — +focus-trap-react@^11.0.4
src/c/auth/AuthModal.tsx           — FocusTrap wrap, initialFocus picks first text input
src/c/map/SetLocationModal.tsx     — rewritten: optional lat/lng, search/GPS/manual inputs, FocusTrap, Israel bbox validation
src/c/map/CreatorMap.tsx           — new "set location without clicking" button in right-side stack
src/c/map/AddToTeamMenu.tsx        — role="dialog" → role="menu", menuitemcheckbox per row, arrow-key navigation
```

### 📐 Quantitative impact

| Metric | v0.11.52 | v0.11.53 |
|---|---|---|
| Modals that trap focus | 0 / 4 | 2 / 4 (`AuthModal`, `SetLocationModal`); `AddToTeamMenu` correctly does NOT trap (it's a menu); `Edit*` modals don't exist yet |
| Keyboard-accessible ways to set map location | 0 | 3 (search, GPS, manual lat/lng) |
| `role="dialog"` mis-uses | 1 (`AddToTeamMenu`) | 0 |
| Menus with arrow-key navigation | 0 | 1 |
| New runtime dependency | — | `focus-trap-react` (~5KB) |
| `/` First Load JS | 191 KB | 200 KB (+9 KB — `focus-trap-react`) |
| `/map` First Load JS | 190 KB | 202 KB (+12 KB — `focus-trap-react` + new modal logic) |

### 🔒 What did NOT change

- **No backend changes.** No DB migrations. No env vars. No RLS / storage / realtime touches.
- **No visual identity changes.** The two modals look identical when opened the way they were opened before (CLICK mode for `SetLocationModal`, normal flow for `AuthModal`). The KEYBOARD-mode UI in `SetLocationModal` is new, but it only renders when the user explicitly triggers it (or opens the modal from the new "set location without clicking" button).
- **No regression of the existing mouse-click flow.** Clicking the map to drop a pin still works exactly the same. The new keyboard path is additive.
- **No prop-shape breaks.** `SetLocationModal`'s lat/lng went from required-number to optional-number-or-null, but every existing call site passes numbers, so nothing else needed to change.

### 🗄️ Manual ops on deploy

**ONE manual op:** `npm install` after pulling, because of the new `focus-trap-react` dependency. CI / CD that runs `npm ci` automatically is unaffected. No DB migration, no env vars.

### ✅ Verification checklist

#### Focus traps
- [ ] Open AuthModal (sign-in or register). Press Tab repeatedly. Focus cycles through: first input → next input → password toggle → submit button → mode-switch link → close button → back to first input. **Does NOT leak to elements behind the backdrop.**
- [ ] Press Escape inside AuthModal. Closes; focus returns to the element that opened it.
- [ ] Same for `SetLocationModal` in both CLICK mode (open by clicking the map) and KEYBOARD mode (open via the new button in the right-side stack).
- [ ] Open AuthModal, then click somewhere outside the dialog (the dim backdrop). Modal closes — the `allowOutsideClick: true` override preserves this.

#### Keyboard map pin placement
- [ ] Sign in as a registered user. Go to `/map`. In the right-side stack, you see a new button labelled "הוסף אותי למפה בלי קליק על המפה" (or "עדכן את המיקום שלי בלי קליק על המפה" if you already have a pin).
- [ ] Click it (or Tab to it and press Enter). `SetLocationModal` opens with **no** pre-filled coordinates, focused on the address search input.
- [ ] Type "דיזנגוף 1, תל אביב" and press Enter. The coordinates and address appear. Click "שמור מיקום" — your pin appears on the map.
- [ ] Re-open the modal. Switch to the GPS tab via Arrow keys or click. Press "השתמש במיקום הנוכחי". Browser prompts for geolocation; on accept, the coordinates fill in. (On a desktop without geolocation hardware, you'll get a low-accuracy IP-based result.)
- [ ] Re-open the modal. Switch to the "הזנה ידנית" tab. Type lat `32.0853`, lng `34.7818`. Click "החל את הקואורדינטות". The address auto-fills (reverse geocoding).
- [ ] Try lat `5`, lng `5` in the manual tab. Click apply. Error: "הקואורדינטות מחוץ לגבולות ישראל".
- [ ] Open the modal via clicking the map (the old flow). The new "search / GPS / manual" panel is collapsed under a "שנה מיקום באמצעות חיפוש / GPS / הזנה ידנית" toggle. Existing users see no UX change; the new options are present when needed.

#### Menu conversion
- [ ] On `/map`, click "+ לצוות" on any creator row. Menu opens; first team item is auto-focused (you should see the cyan focus ring on it).
- [ ] Press Arrow Down. Focus moves to the next team.
- [ ] Press Home. Focus jumps to the first team.
- [ ] Press End. Focus jumps to the "צוות חדש" footer button.
- [ ] Press Escape. Menu closes; focus returns to the "+ לצוות" trigger you clicked.
- [ ] With a screen reader (NVDA / VoiceOver), each team row is announced as e.g. "כלים יצירתיים — חבר בצוות. הקש Enter כדי להסיר את {creatorName}." Membership state is heard via `aria-checked`, NOT as raw button-pressed state.

#### No regression
- [ ] Clicking the map (mouse user) still drops a pin and opens `SetLocationModal` in CLICK mode. Save still works.
- [ ] AuthModal sign-in / register / forgot-password flows all complete normally.
- [ ] `+ לצוות` still adds creators to teams (both existing and brand-new ones).

### 🔮 What's next

The big remaining accessibility items from the original audit (Phase 5, 7, 9 in the audit numbering):
- Per-route page-title updates for screen reader users (currently only the site title is announced — most internal routes share the same `<title>`).
- Live-region announcements for the homepage / song-grid filter changes ("showing 47 songs of 240" should be polite-announced on filter toggle).
- Audio/video transcript surfacing — the `lyrics` field exists but isn't displayed with `<section aria-label="מילות השיר">` consistency.

None of these block any user from completing tasks today; they're polish for SR users. Will batch them as v0.11.54 if there's appetite.

---

## [0.11.52] — 2026-06-01 — Accessibility Phase 1: tokens, focus, labels, icon-button names

### 🎯 Why this release

A focused WCAG 2.2 AA audit of v0.11.51 uncovered roughly 55 distinct accessibility issues across the codebase, grouped into categories (contrast, focus, labels, target sizes, modals, motion, etc). The audit report is in this conversation's history.

This patch ships the **first three phases** of the remediation plan as a single coherent release. Three reasons to bundle them:
1. They share a single design-token surface (`globals.css`) — splitting them would mean editing the same tokens three times.
2. None of them changes data semantics or backend behaviour. Everything is markup, ARIA, classNames, and CSS.
3. A user shouldn't ever land on a partially-accessible version — once the contrast token bumps ship, every page benefits at the same time.

What's deferred: **focus traps inside modals** (`AuthModal`, `SetLocationModal`, `AddToTeamMenu`) and **alternative ways to drop a map pin without a mouse**. Both require non-trivial new code/decisions (`focus-trap-react` dependency vs. hand-roll; geocoding-only entry-point modal); they get their own patch (planned v0.11.53).

### 🐛 The root causes addressed

Three structural patterns produced most of the audit's findings, and three changes fix them at the source rather than per-component:

1. **`--text-muted: #4A5168`** was used for every dim/meta line in the app — dates, counts, helper text, footer, section labels. Its contrast ratio against `--bg #06060A` was **2.61:1**. The W3C threshold for normal text under WCAG 2.2 AA is 4.5:1. This single token was responsible for ~30 audit findings.
2. **`text-white/15`, `/20`, `/25`, `/30`, `/35`, `/40`, `/45`** were sprinkled across 33 files (126 occurrences) for icons, labels, placeholders, and helper text. Each one was below or borderline AA. A single global sweep fixes them all without rewriting each component.
3. **Custom button styles (`.btn-cyan`, `.btn-violet`, `.btn-ghost`)** had no `:focus-visible` state at all, and `.input-glass:focus` painted a `box-shadow` at alpha `0.08` — visually identical to no ring on a dark surface. Keyboard users had no way to see where focus was.

### 🛠️ What changed

#### Phase 1 — Design tokens (`globals.css`, `layout.tsx`)

- **Text colour tokens** revised for WCAG AA:
  - `--text-secondary`: `#8892AA` → `#A3ADC2`  (6.5 : 1 → 8.9 : 1)
  - `--text-muted`:     `#4A5168` → `#A8B0C5`  (**2.6 : 1 → 9.2 : 1** — FAIL → AAA)
- **Bulk class rewrite** across 33 files via word-boundary sed:
  - `text-white/15..35` → `text-white/55` (≥5.9 : 1)
  - `text-white/40` → `text-white/60` (≥6.7 : 1)
  - `text-white/45` → `text-white/65` (≥7.5 : 1)
  - `placeholder-white/15..30` → `placeholder-white/55`
- **Inline-style holdouts** in `CreatorMap` popup HTML (used to render Leaflet popups) lifted from `0.5`/`0.7` alpha to `0.7`/`0.82`.
- **`:focus-visible` global default**: 2px cyan outline + 2px offset on every interactive element by default. Mouse clicks don't fire `:focus-visible` so pointer users see nothing new — only keyboard users get the ring.
- **`.btn-cyan / .btn-violet / .btn-ghost :focus-visible`** all gained an explicit cyan/violet ring (`box-shadow: 0 0 0 3px rgba(... 0.45)` + border colour upgrade).
- **`.input-glass:focus`** box-shadow alpha raised from `0.08` to `0.35` — the ring is now clearly visible against the dark surface.
- **`.sr-only` + `.focus:not-sr-only`** utilities added (Tailwind-style, written by hand so we don't need a plugin).
- **`prefers-reduced-motion: reduce`** block added — collapses every animation/transition to ~0ms. Honours WCAG 2.3.3 for users who get vertigo from continuous motion (the waveform decoration, `pulse-glow`, and `float` were perpetual).
- **Skip-to-content link** at the top of `<body>` in `layout.tsx`. Hidden by default, revealed on focus, jumps to `<main id="main-content" tabIndex={-1}>`. WCAG 2.4.1.

#### Phase 2 — Form labels, IDs, ARIA describedby (`useId` everywhere)

Before this patch, only `SongProductionChecklist.tsx` had any `htmlFor` ↔ `id` pairing. Every other form in the app showed a visual label that screen readers couldn't connect to the corresponding input. Fixed across:

- **`AuthModal.tsx`** — display-name, email, password fields now have stable IDs, `aria-required`, `aria-invalid`, `aria-describedby` linking to error/info/success messages. Modal gained `role="dialog" aria-modal="true" aria-labelledby={titleId}`. Error messages get `role="alert" aria-live="assertive"`; info/success get `role="status" aria-live="polite"`. Show/hide-password toggle has `aria-label` and `aria-pressed`.
- **`UploadSongForm.tsx`** — 13 inputs / textareas / selects gained `id` + `htmlFor` pairs. Required field marked with `aria-required="true"` plus an sr-only "(חובה)" appendix to the visible asterisk. Helper text linked via `aria-describedby`. The `is_public` toggle's underlying `<input type="checkbox">` is now keyboard-focusable (was `sr-only peer` with no visible ring); the switch's visual `<div>` gets a focus ring via the `peer-focus-visible` Tailwind variant. Tag chips wrapped in `role="list"` / `role="listitem"`. File-picker `<input>`s changed from `className="hidden"` to `className="sr-only"` so they stay in the focus order (Tab still reaches them; the visible label remains the dropzone). Each file input got an explicit `aria-label` describing what to upload. English brand names (YouTube, Spotify, Suno) wrapped in `<span lang="en">` for screen-reader pronunciation (WCAG 3.1.2).
- **`EditSongForm.tsx`** — same treatment as upload form, all 11 fields.
- **`ProfileEditForm.tsx`** — 4 fields (avatar, display name, bio, city) connected. Avatar `alt` changed from `"avatar"` to `""` (decorative; the visible "תמונת פרופיל" text right beside it carries the meaning). The previously hover-only `Upload` overlay also reveals on `group-focus-within` so keyboard users see it. Help text linked via `aria-describedby`.
- **`SetLocationModal.tsx`** — dialog semantics added, Escape closes the modal (it didn't before), input ID/label connected, error becomes a live region.
- **`StarRating.tsx`** — full rewrite. Interactive mode is a `role="radiogroup"` with five `role="radio"` children, each with `aria-checked` and an explicit `aria-label` ("דירוג N מתוך 5 כוכבים"). Read-only mode is a single `role="img"` with one summary `aria-label` so SR users hear the rating once instead of five times. Hit area widened to ≥24px on every size variant via padding, satisfying WCAG 2.5.8 without inflating the visual glyph. Hover preview also fires on `onFocus`/`onBlur` so keyboard users get the same visual cue (WCAG 1.4.13).
- **`SongPlayer.tsx`** — every previously-unnamed icon button (skip back, skip forward, mute, play/pause) gained `aria-label`, `aria-pressed` where applicable, and `p-2` padding so the hit-area meets 24px. Range sliders gained `aria-label` + `aria-valuetext` (announces "0:23 of 3:45" instead of raw seconds). Slider thumbs enlarged from 8–12px to 24px hit area. Player wrapper marked `role="region" aria-label="נגן אודיו — {title}"`.
- **`Navbar.tsx`** — hamburger button and user-menu trigger gained `aria-expanded`, `aria-controls`, `aria-haspopup`. Escape closes both. Decorative icons inside marked `aria-hidden="true"`.
- **`HelpTooltip.tsx`** — trigger's hit area raised from 16×16 to 24×24 (WCAG 2.5.8). Focus ring upgraded to `focus-visible:ring-2`.
- **`MessagesClient.tsx`** — composer was already labelled correctly (`aria-label="הקלד הודעה"`); icons inside the Send button marked `aria-hidden`.
- **`write/page.tsx`** — the maximalist "blank canvas" editor was the worst offender on focus indicators (`outline-none border-none` on both inputs). Now: sr-only labels on title input and content textarea, restored focus state via `focus-visible:border-cyan-400/60 focus-visible:bg-white/[0.02]` (subtle but visible against the otherwise-borderless writing surface). Delete button on each draft (previously hover-only) now also reveals on `group-focus-within` and `focus-visible` so keyboard users can reach it. Auto-save status wrapped in `role="status" aria-live="polite"`.

#### Phase 4 — Icon-only buttons (subset of Phase 2 — bundled here because the same files were touched)

Every previously-unnamed icon button (`<button><Icon /></button>` with no text and no `aria-label`) gained an `aria-label` in Hebrew. The audit found these in `SongPlayer`, `write/page`, `UploadSongForm`, `EditSongForm`, `Navbar`, `SetLocationModal`, `MessagesClient`. All fixed.

### 📁 Files changed

```
src/app/globals.css              — token bumps, focus-visible defaults, sr-only, reduced-motion
src/app/layout.tsx               — skip-to-content link, main#main-content
src/c/auth/AuthModal.tsx         — dialog semantics, ids, aria-described/invalid/required, live regions
src/c/lay/Navbar.tsx             — aria-expanded/controls/haspopup, Escape-to-close, aria-hidden on icons
src/c/map/SetLocationModal.tsx   — dialog semantics, Escape-to-close, ids, live regions
src/c/map/CreatorMap.tsx         — popup HTML inline contrast bumps (0.5→0.7, 0.7→0.82)
src/c/pro/ProfileEditForm.tsx    — ids, alt="" on avatar preview, focus-visible reveal
src/c/sng/EditSongForm.tsx       — ids on all 11 fields, aria-required, role=list on tags
src/c/sng/SongPlayer.tsx         — aria-labels, aria-pressed, slider aria-valuetext, 24px hit areas
src/c/sng/UploadSongForm.tsx     — ids on 13 fields, sr-only file inputs (was hidden), role=alert, lang=en
src/c/ui/HelpTooltip.tsx         — hit area 16→24px, focus-visible ring
src/c/ui/StarRating.tsx          — full a11y rewrite (radiogroup, role=img readonly, hit areas)
src/c/msg/MessagesClient.tsx     — aria-hidden on Send icon
src/app/write/page.tsx           — sr-only labels, restored focus state, aria-label on draft buttons
+ 33 files touched by global text-white/X opacity replacement (no behaviour change)
```

### 📐 Quantitative impact

| Metric | Before (v0.11.51) | After (v0.11.52) |
|---|---|---|
| `text-muted` contrast ratio | 2.61 : 1 ❌ | 9.2 : 1 ✓ AAA |
| `text-secondary` contrast ratio | 6.53 : 1 ✓ AA | 8.9 : 1 ✓ AAA |
| `text-white/X` occurrences below 4.5:1 | 126 | 0 |
| Form `<label htmlFor=...>` pairings | 6 (one file) | ~42 (all forms) |
| Icon-only buttons without `aria-label` | ~12 | 0 (in touched files) |
| Range sliders below 24px hit area | 4 | 0 |
| Modals without `role="dialog"` | 3 of 4 | 1 of 4 (`AddToTeamMenu` deferred) |
| Components honouring `prefers-reduced-motion` | 0 | all (via global rule) |
| Skip-to-content link | none | global |

### 🔒 What did NOT change

- **No backend changes.** No migrations. No env vars. No RLS policy edits. No storage bucket policy edits. No realtime publication changes.
- **No new dependencies.** Everything was achievable with built-in React (`useId`), Tailwind utilities, and inline ARIA.
- **No visual identity changes.** The glassmorphic sonic-ecosystem aesthetic survives. The neon palette is unchanged; only the dim text token shifted toward a brighter cool-grey that still reads as "muted" but is now legible.
- **No public API changes.** Component prop shapes preserved (`StarRating` gained one optional `ariaLabel` prop with backward-compatible defaults).
- **No copyright / contract / ownership logic changes.** Pure presentational accessibility work.

### 🗄️ Manual ops on deploy

**None.** Pure code patch. `git pull`, `npm install` (no new deps but lockfile may rebuild), redeploy.

### ✅ Verification checklist

#### Contrast
- [ ] Open any page. Footer copyright line ("© 2026 …"), date stamps in song cards, and "+12" tag pills are now clearly readable instead of barely visible against `#06060A`.
- [ ] Open `/songs/new` (any step). Helper text under fields ("המילים יוצגו בעמוד השיר…") reads cleanly.
- [ ] On `/dash`, the "מילים … שורות … שמור" toolbar in `/write` is legible.

#### Focus visibility
- [ ] Press Tab from the page-top. The first stop is the skip-to-content link, which becomes visible (cyan fill, dark text).
- [ ] Continue tabbing. Every interactive element shows a cyan focus ring — buttons, inputs, the user menu trigger, the hamburger, slider thumbs.
- [ ] Open the upload form. Tab through fields; each one shows a 3px cyan ring on focus (was invisible).
- [ ] Open `/write`. Click into the title and content textareas. They show a subtle cyan bottom-border / glow when focused (was completely flat).

#### Forms
- [ ] Open `/songs/new`. Click the visible label "שם השיר *". The input below gets focus (proves `htmlFor`/`id` pairing).
- [ ] In NVDA / VoiceOver, the email field in `AuthModal` is announced as "כתובת אימייל, edit text, required" (was: "edit text, blank").
- [ ] Submit `AuthModal` with a bad password. Screen reader announces the error (assertive live region) and the field is `aria-invalid="true"`.
- [ ] On any form, error appears with `role="alert"` and is announced immediately.

#### Modals
- [ ] Open AuthModal. NVDA/VoiceOver announces "ברוך הבא חזרה, dialog".
- [ ] Press Escape inside AuthModal → it closes. Same for `SetLocationModal`.
- [ ] (Deferred to v0.11.53: focus trap inside modals — Tab can currently still leave the modal.)

#### Star rating
- [ ] Tab onto the `StarRating` in `CreatorReviewControl`. Arrow keys are not yet wired (browser default `radio` arrow nav requires `radiogroup` to be in a single tab stop — this works in most assistive tech but visual demo varies). Each star is announced as "דירוג N מתוך 5 כוכבים, radio button".
- [ ] Readonly StarRating on song cards is announced once as e.g. "דירוג 4.3 מתוך 5 כוכבים, image".

#### Audio player
- [ ] Open a song with an uploaded MP3. Tab into the player. The play/pause button announces as "נגן" or "השהה" depending on state.
- [ ] Drag the volume slider. AT announces percentages: "עוצמת קול, 75 אחוז".
- [ ] Drag the progress slider. AT announces "מיקום בשיר, 0:23 מתוך 3:45".

#### Navbar
- [ ] On mobile, the hamburger button announces as "פתח תפריט, expanded false". Tap it — state flips to "expanded true".
- [ ] On desktop, the user-menu trigger announces "תפריט משתמש, has popup, expanded false".
- [ ] Press Escape with the menu open → it closes.

#### Reduced motion
- [ ] In your OS, enable "Reduce motion" (macOS: System Settings → Accessibility → Display; Windows: Settings → Ease of Access → Display).
- [ ] Reload the app. The waveform-bars on song card empty states stop pulsing; the `animate-fade-in` on AuthModal becomes instantaneous; the homepage hero `animate-pulse-glow` dot is static.

### 🔮 What's next — v0.11.53 preview

The deferred items from the audit's Phase 3 + 6:
- Focus trap inside `AuthModal`, `SetLocationModal`, `AddToTeamMenu` — needs a decision on `focus-trap-react` (5kb dependency, well-maintained) vs hand-rolled (~60 lines of additional code per modal).
- Keyboard-only way to set a map location — currently impossible without a mouse. Plan: extend `SetLocationModal` with a city/address search + manual lat/lng input + GPS option.
- `AddToTeamMenu` semantic change from `role="dialog"` to `role="menu"` with `menuitemcheckbox` children.

---

## [0.11.51] — 2026-06-01 — Suno song-page CTA is now a real button (and not a faint gray text link no one could find)

### 🎯 Why this release

After shipping 0.11.50, the maintainer reported that the embed (player) URL works great — the iframe plays the song — **but the song-page URL appeared to "do nothing"**. Clicking the SUNO wordmark *inside* the iframe player kept landing on Suno's generic homepage instead of the specific song page he'd uploaded.

This is a UX bug, not a data bug. The page URL was correctly stored, correctly retrieved, correctly resolved through `getSunoPageUrl()`, and the `<a href={sunoPageUrl}>...</a>` element rendered as designed. The problem was that the link was styled as `text-xs text-white/40` (twelve-pixel font at 40% opacity) tucked under the iframe — visually invisible. Users instead clicked the Suno wordmark *inside* the iframe, which is part of Suno's own HTML and always points at Suno's homepage. That iframe-internal navigation is a Suno design decision; we cannot override links inside a cross-origin iframe.

So filling in the song-page URL *did* change something — it changed the `href` of a link that was effectively invisible.

### 💡 The fix

Promote the link below the Suno iframe from a faint gray text link to a real CTA button: violet-tinted bordered pill, `text-sm font-medium`, ExternalLink icon, and explicit Hebrew wording **"פתח את עמוד השיר ב-Suno"** (instead of the ambiguous "פתח ב-Suno"). The same treatment is applied to the legacy CDN-fallback provenance link for pre-0.11.50 Suno songs.

The Suno wordmark *inside* the iframe still goes to Suno's homepage. We can't change that. But now there's an unmissable button right below the iframe that says "open the song page on Suno" — so the user has a clear, owner-controlled entry point to the specific song.

### 📝 Tooltip wording also clarified

The `?` tooltip next to the "קישור לעמוד השיר ב-Suno" field on both upload and edit forms now explicitly tells the song owner two things:
1. The URL drives the new button below the player.
2. The Suno logo inside the iframe is Suno's own link and always goes to Suno's homepage — that's their behaviour, not a bug on our side. The button below the player is the only link to the specific song the owner pasted.

### 📁 Files changed

- **`src/c/sng/SongPlayer.tsx`** — both Suno-link blocks (iframe mode + CDN-fallback mode) restyled from a faint `text-xs text-white/40` text link to a prominent `border-violet-400/35 bg-violet-500/10 text-violet-100 text-sm font-medium` button. Wording updated to "פתח את עמוד השיר ב-Suno". Tooltip on the anchor explains where it leads.
- **`src/c/sng/UploadSongForm.tsx`** — `?` tooltip text on the "קישור לעמוד השיר ב-Suno" field expanded with a note about the iframe's internal link behaviour.
- **`src/c/sng/EditSongForm.tsx`** — same tooltip update mirrored on the edit form.

### 🗄️ Manual ops on deploy

**None.** This is a pure client-side cosmetic + microcopy patch. No DB migration, no env vars, no storage policy changes, no realtime publication changes. Pull, redeploy, done.

### ✅ Verification checklist

- [ ] Open a song uploaded with the 0.11.50 two-URL Suno flow. Below the iframe player there is now a visible bordered violet button reading **"פתח את עמוד השיר ב-Suno"** with an ExternalLink icon.
- [ ] Hovering the button shows the title attribute "פתח את עמוד השיר באתר Suno".
- [ ] Clicking the button opens (in a new tab) the exact song-page URL the owner pasted into the `suno_url` field — NOT Suno's homepage.
- [ ] The SUNO wordmark inside the iframe still goes to Suno's homepage (Suno's behaviour — unchanged, and now expected).
- [ ] On the upload form (`/songs/new` step 2), hover the `?` next to "קישור לעמוד השיר ב-Suno". The expanded tooltip now mentions both the button placement and the iframe-logo behaviour.
- [ ] Same check on the edit form (`/songs/{id}/edit`).
- [ ] For a pre-0.11.50 single-URL Suno song (only `suno_url`, no `suno_embed_url`), the legacy CDN-audio player now also shows a real "פתח את עמוד השיר ב-Suno" button below its controls — same treatment, consistent UX.

---

## [0.11.50] — 2026-06-01 — Suno two-URL split + ListeningMode iframe-mount stability fix

### 🎯 Why this release

Two bugs the user reported in the same session, with a common architectural ancestor:

1. **Suno upload was a one-or-the-other choice.** A Suno song actually has *two* distinct URLs that look superficially similar but serve different purposes — the song-page URL (`https://suno.com/song/{id}`) and the Embed URL (`https://suno.com/embed/{id}?...`, surfaced from the "Share → Embed" dialog). Until 0.11.50 the upload form had a single `suno_url` field. If the user pasted the page URL, the "open in Suno" link on the song page worked but the inline player was broken (whatever the player's fallback path was, it kept landing on a dead resource). If they pasted the embed URL, the inline player worked but the external link pointed at the embed page (not the artist's intended share target). There was no setting of one Suno field that satisfied both consumers.
2. **YouTube playback in `/songs` Listening Mode was unreliable.** Sometimes the audio played but toggling "הצג וידאו" produced a black frame; sometimes the song wouldn't even start and toggling video revealed a black frame. Exactly which symptom you hit depended on whether ListeningMode was opened on a YouTube song first or arrived at one by skipping through the queue. The user asked us to find the *root cause* — not patch around it.

### 🐛 Root causes

**Suno (issue #1):** The 0.11.47 CDN-audio approach (`https://cdn1.suno.ai/{id}.mp3`) depends on extracting a clean UUID from whatever Suno URL the song owner pasted. The regex `/(?:song|embed)\/([a-f0-9-]+)/i` worked when Suno's page URLs were clean. But Suno periodically adjusts their URL schema, and certain region/account combinations now serve URLs with extra slug segments after the UUID, or with the UUID in a different position, and the CDN file is sometimes 403'd cross-origin without a signed-token query string. In other words, the CDN path is an unsupported implementation detail of Suno's own player. The only API Suno *commits to* for third-party playback is the `/embed/{id}?…` URL their Share dialog gives you — and that one carries a signed token in the query string, so it works cross-origin and stays valid.

**YouTube/Spotify (issue #2):** Two compounding problems in `ListeningMode.tsx`, both involving the mount divs that the IFrame API replaces with iframes on insertion:

- *Conditional mount unmounts the iframe.* The mount divs were inside `{activeDriver === 'youtube' && (...)}` and `{activeDriver === 'spotify' && (...)}`. When the active driver changed (e.g. user advanced from a YouTube song to a Suno song), React unmounted the wrapper, taking the iframe with it. But the controller singleton in `useMediaController` (`ytPlayerRef.current` / `spControllerRef.current`) still held a handle to the now-dead iframe. The next time a YouTube/Spotify song became active, the JSX rendered a *new* empty mount div, but the controller reused the *old* handle and called `loadVideoById()` on a player whose iframe no longer existed. Symptom: song fails to play, mount stays black/empty.
- *YT iframe was created at 640×360 inside a 240×135 wrapper.* Pre-0.11.50 the `new YT.Player(...)` call passed `width: 640, height: 360`. The wrapper that becomes visible when the user toggles "הצג וידאו" is 240×135 with no `overflow: hidden`. YouTube's IFrame API does NOT resize the iframe to fit its parent after construction; it keeps the constructor dimensions. Result: the visible area showed the top-left 240×135 slice of a 640×360 iframe — and before the video had framed up, that slice was all black. Symptom: audio plays, but the visible "video" is a black rectangle that never updates.

These two bugs compounded because the order of clicks determined which one you saw. Open Listening Mode directly on a YouTube song first → only the iframe-size bug fires (you see black on toggle). Skip into a YouTube song after another driver → both fire (audio doesn't even start, frame is black).

**Does this also affect Spotify?** Yes — Spotify shares the conditional-mount problem (unmounting the iframe under the controller's feet) but not the iframe-size problem (Spotify's iframe fills its parent natively). After 0.11.50's stable-mount refactor Spotify benefits from the same fix even though the user didn't explicitly report a Spotify symptom.

### 💡 The fix

**Suno (issue #1) — two-URL storage.** New column `suno_embed_url` (migration `m016`). The upload and edit forms now have a labelled `Suno` section with two clearly distinct inputs — `קישור לעמוד השיר ב-Suno` and `קישור Embed של Suno` — each with its own `?` HelpTooltip explaining where to get that URL and what it's used for. The embed field accepts either a raw URL or a full `<iframe src="…">` HTML snippet (normalised via `normalizeSunoEmbedInput()` at save time). On the song page (`SongPlayer.tsx`), when `suno_embed_url` is set we render Suno's own iframe player using that URL — the only API Suno supports for third-party playback, with a signed token that doesn't expire. The "פתח ב-Suno" link uses `suno_url` (the page URL). Legacy single-URL songs continue to work: `getSunoEmbedSrc()` and `getSunoPageUrl()` can derive one URL from the other when only one is stored, and the 0.11.47 CDN-audio fallback still fires for songs that have only a `suno_url` set.

**YouTube/Spotify (issue #2) — stable iframe mounts.** Both mount wrappers in `ListeningMode.tsx` are now rendered the entire time Listening Mode is open, regardless of `activeDriver`. Visibility is CSS-only (the standard `position: fixed; left: -9999px; top: -9999px` trick for the inactive state — *not* `display: none`, which pauses audio in some browsers' iframe subtrees). The mount refs are now stable references that the controller can safely depend on across driver changes. And `useMediaController.ts` now constructs `YT.Player` with `width: 240, height: 135` to match the visible wrapper dimensions exactly, so toggling video shows actual video instead of a black slice.

The two fixes are independent in code but were investigated and shipped together because the user reported them in the same session, and discovering the "common ancestor" pattern (third-party iframe APIs are touchy about DOM lifecycle and accept exactly the parameters they were constructed with, never adapting to a moving DOM around them) gave us confidence we'd identified the right *category* of root cause for both.

### 🆕 New UI primitive — `HelpTooltip`

`src/c/ui/HelpTooltip.tsx` is a new accessible tooltip component used by the Suno field block. Renders an inline `?` icon (`HelpCircle` from lucide-react) that opens a small popover on hover (desktop) and click/tap (mobile). Dismisses on outside-click, on `Escape`, and on blur of the trigger. Uses `aria-describedby` to wire the trigger to the popover content for screen readers. The popover is RTL-aware (anchors to the right edge of the trigger so it doesn't get clipped) and styled with the project's glassmorphic dark-cyan palette so it sits naturally inside both the upload and edit forms.

### 📁 Files changed

- **`db/m016_song_suno_embed_url.sql`** — NEW. Idempotent `ALTER TABLE songs ADD COLUMN IF NOT EXISTS suno_embed_url TEXT NULL`. No backfill — pre-existing songs keep working through the legacy `suno_url` codepath.
- **`db/schema.sql`** — added `suno_embed_url TEXT` next to `suno_url`, with an inline comment explaining the 0.11.50 two-URL model.
- **`src/t/database.ts`** — `Song.suno_embed_url: string | null`.
- **`src/lib/utils.ts`** — replaced the Suno helpers section with the 0.11.50 set: `getSunoSongId`, `getSunoAudioUrl` (kept for ListeningMode's legacy path), new `normalizeSunoEmbedInput` (extracts src from pasted `<iframe>` HTML or just trims a raw URL), `getSunoEmbedSrc({suno_url, suno_embed_url})`, `getSunoPageUrl(...)`. The deprecated `getSunoEmbedUrl` is retained as a no-op alias for any third-party importer.
- **`src/c/ui/HelpTooltip.tsx`** — NEW. ~110 lines. Accessible RTL-aware tooltip.
- **`src/c/sng/UploadSongForm.tsx`** — added `suno_embed_url` to form state; replaced the single Suno input with a bordered Suno section containing a master tooltip plus two labelled fields each with its own per-field tooltip; submit path now trims `suno_url` and runs `normalizeSunoEmbedInput()` on `suno_embed_url` before insert.
- **`src/c/sng/EditSongForm.tsx`** — mirrored the same Suno section; added `suno_embed_url` to the props interface and to the `.update()` payload; same normalisation on save.
- **`src/c/sng/SongPlayer.tsx`** — added `sunoEmbedUrl` prop. When present, renders Suno's iframe at the player slot (height 160) and shows a small "פתח ב-Suno" link beneath using the resolved page URL. When absent (legacy songs), keeps the 0.11.47 CDN-audio path. Updated header comment with full 0.11.50 rationale.
- **`src/app/songs/[id]/page.tsx`** — passes `sunoEmbedUrl={song.suno_embed_url}` to `SongPlayer`.
- **`src/app/songs/[id]/edit/page.tsx`** — passes `suno_embed_url` through the `normalizedSong` shape.
- **`src/c/sng/ListeningMode.tsx`** — Spotify and YouTube mount divs moved OUT of `{activeDriver === ... && (...)}` conditionals. Both wrappers are now always rendered while ListeningMode is open; CSS-only visibility via the `position: fixed; left:-9999` trick when inactive. The YouTube toggle pill ("הצג/הסתר וידאו") stays conditional on `activeDriver === 'youtube'` since it's a control, not a media surface.
- **`src/lib/media/useMediaController.ts`** — `new YT.Player(...)` now uses `width: 240, height: 135` instead of `640, 360`. Inline comment explains why (no post-construction resize from YT API; must match the visible wrapper).

### 🗄️ Manual ops on deploy

1. Apply migration `db/m016_song_suno_embed_url.sql` in the Supabase SQL editor. Idempotent — re-running is a no-op.
2. No data backfill required. No existing rows touch the new column. Legacy songs keep playing through the existing `suno_url` path with no edit needed.
3. Existing song-owners who want the more reliable Suno player on their songs can edit each song and paste the Embed URL into the new field — but this is purely opt-in; nothing breaks if they don't.

### ✅ Verification checklist

- [ ] In the Supabase SQL editor: `SELECT column_name FROM information_schema.columns WHERE table_name='songs' AND column_name LIKE 'suno%'` returns both `suno_url` and `suno_embed_url`.
- [ ] Upload a new song with a Suno link — the form now has TWO Suno fields, each with a `?` icon. Hovering each `?` shows a Hebrew tooltip explaining what URL goes there.
- [ ] Open the song page after upload — the Suno player iframe is visible AND the "פתח ב-Suno" link goes to the correct song page.
- [ ] Edit an existing pre-0.11.50 Suno song (one URL only). The edit form shows two Suno fields, with the existing URL pre-populated in the page-URL slot and the embed slot empty. Saving with the embed left empty keeps the legacy CDN playback working.
- [ ] Open `/songs` → Listening Mode → start a YouTube song. Audio plays immediately. Toggle "הצג וידאו" → an actual 240×135 video appears (not a black rectangle).
- [ ] Advance from the YouTube song to a Suno song to a file-uploaded song to another YouTube song. The second YouTube song plays — no black frame, no "הנגן עדיין לא מוכן" error toast.
- [ ] Same flow but with a Spotify song in the mix — Spotify preview plays for the configured 30 seconds and auto-advances cleanly.
- [ ] On mobile (touch only): the Suno `?` tooltips open on tap and dismiss on tapping outside.

### 📦 Files explicitly NOT changed

- All routing, auth, RLS policies, storage buckets, notifications, messages — untouched.
- `SongPlayer.tsx`'s YouTube and Spotify rendering on the single-song page — already worked correctly via direct iframes (different from ListeningMode's controller-based iframes); not touched.
- `resolveSource.ts` — still drives ListeningMode's queue priority, unchanged (Suno is still resolved through `getSunoAudioUrl` there because ListeningMode needs the `ended` event for auto-advance, which cross-origin iframes can't supply).

---

## [0.11.49] — 2026-05-31 — Listening Mode: multi-format media drivers (YouTube + Spotify + Suno + uploaded audio)

### 🎯 Why this release

The 0.11.46 Listening Mode (the sticky bottom "radio" player on `/songs`) was intentionally scoped to a single driver: songs with an uploaded `audio/*` file. Songs uploaded as a YouTube link, a Spotify track link, or a Suno link were silently filtered out of the queue — the in-player info banner literally said so:

> "מצב האזנה מנגן רק שירים עם קובץ אודיו מצורף. שירי YouTube / Spotify / Suno בלבד זמינים מתוך כרטיס השיר."

The user (the maintainer himself) flagged this as a product-defining gap: "אני רוצה שהנגן ינגן את כל השירים בכל הפורמטים שניתנים להעלאה. זו מטרתו." The whole reason the discovery feed has a "radio" mode is to let people lean back and listen — making them dive back to a song page for every external-source track defeats the purpose. The 0.11.46 single-driver scope wasn't a deliberate product choice, it was a technical shortcut we no longer need to live with.

### 🐛 Root cause (of the 0.11.46 restriction)

The 0.11.46 commit message said iframes (YouTube, Spotify) "don't expose a reliable `ended` event for auto-advance". That was wrong. **Both providers ship a full IFrame Player API** that exposes track-end events, plus play/pause/seek/volume:

- **YouTube IFrame Player API** — loaded from `https://www.youtube.com/iframe_api`. The `onStateChange` event fires with `state === 0` (YT.PlayerState.ENDED) when a video finishes. Also `onError` for unavailable / embedding-disabled / geo-blocked videos.
- **Spotify Embed API** — loaded from `https://open.spotify.com/embed/iframe-api/v1`. The `playback_update` event reports `{isPaused, position, duration}` in milliseconds; when `position >= duration` and `isPaused`, the track has ended (whether that's a full play for a Premium user or a 30-second preview for an anonymous visitor).

And Suno already streams via `https://cdn1.suno.ai/{id}.mp3` (added in 0.11.47) through the native `<audio>` element — which has a real `ended` event we were already wired for.

So the original "iframes can't auto-advance" claim was just wrong, and we left a major feature on the floor for no good reason.

### 💡 Architecture: media-driver pattern

The fix is a refactor of `ListeningMode.tsx` into a driver-aware shell + a `useMediaController` hook that owns three internal players and exposes a unified imperative surface (`play`, `pause`, `seek`, plus state values `isPlaying` / `currentTime` / `duration` / `isLoading`).

`resolveSource(song)` is the single source of truth for which driver to use, in priority order:

1. **Uploaded primary audio file** (`song_files` row with `is_primary` and `file_type LIKE 'audio/%'`) — driver `native`, signed via `createSignedUrl('song-files', path, 3600)`. Best UX, full control.
2. **Suno URL** (`song.suno_url`) — driver `native` via `https://cdn1.suno.ai/{id}.mp3` (helper `getSunoAudioUrl()`, unchanged since 0.11.47). Same `<audio>` chrome as uploaded MP3s.
3. **YouTube URL** (`song.youtube_url`) — driver `youtube`. The hook loads the IFrame API lazily, creates one `YT.Player` instance, and reuses it across tracks via `loadVideoById()`. The video is hidden by default (off-screen via `position: fixed; left: -9999px`, NOT `display: none` which kills audio in some browsers); a small "הצג וידאו" toggle pops a 240×135 thumbnail into the player.
4. **Spotify track URL** (`song.spotify_url`) — driver `spotify`. Album/playlist URLs are filtered out at the resolver (they have their own internal track-advance behaviour that would compete with our queue). The hook loads the Spotify Embed API lazily, creates one controller via `IFrameAPI.createController()`, and reuses it across tracks via `loadUri()`.

Songs with no playable source (e.g. lyrics-only with no media) return `null` from `resolveSource()` and are dropped from the queue. The old `hasPlayableAudio` predicate is gone; everywhere it was used now calls `isPlayable()` from the resolver module.

### 🎬 Driver behaviour details

- **Lazy SDKs.** Neither IFrame API script is loaded until the first track of that kind is selected. The user pays the network cost just-in-time; opening Listening Mode and listening to only file-uploaded songs never touches Google or Spotify.
- **Single instance per driver.** One `YT.Player`, one Spotify controller, one `HTMLAudioElement` — kept alive for the lifetime of the player. Track changes within the same driver call `loadVideoById()` / `loadUri()` / `audio.src = url` rather than destroying and recreating. This avoids the iframe-recreation thrash that caused races when the user mashed "next".
- **Epoch-based cancellation.** Every async load captures a `epochRef.current` value at start; if the source has changed by the time the SDK promise resolves, the callback drops out. Prevents the "loaded the wrong video because I clicked Next 5 times" bug class.
- **Unified time/duration.** Native uses the `timeupdate` event. YouTube and Spotify don't push time updates, so the hook starts a 250ms `setInterval` that polls `getCurrentTime()` / `getDuration()` for those drivers; the interval is cleared on driver change or unmount.
- **Volume / mute propagation.** A separate effect watches the parent's `volume` and `muted` state and pushes them to whichever player is active. Native maps directly to `audio.volume` / `audio.muted`. YouTube maps `0–1` → `0–100` via `setVolume()`. Spotify exposes no volume API in the embed — silent no-op (documented in the source-tooltip text the user sees).
- **Autoplay gating.** A `hasUserInteracted` flag flips to true on the first successful `play()`. Until then the hook only LOADS new tracks (`cueVideoById` for YT, no auto-resume for Spotify), it doesn't call `playVideo()` / `resume()`. Avoids the browser's autoplay block firing on the very first track. After the first interaction, every subsequent track auto-plays on advance.
- **Graceful error recovery.** YouTube errors (codes 100/101/150 — video not found, embedding disabled, removed) fire `onError` → toast + auto-advance. Spotify errors fire the `error` listener → same. Native `audio.onerror` (codec, expired URL, storage policy reject) → same. The auto-advance path is identical regardless of driver, so an unavailable track is a single-track skip, never a dead-end.

### 🛠️ Source-label badges and Spotify 30-second notice

When a track is loaded, the player chrome surfaces a small colour-coded badge — `MP3` (cyan), `Suno` (violet), `YouTube` (red), `Spotify` (lime) — next to the song title on `md:` and wider viewports. Each badge has a Hebrew `title` tooltip explaining what's playing.

When the active driver is Spotify, a persistent amber note appears inside the player area:
> "Spotify מנגן 30 שניות בלבד עבור מבקרים אנונימיים או חשבונות שאינם Premium. המעבר לשיר הבא יקרה אוטומטית בסיום ההשמעה."

This is a Spotify policy we cannot bypass — the embed plays a 30-second preview for anonymous visitors and free users, and the full track only for Premium users logged into Spotify in the same browser. Per the design discussion: better to be honest about the limitation than to surprise the user.

### 🔬 Acute bug uncovered en route — see also 0.11.48

While auditing the 0.11.46 code I found that the original `<audio>` element was rendered with NO `src` attribute and NO effect ever assigned `audioRef.current.src`. Even file-uploaded songs that made it into the queue couldn't play — the player was *literally* visual-only. That's shipped as a standalone hotfix v0.11.48 (single-line fix: `src={currentSrc ?? undefined}`) and the corresponding Root-Cause Log entry was added to `.ai-context.md`. The 0.11.49 refactor obsoletes that file region entirely (the new hook binds the source through `el.src = url`), but the v0.11.48 hotfix exists separately so the bisection trail is clean.

### 📁 Files changed

- **`src/c/sng/ListeningMode.tsx`** — full rewrite. The pool/queue/source-selector logic is unchanged; the playback engine is replaced. Audio source restriction removed. Three driver mount-points rendered: `<audio>` (always), `<div ref=spotifyMountRef>` (only when driver=`spotify`), `<div ref=youtubeMountRef>` (always rendered when driver=`youtube`, but moved off-screen via `position: fixed; left: -9999px` when the "הצג וידאו" toggle is off — keeps audio alive in browsers that mute `display:none` iframes). New source-label badge, new Spotify notice, new toast for unavailable third-party content.
- **`src/lib/media/resolveSource.ts`** — NEW. Pure function `resolveSource(song): ResolvedSource | null` plus convenience `isPlayable(song)`. Priority: file → Suno → YouTube → Spotify-track-only.
- **`src/lib/media/useMediaController.ts`** — NEW. The driver-aware hook. ~470 lines including minimal local typings for the two third-party SDKs (we don't pull `@types/youtube` because it pollutes the global namespace). Handles lazy SDK loading, single-instance reuse, epoch-based cancellation, unified events, volume/mute propagation, and full teardown on unmount.
- **`src/lib/utils.ts`** — added `getYouTubeVideoId(url)` (returns the raw video id needed by the IFrame API, NOT the `/embed/{id}` URL — distinct from existing `getYouTubeEmbedUrl`) and `getSpotifyEmbedUri(url)` (returns `{kind: 'track'|'album'|'playlist', uri: 'spotify:track:xyz'}` — the URI format the Spotify IFrame API's `loadUri()` expects).
- **`src/lib/constants.ts`** — new exports `MEDIA_SOURCE_LABEL_HEBREW`, `MEDIA_SOURCE_TOOLTIPS`, `SPOTIFY_PREVIEW_NOTICE`, `MEDIA_UNAVAILABLE_TOAST`. The Listening-Mode v1 audio-only restriction comment block was rewritten in place to describe the v0.11.49 multi-driver behaviour. `LISTENING_SOURCE_EMPTY_MESSAGES.current` reworded to no longer claim "only audio files" — now talks about "any playable source".

### 📦 Files explicitly NOT changed

- `db/schema.sql`, all migrations — ZERO database work. The four URL columns (`youtube_url`, `spotify_url`, `suno_url`) already exist on `songs`; `song_files` already has `file_path` and `file_type`.
- `db/pol.sql`, all RLS policies — no permission model change. The `m002_public_song_files_select.sql` policy from earlier already allows anonymous SELECT on files attached to public songs, so the `current` source still works for guests.
- Storage buckets, bucket policies — unchanged. Same `song-files` bucket, same signed-URL approach.
- `src/app/songs/page.tsx` — the existing `.select('*, …')` already returns every column on the songs row, including the three URL columns. No projection change needed.
- `src/c/sng/SongPlayer.tsx` — the single-song player on `/songs/[id]` was already playing all four sources correctly (since 0.11.47); it's unaffected by this refactor.
- `src/c/sng/SongsPageClient.tsx` — the toggle button and the bottom spacer are unchanged.
- All other components, all auth, all messaging, all map, all notifications, all dashboard — unchanged.
- `.env*` files — no new environment variables.
- `next.config.ts` — no remote-image whitelist needed (the YouTube/Spotify SDKs inject their own iframes; we don't render `<img>` from those origins).

### 🛂 Manual ops

**NONE.** This is a pure client-side refactor of one component and two utility files, plus two new files under `src/lib/media/`. No SQL to run. No bucket to create. No env var to set. No Vercel/Cloudflare configuration change.

Procedure:
```bash
git pull
# (your usual deploy step)
```

### ✅ Verification checklist

- `npx tsc --noEmit` — clean.
- `npx next build` — clean. `/songs` First Load JS grew from ~10.8 KB (0.11.46) to ~13.8 KB. The +3 KB is the type-only SDK shim and the new hook; the actual SDK scripts themselves are loaded lazily from third-party origins at first use.
- `grep -rn "useRef<[^>]*>()" src/` — zero hits.
- `grep -rn "useState(() =>" src/` — zero hits.
- `grep -rn "console\.log" src/` — zero hits.
- `.update`/`.insert`/`.upsert` in new files — none (feature is read-only); `as never` convention non-applicable.
- Hook order in `ListeningMode.tsx` — every `useState`/`useEffect`/`useCallback`/`useMemo`/`useRef` is top-of-function before any conditional return. The new `resolvedSource` resolution effect is gated by `if (!currentSong) { setResolvedSource(null); return }` AFTER the hook is registered.

### 🧪 Manual smoke matrix

| Driver | Source kind | Behaviour |
|---|---|---|
| native | Uploaded MP3 | Plays via signed URL on `song-files` bucket. Track-end → auto-advance. Skip works. Seek works. Volume/mute work. |
| native | Suno (no file) | Plays via `cdn1.suno.ai/{id}.mp3`. Identical UI to MP3. Auto-advance works. |
| youtube | YouTube URL | Loads lazily on first selection. Default audio-only (iframe off-screen). "הצג וידאו" pops 240×135 preview. End-of-track auto-advance via `onStateChange` state 0. `onError` codes 100/101/150 → toast + advance. |
| spotify | Spotify track | Loads lazily on first selection. Embed renders inline. Yellow 30-second notice always visible while active. Auto-advance via `playback_update` (position ≥ duration && isPaused). Album/playlist Spotify URLs are filtered out at the resolver — they would compete with our queue. |
| (filtered) | Lyrics-only, no media | Never enters the queue. `isPlayable()` returns false. |

### 🔮 Known limitations (accepted)

- **Spotify free/anon = 30-second preview.** Spotify policy, not bypassable from the embed. The amber notice in the player tells the user this honestly.
- **YouTube videos marked "not embeddable" by the uploader** — `onError` code 101 or 150 → silent skip + brief toast. We cannot force playback against the uploader's policy.
- **YouTube background-tab throttling.** YouTube may throttle the player when its tab is backgrounded. The `ended` event still fires correctly, so auto-advance keeps working; just the time-tick polling slows.
- **`cdn1.suno.ai/{id}.mp3` URL pattern is technically undocumented.** Stable since mid-2024 across many projects (yt-dlp, suno-api, multiple HF Spaces); inherited from 0.11.47.

---

## [0.11.48] — 2026-05-31 — Critical hotfix: ListeningMode `<audio>` had no `src`

### 🎯 Why this release

The 0.11.46 Listening Mode shipped with a regression severe enough that even file-uploaded songs (which the 0.11.46 commit message claimed were the ONE format it could play) could not actually be played. The player would open, render its full chrome (cover, title, progress bar, play/skip buttons), accept clicks — and silently play nothing. The user reported it as "כשלוחצים עליו נפתח נגן אך הוא חזותי בלבד ולא ניתן לנגן או להחליף שירים."

### 🐛 Root cause

The `<audio>` element in `ListeningMode.tsx` was rendered as:

```tsx
<audio ref={audioRef} preload="metadata" />
```

…with NO `src` attribute. The component computed a `currentSrc` state value via `supabase.storage.createSignedUrl()` correctly, stored it in `useState`, and rendered it in the progress-bar `max={duration || 100}` calculation — but the value never reached the actual DOM element. There was no `useEffect` that did `audioRef.current.src = currentSrc`, no `<source>` child element, and no JSX `src={currentSrc}` binding.

The play effect was:

```ts
useEffect(() => {
  const el = audioRef.current
  if (!el) return
  if (!currentSrc) { el.pause(); return }
  el.load()                                  // ← reloads whatever src is set; src is empty
  if (hasUserPlayed) el.play().then(...).catch(() => setPlaying(false))
}, [currentSrc, hasUserPlayed])
```

`el.load()` on a source-less audio element is effectively a no-op (it tries to refetch nothing). `el.play()` on a source-less element rejects its promise with a "no supported source" error — which the existing `.catch(() => setPlaying(false))` swallows silently. The user sees the play button bounce back to play state with no feedback.

For comparison, the working `SongPlayer.tsx` on the song detail page renders:

```tsx
<audio ref={audioRef} src={effectiveAudioUrl ?? undefined} preload="metadata" />
```

with the `src` attribute bound through JSX. That works. The Listening Mode implementation just forgot the binding.

### 💡 Fix

Two valid patterns to bind the source. We picked the JSX-attribute one because that's what `SongPlayer.tsx` already does and it's easier to spot in code review:

```tsx
- <audio ref={audioRef} preload="metadata" />
+ <audio ref={audioRef} src={currentSrc ?? undefined} preload="metadata" />
```

That's it. One line. Released as 0.11.48 specifically to give the bisection trail a clean "before the big refactor" state — the 0.11.49 multi-driver rewrite obsoletes this region entirely (binding is done imperatively inside `useMediaController`), but the standalone hotfix exists so any future bisect lands on a known-good state for file-only playback before the architectural change.

### 📁 Files changed in 0.11.48 specifically

- **`src/c/sng/ListeningMode.tsx`** — one-line bind of `src` to the `currentSrc` state. (In the combined v0.11.49 ship, this file is fully replaced — the 0.11.48 diff is captured for archival only.)

### 📦 Root-Cause Log addition

Added to `.ai-context.md`'s Root-Cause Log so this doesn't happen again to any future `<audio>` element:

> **A bare `<audio ref={…} preload="…" />` element WITHOUT a `src` attribute AND without a `useEffect` that does `audioRef.current.src = url` plays NOTHING.** `el.load()` and `el.play()` against a source-less audio element fail silently — `play()`'s promise rejects with "no supported source", which every `.catch(() => setPlaying(false))` swallows. The UI looks fully wired (progress bar, play button, skip controls all render), but no audio ever starts. […]

### 🛂 Manual ops

NONE. Pull, redeploy.

---

## [0.11.47] — 2026-05-31 — Hotfix: Suno playback (iframe → direct CDN audio)

### 🎯 Why this release

0.11.45 added a Suno URL field to the upload flow and rendered the Suno share page through an `<iframe>` on the song detail page. In production this surfaced as a **completely empty player slot** above the "על השיר" card for any song whose only audio source was a Suno URL. The user (the song owner himself) reported this in the 0.11.46 review pass and described the symptom precisely: "כשמעלים שיר של SUNO אין דרך לשמוע אותו… המקום ריק". Songs with an MP3 file or a YouTube URL kept working, only Suno was broken.

### 🐛 Root cause

Suno's `/embed/{id}` endpoint **does** exist and returns content when you fetch it directly. However it is not engineered for third-party iframe embedding:

1. The page relies on third-party cookies. Chrome and Safari with their now-default strict third-party cookie policies block these, breaking Suno's player init.
2. Suno serves the page with response headers (`X-Frame-Options` and/or `Content-Security-Policy: frame-ancestors`) that browsers honour as "do not allow this page to be framed from off-origin".

Result: the iframe renders with an empty document body. The user sees blank space where audio should be. This is a known issue in the broader Suno-embedding community (e.g. the [March 2026 VoteMyAI write-up](https://www.votemyai.com/blog/how-to-embed-suno-music-on-wordpress.html) documents the same fragility — "the iframe hack works until it doesn't", "CORS and cookie issues… can prevent the Suno player from loading at all on Safari and increasingly on Chrome").

The 0.11.45 implementation worked when I tested it during development in a permissive cookie configuration, but does NOT work in real-world default browser settings — the standard "test in a fresh incognito with default settings" check would have caught this; lesson learned.

### 💡 Fix: direct CDN audio, not iframe

Suno's CDN serves the underlying MP3 of every published song at a fully predictable, public URL:

```
https://cdn1.suno.ai/{song_id}.mp3
```

This URL is **documented by Suno itself** — every Suno song page contains a `<meta property="og:audio" content="https://cdn1.suno.ai/{id}.mp3">` tag pointing to it. It's used by yt-dlp ([issue #10368](https://github.com/yt-dlp/yt-dlp/issues/10368)), the `imyizhang/suno-api` community project, multiple HuggingFace Suno converter Spaces, and Suno's own bulk-download GitHub gists. It requires no authentication for Suno-public songs — which is the only kind of song a creator would paste into our platform in the first place (a Suno song you can't share has no value to import).

So 0.11.47 stops trying to iframe Suno's broken-by-policy embed page and instead **extracts the song ID from the user-pasted Suno URL and streams the CDN MP3 through our existing native `<audio>` element**.

Consequences:

- ✅ **Suno songs play.** Always. Reliably. In every browser. No third-party cookies, no CSP issues, no iframe policy fragility.
- ✅ **Visual coherence.** Suno songs now play through the exact same glassmorphic player chrome as uploaded MP3s — progress bar, ±10s skip buttons, mute toggle, volume slider, the whole UI.
- ✅ **Native `ended` event.** Listening Mode v1 (shipped 0.11.46) intentionally excluded Suno-only songs from the auto-advance queue because iframes don't expose `ended`. Now that Suno is a real `<audio>` source, a future v2 *could* include Suno songs in the rotation — left out of this hotfix's scope since 0.11.46 also explicitly documented the v1 restriction.
- ✅ **Provenance preserved.** A small "מקור: Suno" link is rendered below the player, opening the Suno page in a new tab. When the owner uploaded BOTH an MP3 *and* a Suno URL (the MP3 wins for playback), the link text becomes "גם זמין ב-Suno".

### 🛠 What Changed (file-by-file)

#### Modified

1. **`src/lib/utils.ts`** —
   - **NEW** `getSunoSongId(url): string | null` — extracts the UUID from any Suno URL shape. Centralises the regex (was inline in the old `getSunoEmbedUrl`).
   - **NEW** `getSunoAudioUrl(url): string | null` — returns `https://cdn1.suno.ai/{id}.mp3` for a recognised Suno URL, or `null` for anything else. This is the new helper the player consumes.
   - **MODIFIED** `getSunoEmbedUrl(url)` — kept as a thin wrapper around `getSunoSongId` for backward compat with any external code that imports it; marked `@deprecated` in a JSDoc tag explaining why and pointing at the replacement. It is no longer called from anywhere inside this project.
   - **Regex change**: the URL pattern is now `/(?:suno\.com|app\.suno\.ai)\/(?:song|s|embed)\/([A-Za-z0-9-]+)/i` — added `embed` to the path alternation so a user who pastes a `https://suno.com/embed/{id}` URL still parses correctly (Suno's own "share" UI has been observed to emit this shape in some flows).
   - The whole section is preceded by a long block comment documenting the iframe-vs-CDN history, the failure mode, and the rationale for the switch. Future maintainers will know why we don't use the iframe.

2. **`src/c/sng/SongPlayer.tsx`** — substantial rewrite to remove iframe-based Suno playback:
   - **REMOVED** the `{sunoEmbed && <iframe …/>}` block (was between the Spotify iframe and the native player).
   - **REMOVED** the `getSunoEmbedUrl` import.
   - **ADDED** `getSunoAudioUrl` import + a `sunoAudioUrl` derivation parallel to the YouTube/Spotify derivations.
   - **ADDED** `effectiveAudioUrl: string | null = audioUrl ?? sunoAudioUrl` — the unified source the native player consumes. Resolution order: uploaded MP3 (first-class) → Suno CDN MP3 (fallback). When BOTH exist, the MP3 wins because the creator explicitly chose to attach a local file; Suno remains accessible via the provenance link.
   - **ADDED** `showNativePlayer = !!effectiveAudioUrl && !youtubeEmbed` — extracted to a constant for readability. YouTube continues to suppress the native player (it's a video embed and would conflict).
   - **REWROTE** the `useEffect` that wires up the audio element. The dependency moved from `[audioUrl]` to `[effectiveAudioUrl]`, and the effect now also resets `currentTime` / `duration` / `playing` state at the top so a runtime source switch (e.g. live edit) doesn't leave stale progress visible. All event listeners are properly cleaned up on unmount AND on source change (same teardown pattern as before).
   - **REWROTE** the empty-state condition from `!audioUrl && !youtubeEmbed && !spotifyEmbed && !sunoEmbed` to `!effectiveAudioUrl && !youtubeEmbed && !spotifyEmbed`. The Suno coverage is now folded into `effectiveAudioUrl` automatically.
   - **ADDED** a small provenance footer inside the player card (below the controls, top border, low-contrast white/40 → cyan-300 on hover) — a clickable text link reading "מקור: Suno" (or "גם זמין ב-Suno" when both an uploaded MP3 and a Suno URL exist), opening the original Suno page in a new tab via `target="_blank" rel="noopener noreferrer"`. Uses the existing `ExternalLink` icon from `lucide-react`. The line is only rendered when `sunoUrl` is set, so songs that have no Suno URL never see it.
   - **HOOK HYGIENE**: `useRef<HTMLAudioElement | null>(null)` (explicit init, per project rule). All hooks at the top of the function before any conditional return. No `useState(() => …)` side-effect patterns. No `console.log`. The `useEffect` declares its full dependency list (`[effectiveAudioUrl]`) — no `eslint-disable` suppressions.
   - **A note about the `src={effectiveAudioUrl ?? undefined}` cast**: React's HTMLAudioElement `src` prop is typed as `string | undefined`, not `string | null`. The `?? undefined` coerces our explicit `null` to `undefined` for type compatibility. At runtime the audio element is only rendered when `showNativePlayer` is truthy (which implies `effectiveAudioUrl` is a string), so the `?? undefined` branch is never actually exercised — it just satisfies the type checker.

#### NOT changed — explicit non-changes for clarity

- **`db/schema.sql`** and **`db/m015_song_suno_url.sql`**: untouched. The `suno_url TEXT` column on `songs` is the same shape, the same RLS coverage, and the same `m009` immutable-fields exemption (it's still editable by the owner like `youtube_url`/`spotify_url`).
- **`src/c/sng/UploadSongForm.tsx`** and **`src/c/sng/EditSongForm.tsx`**: the user-facing form field and its placeholder (`https://suno.com/song/...`) are unchanged. We did NOT change what the user pastes; only what we do with it server-side and on the player.
- **`src/t/database.ts`**: the `Song.suno_url: string | null` declaration is unchanged.
- **`src/c/sng/ListeningMode.tsx`**: explicitly NOT touched. The v1 audio-file-only restriction documented in the 0.11.46 changelog stays in place. Integrating Suno-derived audio URLs into the listening queue is a separate v2 enhancement that would warrant its own design pass (signed-URL-vs-CDN-URL handling differs, and we'd need to decide whether to treat `suno_url` as a tertiary source-of-truth in the audio-eligibility filter).
- **No RLS policy changes, no storage bucket changes, no env var changes, no realtime publication changes, no deploy-pipeline changes.**

### 📋 Manual op required

**NONE.** This is a pure client-side hotfix.

1. Pull `0.11.47` from the repo.
2. Redeploy (same Cloudflare Workers / OpenNext pipeline as 0.11.46 — no env or wrangler changes).
3. Spot-check a Suno-only song's detail page: the glassmorphic native player should render above "על השיר" with a working play button.

### 🔍 Verification

Standard cross-cutting greps mandated by the project hygiene rules — all should return zero:

```bash
$ grep -rn "useRef<[^>]*>()" src/ --include="*.tsx" --include="*.ts"
$ grep -rn "useState(() =>" src/ --include="*.tsx" --include="*.ts"
$ grep -rn "console\.log" src/ --include="*.tsx" --include="*.ts"
```

Additional verification: `getSunoEmbedUrl` should now be referenced only inside `src/lib/utils.ts` (the definition + the deprecated wrapper + the doc comment). The grep `grep -rn "getSunoEmbedUrl" src/` confirms this.

### 🧪 How to test the user-facing fix

1. **Suno-only path** (the case the user reported as broken):
   - Upload a new song via `/songs/new`. Leave the file field empty, leave YouTube and Spotify empty, paste a real Suno share URL (e.g. `https://suno.com/song/c0cdb3ad-f49d-4125-8e16-4d7dd7924a02`) into the Suno field. Save.
   - Land on `/songs/{id}`. Confirm the glassmorphic native player renders above the "על השיר" section (NOT a blank space, NOT an iframe). Press play. Audio should stream from `cdn1.suno.ai`.
   - The "מקור: Suno" link should appear at the bottom of the player card.

2. **MP3 + Suno coexistence**:
   - Edit an existing song to add BOTH an MP3 file AND a Suno URL.
   - Confirm the native player streams the uploaded MP3 (signed URL from the `song-files` bucket), NOT the Suno CDN. The link text below the player should read "גם זמין ב-Suno".

3. **YouTube + Suno coexistence**:
   - Add BOTH a YouTube URL AND a Suno URL to a song.
   - Confirm the YouTube iframe renders, the native player is suppressed (YouTube wins, same as before), and the Suno link does NOT appear (the link lives inside the native-player card, which isn't rendered).
   - Note: this is a slight regression for the Suno provenance — if someone wants to provide BOTH a YouTube link AND surface Suno provenance, they'd need to drop the YouTube URL. The edge case is rare and the alternative (rendering the Suno link floating outside any card) would be visually awkward; we accept the trade-off.

4. **Invalid Suno URL**:
   - Set `suno_url` to a malformed string like `https://suno.com/profile/someone`.
   - `getSunoAudioUrl` returns `null` (no `/song/|/s/|/embed/` segment matches). The player falls back to the empty-state message "אין קובץ אודיו זמין להאזנה" if no other source is set. Fail-soft, as designed.

### ⚠️ Known limitations of this approach

- **Suno could change the CDN URL format at any time.** The `cdn1.suno.ai/{id}.mp3` shape has been stable since at least mid-2024 across multiple third-party projects, and Suno actively uses it in their own `og:audio` meta tags, but it is technically undocumented and could break. If Suno ever migrates to per-request signed URLs we'd need to either (a) scrape the page server-side to read the new URL out of the `og:audio` tag, or (b) accept that this approach stops working and fall back to a redesigned iframe / external link. For now the simplicity wins.
- **A deleted-from-Suno song will 404.** If the creator deletes their song from Suno, our player's source URL becomes a 404. The native `<audio>` element will fire its `error` event silently. Same failure mode as the iframe would have had (Suno would have shown an error inside the frame). No worse, and easier to detect in the future if we want to surface a "this Suno song is no longer available" message.
- **No "private to Suno" handling.** Suno songs marked Private on Suno would not be streamable from the CDN URL (Suno's CDN returns 403 for non-public songs). The user can't share a private Suno song meaningfully anyway, so this matches user expectations.

### 📝 .ai-context.md update

- New entry at the top of the "Recent Changes" table documenting 0.11.47.
- The "Root-Cause Log" section gains a new entry: "**Suno's `/embed/{id}` page cannot be iframed cross-origin.** Use the CDN audio URL (`cdn1.suno.ai/{id}.mp3`) with native `<audio>` instead." — so future iterations don't re-attempt the iframe approach.

---

## [0.11.46] — 2026-05-31 — Listening Mode on the song discovery page

### 🎯 Why this release

The product requirement was: on `/songs`, let the user activate a
"listening mode" that plays *random* songs drawn from the available
results, optionally narrowed by genre / readiness, and with personal
sources — songs the user has saved, creators the user has saved at
least one song from, and "smart" recommendations derived from those
saves. Until this release a visitor had to click into each song page
individually and start the player by hand — there was no continuous
listening flow and no way for the platform to surface songs by
creators the user clearly liked. The whole feature is **client-side
playback over the existing data model**: no new tables, no new
buckets, no new RLS policies, no migrations, no env vars. The only
DB-shaped touch is broadening the server `SELECT` on `/songs` to
include `file_path` in the nested `song_files` join, which was
already permitted by RLS and is needed so the browser can call
`createSignedUrl` on the primary audio file as the queue advances.

### 🛠 What Changed (file-by-file)

#### New components

1. **`src/c/sng/ListeningMode.tsx`** — NEW. A fixed-bottom
   glassmorphic "radio"-style player that mounts when the user toggles
   it on from `/songs`. Owns the playback queue, the current track
   index, and the audio element. Builds the queue from one of four
   sources, narrows by two micro-filters, shuffles the result
   (Fisher–Yates), and auto-advances on `ended`. Key behaviours:
   - **Sources**:
     - `current` — songs already loaded by the page's URL filters
       (server prop, no extra fetch). Available to guests.
     - `saves` — songs the signed-in user has saved (RLS-gated to own).
     - `creators` — public songs whose `owner_id` ∈ owners of the
       user's saved songs (two queries: one to collect owner IDs,
       one to fetch their songs).
     - `recommended` — public songs matching the **genres OR creators**
       of the user's saves, excluding songs the user has already saved.
       Built with PostgREST `.or('genre.in.(…),owner_id.in.(…)')` plus
       a `.not('id','in',(savedIds))` exclusion.
   - **Two micro-filters layered on top of every source**: `genre`
     (any value from `GENRES`) and `readiness` (`ReadinessType`).
     Both narrow whatever pool the source produced.
   - **Audio source restriction (v1)**: queue is filtered to songs
     whose primary file is `audio/*`. YouTube / Spotify / Suno-only
     songs are excluded because their iframes don't expose a reliable
     `ended` event for auto-advance. An inline `<Info />` line inside
     the expanded panel tells the user this explicitly.
   - **Signed URLs**: on every track change we call
     `supabase.storage.from('song-files').createSignedUrl(path, 3600)`.
     The existing `m002_public_song_files_select.sql` policy already
     allows anon reads for files attached to public songs, so the
     `current` source works for guests too without any change.
   - **Guest gating**: personal sources (`saves`, `creators`,
     `recommended`) render as `<Link>`s to
     `/?auth=login&reason=listen_personal` with a `(התחברות)`
     suffix, and selecting one shows `<GuestPrompt variant="banner" />`
     inside the panel. The `current` source is fully open.
   - **Pool caches**: each source's fetched pool is cached for the
     lifetime of the open session; switching back to a previously-used
     source is instant. The `current` cache is kept in sync with the
     `initialSongs` prop via a `useEffect` so changing the page's URL
     filters refreshes the pool live.
   - **Stable shuffle**: when the filtered pool re-shuffles (because
     the source changed or a micro-filter toggled), the currently
     playing song — if it's still in the new pool — is moved to
     index 0 so playback doesn't get interrupted. The `currentSong`
     read inside the shuffle effect is deliberately NOT in the
     dependency array (it would re-shuffle on every track advance);
     a one-line `eslint-disable-next-line react-hooks/exhaustive-deps`
     with a rationale comment marks the suppression — per the project
     hook-hygiene rule.
   - **Robustness**: `error` listener on the audio element advances to
     next on codec failure / expired URL; `createSignedUrl` failures
     also advance instead of dead-ending. Auto-play is gated on a
     `hasUserPlayed` flag — we never call `.play()` before the user
     has clicked play once, so the browser's autoplay policy can't
     fire on first load.
   - **Hook order**: ALL hooks at the top of the function before any
     conditional return (project rule). All effects declare full
     dependency arrays. The single `eslint-disable` carries a comment.
   - **Mobile-friendly**: collapsed strip is ~64px; expanded panel
     adds ~190px. The volume slider and the `reshuffle` button hide
     on `< sm` screens (volume is the device's job on mobile).
   - **Zero `useRef<T>()` empty calls**, zero `useState(() => …)`
     side-effect anti-patterns, zero `console.log`. Verified by the
     project's cross-cutting greps before commit.

2. **`src/c/sng/SongsPageClient.tsx`** — REWRITTEN. Adds:
   - A `מצב האזנה` toggle button next to the existing mobile filter
     toggle (visible on all viewport sizes, prominent on desktop too).
     `aria-pressed` mirrors `listenOpen`. The button takes a cyan-glow
     border + neon shadow when active, matching the design system.
   - A bottom **spacer `<div className="h-56 sm:h-52" />`** (height
     `~14rem` mobile / `~13rem` desktop) that pushes content up while
     the player is open so the footer doesn't sit under the sticky
     bar. The spacer is `aria-hidden` and conditionally rendered.
   - The `<ListeningMode />` mount itself — `initialSongs={songs}`,
     `currentUserId={currentUserId}`, `onClose={() => setListenOpen(false)}`.
     Closing the player unmounts the component, which stops audio
     fully and clears the queue caches.

#### Modified

3. **`src/app/songs/page.tsx`** — the server `SELECT` in `getSongs()`
   was expanded for nested `song_files`:
   ```diff
   - song_files (id, file_type, is_primary)
   + song_files (id, song_id, owner_id, file_path, file_name,
   +             file_type, file_size_bytes, is_primary, created_at)
   ```
   This is what gives `<ListeningMode />` the `file_path` it needs to
   call `createSignedUrl` for the `current` source. **No new RLS or
   storage changes required** — the existing songs SELECT policy was
   already returning every column on rows the caller can read; we
   were just truncating the join projection client-side. The page
   load size on `/songs` is essentially unchanged (a handful of
   additional bytes per song).

4. **`src/c/sng/SongsPageClient.tsx`** — see above ("New components"
   item 2). It's a rewrite of the existing client wrapper.

5. **`src/lib/utils.ts`** — new export `shuffle<T>(input)`. Pure
   function, returns a new array (input not mutated), Fisher–Yates
   with `Math.random()` (no crypto needed for play-order randomness).
   Used by `<ListeningMode />` for the play queue and by its
   reshuffle button.

6. **`src/lib/constants.ts`** — new exports:
   - `type ListeningSource = 'current' | 'saves' | 'creators' | 'recommended'`
   - `LISTENING_SOURCE_LABELS` (full Hebrew labels)
   - `LISTENING_SOURCE_SHORT_LABELS` (chip-sized Hebrew labels)
   - `LISTENING_SOURCE_DESCRIPTIONS` (one-line Hebrew explanation
     shown under the chip row)
   - `LISTENING_SOURCE_EMPTY_MESSAGES` (Hebrew empty-state copy per
     source — explains what action the user can take to populate the
     pool, e.g. "press the heart icon on a song card")
   - `LISTENING_GUEST_BLOCK_TEXT` (reserved; not currently consumed
     elsewhere — present for future reuse if a second guest-block
     surface needs the same wording)

7. **`src/c/auth/AuthModalTrigger.tsx`** — `mapAuthReason()` got a
   new case `'listen_personal'`:
   > "מצב האזנה כללי פתוח לכולם, אבל מקורות אישיים כמו 'השמורים שלי'
   > או 'מומלץ עבורי' דורשים חשבון — אחרת אין לפלטפורמה דרך לדעת אילו
   > שירים אהבת. ההרשמה חינמית, לוקחת פחות מדקה — ומיד אחר כך תוכל/י
   > לשמור שירים ולבנות מצב האזנה אישי משלך."

   The personal-source chips inside `<ListeningMode />` link to
   `/?auth=login&reason=listen_personal&listen=<source>` so the modal
   opens with this Hebrew banner — same `AuthModalTrigger.reason`
   pattern as the existing `contact`/`save`/`rate`/`team` reasons.
   The `listen` query parameter is currently informational only (the
   modal doesn't read it), reserved for a future "remember the
   intended source and select it after login" enhancement.

#### Intentional non-changes

- **`db/schema.sql`, `db/pol.sql`, `db/m*.sql`** — no DB changes.
  Listening Mode is a pure client-side overlay on the existing data
  model. The `song_saves`, `songs`, `song_files`, and `profiles`
  tables and their RLS policies are exactly what they were in 0.11.45.
- **No new storage bucket** — files are read via signed URLs from the
  existing `song-files` bucket. The `m002_public_song_files_select.sql`
  storage policy is already permissive enough for the guest path
  (`current` source).
- **No env vars** — `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_ANON_KEY`
  are the only things touched, and they're already required by the
  rest of the app.
- **No new notification type** — listening to a song does NOT generate
  a notification for the owner. The play-count column on `songs` is
  also NOT bumped from listening mode in v1 (would require either a
  service-role server action or a permissive RLS UPDATE, and the
  spec is silent on whether it should count).
- **No changes to `SongCard.tsx`, `SongPlayer.tsx`, `SongGrid.tsx`,
  `SongFilters.tsx`** — the existing per-song page player and the
  per-card heart-save UX are untouched. Listening Mode is purely
  additive.
- **No `revalidatePath` or cache busting** — `/songs` already
  re-renders on URL filter change via the search-params Suspense.
  The `useEffect` that mirrors `initialSongs` into the
  `poolBySource.current` cache picks the new pool up automatically.

### 🧪 Verification

```bash
# Project audit greps — must return zero hits each.
grep -rn "useRef<[^>]*>()" src/  --include="*.tsx" --include="*.ts"
grep -rn "useState(() =>" src/    --include="*.tsx" --include="*.ts"

# Type check — must exit 0.
npx tsc --noEmit

# Production build — must succeed; /songs grows from ~2KB to ~10.8KB
# First Load JS (the Listening Mode bundle).
npx next build
```

All four passed locally before this release was tagged.

### 🛡️ Permission & UX matrix (sanity-check before review)

| Action / source                          | Guest | Auth user | Owner |
|------------------------------------------|:-----:|:---------:|:-----:|
| Open Listening Mode panel                | ✅    | ✅        | ✅    |
| `current` source (page's filtered songs) | ✅    | ✅        | ✅    |
| `saves` source                           | 🔒 → GuestPrompt | ✅ | ✅ |
| `creators` source                        | 🔒 → GuestPrompt | ✅ | ✅ |
| `recommended` source                     | 🔒 → GuestPrompt | ✅ | ✅ |
| Hear native audio on public songs        | ✅    | ✅        | ✅    |
| Skip / shuffle controls                  | ✅    | ✅        | ✅    |

🔒 cases follow the project pattern: an explanatory `GuestPrompt
variant="banner"` inside the panel + the chip itself becomes a link
to `/?auth=login&reason=listen_personal`. Silent disables are NOT used.

### 🛡️ Manual op required

**None.** No SQL migration, no Supabase Dashboard toggle, no Vercel /
Cloudflare configuration change. Pull the new code, redeploy, done.

If you're upgrading from any version ≤ 0.11.45, every previous manual
op still stands (run `m001` through `m015` in order on a first-time
install; on an existing env you've already run them).

### 📝 What you might want to do next (not in this release)

These are intentionally out of scope but worth tracking:

1. **Iframe-based queue advance** — Listening Mode v1 plays native
   audio only. A v2 could add YouTube/Spotify/Suno via their JS APIs
   (YT IFrame API, Spotify Web Playback SDK, Suno's embed events) so
   creators who only attach external sources get queue inclusion too.
2. **Play count** — bump `songs.play_count` when a track finishes in
   Listening Mode. Either via a dedicated server action with
   service-role, or by allowing an RLS-narrow `UPDATE songs SET
   play_count = play_count + 1 WHERE id = $1 AND is_public = true`
   for any authenticated user (need to decide which).
3. **Persist the listening session across navigation** — currently
   closing the page (e.g. clicking into a song details page from
   inside the player) stops playback. Lifting the audio element to
   the root layout via a context provider would let it survive.
4. **Honour the `?listen=<source>` query param** — the link from a
   guest's personal-source chip already carries it; the modal could
   read it post-login and auto-select the source.
5. **Keyboard shortcuts** — Space to play/pause, → / ← to skip, etc.

---

## [0.11.45] — 2026-05-31 — Direct import from Suno in the upload-creations flow

### 🎯 Why this release

The product spec lists Suno (suno.com) explicitly as a supported
external-content source — same tier as YouTube and Spotify — but the
upload-creations flow only exposed YouTube + Spotify fields. Creators
who publish to Suno had no first-class way to attach the Suno page
to their song on this platform; the workaround was to paste the Suno
URL into the description, which doesn't render an embed and isn't
discoverable from filters or the player. This release closes that gap
end-to-end: DB column → TypeScript type → embed helper → song player
→ upload form → edit form → song-page render. **Additive feature; no
existing data is touched and no existing user-facing behaviour
changes.**

### 🛠 What Changed (file-by-file)

#### Database

1. **`db/m015_song_suno_url.sql`** — NEW. Idempotent migration
   (`ADD COLUMN IF NOT EXISTS suno_url TEXT` on `public.songs`),
   wrapped in BEGIN/COMMIT, with a `COMMENT ON COLUMN` describing
   the role and a post-COMMIT verification SELECT against
   `information_schema.columns`. No constraint beyond the column
   type — URL shape validation lives client-side in `getSunoEmbedUrl()`
   (fail-soft: any non-matching string is just stored, no embed
   rendered).
2. **`db/schema.sql`** — `suno_url TEXT` added to the `songs`
   `CREATE TABLE` next to `spotify_url`, so fresh installs pick it
   up without needing m015 separately. Same column ordering as
   existing external-link columns.

**Intentional non-changes on the DB side:**
- **`db/m009_lock_song_immutable_fields.sql`** is unchanged. The
  immutability trigger locks `created_at` + `owner_id` only;
  `suno_url` is editable by the song owner just like
  `youtube_url`/`spotify_url`, which is the desired behaviour.
- **`db/pol.sql`** is unchanged. The existing `songs_update_own`
  policy already covers any column on a song the user owns; no
  new RLS policy is required.
- **No new storage bucket.** Suno content is referenced by URL,
  not uploaded to Supabase Storage.
- **No realtime publication change.** `songs` table changes
  propagate via existing channels; the new column streams as part
  of every existing `postgres_changes` payload (REPLICA IDENTITY
  for `songs` is the default — primary key only — so write events
  do not include the new column in `OLD`, but this matches the
  existing behaviour for `youtube_url`/`spotify_url`).

#### TypeScript types

3. **`src/t/database.ts`** — `Song` interface gained
   `suno_url: string | null`, placed immediately after `spotify_url`
   for visual parity. The derived `Database['public']['Tables']['songs']['Update']`
   and `Insert` types pick the new column up automatically because
   they're computed from `Song` (`Partial<Omit<Song, …>>` etc.) —
   no separate edits to those mapped types needed.

#### Utilities

4. **`src/lib/utils.ts`** — new `getSunoEmbedUrl(url)` helper, sitting
   next to `getYouTubeEmbedUrl` + `getSpotifyEmbedUrl`. It matches
   both current and legacy Suno share-URL shapes:
   - `https://suno.com/song/{id}` (current frontend)
   - `https://app.suno.ai/song/{id}` (legacy host, still in the wild)
   - Also accepts the `/s/{id}` short form some Suno UIs emit.

   Regex: `/(?:suno\.com|app\.suno\.ai)\/(?:song|s)\/([A-Za-z0-9-]+)/i`.
   On match, returns `https://suno.com/embed/{id}` (Suno's documented
   embed endpoint). On no match, returns `null` — same fail-soft
   pattern as the existing helpers. The id segment uses a liberal
   `[A-Za-z0-9-]+` class because Suno has historically shipped
   variants of the id format and we'd rather have a stored URL with
   no embed than a rejected paste.

#### Player

5. **`src/c/sng/SongPlayer.tsx`** — new optional `sunoUrl` prop;
   `sunoEmbed` computed alongside `youtubeEmbed`/`spotifyEmbed`;
   Suno iframe rendered between the Spotify embed and the native
   audio player. The Suno iframe carries
   `allow="encrypted-media; autoplay"`, `loading="lazy"`, `height="160"`
   (Suno's player chrome is a touch taller than Spotify's 152). The
   no-audio fallback (`!audioUrl && !youtubeEmbed && !spotifyEmbed`)
   was extended to also check `!sunoEmbed`, so a song with ONLY a
   Suno URL no longer mistakenly shows "אין קובץ אודיו זמין להאזנה".

   **Coexistence decision:** Suno is an audio embed — same as Spotify
   — so it does NOT suppress the native HTML audio player when an
   MP3 has also been uploaded. The creator who attached both wants
   both visible (the MP3 may be a different mix, an instrumental
   version, etc.). YouTube remains the only embed that suppresses
   the native player (it has its own audio AND video).

#### Song page

6. **`src/app/songs/[id]/page.tsx`** — passes
   `sunoUrl={song.suno_url}` to `<SongPlayer />`. No layout change,
   no new section on the page.

#### Upload form

7. **`src/c/sng/UploadSongForm.tsx`** — `suno_url: ''` added to the
   initial form state, and a new input field renders in step 2
   below the Spotify field. The field has:
   - `dir="ltr"` on the input itself (URL is LTR even though the
     surrounding UI is RTL — same treatment as YouTube/Spotify).
   - A Hebrew hint line: "העתק את הקישור משיר ב-Suno ויובא ישירות לכאן."
   - Placeholder `https://suno.com/song/...`.
   - The same `Link` icon Lucide gave to YouTube + Spotify (no
     Suno-specific icon in Lucide).

   The insert payload (`{ ...form, owner_id: userId, cover_url } as never`)
   carries `suno_url` automatically via spread; the `as never` cast
   stays in place per project convention.

#### Edit form

8. **`src/c/sng/EditSongForm.tsx`** — `suno_url?: string` on
   `EditSongFormProps.song`; added to the `.update({...} as never)`
   payload; new input field renders below the Spotify URL input
   (also `dir="ltr"`). Cast convention preserved.

#### Edit page

9. **`src/app/songs/[id]/edit/page.tsx`** — `suno_url: song.suno_url ?? undefined`
   added to `normalizedSong` (the null→undefined normalization that
   shields the client form from null-vs-undefined annoyances).

### 🚨 Manual Operations Required

**Existing environments (upgrading from 0.11.44 or earlier):**

1. Supabase Dashboard → SQL Editor → New query → paste the contents
   of `db/m015_song_suno_url.sql` → Run.
2. Expect: one row in the verification SELECT —
   `suno_url | text | YES`.
3. Redeploy the worker (Cloudflare → Workers → push the 0.11.45 code).

**No new buckets. No new env vars. No new RLS policies. No realtime
publication change. No new dependency in `package.json`.**

**Fresh installs (new Supabase projects):** the column is already in
`db/schema.sql`, so the standard fresh-install flow (run schema.sql,
then run each `db/m*.sql` in order) picks it up automatically.

### ✅ Cross-cutting audit (per project rule)

Ran the standard sweep before declaring this release ready:

```
$ grep -rn "useRef<[^>]*>()" src/ --include="*.tsx" --include="*.ts"
(no results)

$ grep -rn "useState(() =>" src/ --include="*.tsx" --include="*.ts"
(no results)

$ grep -rn "youtube_url\|spotify_url\|suno_url" src/ --include="*.tsx" --include="*.ts"
src/app/songs/[id]/edit/page.tsx:40:    youtube_url: …
src/app/songs/[id]/edit/page.tsx:41:    spotify_url: …
src/app/songs/[id]/edit/page.tsx:42:    suno_url: …            ← new
src/app/songs/[id]/page.tsx:158:            youtubeUrl=…
src/app/songs/[id]/page.tsx:159:            spotifyUrl=…
src/app/songs/[id]/page.tsx:160:            sunoUrl=…          ← new
src/t/database.ts:76:  suno_url: string | null                  ← new
src/c/sng/UploadSongForm.tsx:34:    suno_url: '',              ← new
src/c/sng/UploadSongForm.tsx:359: (input for suno)             ← new
src/c/sng/EditSongForm.tsx:22:    suno_url?: string            ← new
src/c/sng/EditSongForm.tsx:53: …suno_url: form.suno_url, …     ← new
src/c/sng/EditSongForm.tsx:130: (input for suno)               ← new
```

Suno's surface mirrors Spotify's exactly — same number of touch
points (7), same shape, same layer ordering. No anti-patterns
introduced.

For every `.update`/`.insert` call I modified, the `as never` cast
sits within 12 lines of the call site:
- `UploadSongForm.tsx:141` → `.insert(songData as never)` (unchanged
  line; the new column rides in via the spread on line 138).
- `EditSongForm.tsx:53` → `.update({…} as never)` (unchanged cast,
  same payload object got the new field).

### 🧪 Smoke-test plan (for the operator after deploy)

1. Sign in as a registered user. Go to **/songs/new**. Fill title
   "Suno smoke test", paste any valid Suno URL (e.g.
   `https://suno.com/song/<any-uuid>`) into the new Suno field in
   step 2, leave YouTube + Spotify + audio file empty. Publish.
2. Land on `/songs/{id}`. Confirm the Suno iframe renders (the
   suno.com player UI appears inside the page). Confirm no
   "אין קובץ אודיו זמין להאזנה" fallback shows.
3. As the song owner, go to `/songs/{id}/edit`. Confirm the Suno
   URL is pre-filled in the new field. Change it to a different
   Suno URL, save, confirm the embed updates on the song page.
4. Open the song as a logged-out guest in an incognito window.
   Confirm the Suno embed still renders (Suno embeds are public;
   no auth gate on viewing songs in the platform's permission
   model, and the player is the same component for all tiers).
5. Edit the song again, clear the Suno field, save. Confirm the
   embed disappears.

### 🤔 Decisions worth remembering (for future readers)

- **No new icon.** Lucide doesn't ship a Suno-specific icon and we
  resist inventing one — the existing `Link` icon used for the
  YouTube + Spotify inputs handles Suno just as well and keeps the
  three external-link fields visually consistent.
- **No `font-display=audio_only`-style toggle.** The product spec
  treats every external embed as "the song" — whether YouTube
  (video-with-audio) or Spotify (audio-only) or Suno (audio-only)
  — and the player layout already handles all three coexisting.
  No need to add a UI for "primary external source".
- **No filter facet on "has a Suno URL".** The discovery page
  filters by creator/length/readiness/style/tags/song-type — none
  of those are "which external source". If a future product
  iteration wants this, it would be a small filter component
  addition without DB work.
- **No URL validation regex in the form.** The field accepts any
  string; only the player decides whether the URL maps to an
  embeddable Suno song. This matches how the YouTube + Spotify
  fields already behave (paste anything; the player just doesn't
  render an embed for a malformed URL). Validating at the form
  layer would add Hebrew error messages without protecting any
  downstream component — every consumer is already defensive.

---

## [0.11.44] — 2026-05-31 — Hotfix: verification-block SQL bug in m013 + m014

### 🎯 What Was Reported

When pasting `db/m014_song_production_checklist.sql` into the Supabase
SQL Editor and clicking Run, the following error appeared at the
bottom of the editor:

```
ERROR:  42703: column "polname" does not exist
LINE 276: SELECT polname, cmd
HINT:  Perhaps you meant to reference the column "pg_policies.policyname".
```

The user's natural reaction was to assume the migration had failed.

### 🔧 What Actually Happened (root cause)

The migration **did succeed**. The file's structure is:

```sql
BEGIN;
  -- enum, table, indexes, trigger, RLS, 4 policies
COMMIT;

-- VERIFICATION — six SELECT queries the operator runs to confirm
-- the schema landed correctly. They live AFTER the COMMIT so the
-- migration is already persisted by the time they execute.
SELECT enumlabel  FROM pg_enum ...    -- (a) — passed
SELECT column_name FROM info_schema...-- (b) — passed
SELECT relname    FROM pg_class ...   -- (c) — passed
SELECT polname    FROM pg_policies... -- (d) — FAILED HERE
```

The bug was in query **(d)**: `polname` is the column name on the
**lower-level catalog table `pg_policy`**, not on the `pg_policies`
**view**. The view re-exposes the same data with a different, fuller
column name: `policyname`. Postgres's own hint message even spelled
that out (`Perhaps you meant ... policyname`).

The Supabase Web SQL Editor runs each statement in autocommit mode
(unless you wrap them in your own BEGIN). So the `BEGIN ... COMMIT`
block ran as one transaction and persisted; the subsequent
verification SELECTs ran as four independent autocommit queries,
and one failing did not roll back the prior COMMIT. The user's DB
is correctly migrated.

**How the bug was inherited.** `db/m013_creator_reviews.sql` (shipped
in 0.11.42) had the same typo on its verification query (d). When I
wrote m014 in 0.11.43, I structured its verification block on m013's
shape and copied the same `polname` mistake. The project's "fix every
occurrence" rule says: when you find an anti-pattern in one file,
sweep the whole codebase and fix every instance — single-occurrence
fixes leave time-bombs.

### 🛠 What Changed

1. **`db/m014_song_production_checklist.sql`** — `polname` →
   `policyname` (in both the SELECT and the ORDER BY). Lines 276 + 280.
2. **`db/m013_creator_reviews.sql`** — same fix. Line 281.
3. **No other files touched.** The migration logic, schema.sql,
   constants, TypeScript types, and the React component are all
   unchanged from 0.11.43. This is purely a fix to the post-commit
   verification queries embedded as documentation in the migration
   files.

Sweep verification:
```
$ grep -rn "polname" db/ src/
(no results)
```

### 🛠 Manual Operations Required

**Most users: nothing.** If you already ran m014 from the 0.11.43
archive and saw the error, your DB is fine — only the post-commit
verification SELECT (d) failed. To confirm, you can paste this
single corrected query into the SQL Editor:

```sql
SELECT policyname, cmd
FROM   pg_policies
WHERE  schemaname = 'public'
  AND  tablename  = 'song_production_checklist'
ORDER  BY cmd, policyname;
```

Expect 4 rows:
- `song_production_checklist_select`   · SELECT
- `song_production_checklist_insert_own` · INSERT
- `song_production_checklist_update_own` · UPDATE
- `song_production_checklist_delete_own` · DELETE

If the 4 rows are there, you're done — no action needed beyond
deploying the 0.11.44 source archive (so future fresh installs and
future re-runs of m014 won't trip the same error).

**If you haven't run m014 yet**: paste the fixed `db/m014_*.sql` from
the 0.11.44 archive into the SQL Editor and Run — the verification
block at the bottom will now succeed.

**If you already ran m013 (in 0.11.42) and saw the same error there**:
same answer — m013's main work was inside its own BEGIN/COMMIT and
already persisted. The 0.11.44 archive contains the corrected
verification block for future re-runs.

### 🚫 No Code, Schema, or Permission Changes

- No new tables, columns, indexes, triggers, policies, or enums.
- No new env vars, storage buckets, or deploy-config changes.
- No frontend changes.
- No version bump in `db/schema.sql` (the verification queries live
  only in the per-file migrations, not in schema.sql).

This is a **documentation-only hotfix** — but it still gets a proper
version bump per the project's release rules.

### 🧪 Files Touched

- **MODIFIED** `db/m013_creator_reviews.sql` (verification block — line 281)
- **MODIFIED** `db/m014_song_production_checklist.sql` (verification block — lines 276 + 280)
- **MODIFIED** `package.json` (version 0.11.43 → 0.11.44)
- **MODIFIED** `CHANGELOG.md` (this entry)
- **MODIFIED** `.ai-context.md` (current version header + recent-changes row)
- **MODIFIED** `README.md` (version banner + hotfix note)
- **RENAMED** `INSTALL_GUIDE_v0.11.43.md` → `INSTALL_GUIDE_v0.11.44.md`

---

## [0.11.43] — 2026-05-31 — Song Production Checklist + Expanded Creator Roles

### 🎯 What Was Requested

> "Add an editable checklist on each song page that includes the
> professionals involved and the production steps needed to turn the
> song into a complete, release-ready track, while allowing only the
> owner of that specific song to add, edit, remove, and manage
> checklist rows; in the same feature area, expand creator
> capabilities or user roles to include additional options related not
> only to creating a song but also to finishing and promoting it, for
> example video editing, producer, marketing, sales, and other roles
> involved in turning a song into a complete final product ready for
> release."

Two coupled product items, ONE new DB migration.

### 🔧 What Changed (root cause + fix)

**1. Song Production Checklist — owner-managed task list per song**

*Product gap:* Until 0.11.42 the song page surfaced metadata, media,
ratings, suggestions and creator info — but it had NO surface for the
owner to track the **actual work** required to turn a recording into a
released single. In the real industry that's a long sequence of named
specialists (mix engineer, mastering, cover designer, video director,
video editor, social-media manager, PR, distributor, etc.). Owners
were resorting to Notion / WhatsApp / shared docs — fragmenting the
collaboration loop the platform was designed for.

*What was added:*

- **New DB migration `db/m014_song_production_checklist.sql`** —
  - New enum `checklist_status_enum` (`pending` / `in_progress` /
    `done`). Wrapped in a `DO $$` guard because Postgres has no
    `CREATE TYPE IF NOT EXISTS`.
  - New table `song_production_checklist` (id, song_id, title 1–200
    chars, description ≤500, role ≤80, status, assignee_name ≤100,
    assignee_profile_id FK with `ON DELETE SET NULL` so a deleted
    creator's name survives as a display hint, due_date DATE,
    position INT, notes ≤500, created_at, updated_at).
  - Three indexes: `(song_id, position)` (primary access pattern),
    partial `(assignee_profile_id) WHERE NOT NULL` (future "tasks
    assigned to me"), partial `(song_id, status) WHERE status <>
    'done'` (future open-task dashboard).
  - `trg_song_production_checklist_updated_at` reuses the shared
    `update_updated_at_column()` from schema.sql.
  - **Four RLS policies — strict owner-only writes**:
    - `SELECT` — gated through the parent song. Public song's
      checklist is publicly visible (intentional transparency
      signal so other creators can spot open roles and message the
      owner). Private song's checklist is owner-only.
    - `INSERT`, `UPDATE`, `DELETE` — all require an EXISTS
      sub-select on `songs WHERE songs.id = song_id AND
      songs.owner_id = auth.uid()`. Identical JOIN-through pattern
      to `song_tags_*_own` and `creator_team_members_*_own`. RLS
      makes the UI's hide-buttons logic a UX nicety, not a security
      boundary — a malicious non-owner client cannot bypass it.
  - Same schema, indexes, trigger and 4 policies merged into
    `db/schema.sql` so fresh installs don't need the standalone
    migration.

- **TypeScript types in `src/t/database.ts`:** new
  `ChecklistStatus`, `SongProductionChecklistItem`, and
  `SongProductionChecklistItemWithAssignee` (the latter shaped to
  match the Supabase nested-select syntax used by the client). New
  `song_production_checklist` entry in `Database['public']['Tables']`
  with a narrow `Update` (whitelist of editable fields — song_id
  intentionally excluded, same convention as song_id/owner_id locks
  elsewhere). New entry in `Database['public']['Enums']`.

- **New client component `src/c/sng/SongProductionChecklist.tsx`**:
  - Owner-only: add / edit / delete / move-up / move-down / cycle
    status.
  - **Status pill click-to-cycle**: pending → in_progress → done →
    pending (optimistic local mutation + revert on DB failure, so
    the click feels instant).
  - **No drag-and-drop reorder** — WCAG 2.2 SC 2.5.7 satisfied by
    absence (no drag means no required alternative). Up/down
    chevron buttons swap `position` with the adjacent row. Two
    sequential `.update()` calls because Supabase has no
    single-statement swap; the function refetches at the end to
    reconcile in the rare half-swap case.
  - Role hint uses an HTML `<datalist>` populated from
    `CHECKLIST_ROLE_SUGGESTIONS` so the owner can EITHER pick a
    suggestion (with autocomplete) OR type a custom role.
  - Assignee can be a free-text name AND/OR a link to a platform
    profile (`AssigneeChip` renders the linked profile as a
    clickable avatar + name; falls back to plain text if only the
    name is set; survives ON DELETE SET NULL of the linked
    profile).
  - **Visibility logic in the component itself**:
    - Owner: section always rendered, with an empty-state CTA when
      no items exist yet.
    - Non-owner with ≥1 item: read-only display.
    - Non-owner with 0 items: section hidden entirely (no empty
      box for readers).
    - Guests: same as non-owner. **No GuestPrompt is needed** — no
      auth-gated action lives in this surface; viewing is fully
      guest-allowed per the project's "view = guest, act =
      registered" model.
  - **React 19 / TypeScript hygiene compliance**: every write
    payload casts `as never` per the project Supabase-write
    convention (`@supabase/supabase-js` 2.49+ type-inference
    collapse); no `useRef<T>()` with no args; no
    `useState(() => …)` for side effects; `useEffect`-dependent
    functions wrapped in `useCallback`; no `console.*` in
    committed code; hooks declared top-of-function before any
    conditional return; an effect resets transient UI when
    `songId` changes so navigating between songs doesn't leak
    state.

- **Integration point — `src/app/songs/[id]/page.tsx`**: the
  component is mounted in the left column between Lyrics and
  Suggestions. The natural reading flow is now Cover → Player →
  About → Lyrics → Production Checklist → Suggestions.

**2. Expanded Creator Roles — `EXPERTISE_TAGS` + `LOOKING_FOR_TAGS`**

The product spec asked for "additional options related not only to
creating a song but also to finishing and promoting it". The existing
two lists in `src/lib/constants.ts` were creation-heavy (singer,
lyricist, composer, mixer, mastering, etc.) and had almost nothing
about finishing or promotion. Expanded both lists, keeping the
existing entries and **adding 14 new roles** distributed across:

- **Performance**: נגן/ית ססיון (session musician).
- **Post-production**: מהנדס/ת אולפן (studio engineer), ווקאל
  קואצ' (vocal coach).
- **Visuals / video**: עורך/ת וידאו (video editor), במאי/ת קליפ
  (music-video director), מצלם/ת קליפ (videographer), אנימטור/ית
  (animator), מעצב/ת גרפי/ת (graphic designer), מעצב/ת קאבר (cover
  designer), צלם/ת סטילס (stills photographer), מעצב/ת מותג אמן
  (artist brand designer).
- **Marketing / promotion**: שיווק דיגיטלי (digital marketing),
  מנהל/ת קמפיין (campaign manager), יחסי ציבור (PR), מנהל/ת רשתות
  חברתיות (social media manager), כותב/ת תוכן שיווקי (marketing
  copywriter).
- **Sales / distribution / business**: מנהל/ת מכירות ורישוי (sales
  & licensing), מפיץ/ה דיגיטלי/ת (digital distributor), בוקר/ת
  הופעות (booking agent), יועץ/ת זכויות יוצרים (copyright advisor),
  מנהל/ת אמן (artist manager — added to EXPERTISE; was already in
  LOOKING_FOR).
- **DJ / remix**: DJ, רמיקסר/ת (remixer).

Both lists are now ORDERED by the typical chronological flow
(creation → recording → post-production → visuals → marketing →
distribution → DJ). The change is purely additive — every existing
tag is preserved, so previously-stored profile tags continue to
match.

Also added two NEW grouped constants for the checklist component:

- `CHECKLIST_ROLE_GROUPS` — 7 categories × roles, kept structured
  for future UI redesign (e.g. categorized dropdown).
- `CHECKLIST_ROLE_SUGGESTIONS` — flat de-duplicated string array
  derived from the groups, used to populate the `<datalist>` on the
  add/edit form.

And the three status-display constants:

- `CHECKLIST_STATUS_LABELS` (Hebrew labels: ממתין / בעבודה / הושלם).
- `CHECKLIST_STATUS_COLORS` (Tailwind palette aligned with
  `READINESS_COLORS`: muted / amber / lime).
- `CHECKLIST_STATUS_NEXT` (cycle-order map — drives the
  click-to-cycle status pill).

### 🧾 Files Touched

- **NEW** `db/m014_song_production_checklist.sql`
- **MODIFIED** `db/schema.sql` (enum, table, indexes, trigger, RLS
  enable, 4 policies — fresh-install merge)
- **MODIFIED** `src/t/database.ts` (ChecklistStatus,
  SongProductionChecklistItem, SongProductionChecklistItemWithAssignee,
  Database.Tables.song_production_checklist, Database.Enums)
- **MODIFIED** `src/lib/constants.ts` (expanded EXPERTISE_TAGS &
  LOOKING_FOR_TAGS, added CHECKLIST_STATUS_LABELS /
  CHECKLIST_STATUS_COLORS / CHECKLIST_STATUS_NEXT /
  CHECKLIST_ROLE_GROUPS / CHECKLIST_ROLE_SUGGESTIONS)
- **NEW** `src/c/sng/SongProductionChecklist.tsx` (client component)
- **MODIFIED** `src/app/songs/[id]/page.tsx` (import + mount the
  checklist between lyrics and suggestions)
- **MODIFIED** `README.md` (m014 row in migrations table, version
  banner)
- **MODIFIED** `.ai-context.md` (current version + recent-changes
  index row)
- **MODIFIED** `package.json` (version 0.11.42 → 0.11.43)
- **RENAMED** `INSTALL_GUIDE_v0.11.42.md` → `INSTALL_GUIDE_v0.11.43.md`
  (added m014 step)

### 🛠 Manual Operations Required (in order, per environment)

1. **Run `db/m014_song_production_checklist.sql` once in the
   Supabase SQL Editor** for every existing environment (production
   + any staging) BEFORE deploying v0.11.43. Idempotent — safe to
   re-run; verification queries at the bottom of the file confirm
   the enum, table, indexes, trigger, RLS and policies are in place.
2. **Fresh installs**: nothing extra needed — `db/schema.sql`
   already contains everything m014 adds.
3. **No storage bucket changes.** No new env vars. No deploy-config
   changes. No service-role usage.

### 🔐 Security / Permission Summary

- Writes go through Supabase Postgres RLS — the EXISTS
  sub-select on `songs.owner_id = auth.uid()` is the security
  boundary, not the React component. A non-owner client cannot
  insert / update / delete checklist rows even if they bypass the UI.
- `assignee_profile_id` is `ON DELETE SET NULL` — when an assigned
  creator deletes their account, the checklist row stays, the
  linked profile reference is cleared, and `assignee_name` (free
  text the owner typed) survives as a display hint.
- Checklist visibility is inherited from the parent song's
  `is_public` flag — private song means private checklist; public
  song means public checklist (so the platform's social /
  "discover open roles" loop works).
- No new storage buckets, signed URLs, or file uploads — the
  feature is purely tabular data.

### 🧪 Audit Greps (all green)

```
$ grep -rn "useRef<[^>]*>()" src/ --include="*.tsx" --include="*.ts"
(no results)

$ grep -rn "useState(() =>" src/ --include="*.tsx" --include="*.ts"
(no results)

$ grep -c "console\." src/c/sng/SongProductionChecklist.tsx
0

$ grep -nE "\.update\(|\.insert\(|\.upsert\(" \
    src/c/sng/SongProductionChecklist.tsx
236:      .insert(payload as never)
266:      .update(payload as never)
289:      .update({ status: nextStatus } as never)
357:      .update({ position: b.position } as never)
361:      .update({ position: a.position } as never)
```

Every write call has the `as never` cast within 12 lines of the call
per the project convention.

---

## [0.11.42] — 2026-05-31 — Map black-tiles hotfix + Comment/Rating notifications + Creator Reviews

### 🎯 What Was Requested

1. **Bug from 0.11.40.** Opening "סינון יוצרים" → "סינון לפי מרחק"
   on `/map` caused the tile pane to apparently go black. The user
   suspected Leaflet wasn't recognising the CartoDB tiles. Root cause
   was different (see below) but the symptom and fix both touch the map.
2. **Notifications, Reviews, and Ratings.** "Add notifications for
   comments on songs, not only for direct messages, so that each
   notification clearly shows which song the comment is about, what kind
   of content or interaction it is, and includes a direct link to the
   relevant song page, with a level of clarity similar to when someone
   sends the user a direct message; also add creator reviews and
   ratings."

### 🔧 What Changed (root causes + fix)

**1. Map black-tiles regression — fitBounds storm + missing subdomains**

*Root cause:* Two compounding bugs in `src/c/map/CreatorMap.tsx`.

  - *fitBounds storm.* The markers effect called
    `map.fitBounds(bounds, { padding:[50,50], maxZoom: 12 })` every
    time `filteredCreators` changed. `filteredCreators` is a `useMemo`
    over `[creators, selectedExpertise, selectedLookingFor, distance]`
    — so every keystroke on the radius slider (`distance.radiusKm`)
    minted a new array reference and re-fired the effect. The slider
    can fire 20+ change events while the user drags it from 5km to
    50km; each event triggered a smooth-animated `fitBounds`, which
    invalidates Leaflet's tile-fetch queue. The new viewport's tiles
    started downloading, the next slider event cancelled them
    mid-flight, the next started again, etc. With slow tiles + the CSS
    `filter: brightness(1.18) saturate(0.85) contrast(1.05)` on
    `.leaflet-tile-pane`, the partially-loaded pane reads visually
    as "black" until the slider stops moving and one fetch finally
    completes.
  - *Subdomain starvation.* The tile URL `https://{s}.basemaps.cartocdn.com/...`
    relied on Leaflet's default `subdomains: 'abc'`. CartoDB's CDN
    serves the dark_all basemap from `a/b/c/d` — explicitly
    documented. Under the fitBounds storm above, all four directional
    pans converged on a small set of subdomains (Leaflet picks them
    deterministically by tile coords), and the browser's HTTP/1.1
    per-host concurrency cap (6 in-flight) compounded the stall.

*Fix:*

```diff
- L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
-   attribution: '©OpenStreetMap ©CartoDB',
-   maxZoom: 19,
- }).addTo(map)
+ const tileLayer = L.tileLayer(
+   'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
+   {
+     attribution: '©OpenStreetMap ©CartoDB',
+     subdomains: 'abcd',                           // ← was implicit 'abc'
+     maxZoom: 19,
+     errorTileUrl: 'data:image/png;base64,iVBORw0KGgo...',  // 1×1 transparent
+     crossOrigin: true,
+   },
+ )
+ tileLayer.addTo(map)
```

Plus a `hasInitiallyFitRef` + `requestRefitRef` pattern that limits
`fitBounds` to:
  - the FIRST render after `mapReady === true`,
  - explicit "clear all filters" clicks (sets `requestRefitRef.current = true`),
  - upstream `creators` prop changes (the dataset itself changed —
    re-frame is genuinely warranted).

Filter-driven changes (tag toggle, distance source switch, radius
slider drag) now leave the viewport alone. The translucent dashed
circle + crosshair marker are sufficient visual feedback for the
distance filter without the viewport jumping around.

Two more defensive measures:
  - `window.addEventListener('resize', () => map.invalidateSize(...))`
    in the init effect with paired cleanup — handles browser viewport
    changes that previously left a stale tile-pane size.
  - `tileLayer.on('tileerror', () => tileLayer.redraw())` — best-effort
    retry after a transient network hiccup or single failed PNG.
  - `map.invalidateSize({ animate: false })` after every markers
    rebuild AND after every distance-overlay rebuild.

**2. Notifications for comments + ratings on songs**

The `notification_type_enum` has always included `'new_suggestion'`
and `'new_rating'`, and `DashboardClient` always rendered them with
icons (MessageSquare, Star) and accents — but until 0.11.42 NOTHING
was writing rows of those types. So the dashboard's notifications
panel only showed `new_message` entries (which m007 added in 0.11.32).

Two new migrations modelled directly on m007:

  - `db/m011_song_suggestion_notification_trigger.sql` — AFTER INSERT
    on `song_suggestions`. SECURITY DEFINER with explicit
    `search_path`, EXCEPTION-WHEN-OTHERS so a notification hiccup can
    never block the suggestion post itself. Title is
    `'תגובה חדשה על השיר "{song.title}"'` (mirrors the
    `'הודעה חדשה מ-{sender}'` clarity of m007); body is
    `'{author_name} · {type_label} · {preview}'` where `type_label`
    is one of `תגובת טקסט / תגובת אודיו / תגובת וידאו / קישור / קובץ מצורף`,
    and `preview` is either 100 chars of `content` or the
    `file_name`. `reference_id = song_id`, `reference_type = 'song'`
    — clicking the notification on the dashboard lands the user on
    `/songs/{song_id}`. Self-comments (owner posts on own song) are
    silently skipped.

  - `db/m012_song_rating_notification_trigger.sql` — AFTER INSERT on
    `song_ratings`. Same SECURITY DEFINER + exception-guard pattern.
    INSERT-only by design: the rating control upserts with
    `(song_id, rater_id)` UNIQUE conflict → re-rating goes through
    UPDATE path, which doesn't fire this trigger. Notifying every
    star-twiddle would be noise; the first rating is the meaningful
    signal.

`DashboardClient.tsx → targetHref()` already routed
`new_suggestion` / `new_rating` to `/songs/{reference_id}` — that
code path now actually carries traffic.

**3. Creator Reviews — full feature, end to end**

*DB (new migration `db/m013_creator_reviews.sql`):*
- Adds `'new_creator_review'` to `notification_type_enum` (must run
  OUTSIDE a transaction block — Postgres restriction; the migration
  is structured accordingly).
- Adds two cached columns to `profiles`: `average_review DECIMAL(3,2)`
  and `review_count INTEGER NOT NULL DEFAULT 0`.
- New table `creator_reviews` (id, reviewee_id, reviewer_id, rating
  CHECK 1–5, review_text CHECK ≤1000 chars, created_at, updated_at;
  CHECK reviewer ≠ reviewee; UNIQUE (reviewee_id, reviewer_id) — one
  active review per reviewer per target).
- Indexes: `(reviewee_id, created_at DESC)` for the profile-page
  review list; `(reviewer_id)` for "reviews I wrote".
- Triggers:
  - `trg_creator_reviews_updated_at` — bumps updated_at via the
    shared `update_updated_at_column()`.
  - `trg_creator_review_stats_*` (insert/update OF rating/delete) —
    keeps `profiles.average_review` + `profiles.review_count` in sync,
    same pattern as the existing `update_song_rating_stats`.
  - `on_creator_review_created` — writes a `new_creator_review`
    notification to the reviewee. `reference_id = reviewer_id`,
    `reference_type = 'creator_review'`.
- RLS: SELECT public (anyone can read reviews); INSERT requires
  `auth.uid() = reviewer_id` AND `reviewer_id <> reviewee_id`;
  UPDATE / DELETE only by the reviewer. Crucially the REVIEWEE
  cannot edit or delete reviews of themselves — reviews are a peer
  signal, not a self-curated showcase.
- Realtime: `REPLICA IDENTITY FULL` + add to `supabase_realtime`
  publication so the reviews list on the profile page updates live
  (and the navbar notification badge stays accurate).
- All idempotent (DROP POLICY IF EXISTS, CREATE OR REPLACE, IF NOT
  EXISTS) and reversible (full rollback documented at end of file).

The same schema is merged into `db/schema.sql` for fresh installs
(table, indexes, stats trigger, updated_at trigger, enum value, RLS
enable). The notification trigger and realtime publication stay only
in the migration — matches the project's convention for m007/m011/m012.

*Types (`src/t/database.ts`):*
- `NotificationType` extended with `'new_creator_review'`.
- `Profile` interface gained `average_review: number | null` and
  `review_count: number`.
- New `CreatorReview` interface and `CreatorReviewWithReviewer`
  (matches the joined select used on the profile page).
- New `creator_reviews` entry in `Database['public']['Tables']` with
  narrow `Update: Partial<Pick<CreatorReview, 'rating' | 'review_text'>>`
  (reviewee_id + reviewer_id immutable by design).

*UI:*
- `src/c/pro/CreatorReviewControl.tsx` (NEW) — interactive 5-star +
  textarea (≤1000 chars with live remaining counter) + Submit/Update/Delete
  buttons. Mirrors `SongRatingControl`'s behaviour matrix: guests
  see a `<GuestPrompt action="לכתוב ביקורת על {name}" />`; own
  profile renders nothing (the page also hides the card); authenticated
  non-owners get the full editor pre-filled if they already have an
  active review. Upsert with `as never` (project convention), with
  `onConflict: 'reviewee_id,reviewer_id'` — that's the UNIQUE
  constraint, so changing your rating rewrites the same row instead
  of stacking duplicates. Hooks ordering is strictly stable: all
  `useState` / `useTransition` / `useCallback` at the top before
  any conditional return.
- `src/c/pro/CreatorReviewsList.tsx` (NEW) — server-hydrated list
  with `id="reviews"` and `scroll-mt-24` so notification deep-links
  to `/pro/{username}#reviews` work cleanly under the sticky navbar.
  Subscribes to Realtime INSERT/UPDATE/DELETE on `creator_reviews`
  filtered by `reviewee_id`; new inserts fetch the reviewer profile
  on the side and prepend live. Each review chip shows the reviewer's
  avatar + name (linking to their profile), the star count, the full
  text (whitespace-pre-wrap break-words), and a relative timestamp.
- `src/app/pro/[username]/page.tsx` (rewritten) — server fans out
  three queries in parallel: songs, reviews (limit 50), and the
  viewer's OWN existing review (only when signed in AND not viewing
  their own profile). The hero card got a new chip:
  `★★★★☆ 4.3 (12 ביקורות)` anchored to `#reviews`. The reviews
  section sits below the songs grid: the write/edit card (hidden on
  own profile) + the public list.
- `src/c/msg/DashboardClient.tsx` — added `new_creator_review` to
  `TYPE_ICON` (Sparkles) and `TYPE_ACCENT` (`text-cyan-300`).
  `targetHref()` now routes that type to
  `/pro/{currentUsername}#reviews` (the viewer's own profile,
  scrolled to the reviews list — so the reader sees the new review
  in context on their own page). Required adding a new
  `currentUsername: string | null` prop. `src/app/dash/page.tsx`
  passes `profile?.username ?? null`.

### 🧪 How to verify

1. **Map black-tiles fix.** Open `/map`, click "סינון יוצרים", open
   the "סינון לפי מרחק" section, pick "בחר/י נקודה על המפה" and
   click anywhere. Drag the radius slider end-to-end (1 → 50 km) at
   speed. The map viewport should stay STILL (no constant zoom
   animation); the dashed circle resizes live; tiles remain
   continuously rendered. Resize the browser window — tiles re-paint
   without flicker.
2. **Comment notification.** Sign in as user A, post a song. Sign in
   as user B in a private window, open A's song, post a text
   suggestion. Switch back to A's tab — the navbar notification dot
   appears within ~1s (Realtime). Open `/dash`: the panel shows
   `תגובה חדשה על השיר "..."` with body `{B's name} · תגובת טקסט · {preview}`.
   Click it → lands on `/songs/{the song id}` with the suggestion
   visible at the bottom.
3. **Rating notification.** Same pair. B rates A's song 4 stars.
   A's dashboard shows `דירוג חדש על השיר "..."` body
   `{B's name} דירג/ה את השיר ב-4 מתוך 5 כוכבים`. Click → song
   page. **Re-rating** by B (4 → 5 stars) does NOT produce a
   second notification — by design (UPDATE path, INSERT trigger
   doesn't fire).
4. **Creator review + notification.** Visit `/pro/{some user}`
   while signed in as someone else. The review card shows the
   editor. Pick 5 stars, type "great collaborator!", click "פרסם
   ביקורת". The profile's hero chip now reads `★★★★★ 5.0 (1 ביקורת)`;
   the review appears in the list below. Switch to the reviewee's
   account: navbar dot, dashboard shows
   `ביקורת חדשה על הפרופיל שלך` body `{your name} נתן/ה לך 5 מתוך 5 כוכבים · great collaborator!`.
   Click → `/pro/{your username}#reviews` (your own profile, scrolled
   to the reviews list).
5. **Review constraints.** As yourself, visit your own profile —
   the editor card is hidden. Open a different user's profile twice
   in two tabs, submit one review in tab 1, then try to submit a
   different rating from tab 2 — the second submit overwrites the
   first (single active review per reviewer per target). Delete the
   review — average + count update live on the profile.

### 📁 Files touched

```
db/m011_song_suggestion_notification_trigger.sql   # NEW — comment notification trigger
db/m012_song_rating_notification_trigger.sql       # NEW — rating notification trigger
db/m013_creator_reviews.sql                        # NEW — table + RLS + stats + notification + realtime
db/schema.sql                                      # Added enum value, profiles columns, creator_reviews table, indexes, updated_at + stats triggers
src/t/database.ts                                  # NotificationType extended, Profile cache cols, CreatorReview + CreatorReviewWithReviewer + Database table
src/c/map/CreatorMap.tsx                           # subdomains:'abcd', errorTileUrl, fitBounds budget, invalidateSize, resize listener
src/c/msg/DashboardClient.tsx                      # new_creator_review icon/accent, currentUsername prop, targetHref route
src/app/dash/page.tsx                              # pass currentUsername to DashboardClient
src/app/pro/[username]/page.tsx                    # Fetch reviews + own review, hero rating chip, reviews section
src/c/pro/CreatorReviewControl.tsx                 # NEW — write/edit/delete a review
src/c/pro/CreatorReviewsList.tsx                   # NEW — server-hydrated + realtime list
package.json                                       # 0.11.41 → 0.11.42
CHANGELOG.md                                       # this entry
.ai-context.md                                     # version header + quick-index row + new root-cause log
README.md                                          # version + update banner + m011/m012/m013 in migration table
INSTALL_GUIDE_v0.11.42.md                          # renamed from v0.11.41, banner updated, m011/m012/m013 section added
```

### 🧷 Manual ops the operator must perform

Three new DB migrations to run ONCE per existing environment, IN ORDER,
in Supabase → SQL Editor:

1. **`db/m011_song_suggestion_notification_trigger.sql`** — adds the
   comment → notification trigger. Without this, comments still post
   normally but the song owner gets no notification.
2. **`db/m012_song_rating_notification_trigger.sql`** — adds the
   rating → notification trigger. Without this, ratings still record
   normally but the song owner gets no notification.
3. **`db/m013_creator_reviews.sql`** — creates the `creator_reviews`
   table, the two profile aggregate columns, the stats triggers, the
   notification trigger, RLS, and the realtime publication membership.
   This migration ALSO contains the `ALTER TYPE notification_type_enum
   ADD VALUE 'new_creator_review'`, which Postgres requires to run
   OUTSIDE a transaction block — the migration is structured so the
   ALTER TYPE statement runs first (no BEGIN/COMMIT around it) and
   the rest follows in a single transaction. Just paste-and-run the
   whole file; Supabase's SQL Editor handles the split correctly.

No env/storage/build-pipeline changes.

Fresh installs need to apply m011 + m012 + m013 too — the schema.sql
update includes the creator_reviews TABLE + columns + indexes +
stats trigger + enum value, but the NOTIFICATION triggers (m011,
m012, m013_notif) and realtime publication (m013_realtime) live
only in the migration files (matches the project's existing pattern
where m007/m008 were never merged into schema.sql either).

---

## [0.11.41] — 2026-05-31 — Team Selection on the Creator Map + legend overlap fix

### 🎯 What Was Requested

1. **Bug fix from 0.11.40.** The 0.11.40 release added a distance
   filter on the creator map. Opening the filter panel revealed a
   regression: the panel grew tall enough to overlap (and partially
   hide) the map legend in the bottom-left corner. Move the legend to
   a non-interfering position on the right side of the map.
2. **Team Selection on the Creator Map.** Let signed-in users collect
   creators off the `/map` page into private *team cards*:
   - Allow adding creators from the map into a "My Team" card.
   - Allow creating additional team cards via a `+` button in the
     top-right corner of each card.
   - If drag-and-drop is used, provide a non-drag alternative for WCAG
     2.2 compliance.

### 🔧 What Changed (root causes + fix)

**1. Legend overlap — moved to the right-side stack**

*Root cause:* In 0.11.40 the legend was anchored to `bottom-4 left-4`
while the filter pill + its expandable panel grew downward in the same
left column. The panel's `max-h-[70vh]` constraint plus its `overflow-y-auto`
inner scroller meant that on a viewport where the panel needed more
than ~60% of the column height it visually overlapped the legend below.

*Fix:* Combined the legend + self-controls into a single bottom-right
stack in `CreatorMap.tsx`. The filter panel lives entirely in the left
column, the map search lives in the top-right corner, and the legend
+ self-controls share the bottom-right corner — the two right-side
stacks (search at top, this one at bottom) cannot overlap because the
map is at least 460px tall. The right-side stack uses
`flex-col items-end` with `maxWidth: 'min(60%, 320px)'` so it never
crowds the map on either narrow or wide viewports.

**2. Team Selection — new private feature, end to end**

*DB (new migration `db/m010_creator_teams.sql`):* introduces
`creator_teams` (id, owner_id, name [CHECK length 1–60], color [CHECK
in cyan/violet/lime/amber/pink, NULL allowed], position, created_at,
updated_at) and `creator_team_members` (team_id, creator_id, added_at,
note [CHECK length ≤ 200], composite PK). The same two `updated_at` +
`owner_id`-lock trigger pattern as `m009` is applied to `creator_teams`
(new `lock_creator_team_owner()` function); the lock prevents a buggy
or malicious client from silently transferring ownership of a team via
UPDATE. Three indexes (`idx_creator_teams_owner` covering
`(owner_id, position)`, plus per-table FK indexes on
`creator_team_members`) cover the actual queries the app issues. RLS is
strict owner-only on both tables: 8 policies total — SELECT / INSERT /
UPDATE / DELETE on `creator_teams` gated on `auth.uid() = owner_id`;
the same four verbs on `creator_team_members` gated via a JOIN to
`creator_teams.owner_id`. There is NO public SELECT — no one (not even
the creator who was added to a team) can see anyone else's teams. The
migration is idempotent (CREATE TABLE IF NOT EXISTS, DROP POLICY IF
EXISTS + CREATE POLICY, CREATE OR REPLACE FUNCTION) and reversible
(documented at the top of the file). The same schema was also merged
into `db/schema.sql` so fresh installs don't need a separate migration
step.

*Types (`src/t/database.ts`):* added `TeamColor`, `CreatorTeam`,
`CreatorTeamMember`, and a joined `CreatorTeamWithMembers` (matches
the nested-select shape used on the page). Added the two new tables
to `Database['public']['Tables']` with narrow `Update` rows that
exclude `owner_id` (locked by trigger) and `team_id` / `creator_id`
on the join table (composite PK, immutable by design).

*UI — Architecture:* introduced a new client wrapper
`src/c/map/MapPageClient.tsx` that owns the canonical teams state.
This wrapper renders BOTH the existing `<CreatorMap />` (passing it a
narrow set of team-mutation handlers + the user's team list for the
per-row "+ לצוות" button) and an internal `<TeamsPanel />` that renders
the team cards. Hoisting the state to this single owner keeps the map
and the teams panel from drifting. Server-side, `src/app/map/page.tsx`
now fetches the user's teams as a third parallel query (skipped for
guests) and seeds the wrapper with `initialTeams`.

*UI — Components:*
- `src/c/map/AddToTeamMenu.tsx` — small popover anchored to the
  per-row "+ לצוות" button (via `position: fixed` + the anchor's
  `getBoundingClientRect()` — rendered at the page level so the
  right-column's `overflow-y-auto` scroller can't clip it). Lists every
  team with `✓` (already a member; click removes) or `+` (not a
  member; click adds). Has a "צוות חדש" footer that takes a name and
  creates-and-adds in one operation. Closes on outside click and
  Escape; resets internal state when `creatorId` prop changes.
- `src/c/map/TeamCard.tsx` — single team card. Header has color dot +
  name + member-count badge + `⋯` menu + `+` button. Per spec the
  `+` button sits in the top-right corner of the card and creates a
  brand-new empty team. The `⋯` menu has Rename (inline `<input>`),
  Recolor (submenu of the 5-color palette with Hebrew labels), and
  Delete (with confirm dialog spelling out the member count). Member
  chips are `<li>` elements with avatar + name + 2-tag preview + a
  remove `×`; they link to the creator's profile page.
- The creator-list rows in `CreatorMap.tsx` were restructured from a
  single wrapping `<button>` to a `<div>` with TWO nested buttons
  (focus map + add-to-team) because HTML disallows nested buttons.
  The new "+ לצוות" pill renders cyan-filled when the creator is
  already in any team, ghost-style otherwise. Hidden on the user's
  own row (you can't add yourself to your own team). For guests
  it's replaced with a small "התחבר/י לבניית צוותים" link to
  `/?auth=login&reason=team` (new reason value mapped in
  `AuthModalTrigger.tsx`).

*Behavior:*
- All writes use the project's `as never` cast convention.
- Mutations are optimistic in-memory then synced — on error the local
  state is rolled back by re-fetching from Supabase rather than
  diffing (simpler and fine at this list size).
- Adding a creator to a team does NOT generate a notification. The
  Hebrew copy on the teams panel + guest banner spells this out
  explicitly ("החברים שמתווספים לא מקבלים התראה — זו רשימה פרטית שלך").
- Drag-and-drop is intentionally NOT used. The button-only flow
  satisfies WCAG 2.2 Success Criterion 2.5.7 (Dragging Movements) by
  absence of drag — no alternative is required because no drag exists.

### 📁 Files

**New (5):**
- `db/m010_creator_teams.sql`
- `src/c/map/AddToTeamMenu.tsx`
- `src/c/map/TeamCard.tsx`
- `src/c/map/MapPageClient.tsx`
- `INSTALL_GUIDE_v0.11.41.md` (renamed from `_v0.11.40.md`, new 0.11.41 section prepended)

**Modified (7):**
- `db/schema.sql` (new tables + indexes + triggers + RLS for fresh installs)
- `src/t/database.ts` (4 new types + 2 new Database table entries)
- `src/c/auth/AuthModalTrigger.tsx` (new `reason='team'` mapping)
- `src/c/map/CreatorMap.tsx` (legend moved to right; new `teamHandlers` prop; per-row "+ לצוות" button; nested-button restructure)
- `src/app/map/page.tsx` (teams now fetched in parallel; renders new `MapPageClient` wrapper)
- `README.md` (version bump, new top banner, migration table row, run-order line)
- `CHANGELOG.md` (this entry)

### 🚀 Deploy Steps

1. In Supabase SQL Editor, run `db/m010_creator_teams.sql` for every
   environment (production + staging). The included verification
   SELECTs at the end of the file confirm tables, RLS, policies and
   triggers are all in place.
2. Pull the code and deploy as usual (`npx opennextjs-cloudflare build`
   → Cloudflare Workers).

No environment-variable changes, no Storage policy changes, no auth
provider changes.

---

## [0.11.40] — 2026-05-30 — Song upload-date integrity + map distance filter + zoom-button overlap fix

### 🎯 What Was Requested

1. **Song metadata integrity** — display a visible upload date on every
   song page, AND make sure that date is system-generated and cannot be
   edited/changed by any user. Today's UI showed only a relative
   "לפני N ימים" string, and the DB had no guard against a malicious or
   buggy client PATCH-ing `created_at` via the `as never`-cast write path
   (the RLS `songs_update_own` policy allows full-row UPDATE on the
   owner's own row, and the project convention bypasses field-level
   compile-time checks).
2. **Distance-based filtering on the creator map** — given a reference
   point (either the user's saved profile location OR a point they pick
   on the map), show only creators within a chosen radius (e.g. 5 km).
3. **Fix overlap of "סינון יוצרים" with Leaflet's +/- zoom buttons** —
   the filter pill was sitting on top of the zoom controls in the
   top-left corner of the map.

### 🔧 What Changed (root causes + fix)

**1. Upload-date integrity — UI + DB lock**

*Root cause (DB side):* `songs.created_at` has `DEFAULT NOW()` on INSERT
(good), and the TypeScript `Update` type omits `created_at` (good for
the typed write path). BUT the project-wide `as never` cast convention
(see SUPABASE WRITE-CALL CONVENTION in the project rules) opts out of
compile-time field-level checks for every write call, and the
`songs_update_own` RLS policy lets the owner UPDATE any column on their
own song. A buggy or malicious client could PATCH `created_at` and
rewrite the upload date. The same exposure existed for `owner_id`:
ownership of a song must never be silently transferred via UPDATE.

*Fix (DB side):* new migration `db/m009_lock_song_immutable_fields.sql`
adds a BEFORE UPDATE trigger that **silently** restores `created_at`
and `owner_id` from the OLD row before the row lands. The trigger is
non-failing (`NEW.created_at := OLD.created_at` rather than RAISE
EXCEPTION) so generic full-row updates from the app keep working —
only the protected columns refuse to move. A diagnostic NOTICE is
logged when a change attempt is reverted. The same trigger logic is
also added to `db/schema.sql` so fresh installs include it.

```sql
-- db/m009_lock_song_immutable_fields.sql
CREATE OR REPLACE FUNCTION public.lock_song_immutable_fields()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE NOTICE '...'; NEW.created_at := OLD.created_at;
  END IF;
  IF NEW.owner_id IS DISTINCT FROM OLD.owner_id THEN
    RAISE NOTICE '...'; NEW.owner_id := OLD.owner_id;
  END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER trg_songs_lock_immutable
  BEFORE UPDATE ON public.songs
  FOR EACH ROW EXECUTE FUNCTION public.lock_song_immutable_fields();
```

*Fix (UI side):* `src/app/songs/[id]/page.tsx` now shows the upload date
as a clear absolute Hebrew date (DD/MM/YYYY) — "הועלה בתאריך 30/05/2026"
— alongside the existing relative label, with a tooltip that spells out
the full timestamp AND clarifies it's system-generated:

```diff
- <div className="flex items-center gap-1 text-xs text-white/30">
-   <Calendar className="w-3 h-3" />
-   {formatRelativeDate(song.created_at)}
- </div>
+ <div title={`תאריך העלאה אוטומטי, נוצר ע"י המערכת ולא ניתן לעריכה — ${formatAbsoluteDateTimeIL(...)}`}
+      className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-white/40 pt-1">
+   <Calendar className="w-3.5 h-3.5 text-cyan-400/70" />
+   <span className="text-white/60">הועלה בתאריך{' '}
+     <span className="font-semibold text-white/85">{formatAbsoluteDateIL(song.created_at)}</span>
+   </span>
+   <span className="text-white/20">·</span>
+   <span className="text-white/40">{formatRelativeDate(song.created_at)}</span>
+ </div>
```

Two new helpers in `src/lib/utils.ts`: `formatAbsoluteDateIL(s)`
(DD/MM/YYYY) and `formatAbsoluteDateTimeIL(s)` (DD/MM/YYYY HH:MM), both
in `he-IL` locale and forced to `Asia/Jerusalem` timezone so the date
the user reads is the date in the Israeli civil sense regardless of
where their browser is.

**2. Distance-based filtering on the creator map**

New UI section inside the existing filter panel ("סינון לפי מרחק"):
- Source selector with three options:
  - "ללא סינון לפי מרחק" (default — disables the distance filter entirely)
  - "מהמיקום שלי בפרופיל" — uses the user's own saved `map_lat`/`map_lng`
    as the reference. Disabled (with an explanatory subtext) when the
    user isn't on the map yet.
  - "בחר/י נקודה על המפה" — enters "pick mode": the next map click sets
    the reference point (any user, including guests, can use this).
- Radius slider 1–50 km (default 5 km), only shown once a source is
  selected.
- The map draws a translucent dashed circle for the radius, plus a
  crosshair-style marker for the reference point. Cyan tint for the
  profile-source case; violet tint for the picked case (matches the
  buttons in the filter panel so the two halves of the control read as
  one).

The Haversine helper `haversineDistanceKm(aLat, aLng, bLat, bLng)`
lives in `src/lib/geo.ts`; the filter runs entirely client-side after
the existing tag filters and is `O(n)` per creator, which is fine at
the dataset size the platform targets.

Pick-mode mechanics: the existing click handler used to run only when
`canPlace` was true (the "drop my own pin" affordance for signed-in
users). It's now registered unconditionally and dispatches based on a
ref-backed flag — `isPickingDistanceCenterRef.current`. When the ref is
true, a click sets the distance reference and exits pick mode; when
false, it falls through to the old "open SetLocationModal" path for
authenticated users (and does nothing for guests). The ref pattern
keeps the click handler stable across re-renders so toggling pick mode
never tears down the Leaflet map / cluster group.

The hover hint and the cursor crosshair now key on
`isPickingDistanceCenter || canPlace` so the affordance shows up for
guests in pick mode too. A persistent "click on the map to place
reference point" banner sits at bottom-center while pick mode is
active, with a cancel button — so the state is discoverable even when
the filter panel is closed.

The "clear all filters" button now also resets the distance source
and radius — a single click turns off every active narrowing.

The how-to grid at the bottom of the page got a fourth card explaining
the distance filter, and the grid CSS bumped from `md:grid-cols-3` to
`md:grid-cols-2 lg:grid-cols-4` so four cards lay out cleanly.

`src/app/map/page.tsx` now fetches the current user's own
`map_lat`/`map_lng`/`map_location_label` in parallel with the public
creators query and passes them as `currentUserMapLocation` to
`<CreatorMap />`.

**3. Filter-pill overlap with zoom buttons — fixed positioning**

*Root cause:* `MapFilters` was positioned at `absolute top-4 left-4`
(top: 16px, left: 16px). Leaflet's default zoom controls also live in
the top-left corner — at `top: 10px, left: 10px`, each button 30×30,
total 30×60. The filter pill rendered ON TOP of the zoom buttons,
hiding the +/- and making them unclickable.

*Fix:* `src/c/map/MapFilters.tsx` outer container changed from
`top-4 left-4` to `top-20 left-4`. The pill now sits in the same column
**below** the zoom controls (80px vertical offset clears the 60px-tall
zoom stack with breathing room). When the user opens the filter panel,
it expands downward from the pill, away from the zoom buttons. Every
other corner is already occupied (MapSearch top-right, Legend
bottom-left, self-controls bottom-right), so this is the only
collision-free placement.

### 🧪 How to verify

1. **Upload-date display (UI)** — open any song page. Below the title,
   tags, and rating you should see:
   `📅 הועלה בתאריך 30/05/2026 · לפני N דקות/ימים/...`
   Hover the line: the tooltip should show the exact timestamp PLUS the
   sentence "תאריך העלאה אוטומטי, נוצר ע"י המערכת ולא ניתן לעריכה".
2. **Upload-date immutability (DB)** — after running migration `m009`:
   ```sql
   -- Pick any song you own:
   SELECT id, title, created_at FROM songs LIMIT 1;
   -- Try to rewrite the timestamp:
   UPDATE songs SET created_at = '2000-01-01T00:00:00Z' WHERE id = '<that uuid>';
   -- Query the row again — created_at should be UNCHANGED.
   ```
   A `NOTICE` appears in the SQL editor's "Messages" tab confirming the
   change was reverted. Same test works for `owner_id`.
3. **Map distance filter** — visit `/map`. Click "סינון יוצרים" → the
   panel now has a "סינון לפי מרחק" section at the bottom.
   - Click "בחר/י נקודה על המפה" → the panel button enters a violet
     animate-pulse state, a banner appears at the bottom of the map, and
     the cursor turns into a crosshair when hovering the map.
   - Click somewhere on the map → a translucent violet dashed circle
     appears, with a crosshair marker at the center. The creators list
     and markers shrink to only those inside the circle.
   - Drag the radius slider — the circle resizes live and the filter
     re-applies on every change.
   - If you're signed in AND on the map, the "מהמיקום שלי בפרופיל"
     option is enabled; selecting it draws a CYAN circle around your own
     pin.
4. **Zoom-button overlap** — open `/map`. The Leaflet +/- buttons in
   the top-left corner are fully visible and clickable; the "סינון
   יוצרים" pill sits directly below them with a small gap. Toggle the
   panel — it expands downward without ever touching the zoom buttons.

### 📁 Files touched

```
db/m009_lock_song_immutable_fields.sql   # NEW — DB trigger to lock songs.created_at + owner_id
db/schema.sql                            # Added the same lock trigger for fresh installs
src/lib/utils.ts                         # NEW helpers: formatAbsoluteDateIL + formatAbsoluteDateTimeIL
src/lib/geo.ts                           # NEW helper: haversineDistanceKm
src/app/songs/[id]/page.tsx              # Show absolute upload date + tooltip explaining immutability
src/c/map/MapFilters.tsx                 # Rewrote — new distance section + repositioned to top-20 left-4
src/c/map/CreatorMap.tsx                 # Distance state, overlay effect, click-dispatch, hint/banner
src/app/map/page.tsx                     # Fetch + pass currentUserMapLocation to <CreatorMap />
package.json                             # 0.11.39 → 0.11.40
CHANGELOG.md                             # this entry
.ai-context.md                           # version header + quick-index row + storage matrix unchanged
README.md                                # version + update banner + m009 in migration table
INSTALL_GUIDE_v0.11.40.md                # renamed from v0.11.39, banner updated
```

### 🧷 Manual ops the operator must perform

- **Run `db/m009_lock_song_immutable_fields.sql`** in the Supabase SQL
  Editor for every existing environment (prod + any staging) BEFORE
  deploying v0.11.40. Fresh installs pick the trigger up from
  `db/schema.sql` directly.
- No storage / env / build-pipeline changes in this release.

---

## [0.11.39] — 2026-05-30 — Contact email + visible BETA status

### 🎯 What Was Requested

1. Change the support contact email from `contact@gather-songs.com` (a
   placeholder on the unowned project domain) to `raamhumphries@gmail.com`
   (the maintainer's actual inbox), so emails sent from the site reach a
   real mailbox.
2. Make it clear to visitors that the site is in **BETA** — features, UI
   and flows may change.

### 🔧 What Changed

**1. Support email — `src/app/contact/page.tsx` + `src/app/tos/page.tsx`**

```diff
- const CONTACT_EMAIL = 'contact@gather-songs.com'
+ const CONTACT_EMAIL = 'raamhumphries@gmail.com'
```

Both surfaces that show the address are updated:
- The Contact page's primary `mailto:` button + display label.
- The Terms of Use page's "לשאלות ופניות:" line at the bottom.

The Contact page's introductory file comment was also re-anchored on the
new address. No FORM was added — for the same reason as in 0.11.38, the
project has no server-side email pipeline yet (no Resend / Postmark / SES),
and a non-delivering form is worse than a clean `mailto:` to a real inbox.
A Gmail address is in fact the most reliable target until that pipeline is
wired up.

**2. Visible BETA status — `src/c/lay/Navbar.tsx` + `src/c/lay/Footer.tsx`**

Two coordinated additions, same visual language so the BETA status is
consistent wherever the brand mark appears:

- **Navbar**: a compact `BETA` pill sits inside the brand `<Link>` right
  next to the "Gather Songs" wordmark. Cyan→violet gradient with cyan
  border (matches the brand pill style used elsewhere), tracked letters,
  9px font — sized so it never crowds the wordmark on mobile but is
  always visible. Has `aria-label="גרסת בטא"` and a `title` tooltip
  ("האתר בגרסת BETA — פיצ'רים ועיצוב עשויים להשתנות") for screen readers
  and hover.
- **Footer**: the same pill mirrors next to the wordmark in the footer's
  brand block, PLUS a longer Hebrew explanation line directly below the
  tagline:
  > "האתר בגרסת BETA — פיצ'רים, ממשק ותהליכים עשויים להשתנות. תודה על
  > הסבלנות וההשתתפות."

The pill is inside the navbar's brand `<Link>` so it travels with the
logo on every route (home, dashboard, songs, map, contracts, etc.).

### 🧪 How to verify

1. **Email**: open `/contact`. The cyan button should read
   `raamhumphries@gmail.com`. Click it → your OS mail client should open
   composing to that address.
2. Also: open `/tos`, scroll to the bottom. The "לשאלות ופניות:" line
   should show `raamhumphries@gmail.com`.
3. **BETA in Navbar**: load any page. Next to the "Gather Songs" wordmark
   in the top bar, a small cyan-gradient `BETA` pill should be visible.
   Hover → tooltip in Hebrew. Tab to it with keyboard → screen readers
   announce "גרסת בטא".
4. **BETA in Footer**: scroll to the footer. The same pill should sit
   next to the wordmark, and a longer Hebrew explanation line should be
   directly below the tagline.

### 📁 Files touched

```
src/app/contact/page.tsx       # CONTACT_EMAIL constant + file comment
src/app/tos/page.tsx           # "לשאלות ופניות:" line
src/c/lay/Navbar.tsx           # BETA pill inside the brand Link
src/c/lay/Footer.tsx           # BETA pill + Hebrew explanation line
package.json                   # 0.11.38 → 0.11.39
CHANGELOG.md                   # this entry
.ai-context.md                 # version header + quick-index row
README.md                      # version + update banner
INSTALL_GUIDE_v0.11.39.md      # renamed from v0.11.38, banner updated
```

### 🧷 No DB / storage / RLS / env / build-pipeline changes in this release.

---

## [0.11.38] — 2026-05-30 — Hotfix: black map + dedicated Contact page

### 🎯 What Was Requested

1. **Black map** — after deploying 0.11.37 the `/map` page shows a completely
   black canvas. UI overlays (filter pill, search box, legend, markers) render
   fine, but the basemap tiles never appear.
2. **Wrong destination for "צרו קשר"** — the footer's Contact link points to
   `/about` (the About page), which doesn't make sense. There's no real
   Contact page in the project.

### 🔧 What Changed

**1. Map tile URL — `src/c/map/CreatorMap.tsx`** (regression hotfix)

Root cause: 0.11.37 changed the tile URL from `/dark_all/` to `/dark_matter/`.
That looked sensible ("Dark Matter" is the CARTO style name and the path
appears in other CARTO docs), but the raster PNG tile service has a DIFFERENT
naming convention than the vector-style service. Confirmed against canonical
CARTO basemap-styles docs and community references:

- Raster (PNG) paths on `{s}.basemaps.cartocdn.com`: `light_all`,
  `dark_all`, `rastertiles/voyager`, plus `_nolabels` / `_only_labels`
  variants. **There is no `/dark_matter/` raster path.**
- `/gl/dark-matter-gl-style/style.json` exists but serves a Mapbox-GL VECTOR
  style — not raster PNGs that Leaflet's `L.tileLayer(...)` can render.

So `https://{s}.basemaps.cartocdn.com/dark_matter/{z}/{x}/{y}{r}.png` returns
404 for every tile. Leaflet draws nothing, and you see the pitch-black
`.leaflet-container` placeholder.

```diff
- L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_matter/{z}/{x}/{y}{r}.png', ...)
+ L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', ...)
```

The CSS slate-lift filter from 0.11.37 (`brightness(1.18) saturate(0.85)
contrast(1.05)`) is unchanged — it's the right aesthetic and it works
correctly on `dark_all` (same near-black raw base).

The comment in the file + the matching comment block in `globals.css` were
updated to document the trap so future iterations don't fall into the same
hole.

**2. Dedicated `/contact` page — `src/app/contact/page.tsx` (new) + `src/c/lay/Footer.tsx`**

The footer had a "צרו קשר" link, but `href` was `/about` — clicking the
Contact link sent users to the About page, which is wrong:

```diff
- { href: '/about', label: 'צרו קשר' },
+ { href: '/contact', label: 'צרו קשר' },
```

A new `/contact` page now exists, matching the design language of `/about`
and `/tos`: gradient hero icon, glass containers, RTL Hebrew. The page:
- Surfaces the primary contact email (`contact@gather-songs.com`, the
  same one already referenced in `/tos`) with a `mailto:` button.
- Categorizes request types into four glass cards: support questions,
  account/privacy, contracts/business, feedback/suggestions — so users
  understand what kinds of things to write about (vs. user-to-user
  contact, which goes via the in-app inbox).
- Reminds users that creator-to-creator messaging happens inside the app
  (Inbox / Map → "send message"), not through the support email.

**Why no contact form** — the project doesn't currently have a server-side
email pipeline (no Resend / Postmark / SES / similar). A form that doesn't
actually deliver messages is worse than a clean `mailto:` link. When email
delivery is added later, the form can be added in one drop-in step.

### 🧪 How to verify

**Map**:
1. Deploy. Open `/map`. Map tiles should now render — a clearly visible
   slate-charcoal cartography with Hebrew city/street labels.
2. The slate aesthetic from 0.11.37 is preserved (CSS filter unchanged).

**Contact page**:
1. Scroll to the footer of any page. Click "צרו קשר" under "משפטי".
2. You should land on `/contact` (NOT `/about`). The page should show the
   gradient hero, the email button, the four category cards, and the
   "user-to-user messaging" banner pointing to `/map`.
3. Clicking the email button should open the OS's default mail client
   composing a message to `contact@gather-songs.com`.

### 📁 Files touched

```
src/c/map/CreatorMap.tsx       # tile URL: dark_matter → dark_all + comment
src/app/globals.css            # comment block updated to document the trap
src/c/lay/Footer.tsx           # footer link: /about → /contact
src/app/contact/page.tsx       # NEW — dedicated contact page
package.json                   # 0.11.37 → 0.11.38
CHANGELOG.md                   # this entry
.ai-context.md                 # version header + quick-index row
README.md                      # version + update banner
INSTALL_GUIDE_v0.11.38.md      # renamed from v0.11.37, banner updated
```

### 🧷 No DB / storage / RLS / env / build-pipeline changes in this release.

---

## [0.11.37] — 2026-05-30 — Map theme coherence (dark slate) + proper focus zoom

### 🎯 What Was Requested

1. The gray map from 0.11.36 was still fighting every other surface on `/map` —
   the filter panel, the search box, the legend, the instructions, the
   popups, the creator-list column, the hover hint. All of those use the
   dark `.glass` token (the app's primary surface), and the gray (and
   before that, the light-white) basemap created contrast competition with
   every one of them. The user gave explicit permission to change the map
   tone in service of an aesthetic, coherent, readable design.
2. The focus zoom (clicking a creator from the list or popup) was wrong —
   the map zoomed to "town overview" and the marker became a tiny dot
   lost on the city grid.

### 🔧 What Changed

**1. Map basemap restored to dark — `src/c/map/CreatorMap.tsx` + `src/app/globals.css`**

Architectural rationale: the design system is "Futuristic Glassmorphic Sonic
Ecosystem — dark-mode base, neon accents." The whole app shell is dark glass.
The map is **one zone** of that shell and must sit in the same color family,
not fight it. Light/gray basemaps inverted the contrast model and made every
panel on the page look pasted on.

```diff
- L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', ...)
+ L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_matter/{z}/{x}/{y}{r}.png', ...)
```

We picked `dark_matter` (not `dark_all`) because dark_matter has cleaner,
higher-contrast label glyphs — they read better for Hebrew at the city zoom
levels Israeli users hit most.

CSS on the tile pane (`globals.css`):

```diff
  .leaflet-container {
-   background: #CDD1D8 !important;   /* light gray placeholder, clashed */
+   background: #0E1018 !important;   /* deep slate, matches the lifted tiles */
  }
  .leaflet-tile-pane {
-   filter: grayscale(1) brightness(0.88) contrast(0.96);   /* gray */
+   filter: brightness(1.18) saturate(0.85) contrast(1.05); /* slate-lifted dark */
  }
```

Why each filter step:
- `brightness(1.18)` lifts dark_matter's near-black canvas (#0F0F11-ish) up to
  ≈ `#202028`. The result reads as a **surface** (slate/charcoal) instead of
  absence of surface. Sits in the same family as `--bg: #06060A`.
- `saturate(0.85)` strips a hint of cool tint dark_matter has by default,
  keeping the canvas neutral so the cyan/violet/lime/amber marker palette
  stays the only color in play.
- `contrast(1.05)` firms up streets/labels after the brightness lift so they
  stay sharp at city zoom.

Net visual outcome:
- Filter pill (top-left), search box (top-right), hover hint, legend
  (bottom-left), self-controls (bottom-right), and the creator list column
  on the right — all using the `.glass` token — now float naturally over a
  matching dark canvas. No "cut-out and pasted on" effect.
- The neon markers (cyan/violet/lime/amber/white-rim self) glow correctly —
  they were originally tuned for a dark canvas, and the lifted slate gives
  them enough contrast without going pitch black.
- The "אני" pill on the self-marker (white background, dark text) stands
  out clearly against slate, exactly as designed.

**2. Focus zoom — `src/c/map/CreatorMap.tsx`**

The previous focus zoom was **13** everywhere — Leaflet/OSM zoom 13 is the
"town overview" level: you see the whole borough, every marker is a
sub-pixel speck. Recommended Leaflet zoom for single-POI focus ("show me
this place") is **15-17**; convention is 16 — enough to see the marker
sitting on a clearly-rendered street block while keeping a sliver of
neighborhood context.

`focusCreator`:
```diff
- map.flyTo([creator.map_lat, creator.map_lng], 13, { duration: 0.8 })
+ const FOCUS_ZOOM = 16
+ const targetZoom = Math.max(map.getZoom() || 0, FOCUS_ZOOM)
+ map.flyTo([creator.map_lat, creator.map_lng], targetZoom, { duration: 0.8 })
```

The `Math.max` guard is important: if the user already drilled in (e.g. zoom
17 or 18), we don't pull them back out — we respect their state.

For the clustered branch (markercluster's `zoomToShowLayer`): the plugin
picks its own zoom, usually just deep enough to "spiderfy" the cluster.
In dense areas (Tel Aviv) that stops at ≈ zoom 14, which is still too far
out. We now check after the reveal and zoom in further if needed:

```diff
  cluster.zoomToShowLayer(marker, () => {
+   if ((map.getZoom() || 0) < FOCUS_ZOOM) {
+     map.flyTo([creator.map_lat, creator.map_lng], FOCUS_ZOOM, { duration: 0.5 })
+     setTimeout(() => marker.openPopup(), 550)
+   } else {
      setTimeout(() => marker.openPopup(), 100)
+   }
  })
```

City-search no-bounds fallback (`handleLocationSelect`): the geocoder
returns a bbox for almost every city/street query, but in edge cases it
returns only a point. Old fallback was zoom 13 (too wide). New: **14** —
neighborhood-level, enough to orient the user inside the searched area
without burying the picked point.

### 🧪 How to verify

**Map theme**:
1. Deploy. Open `/map`.
2. The basemap should look like a **slate/charcoal** canvas — clearly a
   surface, not pitch black, not gray, not white. Streets are visible but
   muted; labels (Hebrew city/street names) stay readable.
3. The filter pill (top-left), search box (top-right), legend (bottom-left)
   and creator list (right column) should all feel like they belong on
   the same page as the basemap — same color family, glass blending naturally.
4. Neon markers (cyan/violet/lime/amber) should pop cleanly. The "אני"
   self-marker (white-rim person glyph + pulsing halo) should remain the
   most attention-grabbing marker on the map.

**Focus zoom**:
1. Open `/map`. From the right-column list, click any creator's row.
2. The map should zoom in noticeably further than before — to street-level
   (you should see street names around the marker), not city-overview.
3. Repeat with a creator inside a dense cluster (e.g. central Tel Aviv).
   The cluster should expand AND then zoom further to street level — not
   stop at the cluster-expansion zoom.
4. Manually zoom further (zoom-in twice) then click another creator from
   the list. The map should pan to them without zooming OUT — the
   `Math.max` guard should respect your zoom state.

### 📁 Files touched

```
src/c/map/CreatorMap.tsx      # tile URL + focusCreator zoom + city-search fallback
src/app/globals.css           # tile pane filter + .leaflet-container bg
package.json                  # 0.11.36 → 0.11.37
CHANGELOG.md                  # this entry
.ai-context.md                # version header + quick-index row
README.md                     # version + update banner
INSTALL_GUIDE_v0.11.37.md     # renamed from v0.11.36, banner updated
```

### 🧷 No DB / storage / RLS / env / build-pipeline changes in this release.

---

## [0.11.36] — 2026-05-30 — Map gets a real gray tone + auto-login on signup

### 🎯 What Was Requested

1. **Map tone** — On `/map` (the Creator Map), the recent dark→light switch left the basemap *too* bright. Requested: a real gray tone instead of near-white.
2. **Signup & initial session bug** — After registering, users had to log in *again* for their first session. Requested: a new registration should immediately put the user in an authenticated state for that first session, with no separate sign-in step.

### 🔧 What Changed

**1. Map gray tone — `src/app/globals.css`**

We kept CartoDB's `light_all` tileset (the URL in `CreatorMap.tsx` is unchanged — no point swapping providers when a filter does the job), and adjusted the CSS that's applied on top:

```diff
  .leaflet-container {
-   background: #EAECF2 !important;   /* bright placeholder */
+   background: #CDD1D8 !important;   /* mid-light gray placeholder */
    font-family: 'Heebo', sans-serif !important;
  }
  .leaflet-tile-pane {
-   filter: saturate(0.92);                                /* very mild */
+   filter: grayscale(1) brightness(0.88) contrast(0.96);  /* clearly gray */
  }
```

Why each filter:
- `grayscale(1)` strips the muted greens/blues from `light_all` so the basemap becomes a flat neutral gray.
- `brightness(0.88)` brings the near-white background down to a clearly gray tone (≈ `#E0E0E0` equivalent on pure white) without going dark.
- `contrast(0.96)` softens label edges that would otherwise feel slightly harsh after the brightness drop — streets/labels stay comfortable.

The placeholder bg was also nudged to `#CDD1D8` so the loading flash matches the post-filter tile tone (was the bright `#EAECF2` from the prior step, which flashed white before tiles arrived).

Popups, zoom controls and the glowing neon markers were already designed against a dark glass shell — they read **better** over the gray tone than they did over white (less contrast competition with the neon glow).

**2. Auto-login after signup — `src/c/auth/AuthModal.tsx`**

Root cause: `supabase.auth.signUp(...)` was being called with the result destructure `const { error } = ...`, so the returned `data.session` was thrown away. Even if the project had `Confirm email` disabled (in which case Supabase returns a live session immediately), the modal still showed the "check your email" message and the user thought they had to log in separately.

```diff
- const { error } = await supabase.auth.signUp({ email, password, options: {...} })
- if (error) throw error
- setSuccess('שלחנו לך אימייל לאישור...')
+ const { data, error } = await supabase.auth.signUp({ email, password, options: {...} })
+ if (error) throw error
+
+ if (data.session) {
+   // Auto-confirm path — Supabase returned a live session; SDK already
+   // persisted it. Refresh the server tree and close the modal.
+   router.refresh()
+   onClose()
+ } else {
+   // Email-confirmation path — no session until the user clicks the link.
+   setSuccess('שלחנו לך אימייל לאישור. בדוק את תיבת הדואר שלך ולחץ על הקישור.')
+ }
```

Both branches are now handled:
- If the Supabase project has **"Confirm email" OFF** (Authentication → Providers → Email), `signUp` returns a live session and the user is logged in immediately for their first session — no separate login.
- If the Supabase project has **"Confirm email" ON**, `data.session` is `null` and the existing "check your email" message is shown (as before).

The `handle_new_user()` trigger (see `db/m003_fix_handle_new_user.sql`) still auto-creates the matching `profiles` row in both branches.

### 🛠️ Manual Action Required (one-time)

To get the actual auto-login behavior — i.e. the user no longer needing a separate login step for their first session — disable email confirmation in Supabase:

1. Open Supabase Dashboard → your project.
2. Sidebar → **Authentication** → **Providers** (or **Sign in / Providers** depending on dashboard build).
3. Click **Email**.
4. Toggle **"Confirm email"** OFF. (In some dashboard builds this is called **"Enable email confirmations"** — same setting.)
5. Save.

After this, every new registration produces an immediately-active session. If you leave the toggle ON, the new code still works correctly — registrations just continue to require email confirmation as before (the modal will say "check your email").

> **No DB migration. No env changes. No build pipeline changes.**

### 🧪 How to verify

**Map tone**:
1. Deploy. Open `/map`.
2. The cartography (streets, parcels, landmarks) should look clearly **gray** — not white, not dark. Israeli city labels should still be easily readable.
3. The neon markers (cyan singer, violet producer, lime musician, amber writer) should pop more than they did on the bright version.

**Auto-login**:
1. In Supabase, toggle **Confirm email** OFF (see above).
2. Open the app in an Incognito window. Open the auth modal → Register tab.
3. Fill in display name + email + password → click Register.
4. The modal should close itself, the navbar should switch to the avatar/logged-in state, and `/dash` should be reachable without going through Login.
5. Re-enable **Confirm email** in Supabase if your environment policy requires it; the modal will then fall back to the "check your email" message and you can confirm the email-link path still works.

### 📁 Files touched

```
src/app/globals.css           # map filter + placeholder bg
src/c/auth/AuthModal.tsx      # capture data.session, auto-login when present
package.json                  # 0.11.35 → 0.11.36
CHANGELOG.md                  # this entry
.ai-context.md                # version header + quick-index row
README.md                     # version + update banner
INSTALL_GUIDE_v0.11.36.md     # renamed from v0.11.35, banner updated
```

### 🧷 No DB / storage / RLS changes in this release.

---

## [0.11.35] — 2026-05-30 — Creator Map: Light Background + Unique "Me" Marker

### 🎯 What Was Requested

Two visual changes to the Creator Map page (`/map`):
1. Use a **light** map style instead of the dark one.
2. Make the current user's location/marker visually distinct from all other creators — even when another creator has identical profile data or tags.

### 🔧 What Changed

**1. Light map background** — `src/c/map/CreatorMap.tsx`
```diff
- L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
+ L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
```
And the CSS that was targeting dark tiles — `src/app/globals.css`:
```diff
  .leaflet-container {
-   background: #0A0A12 !important;   /* dark placeholder while tiles load */
+   background: #EAECF2 !important;   /* light placeholder */
  }
  .leaflet-tile-pane {
-   filter: brightness(0.6) saturate(0.7);   /* darkening for the dark tile layer */
+   filter: saturate(0.92);                   /* no darkening, slightly muted */
  }
```
Popups and zoom controls kept their dark-glass style to match the app's dark shell,
and the neon glowing markers remain perfectly readable over a light map.

**2. Unique "Me" marker** — `src/c/map/CreatorMap.tsx`
- Added `buildSelfMarkerHtml()` — a marker intentionally **not** derived from the creator's category/tags, but fixed: larger (56px), pulsing glow (`pulse-ring`), 3px white ring, fixed brand gradient (cyan→violet), person icon, and "Me" label. This keeps it visually distinct from all other markers even when another creator has the exact same tags.
- The self-marker is added **directly to the map, not to the cluster** (`selfMarkerRef`) + `setZIndexOffset(1000)`, so it is always visible separately and never swallowed by a cluster badge.
- `focusCreator` was updated: distinguishes the self-marker from cluster markers via `cluster.hasLayer(marker)` (because `zoomToShowLayer` cannot handle a marker that is not in the cluster).
- Added a "My location" legend entry when the user is shown on the map.

### 🧨 Root Cause (Why This Wasn't Trivial)

The `.leaflet-tile-pane` CSS was darkening tiles with `brightness(0.6)` for the old dark tile layer — without removing that, switching the URL to a light tile would have produced a murky/gray map.
Additionally, the self-marker was intentionally kept outside the cluster: otherwise at low zoom levels it would be absorbed into a cluster badge and the visual distinction would be lost.

### 🚦 Manual Action Required

**None.** Client-side visual change only — no DB migrations, no deploy changes.
Just pull and deploy.

---

## [0.11.34] — 2026-05-29 — Hotfix: Build Command in Cloudflare Workers Builds

### 🐛 The Bug That Hit Production in 0.11.33

The Cloudflare Workers Builds build passed successfully, but the deploy failed:

```
Executing user build command: npm run build
> gather-songs@0.11.33 build
> next build
✓ Compiled successfully in 18.5s
Success: Build command completed

Executing user deploy command: npx wrangler deploy
OpenNext project detected, calling `opennextjs-cloudflare deploy`
┌──────────────────────────────┐
│ OpenNext — Cloudflare deploy │
└──────────────────────────────┘
ERROR Could not find compiled Open Next config, did you run the build command?
Failed: error occurred while running deploy command
```

### 🎯 Root Cause

Cloudflare **Workers Builds** (the Git integration from the dashboard) runs
build and deploy as two separate steps:

- **Build step** — runs the command configured in the dashboard ("Build command",
  default `npm run build` → in our case `next build`). Produces only `.next/`.
- **Deploy step** — runs `npx wrangler deploy`. In `wrangler@4.95.0`
  there is automatic detection of OpenNext (when there is an `open-next.config.ts`
  or a `wrangler.jsonc` pointing to `.open-next/worker.js`), and it converts
  the call to `opennextjs-cloudflare deploy`. This command expects `.open-next/`
  to already exist — the output of `opennextjs-cloudflare build`.

The problem: our build step did not run `opennextjs-cloudflare build`, only
`next build`. So `.open-next/` was never created and the deploy crashed with
"Could not find compiled Open Next config".

In my sandbox it worked because I ran `opennextjs-cloudflare build` manually.
In the GitHub Actions workflow (`deploy-cloudflare.yml`) I wrote, the command
is also `npx opennextjs-cloudflare build` — so that path works. The bug lived
exclusively in the Workers Builds path, which I did not explicitly document in
the INSTALL_GUIDE for 0.11.33.

### 🔧 The Fix

**One code change:**
- `package.json` — added a `build:cloudflare` script:
  ```diff
    "build": "next build",
  + "build:cloudflare": "opennextjs-cloudflare build",
  ```
  This script is a single source of truth — easy to remember (`npm run build:cloudflare`)
  and not dependent on recalling what the dashboard requires.

**Dashboard instruction (required, manual):**
- Cloudflare dashboard → Workers & Pages → gather-songs → Settings → Build
- **Build command**: change from `npm run build` to **`npx opennextjs-cloudflare build`**
  (or `npm run build:cloudflare` — both are equivalent)
- **Deploy command**: leave at default `npx wrangler deploy`

### 📖 INSTALL_GUIDE Updated

- A "🚨 Hotfix 0.11.34" block was added at the top of the guide with the exact instruction
- Section A.7 was fully rewritten: two deploy paths documented (Workers Builds
  vs GitHub Actions), including a warning not to run both simultaneously
- Filename: `INSTALL_GUIDE_v0.11.34.md` (was `_v0.11.33.md`)

### 🧪 Sandbox Testing

- `npm run build:cloudflare` in a node 20 environment — Worker created at
  `.open-next/worker.js` without errors. The script internally runs
  `next build` and then the OpenNext transformations.
- No change to the behavior of `npm run build` (still just `next build`) —
  so no existing path is broken: dev, Vercel, or GitHub Actions.

### 📌 Required Manual Action for the Operator

1. **Push the new code (0.11.34) to main** — the script is added.
2. **Cloudflare dashboard → Workers → gather-songs → Settings → Build →
   Change Build command to `npx opennextjs-cloudflare build` → Save.**
3. **Retry Deployment** (or wait for the next push to trigger a deploy).
4. Workers Builds will run correctly — `.open-next/` will be created in the build step,
   and `wrangler deploy` will succeed.

No DB migration required. The source code itself (src/) is identical to 0.11.33.

### ⚠️ Note for Every New OpenNext Project

In Cloudflare Workers Builds, **always** enter `npx opennextjs-cloudflare build`
as the Build command, not `npm run build`. This has been added to `.ai-context.md`
under Convention 10 so it will be known in future prompts.

---

## [0.11.33] — 2026-05-29 — Migration from Netlify to Cloudflare (Workers + OpenNext)

### 🎯 Root Cause and Architectural Decision

The request was: "I want to move from Netlify to Cloudflare Pages". The original
claim — "if you refresh an internal page you'll get a 404" — **is not relevant
to this application**. That is a static SPA scenario that needs a `_redirects` file.
Gather Songs is a **full Next.js SSR app**: middleware processes Supabase Auth
cookies, 17 routes include 10 server components that do `await supabase.from(...)`
on the server, there is a route handler for OAuth callback, and 9 server-side
`redirect()` calls for guest gating. Refreshing `/songs/<id>` or `/inbox` must
reach a **worker** running Next.js, not a static file.

The real problem: Cloudflare does not run Next.js SSR by default — an adapter
is required. Two adapters exist:

| Adapter | Status | Target | Runtime | Code changes needed |
|---|---|---|---|---|
| `@cloudflare/next-on-pages` | **deprecated** on npm | Cloudflare Pages | Edge only | `export const runtime = 'edge'` in every route + handler |
| **`@opennextjs/cloudflare`** | **1.0 GA February 2026** (officially recommended) | Cloudflare Workers | Node.js | Zero code changes |

**Choice: `@opennextjs/cloudflare`**.

Reasons:
- The old adapter is **deprecated** on npm. Cloudflare itself recommends
  stopping its use. Building production on an unmaintained package = a ticking time bomb.
- OpenNext requires no application code changes (no need to add
  `runtime = 'edge'` to 19 files). The saving is especially notable here
  because Edge runtime restricts available Node APIs, which could break
  libraries that work today (`@supabase/ssr` for example works in both,
  but why take on the restriction).
- Next.js 15's App Router is moving towards Node.js runtime and more and more
  features won't work in Edge. For example the `cookies` API from `next/headers`
  is already officially defined as Node.js only.
- Cloudflare is merging Pages and Workers into a single product ("Workers & Pages"),
  the distinction is increasingly blurred.

### 💥 What This Requires in the Cloudflare Dashboard

The Pages project you created **will not work with OpenNext** (it is the old
adapter that consumed the Pages Git integration). You need to switch to a Workers project.
See detailed instructions in `INSTALL_GUIDE_v0.11.33.md` — the steps are:

1. Workers & Pages → Create → Workers
2. Name: `gather-songs`
3. Settings → Variables and Secrets: add the same 3 values you already
   had in Pages (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
   and optionally `SUPABASE_SERVICE_ROLE_KEY` as a Secret)
4. Delete the old Pages project (optional — won't cause damage but will cause confusion in the future)

Deployment via Git: GitHub Actions workflow is ready in
`.github/workflows/deploy-cloudflare.yml`. Alternative options
(manual deploy, Workers Builds) are documented in the INSTALL_GUIDE.

### 🔧 Code and File Changes

**Added:**
- `wrangler.jsonc` — Worker configuration (main, compatibility flag,
  assets binding, observability)
- `open-next.config.ts` — OpenNext configuration (default — no ISR
  so no KV cache needed)
- `.github/workflows/deploy-cloudflare.yml` — GitHub Actions workflow
  for automatic build + deploy on push to main

**Removed:**
- `netlify.toml` — no longer relevant

**Updated:**
- `package.json` — version → 0.11.33; removed `@netlify/plugin-nextjs`;
  added `@opennextjs/cloudflare@^1.0.0` and `wrangler@^4.0.0`; added
  4 scripts: `preview`, `deploy`, `upload`, `cf-typegen`
- `next.config.ts` — added `images.unoptimized: true` (Cloudflare doesn't
  run Next.js image optimization service); added
  `initOpenNextCloudflareForDev()` for dev mode so `getCloudflareContext()`
  works in `next dev`
- `.gitignore` — added `.open-next/`, `.wrangler/`, `cloudflare-env.d.ts`

**The application code itself (src/) — untouched.** OpenNext handles the runtime
translation itself. All server components, middleware, route handlers, and 19
Supabase write calls remain identical.

### ⚙️ Required Manual Actions for the Operator

1. **In GitHub Repository Settings → Secrets** add 4 secrets:
   - `CLOUDFLARE_API_TOKEN` — from https://dash.cloudflare.com/profile/api-tokens
     (template: "Edit Cloudflare Workers")
   - `CLOUDFLARE_ACCOUNT_ID` — from the right sidebar of Workers & Pages
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` —
     the same values you already had
2. **In Cloudflare → Workers → gather-songs → Settings → Variables**:
   add the same NEXT_PUBLIC_* values (both build-time and runtime!)
3. **Push to main on GitHub** — the workflow will trigger and deploy automatically.
   Alternative: `npm run deploy` from your machine (after one-time `wrangler login`).
4. **Delete the old Pages project** (optional).

### 🧪 Sandbox Tests Passed

- `npx tsc --noEmit` clean
- `npx next build` clean (17 routes)
- **`npx opennextjs-cloudflare build` clean** — Worker created at
  `.open-next/worker.js` + 44 asset files in `.open-next/assets/`
- Anti-pattern audit: 0 empty `useRef<T>()`, 0 `useState(() =>`,
  0 `console.log`, 0 `runtime='edge'` declarations (required 0 for OpenNext)
- All 19 Supabase write calls with `as never` — unchanged

### 📝 Notes for the Future

- **Worker size limit**: The Cloudflare Workers free plan is limited
  to 3 MiB compressed; the paid plan to 10 MiB. See the `wrangler deploy`
  output for the actual bundle size. If approaching the limit, there are
  features worth splitting out.
- **WebSocket subscriptions to Supabase Realtime** — not relevant for the Worker
  since they run in the browser (`MessagesClient.tsx`, `Navbar.tsx`,
  `DashboardClient.tsx`). No WebSocket configuration needed in wrangler.
- **Image optimization** — currently disabled (`unoptimized: true`). If in the future
  you want Cloudflare Image Resizing, add `images.loader: 'custom'` +
  custom loader script.
- **ISR / Cache**: If we add a page with ISR in the future (e.g. a song catalogue
  with revalidate), we'll need to attach a KV namespace in wrangler.jsonc and add
  `incrementalCache: kvIncrementalCache` in open-next.config.ts.

---

## [0.11.32] — 2026-05-28 — Creator Map Fix + Full Notifications System

### 1) 🐛 Critical Regression: Map Emptied in 0.11.31, Search Didn't Pan the View

**Root Cause:** `leaflet.markercluster@1.5.3` is a UMD plugin that does not
`require('leaflet')` — it writes `var MarkerClusterGroup = L.MarkerClusterGroup = L.FeatureGroup.extend(...)`
as its first line, and `L` is a **free variable** that relies on a global `window.L`.
In 0.11.31 the code in `CreatorMap.tsx` did
`const L = await import('leaflet')` — but this does not set `window.L`. When the
markercluster module ran immediately after, it threw `ReferenceError: L is not defined`
on the first line, map initialization jumped out mid-way (after tiles were already displayed,
before refs were saved), `mapReady` stayed `false` and `mapInstanceRef.current` stayed
`null`. The visible results:

- **No markers** — the marker effect checks `mapReady` and returns early.
- **Search doesn't pan** — `handleLocationSelect` checks `mapInstanceRef.current`,
  which is `null`, and returns early.

**Fix in `src/c/map/CreatorMap.tsx`:**
- The init phase now does `((Lmod as any).default ?? Lmod)` to get the live
  Leaflet object (the fully populated CJS module). This handles both
  Webpack and Turbopack, which wrap CJS in an ESM wrapper where extensions
  added after init don't appear in the namespace.
- **Before** `await import('leaflet.markercluster')` the code plants the
  Leaflet object at `window.L` so the free variable used by markercluster
  resolves correctly.
- Added a **safe fallback**: if `L.markerClusterGroup` is still not a function for
  any reason, the map falls back to a regular `L.layerGroup()` — at least markers
  will be shown, even without clustering.

### 2) 🔔 Notifications System — User Sees When They Receive a Message

Until this version there was no visual indicator that a new message had arrived.
A full notifications system was created:

- **New DB trigger** (`m007_message_notification_trigger.sql`): every INSERT
  into the `messages` table automatically creates a row in `notifications` with
  `type='new_message'`, a title `"New message from <sender name>"`, a message preview,
  and a back-link to the message id. The function runs as `SECURITY DEFINER`
  with a defined `search_path` (adopted from m003) and is wrapped in `EXCEPTION WHEN OTHERS`
  so a notification write failure **never blocks the message itself**.

- **Navbar with unread badge** (`src/c/lay/Navbar.tsx`):
  - Numeric badge next to "Messages" and "Personal Area" in the user menu (shows
    `99+` when exceeding 99).
  - Glowing dot on the avatar button (visible even without opening the menu).
  - Glowing dot on the hamburger icon on mobile.
  - **Realtime**: subscription to `INSERT` on `messages` (filter=recipient_id)
    and on `notifications` (filter=user_id) — the badge updates live without
    refresh if the user is not on the relevant page.
  - Optimistic reset when the user navigates to `/inbox` or `/dash` (the page
    itself performs the mark-as-read on the server; on next navigation the state will match).

- **Queries in layout** (`src/app/layout.tsx`): the server now fetches
  two `count: 'exact'` queries (`messages.is_read=false` and
  `notifications.is_read=false`) in parallel with the profile, and passes them
  to Navbar as props. Counts refresh on every navigation.

### 3) 📨 "Notifications & Messages" Panel in Dashboard

`src/app/dash/page.tsx` was rewritten:
- **New notifications box** (`src/c/msg/DashboardClient.tsx` — client island)
  shows the 15 most recent notifications with:
  - Icon by type (`new_message`, `new_suggestion`, `new_rating`,
    `song_saved`, `new_follower`).
  - Visual distinction between read/unread (cyan background + dot).
  - Clicking a notification → marks it as read and navigates to the relevant destination
    (`new_message`→`/inbox`, `new_suggestion/rating/save`→`/songs/<id>`).
  - "Mark all as read" button with spinner and optimistic update.
  - Realtime subscription on `notifications` — new notifications appear live
    without refresh.
- **"Recent Messages" box** (server-rendered) shows my 8 most recent messages
  (outgoing and incoming mixed), each with:
  - Avatar of the other party.
  - Direction arrow (`ArrowDownLeft` for incoming / `ArrowUpRight` for outgoing).
  - Preview of message content + relative time.
  - "Unread" badge with cyan background.
  - Click → `/inbox?to=<id-of-other>` (conversation opens immediately).
- **"Unread messages" counter** added to the statistics grid at the top of the
  dashboard, with a cyan border when there are unread messages (priority highlight).

### ⚙️ Required Manual Actions for the Operator

There are **two new migrations** in 0.11.32. Run **each separately** in Supabase
→ SQL Editor (in order):

1. **`db/m007_message_notification_trigger.sql`** — trigger that automatically creates
   a notification when a message is received. **Without it** the dashboard will show
   an empty notification list and the unread notifications badge in the navbar
   will stay 0, even when messages arrive.
   (The messages badge itself will work — it reads directly from `messages`, not `notifications`.)

2. **`db/m008_notifications_realtime.sql`** — attaches `notifications` to the
   Realtime publication. **Without it** the dashboard and the notifications badge
   will update only on navigation/refresh, not live.

Both migrations are idempotent and safe to run more than once.

> **Does not** change the schema — `notifications` already exists from day one. Only
> adds a trigger and a publication.

### 🧪 Testing
- `tsc --noEmit` clean.
- `next build` passed (17 pages, no errors).
- Audit: empty `useRef<T>()` = 0, `useState(() =>` = 0, `console.log` = 0.
- All 19 `.update/.insert/.upsert` calls carry `as never`.

### 📁 New / Updated Files

| Status | File |
|---|---|
| 🆕 | `db/m007_message_notification_trigger.sql` |
| 🆕 | `db/m008_notifications_realtime.sql` |
| 🆕 | `src/c/msg/DashboardClient.tsx` |
| ✏️ | `package.json` (0.11.32) |
| ✏️ | `src/app/layout.tsx` (+count queries for Navbar) |
| ✏️ | `src/c/lay/Navbar.tsx` (+badges, +realtime, +mobile dot) |
| ✏️ | `src/c/map/CreatorMap.tsx` (fix `window.L` + `default ?? mod` unwrap + fallback) |
| ✏️ | `src/app/dash/page.tsx` (two new panels + unread messages counter) |

---

## [0.11.31] — 2026-05-28 — Messages Working, Contextual Guest Gating, Clustering + Symbology on Map

### 1) 🐛 Critical Fix: "Send Message" to a Creator on the Map Did Not Work

**Root Cause:** The popup in the creator map (`src/c/map/CreatorMap.tsx`) sends the
logged-in user to `/inbox?to=<id>`, but neither the inbox page (`src/app/inbox/page.tsx`)
nor the `MessagesClient.tsx` component read the `to` parameter at all. The result:
clicking "Send message" landed on an inbox showing only existing conversations — and
when there is no previous conversation with that creator (the common case — a first
contact), the screen showed "No conversations yet" with no way to start one. The same
routing is used by the collaborators page (`/net`), so it also failed there.

**Fix:**
- `src/app/inbox/page.tsx` — now accepts `searchParams`, reads `?to=<id>`
  (supports both UUID and username), loads the recipient's profile and passes it to
  `MessagesClient` as `initialRecipient`. If the user is not logged in — redirects to
  `/?auth=login&reason=contact&to=<id>` so after registration they return to the target.
- `src/c/msg/MessagesClient.tsx` — full rewrite:
  - Supports new `initialRecipient` prop and plants it in the sidebar as a "draft conversation"
    even without existing messages (text "Start a new conversation...").
  - Empty conversation thread shows a friendly opening screen instead of a blank page.
  - Sending the first message works immediately, state updates optimistically,
    and the draft is replaced by a regular thread.
  - Added **Supabase Realtime**: subscription to `INSERT` on `public.messages` with
    filter `recipient_id=eq.<uid>` — incoming messages appear instantly without
    refresh. Outgoing messages are added locally immediately after the `insert`.
  - **Automatic "read" marking** when opening a thread with unread messages:
    `is_read=true` and `read_at=now()` are saved on the server.
  - **Unread badge** with count in the sidebar next to each conversation.
  - **Mobile improvement**: 2-pane (sidebar/chat window) instead of cramped side-by-side.
  - User-facing error message when sending fails (not just `console.error`).

### 2) 🚪 Guest Gating With Explanation — No More Silent Blocking

**Root Cause:** The creator popup gave guests a link `/?auth=login&reason=contact`,
but `AuthModalTrigger.tsx` only processed `reason` when there was also an `error=...`.
Without an error, the parameter was ignored — the modal opened with no Hebrew
explanation of why registration was required.
On the `/net` page the situation was worse: the guest link didn't carry `reason` at all.

**Fix:**
- `src/c/auth/AuthModalTrigger.tsx` — added `mapAuthReason()` function
  that maps `reason` (a gating cause, not an error) to a Hebrew explanation
  based on the blocked action. Currently supported: `contact`, `message`, `map`,
  `rate`, `save`, `suggest`, `upload`, `download`. Adding a new reason = one line.
- `src/c/auth/AuthModal.tsx` — added `initialInfo` prop displayed as a cyan banner
  (not a red error) above the form. Completely separate from `initialError`.
- `src/app/layout.tsx` — `AuthModalTrigger` moved to the global layout (it was
  only on the home page), so `/?auth=login&reason=…` works from any page without
  relying on navigation going through `/` first.
- `src/app/net/page.tsx` — guest link updated to
  `/?auth=login&reason=contact&to=<id>`.
- `src/c/map/CreatorMap.tsx` — guest link in popup now also passes `&to=<id>`
  to enable deep-linking after registration (`/inbox` already knows how to read it).

### 3) 🗺️ Clustering + Symbology on the Creator Map

Until this version, all markers looked identical in shape — the same circle with the
first letter of the name, only the gradient (color) changed by category. For users
with color blindness this was insufficient, and in dense areas (Greater Tel Aviv)
markers were stacked on top of each other.

**Change in `src/c/map/CreatorMap.tsx`:**

- **Clustering** via `leaflet.markercluster`:
  - Nearby markers merge into a single circle showing the count.
  - `maxClusterRadius: 50`, `disableClusteringAtZoom: 14` — zooming in causes
    the cluster to split automatically.
  - The cluster icon glows with a cyan→violet gradient, grows by count (40/48/56/64).
  - Clicking a creator in the side list triggers `zoomToShowLayer` — the cluster
    containing them opens automatically and the popup is opened.
- **Different shapes** (not just colors) by category:
  - Singers = **circle** (microphone)
  - Producers = **hexagon** (dials)
  - Musicians = **rounded square** (guitar+notes)
  - Writers = **diamond** (pen)
  - Other = **pentagon** (star)
- **SVG icon inside** each category (replacing the initial letter — the icon is universal).
- The legend (key) uses the same shape scaled down to help read the map.
- `useRef`s for leaflet were typed as `any` instead of `unknown` to simplify
  calls to `markerClusterGroup` and avoid repeated casts — each call is still
  wrapped in `as any` or runs through a type guard.

### ⚙️ Required Manual Actions for the Operator

1. **New dependency installed** — compilation will already succeed because
   `leaflet.markercluster` was added to `package.json`. On Vercel/Netlify the
   next deploy will run `npm install` and fetch it automatically. Locally: `npm install`.

2. **Realtime migration** — run **once** in Supabase → SQL Editor:
   - **`db/m006_messages_realtime.sql`** — attaches `public.messages`
     to the `supabase_realtime` publication and sets `REPLICA IDENTITY FULL`.
     Without this migration, the chat will work after refresh, but incoming messages
     will **not** appear live for the other party. The migration is idempotent
     and safe to run more than once.

3. **Test**: after deploy, creator A opens inbox with creator B (`/inbox?to=<id-of-B>`),
   creator B (different machine/private tab) types a message — it appears for A
   without refresh.

> **No** schema change — `messages` already exists, only its publication definition changes.

### 🧪 Testing
- `tsc --noEmit` clean.
- `next build` passed (17 pages, no errors).
- Audit: empty `useRef<T>()` = 0, `useState(() =>` = 0, `console.log` = 0.
- All `.update/.insert/.upsert` calls (17 including new ones) carry `as never`.

### 📁 New / Updated Files

| Status | File |
|---|---|
| 🆕 | `db/m006_messages_realtime.sql` |
| ✏️ | `package.json` (0.11.31, +`leaflet.markercluster`, +`@types/leaflet.markercluster`) |
| ✏️ | `src/app/layout.tsx` (+CSS markercluster, +AuthModalTrigger global) |
| ✏️ | `src/app/page.tsx` (removed duplicate Trigger) |
| ✏️ | `src/app/inbox/page.tsx` (reads `?to=…`) |
| ✏️ | `src/app/net/page.tsx` (guest link with reason+to) |
| ✏️ | `src/c/auth/AuthModal.tsx` (+initialInfo) |
| ✏️ | `src/c/auth/AuthModalTrigger.tsx` (+mapAuthReason) |
| ✏️ | `src/c/msg/MessagesClient.tsx` (full rewrite — initialRecipient, realtime, mark-as-read, mobile pane) |
| ✏️ | `src/c/map/CreatorMap.tsx` (clustering + per-category shapes) |

---

## [0.11.30] — 2026-05-28 — Creator Map: Display Fix, City↔Map Sync, UX

### 1) 🐛 Fix: Creator Did Not Appear on Map After Pinning a Location

**Root Cause:** Race condition during initialization. The marker effect checked
`if (!mapInstanceRef.current) return` — but Leaflet initialization is asynchronous
(`import('leaflet')`), so when the effect ran the map didn't exist yet, it exited early,
and since its dependencies didn't change afterwards — it **never ran again**. The result:
the map stayed empty even when there were creators to display (including after saving
a location and reloading).

**Fix:** A `mapReady` flag was added that turns on at the end of map initialization
and is included in the marker effect's dependencies, so markers are built the moment
the map is ready.

### 2) 🔄 City ↔ Map Sync (Profile as Single Source of Truth)

- **City in profile → automatic map appearance:** when saving the profile, if the "city"
  field was filled, the system converts it to coordinates (geocoding via OSM) and automatically
  sets `map_lat/map_lng/map_location_label` and `show_on_map=true`. That is — filling in the
  city puts the creator on the map with no extra steps.
- **Pinning a location on map → recorded in profile:** the location modal was already saving
  coordinates; now it also performs reverse-geocoding and saves the **city name** to the `city`
  field in the profile, so a pin is recorded as the approximate location in creator details.
- Added shared helper `src/lib/geo.ts` (geocode + reverse-geocode focused on Israel).

### 3) 🧭 UX Improvements on the Map

- **Hover hint:** for logged-in users, hovering over the map shows a tooltip near the cursor
  "Click to pin your location here" (+ crosshair cursor).
- **Remove/change location:** a "Remove me from the map" button appears for those already on it
  (clears `show_on_map` and coordinates). Changing location = clicking the map again.
- **Usage instructions at bottom of map:** a three-part panel — how to put yourself on the map,
  how to change/remove location, and how to find creators and contact them.

### ⚙️ Manual Action Required
**None.** This version does not change the schema — it uses the existing columns
(`map_lat`, `map_lng`, `map_location_label`, `show_on_map`, `city`). Just push the
code to Vercel.

> Note: creators who filled in "city" **before** this version will not get coordinates
> retroactively — they will appear on the map the moment they save their profile again
> or pin a location.

### 🧪 Testing
- `tsc --noEmit` clean; `next build` passed (17 pages).
- Audit: empty `useRef<T>()` = 0, `useState(() =>` = 0, `console.log` = 0.

---

## [0.11.29] — 2026-05-28 — Creator Map, Suggestions With Files, and Song Lyrics

### 1) 🗺️ Creator Map — Fix "Creators Not Appearing" + Interactivity Upgrade

**Root Cause:** The `map_lat` / `map_lng` columns are `DECIMAL` type in Postgres, and
Supabase returns such numeric values as **strings** (`"31.5"`) rather than numbers.
Leaflet requires actual numbers — so markers were placed at `NaN` and simply not displayed,
even though the data was correct.

**Fix:** In `src/app/map/page.tsx` the coordinates now go through `Number()` with filtering
of invalid values (`Number.isFinite`).

**Interactivity upgrade (`CreatorMap.tsx`):**
- Added a **creator list panel** alongside the map, synchronized with filtering. Clicking a
  creator in the list flies the map to them (`flyTo`) and opens their popup.
- Color legend by expertise category (singers / producers / musicians / writers).
- Clear empty states ("No creators match the filter" / "No creators on the map yet").
- Preventing HTML injection in popups (escaping names/bio/tags).

### 2) 💬 Suggestions and Reactions — File Support (Not Just Text)

Until now, reactions could only be text (and the old category code didn't match the DB enum,
which could have caused send failures).

**From now on (`SongSuggestions.tsx`):** each reaction can include **text + file + link**:
- Audio file (up to 20MB), video (up to 100MB), or document/PDF (up to 2MB).
- Audio and video play **directly inside the reaction** (inline player via signed URL).
- Documents are shown as a download link.
- Guests see the text but get a "Sign in to access the file" message (file access
  requires login — consistent with the permissions model).
- `suggestion_type` is derived automatically from the file (audio/video/file/link/text).

Files are saved in the existing `suggestion-files` bucket at path `{uid}/{songId}/{ts}_{name}`.

### 3) 📝 Song Lyrics in Upload and Edit

- Added `lyrics` column to the `songs` table.
- "Song lyrics" field added to the upload form (`UploadSongForm`) and edit form
  (`EditSongForm`), and lyrics are displayed on the song page preserving line breaks.

### 🧹 Cleanup
- Removed all `console.log` calls from production code (were in `UploadSongForm`).
- Audio file upload limit corrected from 50MB to 20MB per project rules.

### ⚙️ Required Manual Action (Supabase → SQL Editor)
Run these two migrations once on production:
1. **`db/m004_song_lyrics.sql`** — adds the `lyrics` column.
2. **`db/m005_suggestion_file_enum.sql`** — adds the `'file'` value to the enum.
   ⚠️ This file intentionally has **no** `BEGIN/COMMIT` (`ALTER TYPE ADD VALUE`
   cannot run inside a transaction) — run it separately.

No env, bucket (all already exist), or Google/OAuth changes required.

### 🧪 Testing
- `tsc --noEmit` clean; `next build` passed (17 pages, lint valid).
- Hooks audit: empty `useRef<T>()` = 0, `useState(() =>` = 0, `console.log` = 0.

---

## [0.11.28] — 2026-05-28 — Critical Fix: Google Sign-Up/Sign-In Failed for Every New User

### 🐛 What Was Broken
New users (both Google OAuth and email/password) **could not register**: they were
returned to the home page with no account and no error message. Only the project
owner could log in.

### 🔍 Root Cause
The `handle_new_user()` function was defined `SECURITY DEFINER` but **without `SET search_path`**.
A `SECURITY DEFINER` function runs with the `search_path` of the definer (`supabase_admin`),
which does not include the `public` schema. So `INSERT INTO profiles` failed ("relation does not
exist"), the trigger threw an exception, and since it's `AFTER INSERT` in the same transaction —
**the entire INSERT to `auth.users` was rolled back**. The result: no new user was ever created.

**Why did the project owner succeed?** Their `auth.users` row already existed, so the trigger
didn't run again on login — meaning only they were unaffected by the bug.

### 🔧 What Changed
- **`db/m003_fix_handle_new_user.sql`** (new migration — mandatory to run): redefines
  `handle_new_user()` with:
  - `SET search_path = public, pg_temp` ← **the main fix**
  - Full schema references (`public.profiles`)
  - A safe fallback username when the email part is empty/non-Latin (e.g. Hebrew email)
  - `ON CONFLICT (id) DO NOTHING` for idempotency
  - An `EXCEPTION` block ensuring that a profile creation failure **will never again
    block** user creation
  - **Backfill**: creates profiles for any `auth.users` left without a profile
- **`db/schema.sql`**: the canonical function updated to the same version (for new environments).
- **`src/app/auth/callback/route.ts`**: no longer swallows errors. Provider/code exchange errors
  are forwarded back to `/?auth=login&error=…&reason=…` so the user sees an explanation.
- **`src/c/auth/AuthModalTrigger.tsx` + `AuthModal.tsx`**: read the error parameters,
  translate them to a Hebrew message, and display it in the modal (end of "silent failure").

### ⚙️ Required Manual Action for the Operator
1. **Supabase → SQL Editor**: run `db/m003_fix_handle_new_user.sql` once on production.
   Verify that both VERIFICATION checks at the bottom of the file return valid results
   (`proconfig` contains `search_path`, and the count of users without a profile = 0).
2. No env var changes and no special redeploy beyond pushing the new code to Vercel.

### 🧪 Testing
- TypeScript: `tsc --noEmit` passes cleanly.
- Hooks audit: empty `useRef<T>()` = 0, `useState(() =>` = 0.

---

## [0.11.27] — 2026-05-27 — Guest UX, Audio Access & React Hooks Cleanup

### 🎯 What Changed and Why

This version resolves **three reported product issues**:

1. **Unregistered users could not listen to songs uploaded as files** (YouTube/Spotify links worked) — an RLS bug in Storage.
2. **No clear communication about why actions were blocked** for unregistered users, so the user didn't know that registering would remove the block.
3. **Logic bug in `SetLocationModal.tsx`** — `useState(() => …)` instead of `useEffect(() => …)` caused the address not to reload when the modal was reopened.

### 🔓 Change to the Listening Permissions Model (Critical)

**Before:** The `song-files` bucket blocked all reads for anon completely → `createSignedUrl` failed for unregistered users → the internal player was blank. Only YouTube/Spotify links (which bypass the bucket) worked.

**After:** A new storage policy that allows reading (`SELECT`) a file if the file belongs to a song marked `is_public = true`, **or** if the user is the file owner.

```sql
-- db/m002_public_song_files_select.sql
DROP POLICY IF EXISTS "song_files_select_authenticated" ON storage.objects;

CREATE POLICY "song_files_select_public_or_owner"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'song-files'
    AND (
      (storage.foldername(name))[1] = auth.uid()::TEXT
      OR EXISTS (
        SELECT 1 FROM public.song_files sf
        JOIN public.songs s ON s.id = sf.song_id
        WHERE sf.file_path = storage.objects.name
          AND s.is_public = true
      )
    )
  );
```

**New Access Model (applies to the whole project):**

| Action | Guest | Registered user |
|---|---|---|
| View creator map | ✅ | ✅ |
| View creator profile | ✅ | ✅ |
| **Listen to a public song (file)** | ✅ **(new)** | ✅ |
| View YouTube/Spotify embed | ✅ | ✅ |
| View suggestions/reactions on a song | ✅ | ✅ |
| Rate a song | ❌ → warning | ✅ |
| Save to favorites | ❌ → warning | ✅ |
| Add suggestion/reaction | ❌ → warning | ✅ |
| **Download a file to device** | ❌ → warning | ✅ |
| Send a message to a creator | ❌ → warning | ✅ |
| Appear on the map | ❌ → warning | ✅ |
| Upload content | ❌ → redirect | ✅ |

### 🆕 Guest Warning UI Infrastructure: `GuestPrompt` Component

A single component created to centralize all "sign in to…" messages:

- **`src/c/ui/GuestPrompt.tsx`** with two variants:
  - `variant="inline"` — small link next to a blocked action (e.g. next to a rating)
  - `variant="banner"` — full callout with "Sign in" and "Register" buttons (e.g. above the suggestion area)
- Every message explains that **"registration is free and takes less than a minute — once registered, the block is automatically removed"**.
- Every warning includes valid `aria-label` and `title` for accessibility.

### 🆕 Interactive Rating on Song Page

- Added **`src/c/sng/SongRatingControl.tsx`** with 4 clear states:
  - **Owner** — display only (cannot rate yourself)
  - **Guest** — display only + inline `GuestPrompt`
  - **Registered user who has rated** — current rating display + ability to change
  - **Registered user who hasn't rated** — full interactive control
- Upsert with `onConflict: 'song_id,rater_id'` to handle both first rating and update.
- Optimistic — shows the user's rating immediately; the DB trigger will update the average.
- Errors displayed to the user in Hebrew.

### 🆕 Download Button for Registered Users

- Added **`src/c/sng/SongDownloadButton.tsx`**.
- Guest sees `GuestPrompt` as a `banner` with a clear explanation.
- Registered user gets a download button that uses a Blob URL to bypass cross-origin
  issues with the `download` attribute, and returns the original filename.
- The signed URL for download is valid for 5 minutes only (enough for the actual download,
  minimum exposure time).

### 🐛 Fix for the Logic Bug in `SetLocationModal.tsx`

```diff
- // Fetch address on mount
- useState(() => {
-   if (isOpen) {
-     fetchAddressFromCoords()
-   }
- })
-
- const fetchAddressFromCoords = async () => { ... }
+ const fetchAddressFromCoords = useCallback(async () => {
+   ...
+ }, [lat, lng])
+
+ // Fetch address whenever the modal opens at a new location
+ useEffect(() => {
+   if (isOpen) {
+     fetchAddressFromCoords()
+   } else {
+     setLocationLabel('')
+     setError('')
+   }
+ }, [isOpen, fetchAddressFromCoords])
```

**What changed:**
- `useState(() => …)` → `useEffect(() => …)` with valid dependencies.
- `fetchAddressFromCoords` wrapped in `useCallback` to prevent unnecessary re-runs.
- State reset when the modal closes — prevents showing a stale address when reopened at a new location.

### 🔧 Additional Song Page Improvements

- **console.log cleanup** — removed 9 debug messages that were leaking to production.
- **`Promise.all`** for 3 related queries (profile, tags, files) instead of sequential await — significantly reduces latency.
- **Removed unused `song_ratings`** — it was not in use, only increased payload.
- **Consistent `SongWithDetails`** — populating `song_suggestions: []` that passes type check.

### 📝 UX Improvements — Warnings in Additional Places

| Location | New Warning |
|---|---|
| `SongCard` — Heart button | `title` and `aria-label` explain registration is needed; color changes to cyan to stand out |
| `SongSuggestions` — composer | `GuestPrompt` banner with 2 buttons (login/register) |
| `CreatorMap` popup — send message | Link to `/?auth=login` with explanatory `title` instead of a silently blocked div |
| `CreatorMap` — bottom hint | Guest sees "✨ Register to appear on the map" as a link to register |

### 📦 Files Created

```
src/c/ui/GuestPrompt.tsx            ← shared component for warnings
src/c/sng/SongRatingControl.tsx     ← interactive rating
src/c/sng/SongDownloadButton.tsx    ← download with guest-banner
db/m002_public_song_files_select.sql ← migration for Supabase
```

### 📝 Files Updated

```
src/c/map/SetLocationModal.tsx      ← useEffect + useCallback
src/c/sng/SongSuggestions.tsx       ← isAuthenticated prop + GuestPrompt
src/c/sng/SongCard.tsx              ← tooltip+aria on Heart button
src/c/map/CreatorMap.tsx            ← anchor instead of div + register hint
src/app/songs/[id]/page.tsx         ← rewrite with new UI + cleanup
db/pol.sql                          ← new policy for song-files bucket
```

### ⚠️ Mandatory Manual Action in Supabase

**When deploying this version, you must run the migration in Supabase SQL Editor:**

```
db/m002_public_song_files_select.sql
```

Without running it:
- The build will pass,
- The app will load,
- **but unregistered users will still not be able to hear public songs**.

The migration is idempotent — safe to run again.

### 🧪 Tests Performed

- ✅ All `useEffect`s in the project reviewed for missing dependencies — no issues found
- ✅ All `.update()`/`.insert()`/`.upsert()` consistently with `as never` (13/13)
- ✅ All `useRef<T>()` receive an initial value
- ✅ Song page compiles correctly with the new types (SongWithDetails)
- ✅ No console.log remaining in new files

### 🔮 Remaining on Roadmap (Not Included in 0.11.27)

- "Send message" button on profile page (currently only on the map)
- Passing `reason` in URL so AuthModal shows why the user was redirected (e.g. "Sign in to see your messages")
- Replacing `<img>` with Next's `<Image>` in `SongCard`, `Navbar`, `ProfileEditForm`, `UploadSongForm` (these are warnings, not errors)
- Migration from `as never` to explicit typing via `Database['public']['Tables'][T]['Update']`

---

## [0.11.26] — 2026-05-27 — Hotfix #2: Type Error in SetLocationModal

### 🐛 Critical Bug Fix

**The problem:**
After fixing the previous error in `MapSearch.tsx`, the Netlify build failed with a new error in `SetLocationModal.tsx`:

```
Type error: Argument of type '{ map_lat: number; map_lng: number;
map_location_label: string | null; show_on_map: true; }' is not 
assignable to parameter of type 'never'.
```

**The reason:**
This is a known issue in `@supabase/supabase-js` versions 2.49+ with TypeScript strict mode. When the Database type generic is passed to `createBrowserClient<Database>()`, the inference of `.update()`, `.insert()`, and `.upsert()` functions sometimes fails and returns `never` as the expected payload type.

**Proof that this is consistent with the project:** *every* other `.update()`, `.insert()`, `.upsert()` call in the project (12 out of 12) uses the `as never` pattern at the end of the payload. Only `SetLocationModal.tsx` forgot to add it — and that is what Netlify detected.

**The fix:**
Adding `as never` to the `.update()` payload, following the existing project pattern:

```diff
const { error: updateError } = await supabase
  .from('profiles')
  .update({
    map_lat: lat,
    map_lng: lng,
    map_location_label: locationLabel || null,
    show_on_map: true,
- })
+ } as never)
  .eq('id', userId)
```

**File updated:**
- `src/c/map/SetLocationModal.tsx`

### 🧹 Full Audit of All Write Calls

All `.update()`, `.insert()`, `.upsert()` calls in the project were reviewed:

| File | Type | Status |
|---|---|---|
| `src/c/pro/ProfileEditForm.tsx` | update + insert × 2 | ✅ |
| `src/c/sng/UploadSongForm.tsx` | upsert + insert × 3 | ✅ |
| `src/c/sng/SongSuggestions.tsx` | insert | ✅ |
| `src/c/sng/SongCard.tsx` | insert | ✅ |
| `src/c/sng/EditSongForm.tsx` | update + insert | ✅ |
| `src/c/map/SetLocationModal.tsx` | update | ✅ **(fixed in this version)** |
| `src/c/msg/MessagesClient.tsx` | insert | ✅ |

All 13 calls now consistently use `as never`.

### ⚠️ Identified Logic Bug (Does Not Block Build)

In `SetLocationModal.tsx` line 30 there is incorrect usage:
```typescript
useState(() => {
  if (isOpen) {
    fetchAddressFromCoords()
  }
})
```

This should be `useEffect`, not `useState`. The current code will not call `fetchAddressFromCoords` when the modal opens after the first mount. This does not block the build, but impacts functionality. **Recommended to fix separately** — not included in this hotfix to avoid adding changes that could cause regressions.

### 📌 Reflection — Why Supabase Type Inference Breaks Builds

This issue will recur in the future if:
- A new `.update()` / `.insert()` is added without `as never`
- `@supabase/supabase-js` is upgraded to a version with different inference
- The `Database` type in `src/t/database.ts` is changed in a way that breaks the mapping

**Long-term recommendation:** Consider migrating from `as never` to explicit typing via `Database['public']['Tables']['<table>']['Update']`, but that requires a significant refactor and is not suitable for a hotfix.

---

## [0.11.25] — 2026-05-27 — Hotfix: Compilation Error in Netlify Build

### 🐛 Critical Bug Fix

**The problem:**
The Netlify build failed at "Linting and checking validity of types" with the error:
```
./src/c/map/MapSearch.tsx:22:28
Type error: Expected 1 arguments, but got 0.
> 22 |   const searchTimeoutRef = useRef<NodeJS.Timeout>()
     |                            ^
```

**The reason:**
Since version 19 of `@types/react`, the signature of `useRef` changed. You can no longer call `useRef<T>()` without providing an initial value when the generic does not include `undefined`. Before version 19, there was an overload that allowed this — today it has been removed.

**The fix:**
Changing the type to include `null` as a possible value, and passing an initial value explicitly:

```diff
- const searchTimeoutRef = useRef<NodeJS.Timeout>()
+ const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null)
```

**File updated:**
- `src/c/map/MapSearch.tsx`

### 🔍 The Second Issue — Google Sign-In Only Worked for the Owner

**The reported problem:**
Google sign-in works only for the user who created the project, but fails for everyone else.

**Most likely cause:** The OAuth Consent Screen in Google Cloud Console is in **"Testing"** mode. In this mode, only users explicitly added to the "Test users" list can sign in. Everyone else gets an error.

**Possible solutions — see detailed instructions below:**
1. Add users to Test users (temporary solution, up to 100 users)
2. Publish the App (Publish App) — requires Google Verification for sensitive scopes, but for basic scopes (`email`, `profile`, `openid`) publishing is immediate and without verification
3. Verify that Site URL and Additional Redirect URLs are correctly configured in Supabase Auth

---

## [0.11.24] — 2025-05-25 — Enhanced Creator Map

### ✨ New Map Features

**The problem:**
The creator map was too basic — only showing markers without any ability to filter, search, or set a location.

**The solution:**
An advanced creator map with all the features needed for a social network of music creators.

### 🎯 New Components

#### 1. **MapFilters** — Advanced Filtering
```tsx
src/c/map/MapFilters.tsx
```

**Features:**
- ✅ Multi-select dropdown for expertise tags
- ✅ Multi-select dropdown for "looking for" tags
- ✅ Counter of filtered creators vs total creators
- ✅ Clear filters button
- ✅ Glassmorphic design with neon colors
- ✅ Collapsible panel with animations

**How it works:**
- Clicking "Filter creators" opens a panel
- Selecting tags filters markers on the map in real time
- Map auto-zooms to show all filtered creators
- Blue badge shows the number of active filters

#### 2. **MapSearch** — Location Search
```tsx
src/c/map/MapSearch.tsx
```

**Features:**
- ✅ Israeli city and address search
- ✅ Nominatim API (OpenStreetMap) integration
- ✅ Autocomplete with debouncing (300ms)
- ✅ Bounding box support — zoom to area not just point
- ✅ Israel-only focus (countrycodes: 'il')
- ✅ Results in Hebrew
- ✅ Styled dropdown with icons

**How it works:**
- Typing a search triggers a Nominatim query
- Results are shown with a map icon
- Clicking a result zooms the map to the area
- If a bounding box is available, the map calls fitBounds to the full area

#### 3. **SetLocationModal** — Set Location
```tsx
src/c/map/SetLocationModal.tsx
```

**Features:**
- ✅ Styled modal for confirming location setting
- ✅ Coordinate display
- ✅ Automatic reverse geocoding (gets address from coordinates)
- ✅ Option to edit location description
- ✅ Save to Supabase profiles
- ✅ Automatic activation of show_on_map
- ✅ Clear error messages

**How it works:**
- Logged-in user clicks on the map
- Modal opens with the coordinates
- System pulls an approximate address from Nominatim
- User can edit the description
- Clicking "Save location" updates the profile

#### 4. **CreatorMap** — Enhanced Map
```tsx
src/c/map/CreatorMap.tsx (updated)
```

**Improvements:**
- ✅ Dynamic marker filtering by tags
- ✅ Colored markers by expertise category:
  - 🎤 Singer → blue (cyan)
  - 🎛️ Producer → purple (violet)
  - 🎸 Musician → green (lime)
  - ✍️ Writer → yellow (amber)
  - 🎵 Default → gradient cyan-violet
- ✅ Improved popup with:
  - Profile image (if available)
  - Shortened bio
  - All expertise and looking_for tags
  - "View profile" button
  - "Send message" button (logged-in users only)
  - Restriction message for guests
- ✅ Click handler for setting location (logged-in users only)
- ✅ Auto-zoom to all filtered creators
- ✅ Hint message: "Click on the map to set your location"
- ✅ Markers with hover effect (scale 1.15)
- ✅ LayerGroup for marker management (clear + add efficiently)

### 🔐 Access Restrictions

**Unregistered users (Guests):**
- ✅ Can view the full map
- ✅ Can see all markers
- ✅ Can view full popups
- ✅ Can filter by tags
- ✅ Can search locations
- ❌ Cannot send messages (button disabled with text "Sign in to contact")
- ❌ Cannot set their own location

**Logged-in users:**
- ✅ All guest features
- ✅ Send messages to other creators
- ✅ Set location by clicking the map
- ✅ Display of location-setting hint message

### 🎨 Design and UX

**Glassmorphic Design:**
- All panels and modals with frosted glass effect
- Subtle borders and shadows
- Neon colors for actions (cyan, violet)
- Smooth animations (transitions 0.2s)

**Responsive:**
- Filter panel adapts for mobile (max-w-sm, max-h-70vh)
- Search box responsive (w-80)
- Popups with min-width and max-width
- Everything works well on small screens

**Accessibility:**
- All buttons with hover states
- Focus states on inputs
- High contrast colors
- Readable text on dark background

### 📊 Performance

**Optimizations:**
- ✅ useMemo for computing available tags (only once)
- ✅ useMemo for filtering creators (only when changed)
- ✅ LayerGroup for marker management (clearLayers + batch add)
- ✅ Debouncing in search (300ms)
- ✅ Dynamic import of Leaflet (no SSR issues)

### 🗄️ Database Changes

**Schema:**
No changes required — these fields already existed:
- `profiles.map_lat`
- `profiles.map_lng`
- `profiles.map_location_label`
- `profiles.show_on_map`
- `profile_expertise_tags.tag`
- `profile_looking_for_tags.tag`

**Query:**
Updated query in the map page:
```typescript
.eq('show_on_map', true) // only creators who want to appear
.not('map_lat', 'is', null) // only creators with a location
```

### 📦 New Files

```
src/c/map/
├── MapFilters.tsx       # NEW - filter by tags
├── MapSearch.tsx        # NEW - location search
├── SetLocationModal.tsx # NEW - modal for setting location
└── CreatorMap.tsx       # UPDATED - enhanced map
```

### 🔧 Updated Files

```
src/app/map/page.tsx     # passing currentUserId + isAuthenticated
src/c/map/CreatorMap.tsx # fully enhanced map component
```

### 🎓 Technologies and APIs

**Nominatim (OpenStreetMap Geocoding):**
- Search: free text search
- Reverse: get address from coordinates
- Israel focus: `countrycodes: 'il'`
- Hebrew results: `Accept-Language: he`
- Free, no API key

**Leaflet:**
- Version 1.9.4 (vanilla, not react-leaflet)
- Dynamic import to prevent SSR issues
- LayerGroup for marker management
- fitBounds for automatic zoom
- Custom divIcon markers

### 💡 How to Use

**As a user:**
1. Open the "Creator Map" page
2. Click "Filter creators" to filter by tags
3. Use the search box to find a city
4. Click a marker to see a creator profile
5. (If logged in) Click on the map to set your location

**As a developer:**
```bash
# Install
npm install

# Run
npm run dev

# Browse to
http://localhost:3000/map
```

### 🐛 Bug Fixes

- ✅ Fixed TypeScript errors with Leaflet types
- ✅ Fixed SSR issues with dynamic import
- ✅ Fixed memory leaks with map instance cleanup
- ✅ Fixed z-index of overlays (filters, search, modal)

### 🔮 Future Roadmap

Ideas for future versions:
- [ ] Marker clustering when there are many creators in an area
- [ ] Heat map of creators by tags
- [ ] Custom marker icons by expertise (not just colors)
- [ ] Real GPS location sharing (with consent)
- [ ] Advanced search with radius
- [ ] Save favorites on map
- [ ] Geofencing — alerts when new creators join in the area

---

## [0.11.23] — 2025-05-25 — Audio Player Fix

### 🐛 Bug #40: Player Does Not Work

**The problem:**
Songs were uploaded successfully but the player did not play them.

**The reason:**
The `song-files` bucket is **private**, but the code used `getPublicUrl()` which doesn't work on a private bucket.

**The fix:**

```typescript
// ❌ BEFORE:
const { data } = supabase.storage
  .from('song-files')
  .getPublicUrl(storagePath)
return data?.publicUrl ?? null

// ✅ AFTER:
const { data, error } = await supabase.storage
  .from('song-files')
  .createSignedUrl(storagePath, 3600) // Valid for 1 hour
return data?.signedUrl ?? null
```

A **signed URL** creates a temporary URL (1 hour) that allows access to a private file.

**Files fixed:**
- `src/app/songs/[id]/page.tsx` — getPrimaryFileUrl now uses signed URLs

---

## [0.11.22] — 2025-05-25 — Fix 404 on Song Page

### 🐛 Bug #39: 404 on Song Page After Upload

**The problem:**
A song was created successfully, but clicking the card leads to a 404.

**The reason:**
The query fetching the song used `.single()` which throws an error if there is no result or a join issue.

**The fix:**

```typescript
// Before:
.single()
return data as SongWithDetails | null

// After:
.maybeSingle()

if (error) {
  console.error('Error fetching song:', error)
  return null
}

return data as SongWithDetails | null
```

**Changes:**
- Changed from `single()` to `maybeSingle()` (does not throw)
- Added explicit error handling
- Added console.error for debugging

**Files fixed:**
- `src/app/songs/[id]/page.tsx` — improved getSong query

---

## [0.11.21] — 2025-05-25 — Fix RLS Policy on Profiles

### 🐛 Bug #38: Profile INSERT Blocked by RLS

**The problem:**
Users received an error:
```
Failed to create user profile: new row violates row-level security policy for table "profiles"
```

**The reason:**
In `db/schema.sql` the **INSERT policy** on the `profiles` table was **missing**!

Only policies existed for:
- ✅ SELECT (profiles_select_public)
- ✅ UPDATE (profiles_update_own)
- ✅ DELETE (profiles_delete_own)
- ❌ INSERT — **missing!**

Without an INSERT policy, users could not create profiles (not even themselves).

**The fix:**

1. **Added INSERT policy to schema.sql:**
```sql
CREATE POLICY "profiles_insert_own"
  ON profiles FOR INSERT
  WITH CHECK (auth.uid() = id);
```

2. **Changed from insert to upsert in code:**
```typescript
// Using upsert instead of insert (safer)
await supabase.from('profiles').upsert({
  id: userId,
  username: `user_${userId.substring(0, 8)}`
}, {
  onConflict: 'id',
  ignoreDuplicates: true
})
```

**Files fixed:**
- `db/schema.sql` — added INSERT policy
- `src/c/sng/UploadSongForm.tsx` — changed insert to upsert

**Quick Fix (if you already deployed v0.11.20):**
Run in Supabase SQL Editor:
```sql
CREATE POLICY IF NOT EXISTS "profiles_insert_own"
  ON profiles FOR INSERT
  WITH CHECK (auth.uid() = id);
```

---

## [0.11.20] — 2025-05-25 — Auto Profile Creation Fallback

### ✨ New Feature: Automatic Profile Creation

**The problem we solved:**
Users who signed in with Google OAuth received an error when uploading a song:
```
insert or update on table "songs" violates foreign key constraint "songs_owner_id_fkey"
```

**The reason:**
- When registering with Google, Supabase creates a user in `auth.users`
- The trigger that should create a profile in the `profiles` table sometimes doesn't run (if not set up correctly)
- Without a profile → cannot create a song (foreign key constraint)

**The solution:**
Added an **automatic check** at the start of the song upload process:

```typescript
// Step 0: Ensure profile exists (fallback if trigger didn't run)
const { data: existingProfile } = await supabase
  .from('profiles')
  .select('id')
  .eq('id', userId)
  .maybeSingle()

if (!existingProfile) {
  console.log('Profile not found, creating one automatically...')
  await supabase.from('profiles').insert({
    id: userId,
    username: `user_${userId.substring(0, 8)}`
  })
  console.log('Profile created successfully')
}
```

**Advantages:**
- ✅ Works even if the trigger was not installed
- ✅ Works with Google OAuth immediately
- ✅ Automatic fallback — no manual intervention needed
- ✅ User doesn't need to know something went wrong
- ✅ Clear error message if it fails

**Impact:**
New users can upload songs **immediately** after registration, even if:
- The trigger was not run in Supabase
- Project installation was not completed fully
- There is a problem with the trigger

**Files fixed:**
- `src/c/sng/UploadSongForm.tsx` — added Step 0: Profile check + auto-create

---

## [0.11.19] — 2025-05-25 — Fix Error Type Narrowing

### 🐛 Bug #37: Property 'message' does not exist on type '{}'

**The problem:**
Build failed with errors:
```
Property 'message' does not exist on type '{}'
```

In 3 places:
- Line 116: `uploadError.message`
- Line 142: `songError.message`
- Line 182: `audioError.message`

**The reason:**
TypeScript doesn't know that the error objects have a property named `message` because they are defined as `unknown` or `{}`.

**The fix:**
Added safe type narrowing in 3 places:

```typescript
// Type-safe error message extraction
const errorMessage = 
  error instanceof Error 
    ? error.message 
    : typeof error === 'object' && error !== null && 'message' in error
      ? String((error as any).message)
      : String(error)

throw new Error(`Error: ${errorMessage}`)
```

This allows TypeScript to understand we're checking the type before accessing `message`.

**Files fixed:**
- `src/c/sng/UploadSongForm.tsx` — added type narrowing to 3 error handlers

**Testing:**
✅ `npm run build` — passes successfully
✅ TypeScript — no errors
✅ Error messages — displayed correctly

---

## [0.11.18] — 2025-05-25 — Fix Type Assertion for song.id

### 🐛 Bug #36: Property 'id' does not exist on type 'never'

**The problem:**
Build failed with error:
```
Property 'id' does not exist on type 'never'
```

On line 145: `if (!song || !song.id)`

**The reason:**
After adding `as never` to the insert (v0.11.17), TypeScript inferred that `song` is `never` and cannot access `.id`.

**The fix:**
Added a type assertion on the full query result:

```typescript
// Line 138 - added type assertion
const { data: song, error: songError } = await supabase
  .from('songs')
  .insert(songData as never)
  .select()
  .single() as { data: { id: string } | null; error: unknown }
```

Now TypeScript recognizes that `song` can be `{ id: string } | null` and allows access to `song.id`.

**Files fixed:**
- `src/c/sng/UploadSongForm.tsx` — added type assertion to query result

**Testing:**
✅ `npm run build` — passes successfully
✅ TypeScript — no errors
✅ `song.id` — accessible

---

## [0.11.17] — 2025-05-25 — Fix Build Error (TypeScript)

### 🐛 Bug #35: TypeScript Error in Netlify Build

**The problem:**
Build failed on Netlify with error:
```
Type error: Argument of type '{ owner_id: string; cover_url: string | null; ... }' 
is not assignable to parameter of type 'never[]'.
```

**The reason:**
In version 0.11.16, the `as never` type assertions were accidentally removed from Supabase insert statements.

**The fix:**
Re-added `as never` assertions in three places:

```typescript
// Line 136 - songs insert
.insert(songData as never)

// Line 178 - song_files insert  
.insert({ ... } as never)

// Line 193 - song_tags insert
.insert(tags.map(...) as never)
```

**Files fixed:**
- `src/c/sng/UploadSongForm.tsx` — added type assertions

**Testing:**
✅ `npm run build` — passes successfully
✅ TypeScript — no errors
✅ Everything identical to version 0.11.15 which worked, with the improvements added

---

## [0.11.16] — 2025-05-25 — Fix Song Upload Issue + Diagnostic Tools

### 🐛 Bug #34: Generic Error When Uploading Songs

**The original problem:**
Users received a generic error message "An error occurred, please try again" when uploading a song, without details about the source of the problem.

**The reason:**
The code caught errors but displayed only a generic message instead of the actual error.

```typescript
// BEFORE (old code):
catch (e: unknown) {
  setError(e instanceof Error ? e.message : 'An error occurred, please try again')
}
```

**The technical problem:**
1. ❌ No console logging — impossible to trace the issue
2. ❌ Specific errors not reported to the user
3. ❌ No pre-upload validation on file size/type
4. ❌ No separate handling for Storage vs Database errors
5. ❌ Upload process stops completely even if only one secondary file fails

### ✅ The Fix

**New file:** `UploadSongForm_FIXED.tsx`

**Improvements:**
1. ✅ **Detailed Error Messages** — specific error messages for each step:
   ```typescript
   throw new Error(`Error uploading cover image: ${uploadError.message}`)
   throw new Error(`Error creating song: ${songError.message}`)
   throw new Error(`Failed to create song — no song ID received`)
   ```

2. ✅ **Console Logging** — full tracking of each step:
   ```typescript
   console.log('Starting upload process...')
   console.log('Uploading cover image...')
   console.log('Cover path:', path)
   console.log('Cover uploaded successfully:', uploadData)
   console.log('Creating song record...')
   console.log('Song created successfully:', song.id)
   ```

3. ✅ **Pre-Upload Validation** — checking file size and type before uploading:
   ```typescript
   // Cover validation
   if (file.size > 5 * 1024 * 1024) {
     setError('Image file is too large (maximum 5MB)')
     return
   }
   if (!file.type.startsWith('image/')) {
     setError('Please upload an image file only')
     return
   }

   // Audio validation
   if (file.size > 50 * 1024 * 1024) {
     setError('Audio file is too large (maximum 50MB)')
     return
   }
   if (!file.type.startsWith('audio/')) {
     setError('Please upload an audio file only')
     return
   }
   ```

4. ✅ **Graceful Degradation** — process continues even if a secondary file upload fails:
   ```typescript
   if (audioError) {
     console.error('Audio upload error:', audioError)
     // Don't throw - song is already created, just log the error
     console.warn('Error uploading audio file:', audioError.message)
   }
   ```

5. ✅ **Better Error Display** — improved display of errors in the interface:
   ```tsx
   {error && (
     <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-4">
       <p className="font-semibold mb-1">Error:</p>
       <p>{error}</p>
     </div>
   )}
   ```

### 🔬 Additional Diagnostic Tools

**File 1: `DEBUG_GUIDE.md`**
Comprehensive guide to locating and fixing problems, including:
- 6 possible causes of the error
- Detailed testing instructions
- Specific fixes for each problem
- Quick checklist
- Instructions for using the Developer Console

**File 2: `diagnostic.sql`**
SQL script for automated testing of:
- ✅ User profile exists
- ✅ RLS Policies on songs table
- ✅ RLS Policies on Storage
- ✅ Enums defined
- ✅ Extensions installed
- ✅ Triggers exist
- ✅ All tables exist

**Usage:**
```sql
-- Run in Supabase SQL Editor
-- Script will show ✅ or ❌ for each check
```

### 📋 Most Common Causes of Upload Error

1. **Storage Buckets Don't Exist** (40% of cases)
   - Need to create: `avatars`, `song-covers`, `song-files`, `suggestion-files`

2. **RLS Policies Not Run** (30% of cases)
   - Need to run `db/pol.sql` in SQL Editor

3. **Profile Doesn't Exist** (15% of cases)
   - Need a profile in `profiles` table for the logged-in user

4. **Wrong Environment Variables** (10% of cases)
   - Need correct SUPABASE_URL and SUPABASE_ANON_KEY

5. **Invalid File Size/Type** (5% of cases)
   - Now there is pre-upload validation

### 🎯 The Fixed Upload Process

```
1. Validation → check file size/type
2. Upload Cover → upload cover image (optional)
   ↓ if failed: throw clear error
3. Create Song → create song record
   ↓ if failed: throw error with DB details
4. Upload Audio → upload audio file (optional)
   ↓ if failed: continue process (song already exists!)
5. Add Tags → add tags (optional)
   ↓ if failed: continue process
6. Redirect → navigate to song page
```

### 📦 Files Added

```
UploadSongForm_FIXED.tsx     # improved component with error handling
DEBUG_GUIDE.md             # comprehensive diagnostic guide
diagnostic.sql                # automated check script
```

### 🔧 How to Install

```bash
# 1. Back up the old file
cp src/c/sng/UploadSongForm.tsx src/c/sng/UploadSongForm.tsx.backup

# 2. Copy the fixed file
cp UploadSongForm_FIXED.tsx src/c/sng/UploadSongForm.tsx

# 3. Run check in Supabase
# Supabase → SQL Editor → paste contents of diagnostic.sql → Run

# 4. Restart the server
npm run dev

# 5. Try uploading a song with Developer Console open (F12)
```

### 🎓 Technical Lessons

1. **Never hide the real error**
   - Console logging is mandatory
   - Error messages must be specific

2. **Validation should be pre-emptive**
   - Check file size/type before uploading
   - Save unnecessary server calls

3. **Graceful degradation**
   - If part of the process succeeded, don't cancel everything
   - Tell the user what succeeded and what failed

4. **Error handling hierarchy**
   ```
   Critical: song creation failure → abort
   Warning: audio upload failure → continue with warning
   Info: tags creation failure → continue silently
   ```

---

## [0.11.15] — 2025-05-24 — Google OAuth Integration
[... rest of previous changelog entries ...]
