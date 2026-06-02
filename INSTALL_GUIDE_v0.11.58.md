# INSTALL GUIDE — Gather Songs v0.11.58

> Deferred-items rollout on top of v0.11.57. **No infrastructure changes — pure source-tree update.**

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

v0.11.58 closes the long-tail of "deferred" items called out in v0.11.56 and v0.11.57's changelogs:

- The entire `/map` subsystem (MapFilters, MapSearch, TeamCard, AddToTeamMenu, SetLocationModal, MapPageClient, CreatorMap).
- The large song forms (UploadSongForm + EditSongForm) including the multi-line Suno help tooltips.
- The media stack (SongPlayer, ListeningMode, SongProductionChecklist) including the `useMediaController` hook's error messages.
- The messages/dashboard client interaction surfaces (MessagesClient + DashboardClient).
- The creator-review pair (CreatorReviewsList + CreatorReviewControl).
- The auxiliary server pages (songs/new, songs/edit, songs/[id], pro/[username], pro/[username]/edit, map/page, dash/page).
- The date utilities — `formatRelativeDate` / `formatAbsoluteDateIL` / `formatAbsoluteDateTimeIL` now accept an optional `locale: 'he'|'en'` parameter, with `he-IL` and `en-GB` locale tags so DD/MM/YYYY ordering is preserved in both (matches both Israeli and UK conventions).
- The domain-enum reverse-lookup pattern in `src/lib/constants.ts` — see convention #12 in `.ai-context.md` for the rationale.

**After this release, every visible string the user can encounter in either locale flows through the dictionary.** The Hebrew UI is unchanged; the English UI now reads naturally end-to-end.

CSV grew from **369 rows in v0.11.57 → 1082 rows in v0.11.58.** 14 new `localize*()` helpers exported from `src/lib/constants.ts` (see CHANGELOG for the full list). 7 new `media.*` keys backing the `useMediaController.errorMessages` prop bag. `translations.generated.ts` regenerated (83,120 bytes from a 102,260-byte source).

See `CHANGELOG.md` → `[0.11.58]` for the full per-file inventory.

---

## What did NOT change

This is a localization release. **None of the following surfaces changed:**

- **Database schema** — no migrations, no new tables, no new columns, no new constraints. `db/` is untouched relative to v0.11.57.
- **RLS policies** — no INSERT/SELECT/UPDATE/DELETE policy changes anywhere.
- **Triggers / functions / enums** — none added, none altered. Hebrew enum VALUES persisted in `songs.genre`, `songs.song_type`, `songs.readiness`, `songs.contract_type`, `profile_expertise_tags.tag`, `profile_looking_for_tags.tag`, `song_production_checklist.status` etc. remain Hebrew. The English labels are purely a display layer.
- **Realtime publications** — `supabase_realtime` membership identical to v0.11.57.
- **Storage buckets** — same names, same policies, same MIME limits.
- **Environment variables** — none added, none renamed, none removed. Your `.env.local` and Cloudflare/Vercel env vars work as-is.
- **npm dependencies** — no `dependencies` or `devDependencies` changed. `package-lock.json` rebuild will be a no-op.
- **Build pipeline** — `prebuild` / `predev` hooks already auto-run `build:i18n` since v0.11.55. The Cloudflare / Vercel deploy commands you set up continue to work.
- **Existing data** — every song, profile, rating, suggestion, message, team, review, checklist item, and notification row works as-is. Filter URLs that worked yesterday work tomorrow (the URL query string still stores the canonical Hebrew genre / enum code).
- **Form payloads** — pasting "פופ" or selecting "Pop" in the genre dropdown both write `"פופ"` to the row. The select VALUE attribute stays canonical; only the option LABEL flips per locale.
- **Visual design system** — the dark glassmorphic palette, neon accents, typography, spacing, animations, and card styling all carry forward unchanged.

---

## Verification checklist

After deploying, spot-check that:

### Hebrew (default, RTL)

1. **Home page** — `<html dir="rtl">` is set on the document. Hero title doesn't overflow on phones narrower than 375px ("Collaborations." wraps correctly).
2. **Navbar** — "Gather Songs" wordmark reads LTR; user menu opens correctly; language picker shows "עברית" highlighted.
3. **Upload song flow** — the 3-step wizard renders in Hebrew end-to-end. The Suno help tooltips display the multi-line Hebrew help text. The public/private toggle switch slides correctly when toggled (the v0.11.58 RTL fix verified).
4. **Edit song flow** — same as upload; field locked-note shows.
5. **Creator map** — full Hebrew end-to-end: legend, right-side controls (add/update/remove-me), creator list count with one/many forms, the +team button on each row, all 4 sub-headings in the help section.
6. **Map distance filter** — pick a reference point, drag the radius slider, verify radius reads in Hebrew (e.g. "5 ק"מ").
7. **Team cards** — color labels read in Hebrew ("טורקיז", "סגול", etc.), rename / recolor / delete menu in Hebrew, member-count chip reads correctly.
8. **Set-location modal** — opening from the keyboard ("הוסף אותי למפה בלי קליק") shows all 3 tabs (חיפוש כתובת / מיקום נוכחי / הזנה ידנית) with Hebrew labels + help text.
9. **Listening mode** — source picker, queue-source heading, player controls (prev/next/shuffle/expand/close), Spotify preview notice, the help blurb at the bottom.
10. **Production checklist** — on a song you own, the heading, intro text, "add task" button, the 4 status states (cycle by clicking the pill), the due-date prefix, all form fields when adding a new task.
11. **Reviews** — on another creator's profile, click to leave a review: heading reads "מה דעתך על {name}?" with `{name}` filled in; placeholder reads the localized version.
12. **Date strings** — anywhere a relative time shows ("לפני 3 דקות", "אתמול"), absolute times still render as DD/MM/YYYY.

### English (toggle to EN)

13. **Home page** — `<html dir="ltr">` is set.
14. **Upload song flow** — Suno help tooltips display the English equivalent, all error messages render in English.
15. **Edit song form** — confirm-delete dialog reads in English; the `localize*()` select options render English labels but submit the canonical Hebrew/enum codes (verify in DevTools Network tab by submitting and checking the form payload still contains `"פופ"` for a Pop selection).
16. **Creator map** — every label in English. The Nominatim address search returns English results (the `Accept-Language: en` header is set dynamically). Color labels for teams read "Cyan", "Violet", etc.
17. **Listening mode** — source descriptions in English ("Recommended for me", "From creators I follow"), Spotify preview notice in English, all player aria-labels in English (verify with a screen reader if available).
18. **Production checklist** — status pill cycles between "Pending" → "In progress" → "Done" → "Blocked" in English.
19. **Profile page** — review-summary chip reads "5.0 (3 reviews)" with the correct plural form (one/many switches at count=1).
20. **Filter chips** on `/songs` — chip labels in English ("Pop", "Rock", "Original", "Stage A", etc.) but URL query string still uses Hebrew (`?genre=פופ`) so the backend filter works identically.
21. **Date strings** — relative times render as English short-form ("3m ago", "Yesterday", "1h ago"); absolute times still DD/MM/YYYY (en-GB locale tag).

### Cross-locale

22. **Filter persistence** — set a filter in Hebrew, switch to English. The chip stays selected (URL query string unchanged), the label switches to English.
23. **Form submission** — write a song in English mode with a Hebrew title and "Pop" selected. After save, switch to Hebrew. The song lists with the same title and shows "פופ" as the genre badge.
24. **Reviews persisted in Hebrew** — leave a review in Hebrew, switch to English. The English UI displays the Hebrew text inline (correct — user-generated content stays in its original language; only labels around it flip).
25. **Map search results** — toggle between locales while typing; results re-fetch with the new `Accept-Language` header.

If any of these are wrong, please report with the page URL, the active locale, and a screenshot.

---

## Rolling back

If you discover a critical issue in v0.11.58 production traffic and need to roll back to v0.11.57 immediately:

1. **Code rollback:** `git checkout v0.11.57` (or your pre-v0.11.58 tag/branch) and redeploy.
2. **No DB rollback needed** — schema is identical.
3. **No data rollback needed** — all row writes during v0.11.58 use the same canonical values v0.11.57 wrote.
4. **Cookies / sessions** — the locale cookie `gather_locale` is forward-compatible; any cookie set by v0.11.58 is read identically by v0.11.57.

The only caveat: if a user changed their language to English via v0.11.58's selector and v0.11.57 has the selector elsewhere, they'll see the v0.11.57 Hebrew-only screens (v0.11.57 supported the selector for the v0.11.56 surface only; large forms and `/map` strings stayed Hebrew). That's a degraded experience but not a broken one.

---

## Files changed

See `CHANGELOG.md` → `[0.11.58]` "Files changed" section for the full ~30-file inventory.

The high-level groupings:

- **`src/lib/`** — `constants.ts` (English mirror maps + 14 `localize*()` helpers), `utils.ts` (date helpers accept locale), `media/useMediaController.ts` (errorMessages prop bag).
- **`src/app/`** — `page.tsx` (hero typography), `songs/new/page.tsx`, `songs/[id]/edit/page.tsx`, `songs/[id]/page.tsx`, `pro/[username]/page.tsx`, `pro/[username]/edit/page.tsx`, `map/page.tsx`, `dash/page.tsx`.
- **`src/c/sng/`** — `SongCard.tsx`, `SongFilters.tsx`, `SongPlayer.tsx`, `SongSuggestions.tsx`, `UploadSongForm.tsx`, `EditSongForm.tsx`, `ListeningMode.tsx`, `SongProductionChecklist.tsx`.
- **`src/c/msg/`** — `MessagesClient.tsx`, `DashboardClient.tsx`.
- **`src/c/pro/`** — `CreatorReviewsList.tsx`, `CreatorReviewControl.tsx`, `ProfileEditForm.tsx`.
- **`src/c/map/`** — `MapFilters.tsx`, `MapSearch.tsx`, `TeamCard.tsx`, `AddToTeamMenu.tsx`, `SetLocationModal.tsx`, `MapPageClient.tsx`, `CreatorMap.tsx`.
- **`src/i18n/`** — `translations.csv` (369 → 1082 rows), `translations.generated.ts` (regenerated).
- **Top-level** — `package.json` (version), `CHANGELOG.md`, `.ai-context.md`, `README.md`, this file.

---

## Manual op required

**NONE.**

No DB migration, no env, no storage, no RLS, no realtime, no new deps. Pull, `npm install`, `npm run build`.
