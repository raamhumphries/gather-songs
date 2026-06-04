# INSTALL GUIDE — Gather Songs v0.11.63

> Lyrics language tag (`<pre lang>`) + prominent layout for `lyrics_only` songs.
>
> **⚠️ Manual op required this release** — one new DB migration to paste into the Supabase SQL Editor before redeploying.

---

## TL;DR

```bash
# 1. Pull
git pull

# 2. Run the migration once per existing environment
#    Open Supabase Dashboard → SQL Editor → paste the contents of:
#      db/m017_song_lyrics_lang.sql
#    Then run. The verification SELECTs at the bottom of the file
#    should each return one row.

# 3. Build + deploy
npm install            # no new deps this round
npm run build          # production build (auto-runs build:i18n via prebuild hook)
```

Then redeploy your usual way (Vercel push, Cloudflare Workers GitHub Action, or `npm run deploy` for direct upload).

- ✅ ONE DB migration (`m017`) — required for existing environments.
- 🚫 No new env vars.
- 🚫 No storage bucket / policy / RLS / realtime publication change.
- 🚫 No new npm dependencies.
- ✅ 6 new translation keys (CSV 1063 → 1069 rows; the `build:i18n` prebuild hook handles regeneration automatically).

This is the **first DB change since m016 (v0.11.50)**. Versions 0.11.51 through 0.11.62 had zero migrations, so the SQL-Editor flow may need a refresh — see "Migration step in detail" below.

---

## What this version is

v0.11.62 gave the lyric block proper semantics (`<section aria-labelledby>` for landmark navigation, `<pre>` for poetry, `dir="auto"` for visual direction, stable `#song-lyrics` anchor). The semantic foundation was in place, but two real-world problems were still open:

### Problem 1 — Hebrew SR voice mispronouncing English lyrics

`dir="auto"` (added in v0.11.62) detects from the first strong directional character and applies it to the block's VISUAL direction. So an English lyric on the Hebrew UI now reads LTR. But **the BLOCK STILL INHERITS `<html lang>` for PRONUNCIATION** — so a Hebrew screen-reader voice (NVDA Hebrew, VoiceOver Hebrew, TalkBack Hebrew) on a Hebrew-UI page reads every English word with Hebrew phoneme rules and produces unintelligible audio. The fix is to carry the lyric's own language as data and apply it via `<pre lang={song.lyrics_lang}>`. SRs then switch voice/voice-rules to match.

### Problem 2 — `lyrics_only` songs buried under an empty player

A `lyrics_only` song is one whose lyrics ARE the song — no audio file, typically no YouTube/Spotify/Suno URLs either. In v0.11.62 and earlier the page rendered: Cover → empty `<SongPlayer>` ("no audio available" empty state) → About → Lyrics. The actual content of the song was buried under an apologetic empty state that was honestly wrong — there's no "missing audio"; the song doesn't HAVE audio by design.

This release fixes both. They compose cleanly: the lyrics-only hero layout passes `variant="prominent"`, both paths pass `lang={song.lyrics_lang}`.

---

## What changed

### 1. New DB column `songs.lyrics_lang TEXT`

Via `db/m017_song_lyrics_lang.sql`. Fully idempotent.

- BCP-47 language tag (e.g. `'he'`, `'en'`, `'ar'`, `'ru'`, `'es'`, `'fr'`, `'yi'`, `'la'`, `'mul'`).
- `length BETWEEN 2 AND 16` CHECK — comfortably accommodates the longest realistic BCP-47 tag (`'zh-Hant-CN'`, `'sr-Cyrl-RS'`), short enough to reject garbage.
- NULL = unknown. The component omits the `lang` attribute when this is NULL, and the `<pre>` inherits `<html lang>` exactly as in v0.11.62 — pure additive, zero behaviour change for legacy rows.

### 2. `SongLyrics` gained two optional props

```tsx
<SongLyrics
  lyrics={song.lyrics}
  lang={song.lyrics_lang}        // NEW
  variant="prominent"            // NEW (optional)
/>
```

- **`lang`** — emits `<pre lang={lang || undefined}>`. The `|| undefined` is deliberate, not `?? undefined`: emitting `lang=""` tells some screen readers "no known language" (worse than not emitting the attribute, which correctly inherits `<html lang>`). React omits attributes set to `undefined`, so the coercion produces a clean DOM in the NULL case.
- **`variant`** — `'default'` (the existing v0.11.62 styling, used everywhere except the lyrics-only hero) or `'prominent'` (`text-lg` + `text-white/85` + `leading-loose` — used in the player slot for `lyrics_only` songs with no playable media so the lyric reads as a poem rather than a metadata block).

### 3. Song detail page — conditional layout for `lyrics_only` heroes

The page computes:

```ts
const hasPlayableMedia =
  !!audioUrl || !!song.youtube_url || !!song.spotify_url ||
  !!song.suno_url || !!song.suno_embed_url
const isLyricsOnlyHero =
  song.song_type === 'lyrics_only' && !hasPlayableMedia
```

When `isLyricsOnlyHero` is true:

- `<SongLyrics variant="prominent" lang={song.lyrics_lang} …>` renders **in the player slot** (right under the cover).
- `<SongPlayer>` is suppressed entirely (no misleading "no audio available" copy).
- The secondary `<SongLyrics>` further down is suppressed so the lyric appears exactly once, in the most prominent slot.

When false (any song that has some media, or any non-`lyrics_only` song): byte-identical layout to v0.11.62.

**Why the `!hasPlayableMedia` guard.** A `lyrics_only` song with a YouTube URL is the edge case where someone uploaded a chant or recitation video — they meant the song to BE lyrics, but they also have a video performance to embed. Pulling the lyrics out from under the player would feel wrong there. Only `lyrics_only` songs that have NO media of any kind get the hero treatment.

### 4. Upload + Edit forms — new `<select>` for lyrics language

A new field appears right under the lyrics textarea on both `/songs/new` and `/songs/[id]/edit`:

- Hebrew label "שפת המילים" (English: "Lyrics language").
- Empty default slot "(לא צוין)" / "(Not specified)" — coerced to NULL on save.
- Curated options: Hebrew, English, Arabic, Russian, Spanish, French, Yiddish, Latin, Multilingual.
- Hebrew help text: "בחירת השפה עוזרת לקוראי מסך לבטא את המילים נכון. אם המילים מעורבות, השאר ריק."

Adding a new language is a one-line edit to `LYRICS_LANG_OPTIONS` in `src/lib/constants.ts` — no migration because the column accepts any ≤16-char string.

### 5. Translations — 6 new keys

```
upload.field_lyrics_lang
upload.lyrics_lang_unspecified
upload.lyrics_lang_help
edit.field_lyrics_lang
edit.lyrics_lang_unspecified
edit.lyrics_lang_help
```

`translations.generated.ts` regenerates automatically via the `prebuild` hook (you don't need to run `npm run build:i18n` separately).

---

## Migration step in detail

This is the first DB change since m016 (v0.11.50) — three versions back, almost two months in calendar time. The flow:

1. Open the Supabase Dashboard for your project.
2. Left sidebar → **SQL Editor** → **New query**.
3. Open `db/m017_song_lyrics_lang.sql` in your editor and copy the entire contents.
4. Paste into the SQL Editor.
5. Click **Run** (or `Ctrl+Enter` / `Cmd+Enter`).
6. The editor shows the result of the verification SELECTs at the bottom:
   - First SELECT should return one row: `lyrics_lang | text | YES`.
   - Second SELECT should return one row showing the CHECK constraint definition.

The migration is fully idempotent:

- `ADD COLUMN IF NOT EXISTS` — re-running the column add is safe.
- The CHECK constraint is wrapped in a `DO $$ … END $$` block that first queries `pg_constraint` for the existing-constraint case and skips if it's already there. Postgres has no `ADD CONSTRAINT IF NOT EXISTS` shorthand, so this DO-block guard is the standard pattern.

Running the migration twice does NOT error. If you accidentally already ran it (e.g. from a draft of v0.11.63 you tried earlier), running it a second time is a no-op.

**Fresh installs** — `db/schema.sql` already has the column inline. New environments don't need to run m017.

---

## Verification — sanity checks

### 1. Files exist where expected

```bash
ls -lh db/m017_song_lyrics_lang.sql
grep -n "lyrics_lang" src/t/database.ts src/c/sng/SongLyrics.tsx \
  src/c/sng/UploadSongForm.tsx src/c/sng/EditSongForm.tsx \
  src/app/songs/\[id\]/page.tsx src/app/songs/\[id\]/edit/page.tsx
```

All six paths must return matches.

### 2. Build + type-check clean

```bash
npx tsc --noEmit
npx next build
```

Both must finish with zero errors. `next build` must compile 18/18 pages. Expected bundle deltas vs v0.11.62:

- `/songs/new`: **5.30 → 5.41 kB** (+110 B for the new select).
- `/songs/[id]/edit`: **3.81 → 3.92 kB** (+110 B for the new select).
- `/songs/[id]` (detail): **12.3 kB unchanged** (Server Component + server-side layout decision; no new client bytes).
- All other routes: unchanged.

### 3. Project audit greps stay at zero

```bash
grep -rn "useRef<[^>]*>()" src/ --include="*.tsx" --include="*.ts" | grep -v "useRef<[^>]*>(null)"
grep -rn "useState(() =>" src/ --include="*.tsx" --include="*.ts"
grep -rn "console\.log" src/ --include="*.tsx" --include="*.ts"
```

All three must return zero lines.

### 4. Behavioural smoke test (manual, ~5 minutes)

| Check | Expected outcome |
|---|---|
| **Migration verification** | After running m017, `SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name='songs' AND column_name='lyrics_lang'` returns 1 row. |
| **Upload form has new field** | Open `/songs/new`. Below the lyrics textarea is a new "שפת המילים" select with "(לא צוין)" as the default. |
| **Edit form pre-fills** | Edit an existing song. The new select shows "(לא צוין)" because pre-0.11.63 rows have NULL `lyrics_lang`. Picking a language and saving persists it (verify with a SELECT or by reopening the Edit page). |
| **`<pre lang>` actually rendered** | View a song where you set `lyrics_lang = 'en'`. Open DevTools → Elements → search for `<pre`. Confirm the rendered element is `<pre dir="auto" lang="en" class="…">`. For a NULL-lang song, the `lang` attribute is absent entirely (not `lang=""`). |
| **Lyrics-only hero layout** | Create a song with `song_type=lyrics_only`, paste in some lyrics, attach NO file and NO URLs. Open the song detail page. The lyrics should appear in the LARGE prominent style, **right under the cover**, where the player would normally be. There should be NO "no audio available" empty player visible. |
| **Lyrics-only with a YouTube URL — no promotion** | Same song, but ALSO paste a YouTube URL. Reload the page. The YouTube player should appear in the player slot AS BEFORE, and the lyrics should appear in their normal (non-prominent) slot below. The hero promotion only fires when there's no media at all. |
| **Non-lyrics-only songs — no change** | Open a `complete_song` or `melody_only` song. Layout is byte-identical to v0.11.62. |
| **Screen reader pronunciation** *(optional)* | With NVDA running in Hebrew and a Hebrew-locale cookie, open a song where `lyrics_lang = 'en'` and lyrics are in English. The voice should switch to English pronunciation for the lyric body. Without `lyrics_lang`, the voice mispronounces every English word with Hebrew rules. |

---

## What's deliberately out of scope

- **No per-line / per-stanza ARIA structure.** Modern SRs handle `<pre>` line-by-line in browse mode well enough; splitting into `<p>` per stanza or `<span>` per line is a separate refinement.
- **No time-synchronised lyrics** (LRC parsing, karaoke-style highlight that follows playback). Future work.
- **No true captioning / subtitle tracks** on uploaded audio and video — needs a new `song_captions` table, dedicated storage bucket, WebVTT player integration. Future work.
- **No auto-detect of `lyrics_lang`** from the lyric text. Possible (script detection from Unicode blocks is reliable for he/en/ar/ru/yi at least), but the owner picking the language is more explicit and one less moving part.
- **No surfacing in ListeningMode** (the bottom queue player). The `<SongLyrics>` component is reusable; a future patch can drop it in.
- **No backfill of `lyrics_lang` for existing rows.** They stay NULL — the lyric block on those songs renders exactly like v0.11.62 (omitted `lang` attribute, inherits `<html lang>`). Owners can pick a language when they edit the song.

---

## Rollback

If the source-tree change breaks something, revert the commit and rebuild:

```bash
git revert <commit-sha>
npm run build
```

The `lyrics_lang` column on `songs` is harmless if the front-end stops referencing it — it just sits as NULL on new rows. You don't need to drop the column to roll back the front-end.

If you specifically want to drop the column too:

```sql
ALTER TABLE public.songs DROP CONSTRAINT IF EXISTS songs_lyrics_lang_len_chk;
ALTER TABLE public.songs DROP COLUMN IF EXISTS lyrics_lang;
```

This is destructive — any values entered after v0.11.63 deploy are lost.

---

## Manual op required

**ONE: paste `db/m017_song_lyrics_lang.sql` into the Supabase SQL Editor before redeploying.**

Migration is idempotent (safe to run twice). Fresh installs from `db/schema.sql` get the column inline and don't need this step.
