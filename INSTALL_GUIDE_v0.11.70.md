# INSTALL_GUIDE — gather-songs v0.11.70

> **What this guide covers:** how to upgrade an existing 0.11.69 install to 0.11.70, OR install 0.11.70 fresh.
>
> **Scope of this release:** v0.11.70 ships SEO Foundation Phase 2 — a dynamic `/sitemap.xml` that lists every public song and profile, plus the eight indexable static routes. The route is ISR-cached for an hour, so once it ships, Google fetches it from the edge without hitting your DB. **No DB migration, no env-var change, no storage-policy change, no new dependency, no `og-default.png` follow-up** (still pending from v0.11.69 — see section B if not yet uploaded). Pure source-tree update.

---

## Path A — Upgrading from 0.11.69 → 0.11.70

If you already have 0.11.69 deployed and running, this is the entire upgrade procedure.

### A.1 — Pull the new code

```bash
git pull origin main
```

(Or extract the v0.11.70 archive on top of your existing checkout.)

### A.2 — Install dependencies *(safe to skip)*

```bash
npm install
```

`package.json` and `package-lock.json` are identical to v0.11.69 except for the version bump. **No new dependencies in v0.11.70** — the sitemap uses `@supabase/supabase-js` directly (already a direct dep of the project for `createClient` usage in client components).

### A.3 — Build & deploy

```bash
npm run build      # prebuild hook auto-runs build:i18n; rebuilds translations.generated.ts
```

Or, for Cloudflare Workers via OpenNext:

```bash
npm run build:cloudflare
npm run deploy
```

That's it. No SQL to paste, no Supabase Dashboard toggle, no env-var to add, no storage-policy SQL. As soon as the new build is live, `/sitemap.xml` will return valid XML at your deployment URL.

### A.4 — Verification (optional but recommended)

After deploy, verify three things:

#### Item 1 — `/sitemap.xml` returns valid XML

```bash
curl -s https://gather-songs.com/sitemap.xml | head -30
```

Expected:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
<url>
<loc>https://gather-songs.com/</loc>
<lastmod>2026-06-04T...</lastmod>
<changefreq>weekly</changefreq>
<priority>1</priority>
</url>
<url>
<loc>https://gather-songs.com/songs</loc>
<lastmod>...</lastmod>
<changefreq>daily</changefreq>
<priority>0.9</priority>
</url>
...
```

`Content-Type` should be `application/xml`:

```bash
curl -sI https://gather-songs.com/sitemap.xml | grep -i content-type
```

#### Item 2 — Dynamic entries are populated

Count the `<url>` entries — you should see at least 8 static routes plus one entry per public song plus one per profile with a username:

```bash
curl -s https://gather-songs.com/sitemap.xml | grep -c "<url>"
```

If you only see 8 (the static routes), something is wrong — likely the Supabase env vars aren't reaching the runtime (see Troubleshooting below).

You can also confirm specific content appears. For a known public song id, grep the response:

```bash
curl -s https://gather-songs.com/sitemap.xml | grep "<loc>https://gather-songs.com/songs/<ID>"
```

#### Item 3 — Private songs are NOT in the sitemap

For a song you've marked `is_public = false`, confirm it doesn't appear:

```bash
curl -s https://gather-songs.com/sitemap.xml | grep "<loc>https://gather-songs.com/songs/<PRIVATE_ID>"
# Expected: no match
```

(This is consistency-only — your private song would still 404 for guests via the v0.11.69 metadata `noindex` gate; the sitemap just shouldn't tell Google the URL exists.)

#### Item 4 — robots.txt still points at sitemap.xml

The v0.11.69 robots.txt referenced `/sitemap.xml`; v0.11.70 just makes the target real:

```bash
curl -s https://gather-songs.com/robots.txt | grep -i sitemap
# Expected: Sitemap: https://gather-songs.com/sitemap.xml
```

### A.5 — Submit the sitemap to Google Search Console (recommended, one-time)

This is the step that actually accelerates indexing — without it, Google finds the sitemap eventually via the `robots.txt` reference, but submitting explicitly is faster.

1. Open [Google Search Console](https://search.google.com/search-console).
2. Pick your `gather-songs.com` property (or add it if you haven't yet).
3. Sidebar → **Sitemaps**.
4. Enter `https://gather-songs.com/sitemap.xml` and click **Submit**.
5. Within a few hours Google shows the URL count it discovered.

Do the same in [Bing Webmaster Tools](https://www.bing.com/webmasters) if you care about Bing.

### A.6 — Cache notes

The route uses `export const revalidate = 3600` — Next.js prerenders it at build time and re-renders every hour. On Cloudflare Workers via OpenNext, that revalidation hint also drives the edge cache headers. So:

- **First visitor after a deploy** sees the build-time XML (with songs/profiles present as of build time).
- **Subsequent visitors within the hour** get the same cached XML.
- **At ~1 hour from the last refresh**, the next visitor triggers a fresh render in the background; the cached version is still served to that visitor, and the new one becomes the cached response from then on.

New songs/profiles take up to 1 hour to appear in the sitemap. Acceptable trade-off for the cache; Google itself usually takes hours-to-days to recrawl after a sitemap update anyway.

If you ever want instant inclusion (no cache), change line `export const revalidate = 3600` in `src/app/sitemap.ts` to `export const revalidate = 0` or `export const dynamic = 'force-dynamic'`. The DB queries are cheap (two `.select` on indexed columns with `is_public` and `username IS NOT NULL` filters — both already indexed in the schema), but they'll run on every crawler request, which Googlebot can do hundreds of times a day.

---

## Path B — Carry-over from v0.11.69: `public/og-default.png`

This was the manual op flagged in `INSTALL_GUIDE_v0.11.69.md`. If you already uploaded the asset, skip this section.

Every page's `<meta property="og:image">` falls back to `/og-default.png`. Until you upload that file, share-link previews on Facebook/Twitter/Slack/WhatsApp render without a thumbnail (the meta tag is still emitted; the asset just 404s).

**Spec**: 1200×630, brand-styled (dark background, "Gather Songs" wordmark, optional tagline). Save as `public/og-default.png` and redeploy.

This is independent of v0.11.70 — the sitemap doesn't depend on the image at all.

---

## Path C — Fresh install

Follow [README.md](README.md) sections 1–8 unchanged. Nothing in the install flow changes in v0.11.70.

Once installation finishes, `npm run build` will automatically prerender `/sitemap.xml` (the route is auto-discovered by Next.js File Conventions — same mechanism that wires `/robots.txt` from v0.11.69). The first build will populate the sitemap from your DB; subsequent revalidations happen every hour.

---

## Troubleshooting

### `/sitemap.xml` returns only 8 static entries — no songs or profiles

The DB queries fell through the try/catch fallback path. Two possible causes:

1. **Env vars not reaching the runtime.** Verify both `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are set in the deploy environment. On Cloudflare Workers, check **Workers & Pages → your project → Settings → Variables and Secrets**. On Vercel, check **Project Settings → Environment Variables**.
2. **DB unreachable at render time.** A transient Supabase outage during the prerender would log `[sitemap] failed to fetch dynamic entries: <error>` to the build output, fall back to static-only, and cache that static-only response for the hour. Solution: trigger a redeploy or wait for the next ISR refresh.

To prove which it is, check the build log for the `[sitemap]` prefix. If you see the line — DB unreachable; redeploy. If you don't — env vars missing; configure them and redeploy.

### `/sitemap.xml` returns 500 (or HTML error page)

The default export must return `MetadataRoute.Sitemap`. If you edited `src/app/sitemap.ts` and broke the return type, `next build` will fail at type-check (not at runtime), so this should never happen in a deployed build. If you see it: roll back the file from git, re-run `npm run build`, redeploy.

### `lastmod` timestamps look stale

The static-route entries use the build/refresh time. If you redeployed at 12:00 and check at 13:30, the static entries still say 12:00 — that's correct; the ISR cache is 1h and the next visitor after 13:00 triggers the refresh. Force-refresh by triggering a redeploy.

### Want to test locally without real Supabase env vars

Set placeholder values in `.env.local`:

```
NEXT_PUBLIC_SUPABASE_URL=https://fake-host.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.fake.test
```

`npm run build && npx next start` then `curl http://localhost:3000/sitemap.xml` returns the static-only sitemap (the fake DB call falls through the try/catch). This is the same graceful-degradation path that production uses if Supabase has an outage during build.

---

## What's NOT in this release

- No new dependencies — sitemap uses `@supabase/supabase-js` directly (already a dep).
- No DB migration — `songs.updated_at` and `profiles.updated_at` were already in the schema with `trg_*_updated_at` triggers.
- No RLS policy change — sitemap reads only `is_public=true` songs and any profile with a username; both already covered by the existing anon-RLS policies in `db/pol.sql`.
- No storage bucket change.
- No env var change.
- No Realtime publication change.
- No CSV translation change (sitemap is structured data, no UI text).

---

## Identified but deferred (for v0.11.71+)

- **SEO Foundation Phase 3** — Schema.org JSON-LD structured data (`MusicRecording`, `Person`, `WebSite`). Brief in the v0.11.71 continuation prompt.
- **SEO Foundation Phase 4** — hreflang alternates. Conditional on i18n architecture decision (cookie-based vs URL-based).
- **Per-song dynamic OG images** via `next/og` `ImageResponse` — separate brief.
- **Sitemap-index** if content count approaches 50,000.

Full list of "do not touch until briefed" items lives in the v0.11.71 continuation prompt.
