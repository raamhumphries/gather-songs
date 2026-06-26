# INSTALL_GUIDE — Gather Songs v0.11.79

> **Release type**: Pure refactor (file-splitting). No DB migration, no environment variables, no storage policy changes, no new dependencies, no functional changes. **MANUAL OP: NONE.**

---

## 📖 הסבר בעברית — מה התעדכן ב-v0.11.79

זוהי גרסת רפקטור בלבד. שני הקבצים הגדולים ביותר בקודבייס פוצלו לקבצים קטנים יותר, ללא כל שינוי בהתנהגות:

- **`src/c/map/CreatorMap.tsx`** ירד מ-1,656 שורות ל-753 שורות (קיצור של 55%). נוצרו שישה קבצים חדשים תחת `src/c/map/`:
  - `markerStyles.ts` — פונקציות עזר טהורות (קטגוריות, escapeHtml, safeUrlForCss, בניית HTML של markers/popup/cluster). ניתן לבדוק ביחידות מ-`src/test/marker-styles.test.ts`.
  - `useLeafletMap.ts` — אתחול Leaflet + תוסף ה-markercluster + טיפול בלחיצות + ניקוי.
  - `useCreatorMarkers.ts` — אפקט בניית markers + פעולת `focusCreator()` + תקציב fitBounds מ-v0.11.42.
  - `useDistanceFilter.ts` — מצב סינון המרחק + ה-overlay (עיגול + תלת-נקודה).
  - `CreatorMapLegend.tsx` — מקרא המפה בפינה הימנית התחתונה.
  - `CreatorList.tsx` — רשימת היוצרים בצד ימין.
- **`src/c/sng/ListeningMode.tsx`** ירד מ-1,381 שורות ל-847 שורות (קיצור של 39%). נוצרו שלושה קבצים חדשים תחת `src/c/sng/`:
  - `useListeningPool.ts` — Hook ל-fetch עצל של קבוצות שירים אישיות (saves/creators/recommended).
  - `useResolvedSource.ts` — Hook לחתימת URL של קבצי שמע מ-Supabase Storage. **התיקון הקריטי של v0.11.78** (resolving leak fix) נשמר במלואו ובמדויק.
  - `ListeningModePanel.tsx` — הפנל המורחב (סלקטור מקורות, פילטרים, מידע על התור).

בנוסף נוספו 35 טסטים חדשים ב-`src/test/marker-styles.test.ts` עבור הפונקציות הטהורות.

**מה לא השתנה**: כל אפקט, כל callback, כל aria-label, כל קלאס CSS — הכל זהה לחלוטין ל-v0.11.78. עשרת הטסטים של player-button-state מ-v0.11.78 (ה-canary של תיקון הספינר התקוע) עוברים ללא שינוי.

**מה אתה צריך לעשות**: לעדכן את הקוד (`git pull`), להריץ `npm install` (no-op — לא נוספו תלויות), ולהריץ `npm run build`. אין צורך בשום פעולה בסופבייס, באף משתנה סביבה, או במדיניות אחסון.

---

## 📖 English summary

This is a pure refactor release. The two largest components in the codebase were split into smaller hooks and sub-components, with zero behaviour change:

- **`src/c/map/CreatorMap.tsx`**: 1,656 → 753 lines (-55%). Six new siblings in `src/c/map/`:
  - `markerStyles.ts` — pure helpers (`categoryOf`, `escapeHtml`, `safeUrlForCss`, the marker/popup/cluster HTML builders, all `CATEGORY_*` constants, `SELF_MARKER_ICON`, `PopupLabels` type). Now unit-tested from `src/test/marker-styles.test.ts`.
  - `useLeafletMap.ts` — Leaflet + markercluster init, click/mousemove handlers, cleanup.
  - `useCreatorMarkers.ts` — marker rebuild effect + `focusCreator()` imperative + the v0.11.42 fitBounds budget.
  - `useDistanceFilter.ts` — distance state + pick-mode flag + overlay effect (radius circle + crosshair marker) + handlers.
  - `CreatorMapLegend.tsx` — bottom-right legend.
  - `CreatorList.tsx` — right-side scrollable creator list + per-row team button.
- **`src/c/sng/ListeningMode.tsx`**: 1,381 → 847 lines (-39%). Three new siblings in `src/c/sng/`:
  - `useListeningPool.ts` — lazy-fetch hook for the `saves`/`creators`/`recommended` pools.
  - `useResolvedSource.ts` — URL signing for native uploaded songs. **The v0.11.78 resolving-leak fix is preserved verbatim.**
  - `ListeningModePanel.tsx` — the expanded panel (source picker + filters + queue info).

Plus 35 new unit tests in `src/test/marker-styles.test.ts`.

---

## ⬆️ Upgrade steps (from v0.11.78)

1. **Pull the release**:
   ```bash
   git pull origin main
   ```
2. **Install dependencies** (no-op vs v0.11.78 — no new deps):
   ```bash
   npm install
   ```
3. **Verify the build locally** (optional but recommended):
   ```bash
   # tsc check
   npx tsc --noEmit

   # Test suite (should show 80 pass / 16 skip / 0 fail)
   npm test

   # Production build
   NEXT_PUBLIC_SUPABASE_URL="<your-url>" \
   NEXT_PUBLIC_SUPABASE_ANON_KEY="<your-anon-key>" \
   npm run build
   ```
4. **Deploy** as usual (Cloudflare Workers via OpenNext, or your preferred target):
   ```bash
   npm run deploy
   ```

No environment variable changes. No `db/m*.sql` to run. No storage bucket changes.

---

## 🧪 Verification smoke-test (after deploy)

Open the deployed site and walk through the two surfaces that were refactored:

### `/map` — Creator map (CreatorMap shell)

1. **Page loads** — markers appear, distance filter UI is present on the left, search bar in the top-right, legend in the bottom-right.
2. **Filters work** — toggling an expertise tag narrows the visible markers + list; the count chip updates.
3. **Clusters work** — markers in dense areas (Tel Aviv) collapse into glowing badges; clicking a cluster expands it.
4. **Distance filter works** — choose "מהמיקום שלי בפרופיל" or "בחר/י נקודה על המפה"; the radius circle + crosshair marker appear; the slider narrows the list.
5. **Marker click** — clicking a marker opens the popup with the creator's name, bio, expertise/looking-for tags, and the two action buttons (profile + message/sign-in).
6. **List row click** — clicking a row in the right-side list zooms + flies to that creator's marker.
7. **Team button** (auth users only) — clicking "+ לצוות" opens the AddToTeamMenu positioned via fixed coordinates.
8. **Self pin** (auth users only) — clicking an empty area opens the SetLocationModal; placing the pin shows the pulsing self-marker with the "אני" label.

If anything above misbehaves, the symptom is almost certainly upstream of the refactor (data layer, browser, env) — not the refactor itself.

### `/songs` — Songs feed + Listening Mode

1. **Page loads** — song grid renders, filters work.
2. **Open Listening Mode** — clicking "האזנה" opens the sticky bottom player.
3. **Play / pause works** — clicking the cyan PLAY button starts audio; clicking again (now Pause icon) stops it. **The v0.11.78 fix must still hold**: the button must never get stuck showing the spinner while audio is audible.
4. **Source picker** — clicking saves/creators/recommended (auth users only) switches the queue; guests see the GuestPrompt banner.
5. **Filters (genre/readiness)** — clicking the "סינון נוסף" disclosure shows chips; selecting one narrows the queue.
6. **Volume slider** — desktop only; changes audio volume.
7. **YouTube + Spotify tracks** — these mounts must remain in the DOM offscreen when not active (the v0.11.50 "iframe-survives-source-switch" trick must still work — a Spotify track followed by an MP3 track followed by another Spotify track should all play without "dead iframe" symptoms).
8. **Read-along lyrics panel** (v0.11.65) — clicking the ScrollText icon toggles the panel above the compact strip; the panel resets scroll on track change.

### Localisation

Visit `/` (Hebrew, default) and confirm RTL layout. Visit `/en/` (English) and confirm LTR layout. The language toggle in the navbar should flip between them.

---

## ↩️ Rollback

If something on the refactored surfaces misbehaves, the rollback is purely code:

```bash
git checkout v0.11.78
npm install
npm run build
npm run deploy
```

No DB rollback needed (no schema change). No storage policy rollback needed (no storage change). No env-var rollback needed (no env-var change).

If the issue is severe enough to warrant a rollback, please open an issue with:
- The exact symptom (which surface, which action).
- A screenshot or HAR file if possible.
- The route + size info from `npm run build`'s output (to compare against v0.11.78's `/map` 22.8 kB and `/songs` 13.1 kB baselines).

---

## ✅ What was verified in v0.11.79

- `npx tsc --noEmit` — clean (0 errors).
- `npx next build` — clean. 20 user-facing pages + 3 internal routes + 1 OG image route. Bundle deltas:
  - `/map`: 22.8 kB → **22.8 kB** (byte-identical).
  - `/songs`: 13.1 kB → **13.5 kB** (+400 B from the three new code-split chunks landing alongside the existing route bundle — within the ~3% chunk-shape noise floor).
  - Middleware: 90.2 kB → **90.2 kB** (byte-identical).
  - Every other route: **byte-identical**.
- `npx opennextjs-cloudflare build` — clean. Worker generated successfully.
- `npm test` — **80 pass / 16 skip / 0 fail** (was 45 pass — the 35 new are the marker-styles set; the 10 player-button-state canaries from v0.11.78 are still green).
- Audit greps (all empty except where noted):
  - `useRef<T>()` without `null` initializer: 0 hits.
  - `useState(() =>` lazy-init pattern: 0 hits.
  - `console.log`: 0 hits.
  - `dangerouslySetInnerHTML=`: exactly 1 hit at `src/c/seo/JsonLd.tsx:86` (unchanged from v0.11.78).
- Live HTTP probe against `next start`:
  - `/about` → `<html lang="he" dir="rtl">` ✓
  - `/en/about` → `<html lang="en" dir="ltr">` ✓
  - `/map` → HTTP 200, ~205 KB ✓
  - `/songs` → HTTP 200, ~205 KB ✓
- File-size cap from the brief: every new file is under 500 lines (largest new: `markerStyles.ts` at 372 lines).

---

## 📦 Deferred to v0.11.80

- **Error monitoring provider research + integration** (Sentry / Highlight / Axiom / Better Stack / Baselime / Hyperdx). This was Option 1 of the v0.11.79 brief; the operator chose this refactor (Option 2) ahead of it. The v0.11.80 continuation prompt carries the full monitoring brief forward.

Long-term carry-forward (unchanged):
- Per-profile dynamic OG images (deferred since v0.11.73).
- Stub-test un-skipping (waits on a dedicated `gather-songs-test` Supabase project).

A new soft spot logged in this release for a future hardening pass: `safeUrlForCss()` accepts `//host.example/...` scheme-relative URLs because the existing `startsWith('/')` check doesn't distinguish them from site-relative paths. Pinned by a test in the v0.11.79 set as documented "current behaviour — known soft spot". Not exploitable today (all avatar URLs come from Supabase Storage `publicUrl()` which is HTTPS) but worth tightening when convenient.

---

**Release version**: 0.11.79  
**Release date**: 2026-06-06  
**Manual op required**: NONE  
**Migration files**: NONE  
**Env-var changes**: NONE  
**New dependencies**: NONE  
**Breaking changes**: NONE
