# Gather Songs — Install / Upgrade Guide
## Version 0.11.75 — Locale-aware in-app `<Link>` references

> **TL;DR for upgraders from v0.11.74:** Pull, `npm install`, redeploy.  
> **NO database migration. NO env vars. NO storage policy changes. NO new dependencies.**  
> The locale-aware links activate automatically on the next request.

---

## What changed in v0.11.75

This is a **client-side UX patch** with zero infrastructure impact. The goal is to make in-app navigation respect the user's chosen language (Hebrew at un-prefixed paths; English at `/en/`-prefixed paths — the URL convention introduced in v0.11.72).

Before v0.11.75: a user on `/en/about` who clicked a `<Link href="/songs">` landed at `/songs` (Hebrew). The page itself was correct as an SEO surface, but the UX was wrong — the user had explicitly chosen English and the click silently flipped them back to Hebrew.

After v0.11.75: every internal `<Link>`, every `router.push()`, every `window.location.href` to an internal path, every `redirect(buildAuthRedirectUrl(...))`, and every link inside the Leaflet creator-map popups, all preserve the locale prefix.

---

## Upgrade checklist

### 1. Pull the new version

```bash
git pull
# or extract the archive to your project directory
```

### 2. Install dependencies

```bash
npm install
```

No new dependencies were added in v0.11.75. The `npm install` is only there to refresh the lockfile / ensure your `node_modules` matches the committed lockfile after any branch switch.

### 3. Rebuild

For local development:
```bash
npm run dev
```

For production:
```bash
npm run build       # Vercel-style Next.js build
# OR
npm run build:cloudflare  # Cloudflare Workers via OpenNext
```

Both build paths compile cleanly with the same routes as v0.11.74:
- 20 user-facing pages
- 3 internal routes (`/auth/callback`, `/robots.txt`, `/sitemap.xml`)
- 1 file-convention OG image route (`/songs/[id]/opengraph-image`)

### 4. Deploy

#### Vercel
Push to your main branch — Vercel auto-deploys via the existing webhook.

#### Cloudflare Workers via OpenNext
```bash
npm run deploy
```
Or push to main if you've wired the GitHub Actions workflow (`.github/workflows/deploy-cloudflare.yml`).

#### Cloudflare Workers Builds (Git-integrated dashboard)
No change required — the dashboard's "Build command" should already be `npm run build:cloudflare` (set during v0.11.34 upgrade).

---

## What you do NOT need to do

- ❌ **No DB migration to run.** The last migration is `m018` (v0.11.74). v0.11.75 ships nothing new under `db/`.
- ❌ **No env var changes.** `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` keep their existing values.
- ❌ **No storage policy update.** Buckets and RLS unchanged.
- ❌ **No CSV translation changes.** v0.11.75 is markup-only — no new user-facing strings.
- ❌ **No new dependencies.** `package-lock.json` is updated only because the `version` bumped in `package.json`.

---

## How to verify the upgrade worked

### Smoke test in a browser

1. Visit `https://your-domain/en` (the English home page).
2. Click any internal link in the page (footer "Discover Songs", CTA "Upload song", a song card, etc.).
3. The URL after click should still start with `/en/` — for example, clicking "Discover Songs" should land on `/en/songs`, not `/songs`.
4. Click the language toggle (top-right). The page should flip to the Hebrew equivalent (`/songs`).
5. Click any link — the URL should now be un-prefixed (`/about`, not `/en/about`).

### Smoke test on the creator map

1. Visit `https://your-domain/en/map`.
2. Click a creator marker to open the popup.
3. The "Profile" button inside the popup should link to `/en/pro/<username>`.
4. If you're not signed in, the "Sign in to contact" button should link to `/en/?auth=login&reason=contact&to=…`.
5. If you ARE signed in, the "Send message" button should link to `/en/inbox?to=…`.

### Smoke test on the auth flow

1. As a guest, visit `https://your-domain/en/songs/new`.
2. You should be redirected to `/en/?auth=login&reason=upload-song&returnTo=%2Fen%2Fsongs%2Fnew` (the modal opens on `/en`, not on `/`).
3. After successful sign-in, you should land back at `/en/songs/new` (locale-preserved).

---

## Rollback

If you need to roll back to v0.11.74:

```bash
git checkout v0.11.74-tag   # or your archived branch
npm install
npm run build
```

There's nothing to undo on the DB / storage / env side, because v0.11.75 didn't touch any of those.

---

## Known issues / Open items

### Deliberate skip — Navbar bare auth URLs

The global header sign-in / sign-up CTAs in `src/c/lay/Navbar.tsx` are intentionally bare URLs (`/?auth=login` and `/?auth=register`). The `<LLink>` wrapper still localises them correctly (so an English user sees `/en/?auth=login`), but no `reason` or `returnTo` is added — the global header CTA has no specific action context to convey. This is a product decision documented in `.ai-context.md` Open Issues, not an oversight.

### Open-issues unchanged from v0.11.74

- **Google OAuth login works only for the project owner** — most likely cause is Google Cloud OAuth Consent Screen in "Testing" mode. Action required in Google Cloud Console + Supabase Auth Redirect URLs. See historical INSTALL_GUIDE_v0.11.35.md (kept in archives) for steps.

---

## Future releases (preview)

These are planned for the upcoming sessions — **not part of v0.11.75**:

- **v0.11.76** — documentation archive split (`CHANGELOG_archive_pre_0_11_60.md`, `.ai-context-archive-2026Q2.md`) — `CHANGELOG.md` and `.ai-context.md` have grown across 75 versions; an archive split shrinks the context that future AI sessions need to load.
- **v0.11.77** — error monitoring (Sentry / Highlight / Axiom — investigation required before recommendation) + Vitest test scaffold (signup → profile trigger, cross-user RLS isolation, migration idempotency).
- **v0.11.78** — file splitting refactor (`CreatorMap.tsx` ~1650 lines → hooks + sub-components; `ListeningMode.tsx` ~1300 lines → similar).
- **v0.11.79+** — profile dynamic OG images (extending the v0.11.73 pattern), then long-term items each requiring a separate brief.

---

## Files touched in v0.11.75 (for code reviewers)

**New**:
- `src/c/ui/LLink.tsx` — client-side locale-aware `<Link>` wrapper

**Foundation**:
- `src/lib/seo.ts` — `localePath()` extended for query strings + hash
- `src/lib/constants.ts` — `buildAuthRedirectUrl()` accepts optional `locale`

**Server components (16)** — manual `localePath(href, locale)` after `getServerT()`:
- `src/c/lay/Footer.tsx`
- `src/app/page.tsx`, `src/app/about/page.tsx`
- `src/app/songs/[id]/page.tsx`, `src/app/pro/[username]/page.tsx`
- `src/app/dash/page.tsx`, `src/app/mine/page.tsx`, `src/app/favs/page.tsx`, `src/app/inbox/page.tsx`, `src/app/net/page.tsx`, `src/app/contact/page.tsx`, `src/app/not-found.tsx`
- `src/app/songs/new/page.tsx`, `src/app/songs/[id]/edit/page.tsx`, `src/app/pro/[username]/edit/page.tsx` (redirects also locale-aware)

**Client components (8)** — `import { LLink as Link } from '@/c/ui/LLink'`:
- `src/c/lay/Navbar.tsx`, `src/c/ui/GuestPrompt.tsx`
- `src/c/sng/SongCard.tsx`, `src/c/sng/ListeningMode.tsx`, `src/c/sng/SongProductionChecklist.tsx`
- `src/c/pro/CreatorReviewsList.tsx`
- `src/c/map/TeamCard.tsx`
- `src/c/msg/DashboardClient.tsx`

**Client navigation (8)** — `router.push` / `window.location.href` wrapped in `localePath()`:
- `src/c/auth/AuthModal.tsx` (password-reset `next=/dash`)
- `src/c/lay/Navbar.tsx` (logout)
- `src/c/net/PartnerFilters.tsx`, `src/c/sng/SongFilters.tsx`
- `src/c/sng/UploadSongForm.tsx`, `src/c/sng/EditSongForm.tsx`
- `src/c/pro/ProfileEditForm.tsx`
- `src/c/sng/SongCard.tsx` (save-heart modal host)

**Map popup**:
- `src/c/map/CreatorMap.tsx` — `buildPopupHtml` signature + 3 hrefs + effect deps

**Total: 30 files** (1 new, 29 modified).

---

## Support

If something doesn't work as expected after upgrade:

1. Confirm `npm install` ran cleanly (no errors).
2. Confirm `npm run build` produces 20 user-facing pages + 3 internal + 1 OG image route.
3. Browser-side: hard-refresh / clear cache (the locale cookie + the URL prefix should now align).
4. Server-side: confirm middleware is still in place (`src/middleware.ts` shipping at 90.1 KB).

For any unexpected build error, the most common gotcha is a stale `node_modules` — run `rm -rf node_modules .next && npm install && npm run build`.
