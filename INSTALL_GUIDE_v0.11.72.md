# INSTALL_GUIDE — gather-songs v0.11.72

> **What this guide covers:** how to upgrade an existing 0.11.71 install to 0.11.72, OR install 0.11.72 fresh.
>
> **Scope of this release:** v0.11.72 ships SEO Foundation Phase 4 — **hreflang URL-prefix routing**. English versions of every page now live at `/en/...` URLs (e.g. `/en/about`, `/en/songs/[id]`). Hebrew remains the default at un-prefixed paths. Every page emits `<link rel="alternate" hreflang="he-IL" | "en-US" | "x-default">` annotations + locale-aware canonical URLs. The sitemap declares both language alternates inside every `<url>` block. JSON-LD `url` fields now point at the locale-specific page.
>
> **Implementation choice:** instead of moving every page under an `app/[locale]/...` segment (the standard Next.js i18n approach — would touch ~70 files), v0.11.72 takes a **middleware-rewrite** approach: middleware intercepts `/en/...` paths, rewrites internally to the no-prefix path, sets `gather_locale=en` cookie + `x-gather-locale`/`x-gather-pathname` headers. The existing app folder structure is unchanged. SEO outcome is equivalent (Google sees `/en/about` as a distinct URL from `/about`); refactor footprint is ~10 files instead of ~70.
>
> **Manual op required: NONE.** No DB migration, no env-var change, no storage-policy change, no new dependency, no Supabase Dashboard toggle. (The standing `og-default.png` upload from v0.11.69 is still pending but doesn't block this release.)

---

## Path A — Upgrading from 0.11.71 → 0.11.72

If you already have 0.11.71 deployed and running, this is the entire upgrade procedure.

### A.1 — Pull the new code

```bash
git pull origin main
```

(Or extract the v0.11.72 archive on top of your existing checkout.)

### A.2 — Install dependencies *(safe to skip)*

```bash
npm install
```

`package.json` and `package-lock.json` are identical to v0.11.71 except for the version bump. **No new dependencies in v0.11.72** — middleware rewrites use Next.js's built-in `NextResponse.rewrite`, no library needed.

### A.3 — Build & deploy

```bash
npm run build      # prebuild hook auto-runs build:i18n
```

For Cloudflare Workers via OpenNext:

```bash
npm run build:cloudflare
npm run deploy
```

Routes table is unchanged from v0.11.71 (19 user-facing pages + 3 internal: `/auth/callback`, `/robots.txt`, `/sitemap.xml`). Middleware bundle grows by ~10 KB (the new locale-prefix logic + extracted helper).

### A.4 — Verification (recommended)

After deploy, verify four things:

#### Item 1 — `/en` returns 200 with locale headers

```bash
curl -sI https://gather-songs.com/en
```

Expected headers:
- `HTTP/1.1 200 OK`
- `set-cookie: gather_locale=en; Path=/; Max-Age=31536000; SameSite=lax`
- `x-gather-locale: en`
- `x-gather-pathname: /en`
- `x-middleware-rewrite: /` (Next.js internal — confirms rewrite landed)

The same shape applies to every `/en/<path>` URL (e.g. `/en/about`, `/en/songs/<id>`, `/en/pro/<username>`).

#### Item 2 — `/he/<path>` 308-redirects to `/<path>`

Hebrew is the default and lives at un-prefixed URLs. The `/he/...` variant is treated as a typo and permanently redirected:

```bash
curl -sI https://gather-songs.com/he/about
```

Expected:
- `HTTP/1.1 308 Permanent Redirect`
- `location: /about`

#### Item 3 — hreflang annotations appear on every page

```bash
curl -s https://gather-songs.com/ | grep 'rel="alternate" hreflang'
curl -s https://gather-songs.com/en | grep 'rel="alternate" hreflang'
curl -s https://gather-songs.com/about | grep 'rel="alternate" hreflang'
```

Each should show 3 lines per page (he-IL, en-US, x-default).

#### Item 4 — `/sitemap.xml` carries hreflang alternates inside every `<url>` block

```bash
curl -s https://gather-songs.com/sitemap.xml | head -30
```

Expected: each `<url>` contains exactly three `<xhtml:link rel="alternate" hreflang="…" href="…" />` lines (he-IL, en-US, x-default).

#### Item 5 — `/robots.txt` disallows both Hebrew and English gated paths

```bash
curl -s https://gather-songs.com/robots.txt
```

Expected: 9 Hebrew disallows (`/inbox`, `/dash`, ..., `/auth/callback`) PLUS 9 English mirrors (`/en/inbox`, `/en/dash`, ..., `/en/auth/callback`).

#### Item 6 — Google Search Console (post-deploy, takes 24-72h)

After Google recrawls the site:
1. **Search Console → International Targeting → Language** — should show both `he-IL` and `en-US` as targeted languages.
2. **Search Console → Pages → Indexed pages** — both `/about` and `/en/about` should appear (and similarly for every other indexable URL).
3. **No hreflang errors** under "International Targeting → Language Errors".

#### Item 7 — Rich Results Test still passes

```
https://search.google.com/test/rich-results?url=https://gather-songs.com/songs/<id>
https://search.google.com/test/rich-results?url=https://gather-songs.com/en/songs/<id>
```

Both should detect `MusicRecording` JSON-LD. The `url` field inside the JSON-LD should match the URL being tested (he-IL version emits `https://gather-songs.com/songs/<id>`; en-US version emits `https://gather-songs.com/en/songs/<id>`).

---

## Path B — Fresh install (no existing deployment)

If you're setting up gather-songs from scratch, follow the standard installation guide in `README.md` Sections 1-5. The v0.11.72 changes are entirely source-tree (no DB migration, no Storage Bucket policy change, no env-var change, no Supabase Dashboard toggle) so no extra steps are needed beyond what the README documents.

`db/schema.sql` + the migrations m001 through m017 are exactly as in v0.11.71.

---

## Architectural notes

### Why middleware rewrite, not `app/[locale]/...`

Next.js's standard i18n approach is to put every route under `app/[locale]/...`. That would mean moving ~19 page files plus updating every `<Link href="...">` in the ~30 components that emit internal navigation — a refactor of 70-100 files. The middleware-rewrite approach achieves the same SEO outcome (distinct URLs per language) with ~10 files touched.

The key insight: from Google's perspective, what matters is that `/about` and `/en/about` are distinct URLs serving language-distinct content with hreflang annotations declaring them as alternates of each other. *How* the server delivers that content is implementation detail.

### Why we set the cookie on the response when handling `/en/...`

The `gather_locale` cookie is what `setLocaleAction` writes when the user clicks the LanguageSelector. Reading the cookie is also how OAuth callbacks (matcher-excluded — `/auth/callback` doesn't go through the locale-prefix middleware logic) know which locale to redirect to after sign-in.

Setting the cookie on every English-prefixed page response keeps the cookie in sync with the URL prefix, so a navigation from `/en/about` to `/en/songs` to `/en/auth/callback` flows naturally.

The cookie does NOT override the URL when both are present — the URL always wins (see `getCurrentLocale()` in `src/i18n/getLocale.ts`).

### Why the LanguageSelector navigates instead of just calling `setLocaleAction`

In v0.11.71 (cookie-only model), clicking "EN" called `setLocaleAction('en')` + `router.refresh()` and the same URL re-rendered in English. In v0.11.72, the same URL must NOT re-render in English — `/about` is the Hebrew page, period. So the LanguageSelector now also calls `router.push(localePath('/about', 'en'))` which produces `/en/about`. Both behaviors run in one transition (`setLocaleAction` writes the cookie for back-compat with OAuth callbacks, `router.push` navigates to the new URL).

### Safety + performance properties

- **Open redirect**: `rewrite` builds the target URL from `request.nextUrl.clone()` — always same-origin. No external-host risk.
- **Header injection**: `x-gather-locale` / `x-gather-pathname` are middleware-controlled (`response.headers.set`, never read from request). A user adding their own `x-gather-locale: en` header in a request can't reach the page handler with it — middleware overwrites it.
- **Locale spoofing**: all writes pass through `normaliseLocaleCode()` which validates against the supported set. Garbage values fall through to the default.
- **Supabase auth refresh**: runs FIRST in middleware (before the rewrite logic) so the auth cookies are correctly propagated whether the request is rewritten or not.
- **Performance**: `rewrite` is internal — no extra browser round-trip (unlike `redirect`). The `startsWith('/en/')` check is O(1).
- **Caching**: pages already read cookies (locale), so they were already marked dynamic. The new headers don't change the cache shape.

---

## Known limitations / deferred items

- **og-default.png upload** — still pending from v0.11.69. The Organization JSON-LD references it; until uploaded, that URL 404s, which is harmless (Google falls back to omitting the logo from any knowledge panel).
- **Per-song dynamic OG images** — deferred to v0.11.73 (next release brief).
- **Search Console verification** — Google takes 24-72 hours to recrawl after a sitemap update. The hreflang annotations will not appear in International Targeting reports until the next full crawl cycle.

---

## Rollback

If something is wrong with the v0.11.72 deploy and you need to roll back to v0.11.71:

```bash
git revert HEAD       # or git reset --hard <v0.11.71-tag>
npm run build:cloudflare
npm run deploy
```

The rollback is safe — no DB migration ran, no env var changed, no storage policy was modified. The only thing the v0.11.72 deployment changed is in the JS bundle (middleware logic + helpers). Rollback restores the v0.11.71 cookie-only i18n behavior.

After rollback, any `/en/...` URLs out in the wild (shared links, search indexes) will return 404. There's no clean fallback for this; if rollback is needed, also temporarily add a `redirect` rule from `/en/*` → `/*` until the issue is debugged + re-shipped.
