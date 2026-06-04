# INSTALL_GUIDE — gather-songs v0.11.69

> **What this guide covers:** how to upgrade an existing 0.11.68 install to 0.11.69, OR install 0.11.69 fresh.
>
> **Scope of this release:** v0.11.69 ships SEO Foundation Phase 1 — per-route `<meta name="description">` tags, canonical URLs via `metadataBase`, OpenGraph + Twitter Card social-preview tags, and a `/robots.txt` route. **No DB migration, no env-var change, no storage-policy change, no new dependency.** Pure source-tree update PLUS one **optional but recommended** asset upload (`public/og-default.png` — see section A.5).

---

## Path A — Upgrading from 0.11.68 → 0.11.69

If you already have 0.11.68 deployed and running, this is the entire upgrade procedure.

### A.1 — Pull the new code

```bash
git pull origin main
```

(Or extract the v0.11.69 archive on top of your existing checkout.)

### A.2 — Install dependencies *(safe to skip)*

```bash
npm install
```

`package-lock.json` is identical to v0.11.68 modulo the version bump (no new deps added in v0.11.69). If your `node_modules` is hot from a recent v0.11.68 build, you can skip this step entirely.

### A.3 — Build & deploy

```bash
npm run build      # prebuild hook auto-runs build:i18n; rebuilds translations.generated.ts
```

Or, for Cloudflare Workers via OpenNext:

```bash
npm run build:cloudflare
npm run deploy
```

That's it. No DB SQL to paste, no Supabase Dashboard toggle, no env-var to add, no storage-policy SQL. Every page will start emitting `<meta name="description">`, `<link rel="canonical">`, the full `og:*` / `twitter:*` set, and a `<meta name="robots">` directive the next time it renders. `/robots.txt` will be live at the deployment URL immediately after the deploy completes.

### A.4 — Verification (optional but recommended)

After deploy, manually verify the four item groups:

#### Item 1 — Per-route meta descriptions

Visit any static route (e.g. `/about`) in a browser and view source. Expected `<head>` (or near the top of the streamed body) contains:

```html
<meta name="description" content="מי אנחנו ולמה Gather Songs קיים — פלטפורמה ישראלית…">
```

The Hebrew text varies per route. English flips when the `gather_locale` cookie is `en`. Curl works too:

```bash
curl -s https://<your-domain>/about | grep -oE '<meta name="description"[^>]+>'
```

For dynamic routes:
- `/songs/<public-song-id>` description = `song.description` (truncated to 160 chars on a word boundary, with `…`), or a generic dictionary fallback if the song has no description.
- `/pro/<username>` description = `profile.bio` (same truncation), or a generic creator-profile fallback.

#### Item 2 — Canonical URLs + `metadataBase`

```bash
curl -s https://<your-domain>/songs?genre=rock | grep -oE '<link rel="canonical"[^>]+>'
```

Expected:
```html
<link rel="canonical" href="https://gather-songs.com/songs"/>
```

Note that the canonical for `/songs?genre=rock` is `/songs` WITHOUT the query string. This is intentional — Google deduplicates filter combinations under one canonical identity. Same for `/net?expertise=...`, `/songs?readiness=demo`, etc.

For 404 and `/auth/callback` routes, no `<link rel="canonical">` should appear (404s and route handlers aren't stable URL identities).

#### Item 3 — OpenGraph + Twitter Card meta

```bash
curl -s https://<your-domain>/songs/<public-song-id> | grep -oE '<meta property="og:[^"]+"[^>]+>'
```

Expected (for a public song with `cover_url`):
```html
<meta property="og:title" content="<Song Title> | Gather Songs"/>
<meta property="og:description" content="<song description or fallback>"/>
<meta property="og:url" content="https://gather-songs.com/songs/<id>"/>
<meta property="og:site_name" content="Gather Songs"/>
<meta property="og:locale" content="he_IL"/>
<meta property="og:image" content="https://<supabase-storage>/<cover-path>"/>
<meta property="og:image:width" content="1200"/>
<meta property="og:image:height" content="630"/>
<meta property="og:image:alt" content="<Song Title>"/>
<meta property="og:locale:alternate" content="en_US"/>
<meta property="og:type" content="music.song"/>
```

For a profile page, `og:type` should be `profile` and `og:image` should be the avatar URL (or the default fallback).

For all other pages, `og:type` should be `website` and `og:image` should resolve to `https://<your-domain>/og-default.png`.

Twitter Card tags follow the same shape; `twitter:card` should be `summary_large_image` on every page.

For end-to-end visual preview, use:
- **Facebook / Meta**: https://developers.facebook.com/tools/debug/
- **Twitter / X**: https://cards-dev.twitter.com/validator
- **LinkedIn**: https://www.linkedin.com/post-inspector/
- **Generic preview**: https://opengraph.xyz/

#### Item 4 — `robots.txt`

```bash
curl -s https://<your-domain>/robots.txt
```

Expected output:

```
User-Agent: *
Allow: /
Disallow: /inbox
Disallow: /dash
Disallow: /mine
Disallow: /favs
Disallow: /write
Disallow: /songs/new
Disallow: /songs/*/edit
Disallow: /pro/*/edit
Disallow: /auth/callback

Sitemap: https://gather-songs.com/sitemap.xml
```

The `Sitemap:` line references a URL that does NOT exist yet — `sitemap.xml` is v0.11.70's scope. Google will receive a 404 if it tries to fetch the sitemap; this is harmless (robots.txt sitemap directives are advisory). When v0.11.70 ships the sitemap, this directive will start being honored automatically.

#### Item 5 — Privacy gate on private songs

If you have a private song in your database (`is_public=false`), verify the metadata function blocks the leak:

```bash
# As a guest (no cookies):
curl -s -c /dev/null -b /dev/null https://<your-domain>/songs/<private-song-id> | \
  grep -oE '<title>[^<]+</title>|<meta name="robots"[^>]+>|<meta name="description"[^>]+>'
```

Expected (the page returns 404 to non-owners, but the metadata is still computed by Next.js):
- `<title>` reads "דף לא נמצא | Gather Songs" — NOT the song title
- `<meta name="description">` is the generic 404 description — NOT the song's description
- `<meta name="robots" content="noindex">` is present

The owner's view of the same private song shows the real title + description but ALSO `noindex`, so search engines still can't surface the URL even if they somehow reach it with the owner's session.

### A.5 — Manual op required: upload `public/og-default.png`

**This is the only manual op for v0.11.69.** It is optional in the sense that builds and deploys succeed without it; it is required in the sense that share-link previews on Facebook, WhatsApp, Slack, LinkedIn, and Twitter will render without a thumbnail until the asset exists.

**Specification:**

- **Path in the repo**: `public/og-default.png` (root of the `public/` directory)
- **Dimensions**: 1200 × 630 pixels (OpenGraph 1.91:1 spec)
- **Format**: PNG, ≤200 KB recommended
- **Design**: dark background (matches the platform's matte-black design system), Gather Songs wordmark prominently visible, "פלטפורמת יוצרי המוזיקה הישראלית" (or English equivalent depending on the target audience for the share card) as a subtitle. The exact composition is the designer's choice — the meta tag references `/og-default.png` regardless of the artwork inside.
- **Production URL after deploy**: `https://gather-songs.com/og-default.png` (resolved against `metadataBase`).

**What happens until the asset is uploaded:**

- Builds succeed — `next build` doesn't validate that referenced assets exist.
- `/robots.txt`, `<meta name="description">`, canonicals all work normally.
- The `<meta property="og:image" content="/og-default.png">` tag is rendered on every page.
- When a crawler (Facebook, WhatsApp, etc.) fetches the share card, the image URL returns 404.
- The crawler renders the share card **without an image** — just title + description.

This is harmless but visually weaker. Upload the asset whenever you can; no other deploy step changes.

**To check whether the asset is in place after deploy:**

```bash
curl -sI https://<your-domain>/og-default.png | head -1
```

`HTTP/2 200` = uploaded. `HTTP/2 404` = still missing.

### A.6 — Rollback

The four items are **independent** and revertible individually. The fastest path is `git revert <v0.11.69 commit>` for a full revert; surgical reverts:

| Item | Surgical revert |
|---|---|
| `metadataBase` + root OG/Twitter | In `src/app/layout.tsx`'s `generateMetadata`, remove the `metadataBase`, `twitter`, `robots` blocks and drop `alternateLocale` + `images` from `openGraph`. Restore the v0.11.59 shape. |
| Per-page helper calls | In each of the 18 helper-using pages, swap `buildPageMetadata({...})` back to the v0.11.68 form `return { title: t('meta.<route>.title') }`. The `buildPageMetadata` import + `locale` destructure can stay (inert). |
| `/` (home page) | Restore the v0.11.68 four-line `generateMetadata` form (just `title.absolute`). |
| `/songs/[id]` privacy-gated metadata | Restore the v0.11.68 form that reads only `title, is_public, owner_id`. |
| `/pro/[username]` dynamic metadata | Restore the v0.11.68 form that reads only `display_name, username`. |
| `truncateDescription()` helper | Leave it — it's an additive utility with no callers in v0.11.68. Removal is purely cosmetic. |
| `buildPageMetadata()` helper | Leave it — same reasoning. |
| `src/app/robots.ts` | `rm src/app/robots.ts` — Next.js will stop emitting `/robots.txt`. |
| New CSV rows | Leave them — inert without callers. The CSV format is back-compat. |
| Description in INSTALL_GUIDE | Restore the v0.11.68 file. |

There is no DB state to roll back. Storage policies, RLS, env vars, Supabase Dashboard settings are all untouched by v0.11.69.

---

## Path B — Fresh install at v0.11.69

If this is a NEW environment that has never run gather-songs, follow the full setup steps from `README.md` (Sections 1–4). That guide covers Supabase project creation, SQL schema + policies, storage buckets, Cloudflare Workers + OpenNext deploy, env vars, and the Supabase Dashboard toggles.

After completing the README setup, you are at v0.11.69 — there are no v0.11.69-specific steps beyond the README's standard flow **except the optional `public/og-default.png` upload described in A.5**. The v0.11.69 code changes are entirely inside the source tree (one new file `src/lib/seo.ts`, one new file `src/app/robots.ts`, one new helper in `src/lib/utils.ts`, metadata updates in 19 page files, 20 new CSV rows) and require no operator action beyond the deploy itself.

---

## Pre-existing manual ops still in effect

The following manual ops were introduced in previous versions and remain required for any environment that hasn't run them yet. v0.11.69 does not add or remove any of these.

| Version | Manual op | Required if you haven't already |
|---|---|---|
| **0.11.69** | **Upload `public/og-default.png` (1200×630 brand image)** | **Recommended before deploy — share-link previews degrade gracefully without it** |
| 0.11.63 | Run `db/m017_song_lyrics_lang.sql` once in the Supabase SQL Editor | Yes, unless your DB already has `songs.lyrics_lang` column |
| 0.11.50 | Run `db/m016_song_suno_embed_url.sql` once in the Supabase SQL Editor | Yes, unless your DB already has `songs.suno_embed_url` column |
| 0.11.40 | Run `db/m009_lock_song_immutable_fields.sql` once in the Supabase SQL Editor | Yes, unless your DB has the BEFORE-UPDATE trigger on `songs.created_at`/`owner_id` |
| 0.11.36 | Supabase Dashboard → Authentication → Providers → Email → toggle **Confirm email** OFF | Recommended for the auto-login-after-signup flow |
| 0.11.34 | Cloudflare Workers Builds dashboard → Build command = `npm run build:cloudflare` | Yes, if deploying via the Workers Builds dashboard (not via GitHub Actions) |
| 0.11.33 | Cloudflare Workers project (NOT Pages); env vars `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`; optional `SUPABASE_SERVICE_ROLE_KEY` for any server-only privileged code path | Yes |

Fresh installs from `db/schema.sql` get all the DB changes baked in — those rows of the table only apply when upgrading from a version that predates each migration.

---

## What v0.11.69 explicitly does NOT change

This is a "no surprises" checklist so the operator can confidently deploy without preparing for collateral damage:

- **No new DB migration.** `db/` directory is byte-identical to v0.11.68.
- **No new environment variable.** Same three keys (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, optional `SUPABASE_SERVICE_ROLE_KEY`).
- **No new dependency.** `package.json` `dependencies` and `devDependencies` are byte-identical to v0.11.68. The new `src/lib/seo.ts` and `src/app/robots.ts` use only standard `next` APIs already in the bundle.
- **No realtime publication change.** `supabase_realtime` includes the same tables as v0.11.68.
- **No storage bucket change.** Same buckets, same policies.
- **No RLS policy change.** `db/pol.sql` is byte-identical to v0.11.68.
- **No visual / CSS change.** Same Tailwind utilities, same `globals.css`, same design tokens. The glassmorphic sonic-ecosystem aesthetic is byte-identical. SEO metadata lives in `<head>`; it is not user-visible inside the page.
- **No client-bundle size change.** All metadata work happens server-side in `generateMetadata` functions; the per-route client JS sizes are unchanged (±0–10 B noise from compiler determinism).
- **No URL changes for users.** The same paths render the same content — only the meta tags inside them grew.

---

## Identified but deferred (queued for v0.11.70+)

Documented here for completeness; **not action items for the v0.11.69 install**:

- **`sitemap.xml` (Phase 2)** — `src/app/sitemap.ts` Next.js File Convention emitting a dynamic sitemap of public songs + profiles. The `robots.ts` already references the sitemap URL — Google will see it as soon as v0.11.70 ships.
- **Structured data (JSON-LD) (Phase 3)** — `MusicRecording` schema on `/songs/[id]`, `Person` on `/pro/[username]`, `WebSite` + `Organization` on `/`. v0.11.71.
- **`hreflang` alternates (Phase 4)** — conditional on a decision about URL-based vs cookie-based language selection. v0.11.72.
- **Per-song dynamic OG images** — `src/app/songs/[id]/opengraph-image.tsx` via `next/og` `ImageResponse`. v0.11.73+. Needs Hebrew font + Workers/OpenNext compatibility check.
- **Navbar's bare `/?auth=login`** — intentional. Global header sign-in / register CTAs are clicked deliberately by the user, not redirected from a blocked action.
- The "do not touch" set from v0.11.67's brief — LRC karaoke, WebVTT captioning, auto-transcription, test coverage, Core Web Vitals profiling, separate `/notifications` page, global search bar, cover image crop, skeleton loaders, PWA manifest, rate limiting, error boundaries audit — all stay deferred until brought into a specific brief.

After v0.11.69, **every public page** of the platform has a unique title, a unique description, a stable canonical, a content-appropriate `og:type`, and a social-card image (default brand image or per-content asset). Private content is `noindex`-gated at the metadata layer so a crawler that somehow obtains a private URL still cannot surface it in search results.
