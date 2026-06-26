# INSTALL GUIDE — v0.11.78

**Version:** 0.11.78 — Listening Mode play/pause stuck-spinner bug fix
**Released:** 2026-06-06
**Manual op:** NONE
**DB migration:** NONE
**Env vars:** NONE new
**Storage policy changes:** NONE
**New dependencies:** NONE

---

## מה כולל העדכון הזה (סיכום בעברית)

משתמש דיווח שבמצב האזנה בעמוד `/songs` (גלה שירים), לחיצה על לחצן **PLAY** הפכה אותו ללחצן טעינה מסתובב (spinner) במקום ללחצן עצירה (Pause). השיר המשיך להתנגן, אבל לא הייתה שום דרך לעצור אותו חוץ מסגירת הנגן.

בדיקה של הבעיה גילתה שלוש סיבות בלתי-תלויות:

1. **דליפת הדגל `resolving`** ב-`ListeningMode.tsx` — כאשר משתמש מתחיל לשמוע שיר שדורש חתימת URL ב-Supabase Storage, ואז מתקדם מהר מדי לשיר אחר שלא דורש חתימה — הדגל `resolving=true` נשאר תקוע לנצח.
2. **חוסר איפוס `isLoading` בנקודות שגיאה** של נגני YouTube ו-Spotify ב-`useMediaController.ts` — אם נגן YouTube נכשל לפני שהוא מוכן (לדוגמה: מעלה השיר חסם הטמעה), `isLoading=true` נשאר תקוע.
3. **לוגיקת תצוגה שברירית של הכפתור** עצמו — הכפתור היה מנוטרל ומציג spinner אם **או** `resolving` **או** `isLoading` היו אמת, בלי שום חריג עבור `isPlaying=true`. כל באג שגרם לדגל טעינה תקוע נעל את המשתמש מחוץ ליכולת לעצור שיר שמתנגן.

התיקון:

- **(A) פונקציית עזר טהורה חדשה** `src/lib/media/playerButtonState.ts` עם החוזה "אם השיר מתנגן, הכפתור תמיד מציג Pause ופעיל לעצירה, ללא קשר לדגלי טעינה".
- **(B) איפוס מפורש של `resolving`** בכל נתיב יציאה של ה-effect של חתימת ה-URL.
- **(C) איפוס הגנתי של `isLoading`** ב-handlers של שגיאות YouTube/Spotify.
- **(D) טסט רגרסיה חדש** של 10 מבחנים, מתוכם 4 ספציפיים לבאג הזה.

האתר נבדק ב-Hebrew RTL וב-English LTR, הבילד נקי, וכל הטסטים הקיימים ממשיכים לעבור (45 בסך הכל עכשיו, מהם 10 חדשים).

**אין צורך בפעולות ידניות.** אין מיגרציות, אין משתני סביבה חדשים, אין מדיניות storage חדשה, אין dependencies חדשים.

---

## What this release contains (English)

A focused user-reported bug fix. Three code changes plus a regression test pin:

**(A) NEW pure helper `src/lib/media/playerButtonState.ts`.** `derivePlayButtonState({isPlaying, resolving, isLoading, hasPlayableNow})` encodes the contract "if `isPlaying`, ALWAYS show Pause and keep the click enabled regardless of loading flags". `ListeningMode.tsx`'s play button now consumes this helper instead of inlining the icon/disabled logic.

**(B) Resolving-flag leak fixed in `ListeningMode.tsx`.** The URL-signing effect's early-return branches (no current song, no resolvable source, non-native source, missing audioFilePath, AND the cancelled-after-await case inside the async IIFE) didn't reset `setResolving(false)`. A rapid native → non-native track switch during signing could leave it stuck true forever. Every exit path now resets the flag.

**(C) Defensive `setIsLoading(false)` in `useMediaController.ts`.** The YouTube `onError` handler (codes 2/5/100/101/150) and Spotify `'error'` listener now call `setIsLoading(false)` defensively. Previously, an error before the player became ready could leave the flag stuck true.

**(D) NEW regression test `src/test/player-button-state.test.ts`.** 10 unit tests pin the button's behaviour contract; 4 are explicit regression cases for the user-reported bug.

Documented in detail in Root-Cause Log §0.11.78-A.

---

## Upgrade steps (from v0.11.77)

1. Pull the release:
   ```bash
   git pull
   ```

2. Install dependencies (no-op vs v0.11.77 — same deps):
   ```bash
   npm install
   ```

3. Build:
   ```bash
   npm run build
   ```

4. (Optional but recommended) run the test suite to confirm the regression-test pin works locally:
   ```bash
   npm test
   ```
   Expected output: **45 passed** (19 migration-idempotency + 16 locale-path + 10 NEW player-button-state) **/ 16 skipped** (the two v0.11.77 stubs are unchanged) **/ 0 failed**.

5. Deploy via the usual `npm run deploy` (Cloudflare) or your platform's flow.

---

## Verification after deploy

**Manual smoke-test the bug fix:**

1. Open the deployed site in a fresh browser window (or incognito).
2. Navigate to `/songs` (Hebrew default) or `/en/songs`.
3. Click the **"מצב האזנה"** / **"Listening mode"** toggle in the toolbar (the radio icon).
4. Wait for the first track to load (a brief spinner is OK — that's the legitimate `isLoading=true` window during the very first YouTube IFrame API load).
5. Click the **PLAY** button (cyan-glow circle in the bottom strip).
6. **Expected behaviour:**
   - Within ~1 second of playback starting, the button changes to a **Pause** icon.
   - The button remains **enabled** (cyan, glowing, clickable).
   - Clicking again pauses; the icon returns to Play.
   - The button must **NEVER** show a spinner while audio is audible.

7. (Optional stress test) Click the "next" arrow multiple times rapidly across a mix of uploaded and YouTube tracks. The Pause button should remain responsive throughout — no stuck spinner.

**If the smoke-test fails:**

Open browser DevTools → Console. Check for any uncaught errors. Open the React DevTools → find the `<ListeningMode>` component → inspect its hooks. The `isPlaying`, `resolving`, and `isLoading` flags should align with what the button is showing:

- Pause icon visible ⇒ `isPlaying = true` (regardless of the other flags).
- Spinner visible ⇒ `isPlaying = false` AND (`resolving = true` OR `isLoading = true`).
- Play icon visible ⇒ `isPlaying = false` AND `resolving = false` AND `isLoading = false`.

If you see Spinner-while-isPlaying-is-true, that's a regression — the helper isn't being consulted. File an issue with the React DevTools state snapshot.

**Test suite verification (optional):**
```bash
npm test
```
Expected:
```
 ✓ src/test/migration-idempotency.test.ts (19 tests)
 ✓ src/test/locale-path.test.ts (16 tests)
 ✓ src/test/player-button-state.test.ts (10 tests)
 ↓ src/test/rls-isolation.test.ts (13 tests | 13 skipped)
 ↓ src/test/profile-trigger.test.ts (3 tests | 3 skipped)

 Test Files  3 passed | 2 skipped (5)
      Tests  45 passed | 16 skipped (61)
```

---

## Rollback

If something goes wrong after deploy:

```bash
git checkout v0.11.77
npm install
npm run build
# deploy
```

No data migration was performed in v0.11.78, so rolling back the code is safe — there's no schema state to undo. The play button reverts to its v0.11.77 behaviour (which is the original bug — only roll back if the v0.11.78 fix introduces a different regression).

---

## Deferred to v0.11.79

- **Error-monitoring research and integration.** The original v0.11.78 brief asked for a six-provider comparison (Sentry / Highlight / Axiom / Better Stack / Baselime / Hyperdx) + operator's choice + integration. That work requires careful current-documentation research and a deliberate operator decision; it carries forward to v0.11.79 as the primary brief.
- **File-splitting refactor.** `CreatorMap.tsx` (1656 lines) and `ListeningMode.tsx` (now 1320 lines after v0.11.78's ~25 line net addition for the IIFE wrapper + documentation comments) are both above the 1000-line tech-debt threshold. The split into hooks + sub-components belongs in v0.11.79 as a coordinated effort, not piecemeal inside bug-fix releases.
- **Stub-test un-skipping.** `profile-trigger.test.ts` + `rls-isolation.test.ts` still wait on a `gather-songs-test` Supabase project. Unchanged from v0.11.77 Open Issues.
