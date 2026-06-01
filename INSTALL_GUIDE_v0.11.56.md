# INSTALL GUIDE — Gather Songs v0.11.56

> Localization rollout stage 2. **No infrastructure changes — pure source-tree update.**

---

## TL;DR

```bash
git pull
npm install
npm run build:i18n   # regenerates src/i18n/translations.generated.ts from the CSV
npm run build        # production build (auto-runs build:i18n via prebuild hook)
```

**Then redeploy your usual way.**

That's the whole guide. The rest of this document explains what *didn't* change so you can verify your environment matches.

---

## What this version is

v0.11.56 takes the CSV-driven i18n infrastructure that landed in v0.11.54 (and that v0.11.55 fixed for production) and applies it broadly. The dictionary grew from 36 keys to 362; 28 files in shared components, server-rendered pages, and core client widgets now route every visible string through `t()` (client) or `getServerT()` (server).

See `CHANGELOG.md` → `[0.11.56]` for the full per-file inventory. The "What's still hardcoded" section there is also reproduced in `.ai-context.md`.

---

## What did NOT change

This is a string-routing release. None of the following surfaces changed:

- **Database schema** — no migrations, no new tables, no new columns, no new constraints. `db/` is untouched relative to v0.11.55.
- **RLS policies** — no INSERT/SELECT/UPDATE/DELETE policy changes anywhere.
- **Triggers / functions / enums** — none added, none altered.
- **Realtime publications** — `supabase_realtime` membership identical to v0.11.55.
- **Storage buckets** — `song-files`, `song-covers`, `avatars`, `suggestion-files`, `creator-team-thumbs` (if you have it) — same names, same policies, same MIME limits.
- **Environment variables** — none added, none renamed, none removed. Your `.env.local` and Cloudflare/Vercel env vars work as-is.
- **npm dependencies** — no `dependencies` or `devDependencies` changed. `package-lock.json` will be a no-op rebuild.
- **Build pipeline** — `prebuild` / `predev` hooks already auto-run `build:i18n` since v0.11.55. The Cloudflare / Vercel deploy commands you set up there continue to work.
- **Existing data** — every song, profile, rating, suggestion, message, team, review, and notification row works as-is. Domain enums in `src/lib/constants.ts` (GENRES, SONG_TYPE_LABELS, READINESS_LABELS, CONTRACT_LABELS, EXPERTISE_TAGS, LOOKING_FOR_TAGS, etc.) **stay in Hebrew** because they're persisted on rows. A future stage-3 release will migrate those to keys with a data-backfill plan.

---

## Verification checklist

After deploying, spot-check that:

1. **Hebrew (default)** — the home page, navbar, footer, all four `/songs`, `/favs`, `/mine`, `/dash`, `/net`, `/about`, `/tos`, `/contact`, `/deals`, `/inbox`, `/write`, and the song-detail page all read as they did before.
2. **Click the language pill in the navbar → "EN"** — every newly-localized surface flips to English. The basemap UI in `/map` and the large forms (`UploadSongForm`, `EditSongForm`, `ProfileEditForm`, reviews on `/pro/<username>`) stay in Hebrew — those are the deferred surfaces.
3. **Sign-up modal** — open via "Join free" / "Sign in". Title, tabs, all inputs and helper text should switch with the language toggle. The terms-of-use sentence at the bottom should render in the active language with the "Terms of Use" link styled as before.
4. **Song detail page** — back link, "About the song", "Lyrics", "Tags", "Creator", "Uploaded on …" all read in the active language. The save heart button has a localized tooltip; the rating control's per-star aria-label uses `{n}` interpolation.
5. **`/songs` filters** — facet section labels ("Genre", "Song type", etc.), the "all" chip, and the clear-filters button switch language. The chip values themselves (פופ, רוק, ...) stay in Hebrew — those come from the domain enum, intentionally deferred.

If any surface that should be localized is still in Hebrew when you toggle to English, that's a bug — please report with the page URL and the on-screen text so a stage-3 key can be added.

---

## Rolling back

To roll back to v0.11.55:

```bash
git checkout v0.11.55-tag-or-commit
npm install
npm run build
```

No DB rollback needed (nothing changed). No env-var revert needed. No storage cleanup needed.

---

## Files that grew significantly

For reviewers who want to spot-read:

| File | Before | After | Why |
|---|---|---|---|
| `src/i18n/translations.csv` | ~2 KB (36 keys) | ~37 KB (362 keys) | Stage-2 key additions |
| `src/i18n/translations.generated.ts` | ~5 KB | ~30 KB | Regenerated from CSV |
| `src/i18n/serverT.ts` | — | ~2 KB | NEW server-component i18n helper |
| `src/c/lay/Footer.tsx` | ~4 KB | ~5 KB | Now async server component using getServerT |
| `src/app/page.tsx` | ~7 KB | ~8 KB | Strings routed through t |
| `src/app/dash/page.tsx` | ~9 KB | ~11 KB | Strings + RecentMessagesPanel labels prop bag |
| `src/c/sng/SongSuggestions.tsx` | ~16 KB | ~17 KB | Strings + interpolation |

Everything else is `+t('...')` for `+'הטקסט'` swaps with minor structural changes (mostly `Promise.all([getServerT(), …])` patterns at the top of server components).

---

## Manual ops summary

**NONE.** No DB scripts to run. No env vars to add. No buckets to configure. No dashboard settings to change. Pull, install, build, deploy.
