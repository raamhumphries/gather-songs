# INSTALL GUIDE — Gather Songs v0.11.61

> Closes the two deferred a11y items from v0.11.60: ListeningMode queue announcement + MapSearch full ARIA combobox. **No infrastructure changes — pure source-tree update.**

---

## TL;DR

```bash
git pull
npm install
npm run build:i18n   # regenerates src/i18n/translations.generated.ts from the CSV
npm run build        # production build (auto-runs build:i18n via prebuild hook)
```

**Then redeploy your usual way.**

---

## What this version is

v0.11.60 added live-region announcements on four screens but explicitly deferred two items:

1. **ListeningMode internal queue filter** — the genre + readiness chips inside the fixed-bottom radio player narrow the queue. The "now playing" line is already announced via the existing player live region, but the queue-length change wasn't.
2. **MapSearch combobox semantics** — the address autocomplete dropdown was a stack of `<button>` elements rather than a true ARIA combobox. Keyboard users had to Tab through every suggestion individually, which is wrong for a single-stop autocomplete.

This release closes both.

### Change 1 — ListeningMode queue announcer

A single `<ResultsAnnouncer count={filteredPool.length} ... />` slotted into the player. It announces whenever the queue length changes — switching sources, toggling a genre chip, toggling a readiness chip — after a 400 ms debounce that coalesces bursty changes (especially the brief "0 during lazy fetch" state when switching sources). Neutral copy that works for any count including 0: **"{count} שירים בתור ההאזנה"** / **"{count} songs in the listening queue"**.

### Change 2 — MapSearch is now a real combobox

`/map`'s address-search dropdown is now the WAI-ARIA APG "Combobox with List Autocomplete" pattern. What the user can now do:

| Key on the search input | Behaviour |
|---|---|
| **Arrow Down** | Move highlight down (wraps at the bottom). On a closed dropdown with buffered results, reopens it. |
| **Arrow Up** | Move highlight up (wraps at the top). From the input with no highlight, jumps to the last option. |
| **Home** | Jump to the first option. |
| **End** | Jump to the last option. |
| **Enter** | Activate the highlighted option (navigate the map there). With no option highlighted, does nothing — safe to press without surprises. |
| **Escape** | First press closes the dropdown; second press clears the typed query (WAI-ARIA APG two-step convention). |
| **Tab** | Close the dropdown and move focus normally to the next tab stop. |
| **Mouse hover** | Sets the highlight to the hovered option, so keyboard and mouse share one notion of "active". |
| **Mouse click** | Still works exactly as before — selects the address. |

**Focus stays on the search input throughout.** This is the "virtual focus" model — the input has `aria-activedescendant={optionId}` pointing at the currently highlighted option's `id`, so screen readers announce each option as the user arrows through them without the input losing focus or text input getting interrupted.

The visible card design is unchanged — same glass-lg dropdown, same MapPin icon next to each suggestion, same hover styling. The only visible change is the new keyboard highlight (`bg-cyan-400/15`) which now also appears when the user arrow-keys to an option (previously it only appeared on mouse hover).

---

## Verification — sanity checks

### 1. Files updated as expected

```bash
ls -lh src/c/sng/ListeningMode.tsx src/c/map/MapSearch.tsx
grep -c "^a11y.results\|^map.search_" src/i18n/translations.csv
```

The grep should print at least `6` (4 result-count keys from 0.11.60 + 1 listening_queue_count from 0.11.61 + 2 new search labels from 0.11.61).

```bash
npm run build:i18n
```

Should print a bundle size around `85337 bytes`.

### 2. TypeScript + build clean

```bash
npx tsc --noEmit
npx next build
```

Both should produce zero errors. `next build` should compile 18/18 pages. Bundle sizes to expect: `/map` ~22.1 kB, `/songs` ~12.0 kB.

### 3. Project-convention audit greps

```bash
grep -rn "useRef<[^>]*>()" src/ --include="*.tsx" --include="*.ts"
grep -rn "useState(() =>" src/ --include="*.tsx" --include="*.ts"
grep -rn "console\.log" src/ --include="*.tsx" --include="*.ts"
```

All three should return zero hits.

### 4. Combobox structural check

```bash
grep -E 'role="(combobox|listbox|option)"|aria-activedescendant|aria-autocomplete' src/c/map/MapSearch.tsx | wc -l
```

Should be at least `6`.

### 5. Manual screen-reader smoke test on `/map`

With VoiceOver (macOS / iOS) or NVDA (Windows):

1. Click into the search input. SR reads "Search an address on the Israel map, combobox".
2. Type "תל אביב" (or "Tel Aviv" in English mode). SR reads "X matching addresses found" within ~half a second.
3. Press Arrow Down. SR reads the first suggestion's text. Press Arrow Down again. SR reads the second suggestion.
4. Press Enter. Map flies to the location, dropdown closes, focus stays in the input.
5. Type something else, press Escape. Dropdown closes. Press Escape again. Input clears.

If keyboard navigation doesn't move the highlight, check that the input is still focused — pressing Tab away and back loses the virtual focus state by design.

### 6. Manual screen-reader smoke test on `/songs` Listening Mode

1. Open `/songs`. Click "מצב האזנה". The player opens.
2. Toggle the genre filter to "פופ" (or any genre). SR should announce **"X שירים בתור ההאזנה"** within ~half a second.
3. Switch source from "current" to "saves" (sign in first). SR will announce the new count once the data finishes loading.

---

## What did NOT change

- **No database migration.** Same schema, same RLS, same triggers.
- **No storage / env / new dependency.** Same buckets, same env vars, no new npm packages.
- **No visible UI changes** beyond the keyboard-highlight class on MapSearch options (only visible when the user actually arrows or hovers).
- **No focus management changes.** `<main id="main-content" tabIndex={-1}>` skip target unchanged, focus-trap modals unchanged.
- **Mouse click flow on MapSearch** unchanged — clicking an option still selects the address. Outside-click still closes the dropdown.

---

## Files changed in this release

| Path | Change |
|---|---|
| `src/c/sng/ListeningMode.tsx` | + import, + one `<ResultsAnnouncer>` instance after the hidden `<audio>` |
| `src/c/map/MapSearch.tsx` | **rewritten** — combobox + listbox + option roles, virtual-focus keyboard handler, scroll-into-view, refs array; comments document the WAI-ARIA APG pattern |
| `src/i18n/translations.csv` | +3 rows (`a11y.results.listening_queue_count`, `map.search_combobox_label`, `map.search_listbox_label`) |
| `src/i18n/translations.generated.ts` | regenerated from the CSV via `npm run build:i18n` |
| `package.json` | version bump 0.11.60 → 0.11.61 |
| `CHANGELOG.md` | new entry at the top |
| `.ai-context.md` | header version bump + new row in Recent Changes |
| `README.md` | header version bump + new release banner + body install-guide pointer |
| `INSTALL_GUIDE_v0.11.60.md` | renamed to `INSTALL_GUIDE_v0.11.61.md` and rewritten for this release |

---

## Reverting

If something goes wrong:

- **ListeningMode regression**: delete the `<ResultsAnnouncer count={filteredPool.length} ... />` block (around line 644 in `src/c/sng/ListeningMode.tsx`) and the corresponding import. One-line revert.
- **MapSearch regression**: the file is git-friendly to revert in full. The visible UI is identical to v0.11.60 if you restore the previous file — only the keyboard behaviour changes.

---

**End of guide.**
