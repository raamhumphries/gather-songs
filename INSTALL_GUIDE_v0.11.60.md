# INSTALL GUIDE — Gather Songs v0.11.60

> Accessible live-region announcements for filter / search result-count changes. **No infrastructure changes — pure source-tree update.**

---

## TL;DR

```bash
git pull
npm install
npm run build:i18n   # regenerates src/i18n/translations.generated.ts from the CSV
npm run build        # production build (auto-runs build:i18n via prebuild hook)
```

**Then redeploy your usual way.**

That's the whole guide. The rest of this document explains what changed for verification.

---

## What this version is

v0.11.60 adds **screen-reader announcements** for the four screens in the app that change visible results without a full page reload:

| Screen | Filtering mechanism | When announced |
|---|---|---|
| `/songs` | URL params via `router.push()`, server re-fetch | After search-box edits, genre / type / readiness / contract chip toggles, "clear filters" |
| `/net` | URL params via `router.push()`, server re-fetch | After expertise filter changes |
| `/map` | Client-side `useMemo` filter | After expertise toggles, looking-for toggles, distance source changes, radius slider drags |
| Map address autocomplete | Nominatim debounced fetch | After each new search round produces a different number of suggestions |

For sighted users none of this is new — the visible count chip next to the heading already updated. For screen-reader users, **the change is now audible** via a polite ARIA live region that announces "X results match the current filter" within a fraction of a second of the change.

This addresses **WCAG 2.2 SC 4.1.3 (Status Messages)** for the filter / search interactions specifically. The previous accessibility passes (v0.11.52 — Phase 1, v0.11.53 — Phase 2) covered focus, labels, focus traps, and icon-button names; this is the next item in the same roadmap.

---

## Verification — sanity checks

### 1. Hidden file present and parses

```bash
ls -la src/c/ui/ResultsAnnouncer.tsx
```

Should show the new component (~6 KB).

```bash
grep -c "^a11y.results" src/i18n/translations.csv
```

Should print `8` (4 non-zero keys + 4 zero-result variants).

```bash
npm run build:i18n
```

Should print something like:
```
[build-translations] Wrote .../translations.generated.ts (85092 bytes from 104665-byte source).
```

### 2. TypeScript + build clean

```bash
npx tsc --noEmit
npx next build
```

Both should produce zero errors. `next build` should compile **18/18 pages** with no bundle-size surprise on the affected pages.

### 3. Audit greps (project convention)

```bash
grep -rn "useRef<[^>]*>()" src/ --include="*.tsx" --include="*.ts"
grep -rn "useState(() =>" src/ --include="*.tsx" --include="*.ts"
grep -rn "console\.log" src/ --include="*.tsx" --include="*.ts"
```

All three should return **zero hits**.

### 4. Manual screen-reader smoke test

With VoiceOver (macOS / iOS) or NVDA (Windows) running:

1. Open `/songs`. The page heading reads normally. **No "X songs" announcement on load** — that's intentional.
2. Toggle a genre chip. Within ~half a second you should hear something like **"12 שירים תואמים את הסינון הנוכחי"** (or the English equivalent if locale is `en`).
3. Type fast in the search box ("rock"). You should hear **one** final announcement, not four — the debounce coalesces keystrokes.
4. Clear all filters. You should hear the new count announced once.
5. Open `/map`. Drag the radius slider through its full range. You should hear **one** announcement at drag-end, not dozens.
6. In the map's address search, type a city. You should hear "X matching addresses found" shortly after the dropdown appears.

If you hear announcements firing constantly during slider drag or typing, the debounce in `ResultsAnnouncer.tsx` isn't reaching the live region — check that the component isn't being remounted on every render (e.g. by a parent passing inline-defined props that create new identities). The component is meant to be stable across the parent's normal re-renders.

---

## What did NOT change

- **No database migration.** No new tables, no schema edit, no RLS change, no trigger, no enum.
- **No storage bucket or policy change.** Same four buckets, same access matrix.
- **No environment variables.** Same `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY`; service role still optional.
- **No new runtime dependency.** No `npm install` of any new package; the component uses only React, the existing `useTranslation()` hook, and Tailwind utility classes that already shipped.
- **No visible UI change.** The existing count chips ("{count} שירים נמצאו", "{count} יוצרים", etc.) stay exactly where they were. The new component is `sr-only` — invisible to sighted users, no layout impact, no focus impact, kept out of the Tab sequence.
- **No realtime publication change.** Map / songs / net data flows are unchanged.

---

## Files changed in this release

| Path | Change |
|---|---|
| `src/c/ui/ResultsAnnouncer.tsx` | **NEW** — shared client component |
| `src/c/sng/SongsPageClient.tsx` | + import, + one `<ResultsAnnouncer>` instance |
| `src/app/net/page.tsx` | + import, + one `<ResultsAnnouncer>` instance |
| `src/c/map/CreatorMap.tsx` | + import, + one `<ResultsAnnouncer>` instance |
| `src/c/map/MapSearch.tsx` | + import, + one `<ResultsAnnouncer>` instance (shorter debounce) |
| `src/i18n/translations.csv` | +8 rows under `a11y.results.*` |
| `src/i18n/translations.generated.ts` | regenerated from the CSV via `npm run build:i18n` |
| `package.json` | version bump 0.11.59 → 0.11.60 |
| `CHANGELOG.md` | new entry at the top |
| `.ai-context.md` | header version bump + new row in Recent Changes |
| `README.md` | header version bump + new release banner |
| `INSTALL_GUIDE_v0.11.59.md` | renamed to `INSTALL_GUIDE_v0.11.60.md` and rewritten for this release |

---

## What's deferred to the next accessibility pass

- **ListeningMode genre/readiness queue filter** — the now-playing chip is already announced via the existing `role="status"` region inside the player; the queue-length change isn't. Adding an announcer there is straightforward but deferred — the queue is secondary UI and the SR user interacting with it is usually focused on playback, not queue size. If it bothers you, the same `<ResultsAnnouncer count={queue.length} ... />` slotted into `ListeningMode.tsx` would close it in one line plus two CSV rows.
- **MapSearch combobox semantics** — the dropdown currently renders as a list of buttons rather than a true ARIA combobox with roving `tabindex` + `aria-activedescendant`. The announcer tells the user how many addresses match, which is the result-status piece; a full combobox conversion (with arrow-key navigation between suggestions) is a separate accessibility patch.

---

**End of guide.**
