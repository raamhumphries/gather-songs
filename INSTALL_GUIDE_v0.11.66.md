# INSTALL GUIDE — Gather Songs v0.11.66

> Song detail page: heading hierarchy + DOM order. **Pure source-tree update — no infrastructure changes, no new translation keys.**

---

## TL;DR

```bash
git pull
npm install        # no new deps — safe to skip if your tree is hot
npm run build      # production build (auto-runs build:i18n via prebuild hook)
```

Then redeploy your usual way (Vercel push, Cloudflare Workers GitHub Action, or `npm run deploy`).

- 🚫 No DB migration.
- 🚫 No new env vars.
- 🚫 No storage bucket / policy / RLS / realtime publication change.
- 🚫 No new npm dependencies.
- 🚫 No new translation keys (CSV unchanged at 1075 rows).

---

## What this version is

The lyric-surfacing arc (v0.11.62 → v0.11.65) closed cleanly, but during that work I explicitly deferred two related quality gaps on `/songs/[id]`. v0.11.62's docstring said it directly:

> *"Heading kept at h3 to match siblings (About / Checklist / Suggestions / Creator) — fixing the project-wide h1 → h3 heading-hierarchy gap is a separate larger refactor."*

This is that refactor. Two problems that share a single fix:

### Problem 1 — Invalid heading outline

The page's only `<h1>` is the song title. Every section heading (About, Lyrics, Production Checklist, Suggestions, Creator) was `<h3>`. The outline read `h1 → h3` with no `h2` in between — fails WCAG 1.3.1 (Info and Relationships) and WCAG 2.4.6 (Headings and Labels). The programmatically determinable structure didn't match the visual structure where each section is clearly a top-level page area.

### Problem 2 — DOM source order

The grid was:

```html
<div class="grid grid-cols-1 lg:grid-cols-3 gap-8">
  <div class="lg:col-span-2 space-y-6">  <!-- content column, FIRST in source -->
    {cover, player, about, checklist, lyrics, suggestions}
  </div>
  <div class="space-y-4">                 <!-- info column, SECOND in source -->
    {h1 title, badges, rating, creator}
  </div>
</div>
```

The `<h1>` lived in the second `<div>`, declared after the entire first column. Two real consequences:

- **Mobile UX** — the grid collapses to one column at `<lg` viewports. Users scrolled past Cover → Player → About → Checklist → Lyrics → Suggestions (roughly 1500–3000 pixels of content) **before** they saw the song title.
- **Heading navigation order** — screen-reader users pressing `H` (NVDA / JAWS) or rotating to Headings (VoiceOver / TalkBack) heard `h3 About → h3 Checklist → h3 Lyrics → h3 Suggestions → h1 TITLE → h3 Creator`. The title appeared mid-list.

---

## What changed

### 1. Source-order swap

The two grid children physically swapped. Info column declares first now; content column second. Wrappers got Tailwind `order` utilities so desktop visual layout stays identical:

```diff
- <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
-   {/* Left: cover + player */}
-   <div className="lg:col-span-2 space-y-6">      {/* content column, first in source */}
-     …
-   </div>
-   {/* Right: info */}
-   <div className="space-y-4">                    {/* info column, second in source */}
-     …
-   </div>
- </div>

+ <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
+   {/* Info column — first in source so mobile sees title at the top
+        AND screen-reader heading navigation hits the h1 before any h2. */}
+   <div className="space-y-4 lg:order-2">         {/* info column, now first in source */}
+     …
+   </div>
+   {/* Content column — second in source; lg:order-1 + lg:col-span-2
+        keep the visual layout identical to pre-0.11.66 on desktop. */}
+   <div className="lg:col-span-2 space-y-6 lg:order-1">   {/* content column, now second in source */}
+     …
+   </div>
+ </div>
```

**Why `lg:order-*` works for both LTR and RTL.** CSS Grid item placement is order-sensitive but direction-aware: with `<html dir="rtl">`, column 1 is the rightmost column. So `lg:order-1` on the content column (with `lg:col-span-2`) places it in columns 1–2 → on the right side in RTL and on the left side in LTR — exactly the pre-0.11.66 visual position regardless of locale. `lg:order-2` on the info column places it in column 3 → on the left in RTL and on the right in LTR.

**Mobile** (default — no `lg:` prefix). The `order` classes don't apply, so source order wins. Info column is first → title at the top. Big UX win.

### 2. Heading-level promotions

Five top-level section headings promoted h3 → h2 across four files in lock-step:

| File | Heading | Before | After |
|---|---|---|---|
| `src/app/songs/[id]/page.tsx` | About | `<h3>` | `<h2>` |
| `src/app/songs/[id]/page.tsx` | Creator | `<h3>` | `<h2>` |
| `src/c/sng/SongLyricsView.tsx` | Lyrics (used by song detail page AND ListeningMode panel) | `<h3>` | `<h2>` |
| `src/c/sng/SongProductionChecklist.tsx` | Production Checklist | `<h3>` | `<h2>` |
| `src/c/sng/SongSuggestions.tsx` | Suggestions | `<h3>` | `<h2>` |

Two child headings inside `SongProductionChecklist` (the "New task" and "Edit task" subheadings of the inline form blocks) correspondingly demoted h4 → h3 to maintain the relative shape — they remain one level below their section heading, just at h3 now.

**Why `SongLyricsView` safely uses h2 in BOTH contexts.** On the song detail page the page-level h1 is the song title. On `/songs` (where ListeningMode renders) the page-level h1 is the page title "שירים" / "Songs". In both cases the lyrics heading is a top-level region heading of the surface, so h2 is correct. No per-call-site prop needed; one h2 for both.

### 3. New outline

```
h1 (song title)
├── h2 Creator
├── h2 About
├── h2 Lyrics
├── h2 Production Checklist
│   ├── h3 New task (when adding)
│   └── h3 Edit task (when editing)
└── h2 Suggestions
```

Valid, complete, navigable.

### What this release deliberately does NOT touch

- **Home page `/` h1 → h3 skip.** The feature-card titles on the home page are h3 with no h2 parent section. Different code area, needs its own brief because the fix is a design decision: promote h3 → h2, OR add a visible h2 "Features" section heading with new copy.
- **SongCard h3 inside song listings.** Cards are not top-level sections; they belong under a page h2 grid heading wherever one exists. `/songs` doesn't currently have an h2 above the song grid — that's a related but distinct gap (separate patch).
- **Edit page `/songs/[id]/edit`.** Doesn't render the section headings; no change needed.
- **All other routes.** This release is scoped to `/songs/[id]` and the components used by it.

---

## Verification — sanity checks

### 1. New outline is in place

```bash
grep -nE "<h[1-6]" src/app/songs/\[id\]/page.tsx src/c/sng/SongLyricsView.tsx src/c/sng/SongProductionChecklist.tsx src/c/sng/SongSuggestions.tsx
```

Should produce:
- `page.tsx` — one `<h1>` (title) and two `<h2>` (Creator, About)
- `SongLyricsView.tsx` — one `<h2>`
- `SongProductionChecklist.tsx` — one `<h2>` + two child `<h3>`
- `SongSuggestions.tsx` — one `<h2>`

### 2. Build + type-check clean

```bash
npx tsc --noEmit
npx next build
```

Both must finish with zero errors. `next build` must compile 18/18 pages. Expected bundle sizes vs v0.11.65 — **all unchanged**:

- `/songs/[id]`: **12.3 kB** (Pure structural change, zero new client-side JS.)
- `/songs`: **12.7 kB**.
- `/songs/[id]/edit`: **3.92 kB**.
- `/songs/new`: **5.41 kB**.
- All other routes: unchanged.

### 3. Audit greps stay at zero

```bash
grep -rn "useRef<[^>]*>()" src/ --include="*.tsx" --include="*.ts" | grep -v "useRef<[^>]*>(null)"
grep -rn "useState(() =>" src/ --include="*.tsx" --include="*.ts"
grep -rn "console\.log" src/ --include="*.tsx" --include="*.ts"
```

All three must return zero lines.

### 4. Behavioural smoke test

| Check | Expected outcome |
|---|---|
| **Desktop visual** (≥1024px) | Open `/songs/[id]` for any song on a desktop browser. Layout is byte-identical to v0.11.65 — content column with cover/player/about/checklist/lyrics/suggestions on the visual-start side (right side in RTL, left in LTR); info column with title/badges/rating/creator on the visual-end side. |
| **Mobile visual** (<1024px) | Open the same URL on a phone-sized viewport. The song title, badges, rating, uploaded date, and creator card now appear **at the top** of the page (above the cover). Was previously buried below all the content. |
| **DOM source order** | View source / DevTools → the `<h1>` element appears before the `<h2>` About in the HTML. (Verified during build by the swap script — h1 is 8116 bytes earlier in source than the About h2.) |
| **Anchor link `#song-lyrics`** | Visit `https://<your-domain>/songs/<id>#song-lyrics`. Still works — the `id` migrated with the heading from `h3` to `h2`. |
| **Section landmarks** | DevTools Accessibility tree: each promoted section still has its `aria-labelledby` association to its heading; landmark navigation still finds each section by its labelled name. |
| **Screen reader heading nav** *(optional)* | NVDA / JAWS / VoiceOver: press `1` to jump to the song title (h1). Press `2` repeatedly to walk through Creator → About → Lyrics → Production Checklist → Suggestions in document order. Press `H` to walk all headings; the title is the FIRST heading encountered. |
| **ListeningMode panel** | On `/songs`, open ListeningMode and toggle the lyrics panel. The panel's lyrics heading is now an `<h2>` inside the panel's `<section>` — visually unchanged, semantically promoted. |

---

## Rollback

Pure structural change. If anything breaks:

```bash
git revert <commit-sha>
npm run build
```

Then redeploy. No database, no storage, no env, no policy state needs to be reverted.

---

## Manual op required

**None.** Pull, `npm install`, `npm run build`, redeploy. Done.
