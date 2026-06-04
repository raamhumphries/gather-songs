# INSTALL GUIDE — Gather Songs v0.11.65

> ListeningMode read-along lyrics panel + `<SongLyricsView>` extraction. **Pure source-tree update — no infrastructure changes.**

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
- ✅ 5 new translation keys (`listening.lyrics_*`; CSV 1070 → 1075; `prebuild` hook handles regeneration).

---

## What this version is

v0.11.62/63/64 improved `<SongLyrics>` iteratively — region landmark, language tag, per-stanza ARIA grouping — but the lyric block still only existed on ONE surface: the song detail page at `/songs/[id]`. The `/songs` page has a sticky bottom queue player (ListeningMode, v0.11.46) where users actively listen to music for extended sessions, and that surface had no way to show the words. Users had to navigate away from the queue to a song's detail page to read along, which broke the listening flow and lost the queue state.

This release closes that gap with a toggleable read-along panel attached to the bottom player, AND refactors `<SongLyrics>` into a clean two-file shape so the same renderer can be used from both server-component and client-component callers.

---

## What changed

### 1. `<SongLyrics>` split into two files

**Architectural prerequisite.** ListeningMode is a Client Component (`'use client'` at the top — it uses `useState`, `useEffect`, refs to media-driver mount points). The pre-0.11.65 `<SongLyrics>` was an async Server Component that called `getServerT()` (async, server-only dictionary lookup). React enforces a Client/Server boundary at compile time — **a Client Component cannot render an async Server Component**. So before adding the lyrics panel to ListeningMode I had to refactor.

**The clean shape:**

- **`src/c/sng/SongLyricsView.tsx` (NEW)** — pure presentational, hook-free, shared. No `'use client'`, no async, takes the translated heading label and stanza role description as plain string props. Renders the actual `<section>` + `<h3>` + `<pre>` + per-stanza `<span role="group">` markup that v0.11.62/63/64 built up. Renders in BOTH server-component and client-component trees.

- **`src/c/sng/SongLyrics.tsx` (REWRITTEN)** — thin async server wrapper. Does `getServerT()`, then renders `<SongLyricsView>` with the resolved labels. Public API (`lyrics`, `lang`, `variant`) is **byte-identical** to v0.11.64; every existing call site (`/songs/[id]/page.tsx` in two places) continues to work without source changes.

**Two new optional props on `SongLyricsView`:**

- **`scrollable`** (default `false`) — when true, appends `max-h-[60vh] overflow-y-auto pr-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/50 rounded-md` to the `<pre>` AND sets `tabIndex={0}` so keyboard-only users can focus the lyric region and scroll it with arrow keys / Page Up/Down / Home / End. Used by the ListeningMode panel where the player wrapper is fixed at the bottom and the lyric must fit within a viewport-constrained slice. The song detail page omits this prop → no tab stop, no max-height, no overflow, byte-identical to v0.11.64.
- **`idPrefix`** (default `'song-lyrics'`) — lets multi-instance callers avoid duplicate DOM IDs. Song detail page produces `#song-lyrics` (the deep-link anchor documented since v0.11.62). ListeningMode passes `'listening-lyrics'`.

### 2. ListeningMode read-along panel

- **New state**: `const [showLyrics, setShowLyrics] = useState(false)`. Default off — listening experience unchanged for users who don't engage. Persists across track changes within the session (if a user opened lyrics for song A and the queue auto-advances, the panel stays open). Not persisted to localStorage — matches the existing `showVideo` / `expanded` pattern.

- **New toggle button** — small `ScrollText` icon between the Shuffle and Expand buttons. Renders for every track (whether or not the current track has lyrics text). The toggle controls the panel's *visibility*, not the lyric's *availability*. Disabling the toggle for tracks without lyrics would create awkward UX (the icon would flicker on/off as the queue auto-advanced).

- **Correct ARIA**: `aria-pressed={showLyrics}` — the toggle button pattern. NOT `aria-expanded`, which is for disclosure widgets whose related content is conceptually NESTED inside the trigger. Our panel is a SIBLING of the trigger.

- **Active-state styling**: icon shifts from `text-white/55` to `text-cyan-300` when toggled on — matches the design system's cyan accent for "actively engaged" states elsewhere in the app.

- **New panel** renders at the TOP of the player wrapper, ABOVE the compact strip. Grows upward when toggled (Spotify-style "now playing lyrics" pattern).
  - When `!currentSong` (queue not yet resolved): panel renders nothing entirely. Opening lyrics before a song is queued shouldn't flash an empty card.
  - When `currentSong` exists but its `lyrics` is empty/null/whitespace: panel renders a `role="status"` message ("אין מילים זמינות לשיר זה" / "No lyrics available for this song"). `<SongLyricsView>` would otherwise return null and leave the panel empty — confusing right after the user clicked the toggle.
  - When `currentSong` has lyrics: `<SongLyricsView lyrics={…} lang={…} scrollable={true} idPrefix="listening-lyrics" key={currentSong.id} />`.

- **`key={currentSong.id}`** — when the queue auto-advances, React unmounts the previous `<SongLyricsView>` instance and mounts a fresh one for the next song. Scroll position resets to top. A user who scrolled to verse 3 of song A doesn't land at "verse 3 of song B" when the queue rolls over. Idiomatic React; no `useEffect + scrollTop = 0` needed.

### 3. Five new translation keys

```
listening.lyrics_show_aria   "הצג מילים של השיר הנוכחי" / "Show lyrics of the current song"
listening.lyrics_hide_aria   "הסתר את חלונית המילים"   / "Hide the lyrics panel"
listening.lyrics_show_title  "הצג מילים"               / "Show lyrics"
listening.lyrics_hide_title  "הסתר מילים"              / "Hide lyrics"
listening.lyrics_empty       "אין מילים זמינות לשיר זה" / "No lyrics available for this song"
```

The aria-labels are deliberately more verbose than the visible titles ("הצג מילים של השיר הנוכחי" vs "הצג מילים") so screen-reader users hear what the toggle DOES, while sighted users see a short tooltip on hover. Mirrors the existing shuffle / expand / close convention.

`translations.generated.ts` regenerates automatically via the `prebuild` hook.

---

## Verification — sanity checks

### 1. The architectural split is in place

```bash
ls -lh src/c/sng/SongLyricsView.tsx src/c/sng/SongLyrics.tsx
grep -n "'use client'\|useState\|useEffect" src/c/sng/SongLyricsView.tsx
grep -n "export async function SongLyrics\|getServerT" src/c/sng/SongLyrics.tsx
```

- Both files must exist.
- `SongLyricsView.tsx` greps should match ONLY inside docstring comments (the file should be hook-free in actual code).
- `SongLyrics.tsx` should still be `async` and still call `getServerT()`.

### 2. The two call sites use the correct shape

```bash
grep -n "from '@/c/sng/SongLyrics'" src/app/songs/\[id\]/page.tsx
grep -n "from '@/c/sng/SongLyricsView'" src/c/sng/ListeningMode.tsx
```

- Song detail page imports the server wrapper (`SongLyrics`).
- ListeningMode imports the view directly (`SongLyricsView`).

### 3. Build + type-check clean

```bash
npx tsc --noEmit
npx next build
```

Both must finish with zero errors. `next build` must compile 18/18 pages. Expected bundle deltas vs v0.11.64:

- `/songs` (ListeningMode lives here): **11.9 → 12.7 kB** (+800 B for the toggle + panel + shared view in the client chunk).
- `/songs/[id]` (detail page): **12.3 kB unchanged**. The architectural refactor adds zero client-side bytes to this route because the server wrapper still imports the view at server-side, and the rendered output is HTML.
- All other routes: unchanged.

### 4. Audit greps stay at zero

```bash
grep -rn "useRef<[^>]*>()" src/ --include="*.tsx" --include="*.ts" | grep -v "useRef<[^>]*>(null)"
grep -rn "useState(() =>" src/ --include="*.tsx" --include="*.ts"
grep -rn "console\.log" src/ --include="*.tsx" --include="*.ts"
```

All three must return zero lines.

### 5. Behavioural smoke test

| Check | Expected outcome |
|---|---|
| **`/songs/[id]` (detail) — visual** | Byte-identical to v0.11.64. Same lyric block, same heading, same stanza spacing, same per-stanza ARIA. |
| **`/songs/[id]` (detail) — DOM** | `<section id="song-lyrics" aria-labelledby="song-lyrics-heading">` with `<pre>` containing per-stanza `<span role="group">`. |
| **`/songs` — toggle button** | Open `/songs` with at least one playable song. ListeningMode opens; the compact strip's controls cluster now has a small `ScrollText` icon between the Shuffle button and the Expand chevron. |
| **`/songs` — toggle ON** | Click the new button. A panel slides into existence at the top of the player wrapper showing the currently-playing song's lyrics in a scrollable pane. The button's icon turns cyan to signal "on". |
| **`/songs` — empty lyrics** | If the currently-playing track has no lyrics, the panel shows a small "אין מילים זמינות לשיר זה" message instead of being empty. |
| **`/songs` — auto-advance scroll reset** | Toggle lyrics on, scroll down inside the panel, then wait for the queue to advance (or click Next). The next song's lyrics appear scrolled to the TOP (not whatever scroll position the previous song was at). |
| **`/songs` — DOM** | `<section id="listening-lyrics" aria-labelledby="listening-lyrics-heading">` (distinct IDs from the song detail page's `#song-lyrics`). |
| **Keyboard** | Tab into the page; the new toggle button is reachable. Pressing Space/Enter on it toggles the panel. When the panel is open, Tab again to land inside the `<pre>` (focus ring appears); arrow keys / Page Up/Down scroll the lyrics. |
| **Screen reader stanza navigation in the panel** *(optional)* | NVDA Element List → Landmarks shows the panel as a labelled region. Inside it, each stanza is exposed as a "group, stanza" entry the user can jump to. |

---

## What's deliberately out of scope

- **No time-synchronised lyrics.** The panel shows the lyrics as static text; there's no highlight that follows playback position. That's a separate feature (item 1 from the future-work list) requiring LRC parsing, per-line timestamps, and player-bound highlight logic.
- **No persistence of the toggle state.** Reloading the page or closing/reopening ListeningMode starts with `showLyrics = false`. Matches existing `showVideo` / `expanded` behaviour. Localstorage persistence would be a small, separate patch if it's wanted.
- **No "auto-open on track change" mode.** The panel opens only when the user clicks the toggle; it doesn't pop open just because the next queued song happens to have lyrics. The principle: user-initiated only, no surprise UI.
- **No surfacing in other client surfaces** (SongCard grid, profile pages). Still gated by the same "would it help to show lyrics here?" UX question; both surfaces are summary tiles where lyrics would compete with the existing density.

---

## Rollback

Pure source-tree change. If anything breaks:

```bash
git revert <commit-sha>
npm run build
```

Then redeploy. No database, no storage, no env, no policy state needs to be reverted.

---

## Manual op required

**None.** Pull, `npm install`, `npm run build`, redeploy. Done.
