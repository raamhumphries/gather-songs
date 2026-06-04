# INSTALL GUIDE — Gather Songs v0.11.64

> Per-stanza ARIA grouping inside `<SongLyrics>`. **Pure source-tree update — no infrastructure changes.**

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
- ✅ 1 new translation key (`lyrics.stanza_role`; CSV 1069 → 1070; `prebuild` hook handles regeneration automatically).

---

## What this version is

v0.11.62 gave the lyric block a region landmark (`<section aria-labelledby>`). v0.11.63 gave the `<pre>` a language tag for screen-reader pronunciation. But the inside of the block was still one undifferentiated chunk of text:

```html
<section id="song-lyrics" aria-labelledby="song-lyrics-heading">
  <h3 id="song-lyrics-heading">מילות השיר</h3>
  <pre dir="auto" lang="he">
verse 1 line 1
verse 1 line 2

chorus line 1
chorus line 2

verse 2 line 1
verse 2 line 2
  </pre>
</section>
```

A screen-reader user landing here could read the whole lyric linearly in continuous-reading mode — fine — but had no way to JUMP to "the chorus" or "the next stanza" via the rotor / quick-nav list. The visual user with a mouse could see the blank-line gaps and scroll to verse 3; the AT user couldn't navigate by them.

This release adds per-stanza structure inside `<pre>` so AT users can navigate stanza-by-stanza without changing the visual rendering or the existing landmark/language work.

---

## What changed

### One file: `src/c/sng/SongLyrics.tsx`

The lyric body is now split on blank-line separators (the user's natural stanza break — what they typed by hitting Enter twice between verses) and each stanza is wrapped in `<span role="group" aria-roledescription={stanzaRoleLabel}>` where `stanzaRoleLabel` resolves to `"בית"` in Hebrew or `"stanza"` in English via the dictionary.

```tsx
const normalized = body.replace(/\r\n/g, '\n').replace(/\r/g, '\n')
const stanzas = normalized.split(/\n[ \t]*\n+/)
const stanzaRoleLabel = t('lyrics.stanza_role')

return (
  <section id="song-lyrics" aria-labelledby="song-lyrics-heading" className="glass rounded-2xl p-5">
    <h3 id="song-lyrics-heading">…</h3>
    <pre dir="auto" lang={lang || undefined} className={bodyClass}>
      {stanzas.map((stanza, sIdx) => (
        <span
          key={sIdx}
          role="group"
          aria-roledescription={stanzaRoleLabel}
          className={sIdx > 0 ? 'block mt-[1.5em]' : 'block'}
        >
          {stanza}
        </span>
      ))}
    </pre>
  </section>
)
```

### Why this exact shape

- **`<pre>` stays.** It's the HTML spec's canonical element for poetry; we don't downgrade to `<div>` just to add ARIA. `<span role="group">` children are valid inside `<pre>` and the AT treats them as expected.
- **`<span class="block">`** for each stanza, NOT `<p>` (awkward inside `<pre>`; some browsers wrap it weirdly) or `<div>` (adjacent siblings could collapse margins in surprising ways across browsers).
- **`role="group"` + `aria-roledescription`** rather than a real role like `role="paragraph"`. `aria-roledescription` is the "give this group a custom name the SR speaks" primitive — exactly what we want. `role="paragraph"` would map to different AT behaviour (paragraph isn't navigable as a landmark; group is).
- **`mt-[1.5em]`** on non-first stanzas. The previous version relied on `\n\n` in the source text and `whitespace-pre-wrap` to create the visual stanza gap. With stanzas now in separate `<span class="block">` elements, the gap moves to CSS — `1.5em` scales with the variant's font size (the `prominent` variant has bigger text → proportionally bigger gap, so both variants stay visually balanced). Pixel-level it's ~24px on the default variant vs the previous ~26px from `\n\n`, a 2px difference not perceptible side-by-side.
- **CRLF normalization at the top.** Windows-pasted line endings (`\r\n`) and lone-CR (`\r`) are both normalized to `\n` before the stanza-split regex runs. Otherwise a stanza break typed on Windows would not be recognized by the `\n[ \t]*\n+` pattern.
- **Single-stanza lyric still gets one `<span role="group">`.** The structure is always present even when there's only one stanza, so AT exposes a consistent shape across short and long lyrics. The user navigating "next stanza" on a single-stanza song lands at the end and the AT signals "no more stanzas" — same as any other landmark navigation at the document edge.

### What was deliberately NOT changed

- **No per-line elements.** Modern SRs already read `<pre>` content line-by-line in browse mode, so wrapping each line in its own `<span>` adds DOM weight without proportional AT benefit. The deferred time-synchronised-lyrics feature (LRC karaoke) will need per-line `<span data-time>` elements then, with the timestamp data they actually require — that's the right time to add them, not pre-emptively now.
- **No change to the outer `<section>` / heading / `<pre>` attributes.** The region landmark + `aria-labelledby` from v0.11.62 are untouched. The `dir="auto"` + `lang={lang || undefined}` from v0.11.63 are untouched.
- **No visible icon / heading text changes.** The `ScrollText` icon and "מילות השיר" / "Lyrics" heading are byte-identical to v0.11.63.
- **No data-model change.** No DB migration, no column added. The `lyrics` field continues to store the user's raw text with blank lines between stanzas; the component does the parsing.

---

## Verification — sanity checks

### 1. The new translation key is in the bundle

```bash
grep -o "lyrics.stanza_role,[^,]*,[^\\]*" src/i18n/translations.generated.ts
```

Expected: `lyrics.stanza_role,בית,stanza`.

### 2. SongLyrics is still a Server Component (zero client hooks)

```bash
grep -c "'use client'\|useState\|useEffect\|useCallback\|useRef" src/c/sng/SongLyrics.tsx
```

Expected: `0`.

### 3. Build + type-check clean

```bash
npx tsc --noEmit
npx next build
```

Both must finish with zero errors. `next build` must compile 18/18 pages. Expected bundle sizes vs v0.11.63 — all unchanged:

- `/songs/[id]` (detail page): **12.3 kB** (Server Component change, zero new client bytes).
- `/songs/new`: **5.41 kB**.
- `/songs/[id]/edit`: **3.92 kB**.

### 4. Project audit greps stay at zero

```bash
grep -rn "useRef<[^>]*>()" src/ --include="*.tsx" --include="*.ts" | grep -v "useRef<[^>]*>(null)"
grep -rn "useState(() =>" src/ --include="*.tsx" --include="*.ts"
grep -rn "console\.log" src/ --include="*.tsx" --include="*.ts"
```

All three must return zero lines.

### 5. Behavioural smoke test

| Check | Expected outcome |
|---|---|
| **Visual rendering of a multi-stanza lyric** | A song with blank lines between verses renders virtually identically to v0.11.63 — same text colour and size, same blank-line-ish gap between stanzas (now `1.5em` CSS margin instead of `\n\n` in source; the 2px difference is not perceptible side-by-side). |
| **Visual rendering of a single-stanza lyric** | Byte-identical to v0.11.63. One `<span>` wraps the whole body with no top margin; the only DOM change is the wrapping element. |
| **DOM inspection** | Open DevTools → Elements → find `<pre>` inside `#song-lyrics`. The `<pre>` now contains a sequence of `<span role="group" aria-roledescription="stanza" class="block …">` children, one per stanza. |
| **Empty / null lyrics** | The whole `<section>` still renders nothing. |
| **Screen reader stanza navigation** *(optional, manual)* | With NVDA running on a 3-stanza lyric, press `Insert+F7` to open the Element List, switch to "Landmarks and Regions" — the lyric region is listed AND each stanza is listed inside it as a "stanza, group" entry the user can jump to. In VoiceOver, the rotor → Landmarks shows the same structure. |
| **Stanza-boundary announcement in continuous reading** *(optional, manual)* | With NVDA in browse mode, position the cursor at the start of the lyric block and press Down Arrow line-by-line. At each stanza boundary the SR speaks "group, stanza" (or "group, בית" in Hebrew) before reading the next stanza. Users who don't want that announcement can suppress role narration in their AT settings; the structure is data the AT can choose to expose or silence. |

---

## What's deliberately out of scope

- **No time-synchronised lyrics** (LRC parsing, karaoke-style highlight that follows playback). Future work — would compose with this release's per-stanza elements but needs its own data layer (timestamps) and player-side wiring.
- **No true captioning / subtitle tracks** on uploaded audio + video. Future work — needs `song_captions` table, dedicated storage bucket, WebVTT player integration.
- **No auto-detect of stanza breaks beyond blank lines.** If a user writes a lyric with no blank lines, it renders as one stanza. We don't try to infer stanza boundaries from rhyme schemes, length, or punctuation.
- **No surfacing in ListeningMode** (the bottom queue player). The `<SongLyrics>` component is reusable; a future patch can drop it in.
- **No per-line ARIA elements.** Deliberately skipped this round — see "What was deliberately NOT changed" above.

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
