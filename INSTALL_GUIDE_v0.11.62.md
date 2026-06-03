# INSTALL GUIDE — Gather Songs v0.11.62

> Lyrics surfacing — semantic `<section>` landmark, `<pre>` for poetry, `dir="auto"`, stable `#song-lyrics` anchor. **No infrastructure changes — pure source-tree update.**

---

## TL;DR

```bash
git pull
npm install           # no new deps this round — safe to skip if your tree is hot
npm run build         # production build (auto-runs build:i18n via prebuild hook)
```

**Then redeploy your usual way** (Vercel push, Cloudflare Workers GitHub Action, or `npm run deploy` for direct upload).

- 🚫 No DB migration.
- 🚫 No new env vars.
- 🚫 No storage bucket / policy / RLS / Realtime publication change.
- 🚫 No new npm dependencies.
- 🚫 No new translation keys (CSV stays at 1063 rows; generated bundle unchanged).

---

## What this version is

The recent accessibility stream (v0.11.52 → v0.11.61) covered focus, labels, icon-button names, live-region announcements for filter/search changes, and the MapSearch combobox. It **never touched the lyric block** on the song detail page — which is the one place in the entire app where structured, transcript-like content sits next to playable audio.

The block was working visually but had three semantic gaps:

1. **Not a landmark.** `<div className="glass …">` — screen-reader users couldn't jump to the lyrics via region/landmark navigation. They had to scroll past every preceding card (Cover, Player, Download button, About) just to find it.
2. **Heading not programmatically bound to the card.** The `<h3>` lived visually inside the `<div>` but had no `aria-labelledby`/`id` relationship — even if a future patch had added a landmark role, the region would have announced with no name.
3. **`<p>` for multi-stanza poetry.** Song lyrics aren't a paragraph. The HTML spec literally cites poetry as a canonical use case for `<pre>`. Using `<p>` + `whitespace-pre-wrap` preserved visual line breaks but discarded the "structured, line-wise content" signal — and `<p>` nudges some assistive technology to read the lyric as a single run-on paragraph.

This release fixes all three at the source by extracting the lyric block into a dedicated `SongLyrics` component, and brings two small wins along the way: `dir="auto"` (so an English song on the Hebrew UI now reads LTR instead of being force-RTL by inheritance) and a stable `#song-lyrics` anchor that any future "skip to lyrics" affordance can target.

---

## What changed

### 1. New file `src/c/sng/SongLyrics.tsx`

Async Server Component. Zero new client JS. Public API:

```tsx
<SongLyrics lyrics={song.lyrics} />
```

Behaviour:

- **Trims** the `lyrics` prop and returns `null` when empty / null / undefined / whitespace-only. So the call site stays a clean one-liner with no outer `&&` guard.
- **Wraps** the body in `<section id="song-lyrics" aria-labelledby="song-lyrics-heading" className="glass rounded-2xl p-5">` — same visible glass card, now also a labelled region landmark. AT users navigating by region/landmark hear "מילות השיר, region" on entry. The `id` makes `#song-lyrics` a valid deep-link target.
- **Heading** is `<h3 id="song-lyrics-heading">` with a small `ScrollText` icon (`aria-hidden="true"`). `h3` matches the page's other section headings (About / Production Checklist / Suggestions / Creator) so visual rhythm and heading hierarchy are preserved alongside the existing siblings.
- **Body** is `<pre dir="auto" className="font-sans text-base text-white/70 leading-relaxed whitespace-pre-wrap break-words m-0">`. The `<pre>` is the spec-recommended semantic element for poetry. `font-sans` overrides the user-agent monospace family so the visual design is byte-identical to the previous `<p>`. `whitespace-pre-wrap` preserves the writer's line breaks and stanza spacing. `dir="auto"` makes an English-lyric song on the Hebrew UI read LTR by detecting from the first strong directional character. `break-words` defensively handles freak cases like a single very long token (URL pasted into a lyric). `m-0` neutralizes the user-agent `<pre>` margin so the parent section's `p-5` is the only padding the user sees.

### 2. Modified `src/app/songs/[id]/page.tsx`

One import added, one inline block replaced with a one-liner:

```diff
 import { SongPlayer } from '@/c/sng/SongPlayer'
+import { SongLyrics } from '@/c/sng/SongLyrics'
 import { SongSuggestions } from '@/c/sng/SongSuggestions'
…
-          {/* Lyrics */}
-          {song.lyrics && (
-            <div className="glass rounded-2xl p-5">
-              <h3 className="font-semibold text-white mb-2">{t('songs.lyrics_section')}</h3>
-              <p className="text-white/70 leading-relaxed whitespace-pre-wrap">{song.lyrics}</p>
-            </div>
-          )}
+          {/*
+            Lyrics — extracted in v0.11.62 into the SongLyrics component
+            to give the block proper semantics (`<section>` landmark with
+            `aria-labelledby`, `<pre>` for the lyric body, `dir="auto"`
+            so an English song on the Hebrew UI reads LTR and vice versa,
+            stable `#song-lyrics` id for deep links). The component
+            internally guards on `lyrics?.trim()` so callers don't need
+            an outer `&&` here. Visual design is unchanged.
+          */}
+          <SongLyrics lyrics={song.lyrics} />
```

### 3. Version + paperwork

| File | Change |
|---|---|
| `package.json` | `0.11.61` → `0.11.62` |
| `CHANGELOG.md` | new top entry |
| `.ai-context.md` | Current Version header + new Quick Index row + Component Naming Map updated |
| `README.md` | top banner + version line |
| `INSTALL_GUIDE_v0.11.61.md` → `INSTALL_GUIDE_v0.11.62.md` | this file (renamed + rewritten) |

---

## Verification — sanity checks

### 1. Files exist where expected

```bash
ls -lh src/c/sng/SongLyrics.tsx
grep -n "SongLyrics" src/app/songs/\[id\]/page.tsx
```

Both must return non-empty output — the new file ~120 lines, and the page must import and call `<SongLyrics …/>`.

### 2. Build + type-check clean

```bash
npx tsc --noEmit
npx next build
```

Both must finish with zero errors. `next build` must compile 18/18 pages. Expected `/songs/[id]` First Load JS — **12.3 kB** (unchanged from v0.11.61 — Server Component adds zero client-side bytes).

### 3. Project audit greps stay at zero

```bash
grep -rn "useRef<[^>]*>()" src/ --include="*.tsx" --include="*.ts" | grep -v "useRef<[^>]*>(null)"
grep -rn "useState(() =>" src/ --include="*.tsx" --include="*.ts"
grep -rn "console\.log" src/ --include="*.tsx" --include="*.ts"
```

All three must return zero lines.

### 4. Behavioural smoke test (manual, ~3 minutes)

Open `/songs/<id>` for a song that already has lyrics, and verify:

| Check | Expected outcome |
|---|---|
| **Visual sanity** | The lyrics card looks identical to the v0.11.61 version — same glass card, same heading "מילות השיר", same body color and line height, same line-break preservation. |
| **A small icon** | A subtle cyan `ScrollText` icon appears next to the heading text. (The only intentional visible change — and `aria-hidden`, so AT doesn't double-announce it.) |
| **Anchor link** | Visit `https://<your-domain>/songs/<id>#song-lyrics`. The browser scrolls directly to the lyrics block. |
| **Empty-state** | Open a song with no lyrics (lyrics-only song you uploaded an empty body for, or a melody-only song). The block does not render at all — exactly as before. |
| **English lyric on Hebrew UI** | If you have a song whose lyrics are in English, view it while the UI cookie is `gather_locale=he`. The lyric block should read left-to-right and left-align — previously it was forced right-aligned by the inherited `<html dir="rtl">`. |
| **Screen reader** *(optional)* | With NVDA or VoiceOver running, press the region-navigation shortcut (`D` in NVDA, rotor → Landmarks → Region in VO). The lyric block should appear in the landmark list as **"מילות השיר, region"** — it did not before. |
| **Keyboard** | Tab through the song page. The lyric block does NOT add a new tab stop (intentional — the section isn't scrollable on its own, so a tab stop would be useless per WAI-ARIA APG guidance). |

---

## What's deliberately out of scope

This release is intentionally narrow — surfacing the existing `songs.lyrics` field with proper semantics on the one page where it already lived. Things that are NOT in this patch:

- **No surfacing in ListeningMode.** The bottom-of-page queue player is a player widget, not a song page. Adding lyrics there would be a new "read-along" feature, which the brief explicitly excluded ("Do not build a full captioning or subtitle management system"). The component is reusable, so a future patch can drop it in with one line.
- **No surfacing in SongCard.** Cards are summary tiles in a grid; lyrics would break the visual rhythm. The component is reusable if a future design wants a "lyrics excerpt" card variant.
- **No `tabIndex={0}` on the `<pre>`.** The block isn't scrollable on its own (it expands with content; the page scrolls naturally), so a tab stop would just be a useless keyboard step. WAI-ARIA APG: only add `tabIndex={0}` to non-interactive content when there's an actual reason.
- **No `lang` attribute.** The data model has no `lyrics_lang` column. Always-`he` would be wrong for English songs; auto-detect is out of scope.
- **No heading-hierarchy fix.** The page is `h1` (title) → `h3` (sections, skipping `h2`). Fixing that requires sweeping the four sibling section components in lock-step; it's a separate, larger refactor.
- **No new translation keys.** The visible heading still uses `songs.lyrics_section`. Adding an aria-only label would have been redundant — `aria-labelledby` already names the region via the visible heading.

---

## What future multimedia accessibility work would still be separate

- **Time-synchronised lyrics** (LRC parsing, karaoke-style highlight that follows playback position).
- **True captioning / subtitle tracks** on uploaded audio and video files — would need a new `song_captions` table with `(song_id, lang, format, file_path)` rows, a private storage bucket, and signed-URL delivery.
- **Per-line / per-stanza ARIA structure** so a screen reader user can navigate "next line" / "previous stanza" inside a long lyric.
- **`lyrics_lang` column** so the `<pre>` can carry an explicit `lang` attribute (currently inherits `<html lang>`, which is wrong for an English song on the Hebrew UI; the visual direction now works thanks to `dir="auto"`, but pronunciation hints to SR voices still inherit the page locale).
- **Auto-transcription** of audio uploads (whisper-style pipeline; would feed the same lyrics field or a separate transcript field).
- **Lyrics-only layout** — a more prominent design for `song_type === 'lyrics_only'` songs where the lyric block becomes the primary content area instead of a sidebar to the player.
- **ListeningMode lyric panel** — surfacing lyrics inside the bottom queue player so a hearing-impaired listener can read along with the queue.

None of these are blocked by this patch — `<SongLyrics>` is the reusable building block they would all compose with.

---

## Rollback

Pure additive source change. If anything breaks:

```bash
git revert <commit-sha>
npm run build
```

Then redeploy. No database, no storage, no env, no policy state needs to be reverted because nothing was changed in those places.

---

## Manual op required

**None.** Pull, `npm install`, `npm run build`, redeploy. Done.
