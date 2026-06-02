# INSTALL GUIDE — Gather Songs v0.11.59

> Per-route browser document titles. **No infrastructure changes — pure source-tree update.**

---

## TL;DR

```bash
git pull
npm install
npm run build:i18n   # regenerates src/i18n/translations.generated.ts from the CSV
npm run build        # production build (auto-runs build:i18n via prebuild hook)
```

**Then redeploy your usual way.**

That's the whole guide. The rest of this document explains what *didn't* change so you can verify your environment matches, plus a verification checklist for the new behaviour.

---

## What this version is

v0.11.59 fixes a UX paper-cut that has been present since the project's very first release: **every route in the app shared a single, hardcoded `<title>` tag** — `Gather Songs — פלטפורמת יוצרי המוזיקה הישראלית`. Pinned tabs were indistinguishable, browser history was useless for re-finding a specific page, screen readers announced the same document title on every navigation, and bookmarks defaulted to that one string everywhere.

This release wires Next.js's idiomatic `metadata.title.template` (`'%s | Gather Songs'`) in the root layout + a per-page `generateMetadata` that returns just the unique segment. **20 routes covered**: 15 static pages + 4 dynamic routes + 1 catch-all 404. Both locales work — titles flip when the `gather_locale` cookie changes.

The visible H1 headings are deliberately untouched — only the `<title>` tag changes. The spec called out this distinction explicitly: *"Do not confuse visible H1 headings with the browser document title."* The new dictionary keys live in a dedicated `meta.*` namespace, separate from existing `*.title` keys that back H1s.

CSV grew from **1082 rows in v0.11.58 → 1103 rows in v0.11.59** (+21 new `meta.*` keys, all bilingual). `translations.generated.ts` regenerated (84,104 bytes from a 103,445-byte source).

See `CHANGELOG.md` → `[0.11.59]` for the full per-file inventory.

---

## What did NOT change

- **Database schema** — no migrations, no new tables, no new columns, no new constraints. `db/` is untouched relative to v0.11.58.
- **RLS policies** — no INSERT/SELECT/UPDATE/DELETE policy changes anywhere.
- **Triggers / functions / enums** — none added, none altered.
- **Realtime publications** — `supabase_realtime` membership identical to v0.11.58.
- **Storage buckets** — same names, same policies, same MIME limits.
- **Environment variables** — none added, none renamed, none removed. Your `.env.local` and Cloudflare/Vercel env vars work as-is.
- **npm dependencies** — no `dependencies` or `devDependencies` changed. `package-lock.json` rebuild will be a no-op.
- **Build pipeline** — `prebuild` / `predev` hooks already auto-run `build:i18n` since v0.11.55. The Cloudflare / Vercel deploy commands you set up continue to work.
- **Existing data** — every song, profile, rating, suggestion, message, team, review, checklist item, and notification row works as-is. Filter URLs that worked yesterday work tomorrow.
- **Form payloads** — unchanged. The select VALUE attribute still stays canonical Hebrew/enum.
- **Visual design system** — the dark glassmorphic palette, neon accents, typography, spacing, animations, and card styling all carry forward unchanged.
- **Visible H1 headings on every page** — deliberately not changed by this release. Only the browser `<title>` tag is new.

---

## Verification checklist

After deploying, spot-check that the browser tab title is unique and correct on each route.

### Hebrew (default, RTL)

Open each route, look at the browser tab text:

1. **`/`** → tab reads **`ראשי | Gather Songs`**
2. **`/songs`** → **`גלה שירים | Gather Songs`**
3. **`/songs/new`** (sign in first; guests are redirected) → **`העלאת שיר חדש | Gather Songs`**
4. **`/songs/[id]`** (any public song) → the actual song's title, e.g. **`{שם השיר} | Gather Songs`**
5. **`/songs/[id]/edit`** (only when you own the song) → **`עריכת שיר | Gather Songs`**
6. **`/favs`** (signed-in only) → **`שירים שמורים | Gather Songs`**
7. **`/mine`** (signed-in only) → **`השירים שלי | Gather Songs`**
8. **`/dash`** (signed-in only) → **`האזור האישי שלי | Gather Songs`**
9. **`/inbox`** (signed-in only) → **`הודעות | Gather Songs`**
10. **`/map`** → **`מפת היוצרים | Gather Songs`**
11. **`/net`** → **`חפש שותפי יצירה | Gather Songs`**
12. **`/pro/{username}`** (any creator) → the creator's display name, e.g. **`{שם תצוגה} | Gather Songs`**
13. **`/pro/{username}/edit`** (only your own) → **`עריכת פרופיל | Gather Songs`**
14. **`/write`** → **`כתיבת שירים | Gather Songs`**
15. **`/about`** → **`אודות | Gather Songs`**
16. **`/contact`** → **`צרו קשר | Gather Songs`**
17. **`/deals`** → **`מדריך חוזים | Gather Songs`** (deliberately shorter than the visible H1 "מדריך חוזי שיתוף פעולה")
18. **`/tos`** → **`תנאי שימוש | Gather Songs`**
19. **404** (e.g. `/no-such-route`) → **`דף לא נמצא | Gather Songs`**

### English (switch via the language picker in the navbar)

The same routes flip to English titles:

20. **`/`** → **`Home | Gather Songs`**
21. **`/songs`** → **`Discover Songs | Gather Songs`**
22. **`/deals`** → **`Contracts guide | Gather Songs`**
23. **`/tos`** → **`Terms of Use | Gather Songs`**
24. **`/contact`** → **`Contact us | Gather Songs`**
25. **404** → **`Page not found | Gather Songs`**

(Spot-check a few — if these flip correctly the rest will too, since they all use the same `getServerT()` cookie-driven mechanism.)

### Privacy gate on dynamic routes

26. Make a song **private** (`is_public = false`) as owner. Sign out. Visit `/songs/{that-id}` directly. The tab title MUST read **`דף לא נמצא | Gather Songs`** — NOT the song's actual title. The page body redirects via `notFound()`, but the metadata function does its own privacy check so the title doesn't leak via tab text or browser history sync.

### Navigation (client-side)

27. Click between pages via the navbar (e.g. Home → My Songs → Discover → Map). The tab title should update on every navigation. This works because each page exports its own `generateMetadata`; Next.js re-resolves the document title on every server-component render, including soft navigations.

### Browser history / pinned tabs

28. Visit several routes, then look at the browser's tab history (long-press the back button in Chrome/Edge, or open the history panel). Each entry should show a distinct page title. Before v0.11.59 every entry showed the same string.

29. Pin two different routes as tabs. The pinned-tab tooltip on hover should differ. (On Chrome you may need to widen the tab to see the title text.)

If any of these are wrong, please report with the page URL, the active locale, and a screenshot of the tab.

---

## Rolling back

If you discover a critical issue in v0.11.59 production traffic and need to roll back to v0.11.58 immediately:

1. **Code rollback:** `git checkout v0.11.58` (or your pre-v0.11.59 tag/branch) and redeploy.
2. **No DB rollback needed** — schema is identical.
3. **No data rollback needed** — no row writes changed shape.
4. **Cookies / sessions** — the locale cookie `gather_locale` is forward-compatible; any cookie set by v0.11.59 is read identically by v0.11.58.

The user-visible regression on rollback: tab titles go back to being identical across all routes. No data is lost, no flows break.

---

## Files changed

See `CHANGELOG.md` → `[0.11.59]` "Files changed" section for the full inventory. High-level groupings:

- **`src/app/`** — every `page.tsx` + `not-found.tsx` + `layout.tsx` (17 files) got a `generateMetadata` export. The `write/page.tsx` was a full rewrite (was `'use client'`, can't export metadata, so it became a server-component wrapper).
- **`src/c/wrt/SongwritingClient.tsx`** — NEW. The moved client-side body of `/write`.
- **`src/i18n/`** — `translations.csv` grew 1082 → 1103 rows (+21 new `meta.*` keys). `translations.generated.ts` regenerated.
- **Top-level docs** — `package.json` (version), `CHANGELOG.md`, `.ai-context.md` (new convention #14 + Root-Cause Log §0.11.59-A + folder map entry for `src/c/wrt/`), `README.md` (release banner + install-guide reference), this file (renamed from v0.11.58).

---

## Manual op required

**NONE.**

No DB migration, no env, no storage, no RLS, no realtime, no new deps. Pull, `npm install`, `npm run build`.
