# Installation and Setup Guide — Gather Songs v0.11.55

> **0.11.55 has ONE manual op, and only for one deploy path** — see below. No DB migration, no env-var changes, no storage policy changes, no RLS changes, no realtime publication changes, no Supabase dashboard touch, no new npm dependencies.

> **What this release fixes:**
>
> 1. **The translations didn't load on production.** v0.11.54 shipped with a runtime `fs.readFileSync` call against `process.cwd() + '/src/i18n/translations.csv'`. Locally and on Vercel-style Node deploys that works; on Cloudflare Workers via OpenNext (which is what this project actually deploys to) `process.cwd()` is `/` and the CSV file isn't there. The defensive `try/catch` in the loader swallowed the ENOENT, returned empty dictionaries, and every `t()` call fell through to the visible-key fallback. Users saw `nav.discover_songs` in the navbar instead of `גלה שירים`. **Fixed in 0.11.55** by baking the CSV into the JS bundle at build time as a TypeScript string literal — no filesystem access at runtime.
> 2. **The LanguageSelector wasn't visible on desktop for logged-in users.** v0.11.54 placed it only inside the desktop nav's guest-only branch. **Fixed in 0.11.55** by lifting it out of the conditional so it always shows on desktop.
> 3. **Every `<select>` dropdown rendered white-on-white options.** v0.11.54's `.input-glass` class set near-white text colour, which `<option>` elements inherited; the OS-rendered popup uses a light system background, so the options were invisible. Affected every form `<select>` (upload song, edit song, edit profile). **Fixed in 0.11.55** with a one-rule CSS addition.

## 🚨 The ONE manual op (Cloudflare Workers Builds dashboard users only)

If — and only if — your deploy pipeline is the **Cloudflare dashboard's Git-integrated "Workers Builds"** UI (i.e. you set up the dashboard to auto-deploy on `git push`, NOT the GitHub Actions workflow), you must change the **Build command** in the dashboard:

| Old | New |
|---|---|
| `npx opennextjs-cloudflare build` | `npm run build:cloudflare` |

**Why:** the i18n CSV is now generated into a TypeScript file by `scripts/build-translations.mjs`. The npm `prebuild` hook runs that script automatically before `npm run build` and `npm run dev`, but the dashboard's build command bypasses npm scripts entirely and goes straight to `opennextjs-cloudflare build`. The new `build:cloudflare` script chains the codegen + OpenNext step in one command: `npm run build:i18n && opennextjs-cloudflare build`.

**Alternative if you don't want to change the dashboard:** the generated file (`src/i18n/translations.generated.ts`) is **committed to git** as a defensive measure. If a developer runs `npm run build:i18n` (or `npm run build` once) before committing CSV edits, the generated file is up-to-date in git and any deploy that bypasses npm scripts still ships fresh translations. So you can also leave the dashboard alone and just remember to run the codegen locally before pushing — but changing the dashboard build command is the bulletproof option.

**GitHub Actions deploys** (`.github/workflows/deploy-cloudflare.yml`) are unaffected. The workflow already calls `npm install` followed by `npm run deploy`, and the v0.11.55 `deploy` script now chains the codegen correctly.

## ✅ What to verify after pulling

```bash
git pull
npm install         # no new deps but bring the lockfile current
npm run build       # prebuild fires; you should see one line:
                    #   [build-translations] Wrote ...translations.generated.ts (...)
                    # then the normal Next.js build output
```

After deploy:
1. Open the site as a guest. The navbar shows real Hebrew labels (`גלה שירים`, `חפש שותפים`, `מפת יוצרים`, `מדריך חוזים`), not raw keys.
2. Both desktop and mobile navbars show the `HE / EN` language selector.
3. Click `EN`. The page re-renders, `<html lang="en" dir="ltr">`, the navbar labels switch to English. (The rest of the UI deliberately stays in Hebrew — see the v0.11.54 entry below for why.)
4. Click `HE`. Back to Hebrew.
5. Open the upload-song page (`/songs/new`) and click any of the dropdowns (song type, genre, readiness, contract). The options are dark slate text on white — clearly readable on every OS.

If any of those fail, the most likely culprit is the dashboard Build command not being updated (see above).

## ❄️ For new contributors — the i18n codegen workflow

You will rarely need to think about this; the hooks make it automatic. But if you want the full picture:

```
   ✏️ Edit src/i18n/translations.csv   ←   source of truth (humans edit this)
            │
            │   npm run dev    or    npm run build
            │   ─────────────────────────────────►   (predev / prebuild fires)
            ▼
   scripts/build-translations.mjs reads the CSV,
   escapes it for a template literal, writes:
            │
            ▼
   src/i18n/translations.generated.ts   ← auto-generated, committed to git
            │
            ▼
   src/i18n/load.ts imports TRANSLATIONS_CSV from there,
   parses via src/i18n/parseCsv.ts,
   builds frozen per-locale dictionaries,
   caches at module scope, ships to the client via I18nProvider.
```

The CSV stays the human edit surface. The `.generated.ts` file is rebuilt automatically. Commit both (so deploys that skip npm scripts still work).

---

# Previous release: v0.11.54

# Installation and Setup Guide — Gather Songs v0.11.54

> **0.11.54 requires NO manual ops.** Pull, redeploy, done. No DB migration, no `npm install` (no new dependencies), no env-var changes, no storage policy changes, no RLS changes, no realtime publication changes, no Supabase dashboard touch.

> **What this release adds:** end-to-end localization infrastructure. The platform stays Hebrew-first for users (the visible UI is essentially unchanged), but the **mechanism** for translating it to any number of additional languages is now in place and exercised by a small demonstration set (4 navigation links + 4 auth CTAs + the skip-to-content link). The infrastructure consists of:
>
> 1. **A single CSV file** at `src/i18n/translations.csv` — header row is `key,he,en`, one row per translation key. To add or change a string, edit this file.
> 2. **A CSV-driven loader** (`src/i18n/load.ts`) that reads the file once per server process, parses it via a zero-dependency RFC 4180-ish parser, and builds per-locale frozen dictionaries.
> 3. **A `gather_locale` cookie** that holds the user's chosen language code (`he` / `en`). Default is Hebrew.
> 4. **A React Context provider** (`src/i18n/I18nProvider.tsx`) that exposes a `useTranslation()` hook → `{ t, locale, setLocale, dir, isChangingLocale }` to every client component.
> 5. **A LanguageSelector** (`src/i18n/LanguageSelector.tsx`) — a segmented-control with one button per supported locale. Placed in the desktop navbar (guest branch) and at the top of the mobile menu.
> 6. **Fallback behaviour:** any key missing from the active locale falls back to the default locale, then to the literal key text (so missing translations are immediately visible to developers and QA).
> 7. **Per-locale direction:** `<html dir>` flips between `rtl` and `ltr` automatically. Hebrew = RTL; English = LTR; future Arabic = RTL; future Russian = LTR.

> **What this release does NOT change:**
> - **Existing Hebrew UI strings.** ~99% of the visible strings remain hardcoded in their components exactly as they were in v0.11.53. Routing them through the new system is a CSV-only change (add a row, replace the literal with `t('the.key')`) and will happen incrementally in follow-up patches.
> - **No new dependencies.** The parser is hand-written and ~80 lines. No `i18next`, no `next-intl`, no `papaparse`.
> - **No DB schema, RLS, storage, env, realtime, or auth changes.** The locale is a browser cookie, not a profile column. (If we ever want server-side per-user persistence so the language carries across devices on login, that becomes a small future migration adding `profiles.preferred_locale TEXT` — explicitly out of scope here.)
> - **No accessibility regression.** All v0.11.52 / v0.11.53 work (focus traps, keyboard map-pin placement, AddToTeamMenu menu semantics, focus rings, sr-only utilities, ARIA labels) remains intact. The LanguageSelector itself is keyboard-reachable, uses real `<button>` elements with `aria-pressed`, and is disabled during the locale-change transition to prevent double-clicks.

## 🌐 0.11.54 — Localization infrastructure walkthrough

> **NO new DB migration. NO env changes. NO deploy-pipeline change. NO new storage buckets. NO new RLS policies. NO realtime publication change. NO new dependencies.**
> Pull the new code, redeploy. That's it.

### The file map

```
src/i18n/
├── translations.csv         ← the SOURCE OF TRUTH for every string
├── parseCsv.ts              CSV parser (zero dependencies, ~80 lines)
├── config.ts                LOCALES array + DEFAULT_LOCALE + cookie name
├── types.ts                 TypeScript shapes
├── load.ts                  SERVER-ONLY — reads + parses + caches the CSV
├── getLocale.ts             SERVER-ONLY — reads the gather_locale cookie
├── setLocale.ts             Server Action — writes the cookie + revalidates layout
├── I18nProvider.tsx         React Context + useTranslation() hook
├── LanguageSelector.tsx     Segmented-control client component
└── README.md                Translator-facing + developer-facing reference
```

### CSV format

```csv
key,he,en
common.app_name,Gather Songs,Gather Songs
common.save,שמור,Save
nav.discover_songs,גלה שירים,Discover Songs
```

- Column 1 is always `key`. Subsequent columns are ISO 639-1 lowercase locale codes (`he`, `en`, future `ar` / `ru` / …).
- Keys are dot-separated namespaces — flat lookup table, not nested objects.
- Values that contain commas, double-quotes, or newlines must be RFC 4180-quoted (`"value, with, commas"`; embedded `"` is escaped as `""`).
- Empty cells = "not translated yet" — runtime falls back to the default locale, then to the literal key.

> ⚠️ **The file is saved as UTF-8 with a BOM** (the bytes `EF BB BF` at the very start). The BOM is what lets Excel auto-detect UTF-8 when opening the file — without it, Excel on Windows opens the file in the local ANSI codepage (Windows-1252 / Windows-1255) and Hebrew shows as mojibake (`×¤×œ×˜×¤×•×¨×ž×ª`). **When editing in Excel, you must Save As → "CSV UTF-8 (Comma delimited)"**, not plain "CSV (Comma delimited)" — the latter would silently re-save in the local codepage and corrupt every Hebrew cell. Google Sheets, VS Code, and LibreOffice Calc are all safe UTF-8 by default. The runtime parser strips the BOM automatically so its presence is invisible to lookup code.

### How a request flows through the system

```
                              ┌── reads cookie ──────► getCurrentLocale()
src/app/layout.tsx ───────────┤
   (Server Component)         ├── reads + parses ────► getAllDictionaries()
                              │       CSV (cached)
                              │
                              └── sets <html lang dir>
                                  + wraps body in <I18nProvider initialLocale={locale} dictionaries={dictionaries}>
                                                                │
                                                                ▼
                                  Client tree, useTranslation() returns
                                  { t, locale, setLocale, dir, isChangingLocale }
                                                                │
                                                                ▼
                                  Components call t('some.key')
                                                                │
                                  Fallback chain:               │
                                    1. active locale dict       │
                                    2. default locale dict      │
                                    3. raw key (visible)        │
```

### Switching language at runtime

`LanguageSelector` calls `setLocale('en')` → wrapped in `startTransition` → invokes the `setLocaleAction` Server Action → writes the `gather_locale` cookie + `revalidatePath('/', 'layout')` → `router.refresh()` requests the new tree. Result: `<html lang dir>` flips, every server-rendered string re-renders, every client `t()` consumer re-reads from the new active dictionary — all in one re-render, no flash, no page reload.

### Adding a new language

Three steps. No code changes outside `src/i18n/`.

1. **Add a column to `src/i18n/translations.csv`** whose header is the new locale code (e.g. `ar`). Fill in as many cells as you have ready; leave the rest empty (they fall back automatically).
2. **Add an entry to `LOCALES` in `src/i18n/config.ts`**:
   ```ts
   { code: 'ar', label: 'العربية', nativeLabel: 'العربية', dir: 'rtl' },
   ```
3. **Redeploy.** The LanguageSelector picks the new language up. `<html dir>` switches with it. Untranslated keys fall back to Hebrew until a translator fills them in.

If the new language should become the first-paint default for new visitors, also flip `DEFAULT_LOCALE` in `config.ts`.

### Verifying the system end-to-end in dev

```bash
npm install      # no new deps, but bring the lockfile current
npm run dev      # localhost:3000
```

1. Page loads in Hebrew (default). `<html lang="he" dir="rtl">` in the page source.
2. Click the `EN` button in the navbar's language selector.
3. URL bar doesn't change. The page re-renders almost instantly. `<html lang="en" dir="ltr">` in the page source. The four navbar links and the login/register CTAs are now in English. The skip-to-content link (Tab from any focusable element) shows "Skip to main content". Everything else stays in Hebrew (intentional — only the demonstration set is localised in this patch).
4. Open DevTools → Application → Cookies → your origin. There's a `gather_locale=en` cookie.
5. Hard refresh. The page stays in English (cookie wins).
6. Click `HE` in the language selector. Back to Hebrew, cookie now `gather_locale=he`.

If step 3 doesn't update `<html lang dir>`, it almost always means `revalidatePath('/', 'layout')` in `setLocale.ts` got changed and dropped its `'layout'` argument — without that, only the page subtree refreshes and `<html>` stays stuck on the previous locale.

> **0.11.53 accessibility note** (still applies): focus traps in modals via `focus-trap-react`, keyboard-only map-pin placement in SetLocationModal, AddToTeamMenu semantics flipped from `role="dialog"` to `role="menu"`. See the v0.11.53 entry in CHANGELOG.md for the complete list.

## 🩹 Hotfix 0.11.51 — Suno song-page CTA is now a real button

> **NO new DB migration. NO env changes. NO deploy-pipeline change. NO new storage buckets. NO new RLS policies. NO realtime publication change.**
> Pull the new code, redeploy. That's it.
>
> ### Symptom
> After 0.11.50 introduced the two-URL Suno model, the maintainer reported that filling in the `suno_url` (song-page URL) field "did nothing" — clicking the SUNO wordmark inside Suno's iframe still landed on Suno's homepage instead of the specific song page he'd pasted. The two-URL model worked correctly for the embed URL (the in-page player showed the right track), but the page URL appeared to have no effect on the UI at all.
>
> ### Root cause
> Two layers:
> 1. **Cosmetic**: the page URL was wired up to an `<a href={sunoPageUrl}>...</a>` element rendered below the iframe, but the element was styled `text-xs text-white/40` — 12px font at 40% opacity. Visually it read as decorative metadata, not as a clickable action. Users didn't see it.
> 2. **Architectural**: the SUNO wordmark *inside* Suno's iframe is part of Suno's own HTML, served from a different origin. Same-Origin Policy means we cannot read, modify, or intercept anything inside that iframe, including its `<a>` tags' `href` attributes or click events. Suno's wordmark always points to Suno's homepage; we have no way to reroute it to the specific song page. This is the same fundamental constraint that applies to YouTube and Spotify embed iframes — we can use the IFrame Player APIs they DO expose for playback control, but any branding links inside their iframes go wherever the provider decided.
>
> The 0.11.50 design assumed users would find and use OUR external link below the iframe. Because that link was visually invisible, they kept clicking the iframe's own logo and ending up on Suno's homepage.
>
> ### Fix
> - Promoted both Suno-page links in `SongPlayer.tsx` (the new iframe-mode link and the legacy CDN-fallback provenance link) from `text-xs text-white/40` text links to real CTA buttons: `px-3 py-1.5 rounded-lg border border-violet-400/35 bg-violet-500/10 text-violet-100 text-sm font-medium`, with an ExternalLink icon and explicit Hebrew wording **"פתח את עמוד השיר ב-Suno"** (instead of the ambiguous "פתח ב-Suno").
> - Updated the `?` tooltip next to "קישור לעמוד השיר ב-Suno" on both upload and edit forms to explicitly tell the song owner two things: (a) the URL drives the new button below the player, and (b) the SUNO logo inside the iframe is Suno's own link and always goes to Suno's homepage — not a bug on our side.
>
> ### Files changed
> - `src/c/sng/SongPlayer.tsx`
> - `src/c/sng/UploadSongForm.tsx`
> - `src/c/sng/EditSongForm.tsx`
>
> ### Verification
> 1. On a 0.11.50 song with both URLs set, the song page now shows a prominent violet bordered button below the iframe player reading "פתח את עמוד השיר ב-Suno".
> 2. Clicking that button opens a new tab to the exact song-page URL the owner pasted (NOT Suno's homepage).
> 3. The SUNO wordmark inside the iframe still goes to Suno's homepage — Suno's behaviour, now expected and documented in the field tooltip.
> 4. On the upload/edit form, hover the `?` next to "קישור לעמוד השיר ב-Suno" — the expanded tooltip mentions both the new button placement and the iframe-logo behaviour.
> 5. For pre-0.11.50 single-URL Suno songs (only `suno_url`, no `suno_embed_url`), the legacy CDN-audio player also shows the new "פתח את עמוד השיר ב-Suno" button below its controls.

## 🩹 Hotfix 0.11.50 — Suno two-URL split + Listening Mode iframe-mount stability

> **ONE new DB migration: `db/m016_song_suno_embed_url.sql`** (idempotent `ADD COLUMN IF NOT EXISTS`). No env changes. No deploy-pipeline change. No new storage buckets. No new RLS policies. No realtime publication change.
> Run the migration once per existing environment, pull the new code, redeploy. That's it.
>
> ### Symptom #1 — Suno upload was a one-or-the-other choice
> Pre-0.11.50 the upload + edit forms had a single `suno_url` field. If the user pasted the song-page URL (`https://suno.com/song/{id}`), the "פתח ב-Suno" link on the song page worked but the inline player rendered blank or silently 403'd from the CDN fallback. If they pasted the Embed URL (`https://suno.com/embed/{id}?...` from Suno's "Share → Embed" dialog), the player loaded but the external link pointed at the embed page instead of the song page. There was no single value that satisfied both consumers.
>
> ### Symptom #2 — YouTube playback in Listening Mode was unreliable
> In `/songs` Listening Mode, YouTube songs sometimes played audio fine but toggling "הצג וידאו" produced a black frame; other times the song didn't start at all and toggling video also showed a black frame. The symptom depended on whether Listening Mode was opened on a YouTube song first or arrived at one by skipping through the queue.
>
> ### Root cause
> **Suno:** A Suno song has TWO distinct URLs serving different consumers. The page URL is what humans share; the Embed URL (carrying a signed token in its query string) is the only API Suno commits to for third-party playback. The 0.11.47 CDN-audio approach worked around this by extracting a UUID from whichever URL the user pasted and constructing `https://cdn1.suno.ai/{id}.mp3` — but that URL is undocumented, region-/account-sensitive, and has started 403'ing for some users in 2026.
>
> **YouTube/Spotify:** Two compounding bugs in `ListeningMode.tsx` and `useMediaController.ts`:
> 1. The iframe mount divs were wrapped in `{activeDriver === '...' && (...)}` JSX conditionals, so React unmounted them whenever the active driver changed. The controller singleton in `useMediaController` was left holding stale handles to dead iframes — the next time that driver became active the controller called `loadVideoById()` / `loadUri()` on a dead handle, silently doing nothing.
> 2. `new YT.Player(...)` was constructed with `width: 640, height: 360` while the visible video wrapper is 240×135 with no `overflow: hidden`. YouTube's IFrame API does NOT resize the iframe to fit its parent after construction — the visible area showed the top-left 240×135 slice of a 640×360 iframe (black before video framed up).
>
> ### Fix
> **Suno:** New column `suno_embed_url`. The upload + edit forms have a labelled "Suno" section with two clearly distinct inputs, each with a `?` HelpTooltip explaining its purpose. The embed field accepts pasted `<iframe ...>` HTML and normalises it. `SongPlayer.tsx` renders Suno's iframe player using the Embed URL when available; legacy single-URL songs fall back to the 0.11.47 CDN-audio path. The "פתח ב-Suno" link uses the page URL with derivation fallback.
>
> **YouTube/Spotify:** Both mount wrappers in `ListeningMode.tsx` are now always rendered while Listening Mode is open. Visibility is CSS-only via `position: fixed; left: -9999px` when inactive (NOT `display: none`, which mutes audio in some browsers' iframe subtrees). `new YT.Player(...)` now uses `width: 240, height: 135` to match the visible wrapper exactly.
>
> ### Manual op
> Open Supabase Dashboard → SQL Editor → New Query → paste the entire contents of `db/m016_song_suno_embed_url.sql` → Run. The migration is idempotent — safe to re-run, no-op if already applied.
>
> No backfill of existing rows is needed. Songs uploaded before 0.11.50 keep playing through their existing `suno_url` and the legacy CDN fallback. Owners who want the more reliable iframe playback can edit each song and paste the Embed URL into the new field.
>
> ### Verification
> After deploying and applying `m016`:
> 1. `SELECT column_name FROM information_schema.columns WHERE table_name='songs' AND column_name LIKE 'suno%';` → returns both `suno_url` and `suno_embed_url`.
> 2. Upload a new song with a Suno link — the form has two Suno fields, each with a `?` icon.
> 3. The new song's player on `/songs/{id}` shows Suno's iframe AND the "פתח ב-Suno" link goes to the song-page URL.
> 4. Open `/songs` → Listening Mode → start a YouTube song → toggle "הצג וידאו". Actual video appears (not a black slice).
> 5. Skip from a YouTube song → Suno song → file song → another YouTube song. The second YouTube song plays normally.

## 🚨 Hotfix 0.11.47 — Suno playback (uploaded-only-URL songs were silent)

> **NO new DB migration. NO env changes. NO deploy-pipeline change. NO new storage buckets. NO new RLS policies.**
> **Pull the new code, redeploy, done.**
>
> ### Symptom
> Following 0.11.45 we added a Suno URL field to upload-creation. A song uploaded with ONLY a Suno URL (no MP3 attached) rendered with a completely **empty player slot** above the "על השיר" card on the song detail page — the user could not listen to the song at all. Songs uploaded as MP3 files worked fine; songs uploaded as YouTube URLs worked fine; songs uploaded as Suno URLs silently failed.
>
> ### Root cause
> 0.11.45's implementation called `getSunoEmbedUrl()` to build `https://suno.com/embed/{id}` and rendered that URL inside an `<iframe>`. Suno's embed page **does** exist, but it is not engineered for third-party iframe embedding — Suno relies on third-party cookies, and the page is served with response headers (`X-Frame-Options` and/or `Content-Security-Policy: frame-ancestors`) that prevent cross-origin framing in modern browsers (notably Chrome and Safari with strict third-party cookie policies, which is now the default). The browser silently refuses to display the frame's content. Hence: blank slot.
>
> This was confirmed by independent third-party reporting on the Suno embed iframe being fragile in practice (e.g. the [March 2026 VoteMyAI write-up](https://www.votemyai.com/blog/how-to-embed-suno-music-on-wordpress.html) explicitly notes the iframe approach "works until it doesn't" and breaks first on Safari and increasingly on Chrome).
>
> ### Fix
> Switched from iframe embedding to **direct CDN audio playback** through the existing native `<audio>` element. Suno's CDN exposes every public song's underlying MP3 at a fully predictable, public URL:
>
> ```
> https://cdn1.suno.ai/{song_id}.mp3
> ```
>
> This URL is documented by Suno itself — every Suno song page includes a `<meta property="og:audio" content="https://cdn1.suno.ai/{id}.mp3">` tag pointing at it, and it's used by `yt-dlp`, the `suno-api` community project, and Suno's bulk-download tooling. It needs no authentication for Suno-public songs (which is the only kind a creator would paste here in the first place).
>
> Result:
>
> - **Suno-only songs now play.** They flow through the same glassmorphic player chrome as uploaded MP3s — progress bar, ±10s skip, mute, volume slider, the whole thing.
> - **No more iframe.** No third-party cookies, no CSP/X-Frame issues, no Suno-side policy fragility.
> - **Visual coherence.** The player UI is now identical across all audio sources (uploaded MP3 vs. Suno CDN).
> - **A small "מקור: Suno" provenance link** is rendered below the controls, opening the Suno page in a new tab. When the song-owner uploaded both an MP3 AND a Suno URL the link text becomes "גם זמין ב-Suno" instead.
> - **Future bonus:** the native `ended` event now fires for Suno tracks, which means a future Listening Mode v2 (see 0.11.46) could include Suno-only songs in the radio rotation — left out of v1 specifically because iframes don't expose a reliable `ended` event.
>
> ### Files changed
> - **`src/lib/utils.ts`** — added `getSunoSongId(url)` (extracts the UUID from any Suno URL shape) and `getSunoAudioUrl(url)` (returns `https://cdn1.suno.ai/{id}.mp3`). The regex was extended to also accept `https://suno.com/embed/{id}` in case a user pastes that shape. The old `getSunoEmbedUrl()` is kept and marked `@deprecated` — it now delegates to `getSunoSongId()` so it stays a pure function — but it's no longer called from anywhere inside this project.
> - **`src/c/sng/SongPlayer.tsx`** — removed the Suno `<iframe>` block. The native `<audio>` element now uses an `effectiveAudioUrl = audioUrl ?? sunoAudioUrl` resolution. A `useEffect` reset clears `currentTime`/`duration`/`playing` whenever the effective source changes (so the previous track's state can't bleed through if the source URL changes at runtime). The empty-state condition was rewritten in terms of `effectiveAudioUrl` for consistency.
>
> ### Files explicitly NOT changed
> - **`db/schema.sql`**, **`db/m015_song_suno_url.sql`**: no schema change, the `suno_url TEXT` column is untouched.
> - **`src/c/sng/UploadSongForm.tsx`**, **`src/c/sng/EditSongForm.tsx`**: the upload/edit form fields still ask for the same Suno URL in the same way. Nothing about the user-facing input changed.
> - **`src/t/database.ts`**: `Song.suno_url: string | null` is unchanged.
> - **`src/c/sng/ListeningMode.tsx`**: the v1 audio-file restriction is intentionally kept. Inclusion of Suno songs in the radio queue is a separate v2 enhancement and is out of scope for this hotfix.
> - **RLS / storage policies / buckets / env vars** — none of these are touched.
>
> ### Manual ops for the operator: NONE
>
> 1. Pull the new code.
> 2. Redeploy (Cloudflare Workers via OpenNext, same pipeline as 0.11.46).
> 3. Land on `/songs/{id}` for a song that has ONLY `suno_url` populated (no MP3, no YouTube). Confirm the glassmorphic native player renders above "על השיר", press play, confirm audio streams from `cdn1.suno.ai`. The "מקור: Suno" link should appear below the controls and open the original Suno page in a new tab.
> 4. For a song that has BOTH an MP3 AND a Suno URL: confirm the MP3 (signed URL from `song-files` bucket) wins; the link text below the player should now read "גם זמין ב-Suno".
> 5. For a song with only a YouTube URL: the YouTube iframe still suppresses the native player (unchanged behaviour).
>
> ### Verification greps
>
> Run the project's standard cross-cutting greps to confirm hygiene held:
>
> ```bash
> grep -rn "useRef<[^>]*>()" src/ --include="*.tsx" --include="*.ts"
> grep -rn "useState(() =>" src/ --include="*.tsx" --include="*.ts"
> grep -rn "console\.log" src/ --include="*.tsx" --include="*.ts"
> ```
>
> All three should return zero results.

---

## ✨ Update 0.11.46 — Listening Mode on the song-discovery page

> **NO new DB migration. NO env changes. NO deploy-pipeline change. NO new storage buckets. NO new RLS policies.**
> **Pull the new code, redeploy, done.**
>
> A new **Listening Mode** is available on `/songs` (the song-discovery page). A toggle button labeled `מצב האזנה` appears in the toolbar above the grid; activating it pops a fixed-bottom glassmorphic radio-style player up from the bottom of the page. The player builds a randomised audio queue (Fisher–Yates shuffled, auto-advances on track end) from one of four sources, optionally narrowed by two micro-filters (genre + readiness):
>
> 1. **`תוצאות הסינון הנוכחי`** — songs currently shown on the page,
>    respecting whatever filters the user picked from the sidebar.
>    **Open to guests.**
> 2. **`השירים השמורים שלי`** — songs the signed-in user has saved
>    (the same set surfaced at `/favs`). **Registered users only.**
> 3. **`מיוצרים שאהבתי`** — public songs by creators the user has
>    saved at least one song from. **Registered users only.**
> 4. **`מומלץ עבורי`** — public songs matching the *genres* OR
>    *creators* of the user's saves, with already-saved songs filtered
>    out. **Registered users only.**
>
> Guests who click on a personal source see a `<GuestPrompt>` banner
> inside the panel — the same "registration is free and removes the
> block" UX used by save / rate / team. The personal-source chip itself
> is a link to `/?auth=login&reason=listen_personal` which opens the
> auth modal with a matching Hebrew info banner.
>
> ### What's different on the server / DB side
>
> Nothing changes in the database. No migration, no schema edit, no
> new RLS policy, no new bucket, no realtime publication change, no
> env var, no Supabase Dashboard toggle. The only server-side touch is
> that `src/app/songs/page.tsx` now widens the nested `song_files`
> SELECT to include `file_path` (was previously just `id, file_type,
> is_primary`). The previous projection was just narrower than what
> the existing songs SELECT policy already returns — RLS is unchanged.
>
> Signed URLs for the audio files use the existing
> `m002_public_song_files_select.sql` storage policy (in force since
> 0.11.27): owners can read their own files; anyone — including
> anonymous visitors — can read files attached to **public songs**.
> That's exactly what the guest path for the `current` source needs.
>
> ### Audio source restriction (v1)
>
> Listening Mode plays **only songs with a primary `audio/*` file**.
> Songs whose only source is a YouTube / Spotify / Suno URL aren't
> queued — those iframes don't expose a reliable `ended` event for
> auto-advance, which is the cornerstone of the listening-mode UX.
> Those songs remain playable from their own song page (the iframe-
> based `<SongPlayer />` in `src/c/sng/SongPlayer.tsx` still renders
> all three). An inline `<Info>` line at the bottom of the expanded
> Listening Mode panel says so explicitly so users aren't surprised.
>
> ### How to run the upgrade
>
> 1. Pull the new code (or paste the v0.11.46 archive into your repo).
> 2. Push to Cloudflare Workers (Workers Builds picks it up
>    automatically) or run `npm run build:cloudflare` + `npx
>    opennextjs-cloudflare deploy` locally.
> 3. **You're done.** No SQL to run, no Supabase Dashboard click, no
>    env edit.
>
> Every previously-required manual op (m001 → m015) still stands.
> Nothing is added in 0.11.46.
>
> ### How to verify the feature works after deploy
>
> 1. **Guest path** — open `/songs` in an incognito window (no
>    auth cookie). Click `מצב האזנה`. The bottom player should
>    appear; the source chip row should show `הסינון הנוכחי` selected
>    and `שמורים` / `יוצרים שאהבתי` / `מומלץ` rendered as
>    *links with a `(התחברות)` suffix*. Click play on the big cyan
>    play button; a public song with an audio file should start playing.
>    When that track ends, the player should advance to the next
>    queue position automatically.
> 2. **Registered path** — sign in. Save 2-3 songs from different
>    creators (heart icon on a song card). Open `/songs`, activate
>    Listening Mode, switch the source to `השירים השמורים שלי` — the
>    player should rebuild the queue with exactly those songs.
> 3. **Creators source** — switch to `מיוצרים שאהבתי`. The queue
>    should contain public songs by every creator whose song you've
>    saved (potentially including songs you haven't saved yourself).
> 4. **Recommended source** — switch to `מומלץ עבורי`. The queue
>    should contain songs in the same genres / by the same creators
>    as your saves, with your own already-saved songs filtered out.
>    Empty if you haven't saved anything yet — that's expected; the
>    empty-state message explains it.
> 5. **Filters layered on top** — open the `סינון נוסף` panel, pick
>    a genre or readiness. The queue narrows to matching songs and
>    re-shuffles, but if the currently-playing song is still in the
>    new pool it stays as track 1 so playback isn't interrupted.
> 6. **Close** — click the X. Audio stops; the bottom spacer goes
>    away; the page returns to its normal layout.
>
> ### Troubleshooting
>
> - **"מצב האזנה פעיל but no song shows"** → the current source has
>   no songs with an `audio/*` primary file. Either change source, or
>   pick a song on the page that has an audio file attached.
> - **"Player shows מכין את השיר… forever"** → the storage policy is
>   broken. Re-run `db/m002_public_song_files_select.sql` against your
>   Supabase project. The migration is idempotent.
> - **"Personal-source chips don't switch (just open the auth modal)"**
>   → you're a guest. The chips deliberately link to the auth modal
>   when not signed in. Register, then they become toggles.
>
> ### What did NOT change
>
> Out of an abundance of clarity, here's a list of things the Listening
> Mode release **deliberately did NOT touch**:
>
> - `db/schema.sql` — no schema change.
> - `db/pol.sql` — no RLS policy change.
> - Any `db/m*.sql` migration file — no new migration, no edit to old
>   ones.
> - Storage buckets — same four buckets as 0.11.45.
> - Environment variables — same `NEXT_PUBLIC_SUPABASE_URL` +
>   `NEXT_PUBLIC_SUPABASE_ANON_KEY` (no `SUPABASE_SERVICE_ROLE_KEY`
>   needed; Listening Mode is read-only client code).
> - Supabase Realtime publication — unchanged.
> - `notification_type_enum` — unchanged. Listening to a song does
>   NOT generate a notification for the owner (would be too noisy).
> - `songs.play_count` — NOT incremented from listening mode in v1
>   (would require a server action or a permissive RLS UPDATE, deferred
>   to a future release).
> - `SongPlayer.tsx`, `SongCard.tsx`, `SongGrid.tsx`, `SongFilters.tsx`
>   — untouched. Listening Mode is purely additive.
> - `Navbar` / mobile menu — no new nav entry. The feature is
>   discoverable only from `/songs`, by design (it's the obvious place
>   for a "play random results" affordance).

---

## ✨ Update 0.11.45 — Direct import from Suno

> **One new DB migration (`m015`). No env changes. No deploy-pipeline change. No new storage buckets. No new RLS policies.**
>
> The upload-creations flow now exposes a third external-link option
> next to YouTube and Spotify — **Suno** (suno.com). Creators paste
> their Suno share URL on `/songs/new` (step 2) or `/songs/{id}/edit`,
> save, and the song page renders Suno's own player inside an iframe.
> Behaves identically to the existing Spotify option (additive — does
> NOT suppress the native MP3 player if the creator also attached a
> file; the assumption is they attached both intentionally).
>
> ### What the migration does
>
> `db/m015_song_suno_url.sql` runs an idempotent
> `ADD COLUMN IF NOT EXISTS suno_url TEXT` on `public.songs`. The
> column is nullable, has no constraints beyond the type, and is
> editable by the song owner via the existing `songs_update_own`
> RLS policy. The `m009` immutable-field trigger is unaffected
> because it only locks `created_at` + `owner_id`. No new bucket
> needed — Suno content is URL-only.
>
> ### How to run it
>
> 1. Supabase Dashboard → **SQL Editor → New query**.
> 2. Paste the entire contents of `db/m015_song_suno_url.sql`.
> 3. Click **Run**.
>
> Expect one row in the verification block at the bottom:
>
> | column_name | data_type | is_nullable |
> |---|---|---|
> | suno_url | text | YES |
>
> If you re-run the migration it's a no-op (the `IF NOT EXISTS`
> clause makes it safe; this is the project standard).
>
> ### How to verify the feature works after deploy
>
> 1. Sign in as a registered user. Go to **/songs/new**.
> 2. Fill the required title field. In step 2, leave the audio file
>    + YouTube + Spotify empty. Paste any valid Suno URL into the
>    new **Suno** field — `https://suno.com/song/<any-uuid>` works,
>    as does the legacy `https://app.suno.ai/song/<any-uuid>`.
> 3. Publish. The song page should render Suno's own player UI in
>    an iframe (height ~160px). The "אין קובץ אודיו זמין להאזנה"
>    fallback must NOT appear.
> 4. Open the same URL in an incognito window (as a guest). The
>    Suno embed should still render — viewing public songs is open
>    to all tiers.
> 5. As the owner, visit `/songs/{id}/edit`, change the Suno URL
>    to a different valid one, save. The embed on the song page
>    should reflect the new URL after refresh.
> 6. Clear the Suno field, save. The embed should disappear; if
>    there's no other external source or MP3 either, the no-audio
>    fallback should reappear.
>
> ### Files touched in this release (for code review)
>
> | File | Change |
> |---|---|
> | `db/m015_song_suno_url.sql` | NEW. Idempotent column add. |
> | `db/schema.sql` | `suno_url TEXT` added next to `spotify_url` in `CREATE TABLE songs` (fresh-install path). |
> | `src/t/database.ts` | `suno_url: string \| null` added to the `Song` interface. |
> | `src/lib/utils.ts` | New `getSunoEmbedUrl()` helper. |
> | `src/c/sng/SongPlayer.tsx` | New `sunoUrl` prop + third iframe + extended fallback condition. |
> | `src/app/songs/[id]/page.tsx` | Passes `sunoUrl={song.suno_url}` to `<SongPlayer />`. |
> | `src/c/sng/UploadSongForm.tsx` | New `suno_url: ''` in form state + new input in step 2. |
> | `src/c/sng/EditSongForm.tsx` | New `suno_url?: string` on props + new input + payload field. |
> | `src/app/songs/[id]/edit/page.tsx` | `suno_url: song.suno_url ?? undefined` in `normalizedSong`. |
>
> ### Files explicitly NOT touched
>
> - `db/pol.sql` — existing storage and table policies fully cover
>   the new column.
> - `db/m009_lock_song_immutable_fields.sql` — the immutable lock
>   only covers `created_at` + `owner_id`; Suno URL is editable.
> - `.env.example` / `.env.local.example` — no new environment
>   variables. The placeholders remain `NEXT_PUBLIC_SUPABASE_URL=`,
>   `NEXT_PUBLIC_SUPABASE_ANON_KEY=`, `SUPABASE_SERVICE_ROLE_KEY=`.
> - Storage buckets — none added or modified.
> - Realtime publication — no new tables, no REPLICA IDENTITY
>   change.
>
> ### If you already deployed 0.11.44 and want to upgrade
>
> 1. Run `db/m015_song_suno_url.sql` once in your Supabase project.
> 2. Push the 0.11.45 source archive to Cloudflare Workers (or
>    `npm run build:cloudflare && npm run deploy` locally).
> 3. Hard-refresh the browser to clear cached client JS.
>
> ### Nothing else changed
>
> The 0.11.44 hotfix section below this one (verification-block SQL
> bug in m013 + m014) remains for historical reference; the typo it
> fixed is unrelated to 0.11.45 and was already corrected in the
> 0.11.44 archive.

---

## 🚨 Hotfix 0.11.44 — Verification-block SQL bug in m013 + m014

> **Documentation-only fix.** No code, no schema, no env, no storage, no
> deploy-pipeline changes. The actual migration logic is unchanged from
> 0.11.43.
>
> **The bug.** `db/m013_creator_reviews.sql` (shipped in 0.11.42) and
> `db/m014_song_production_checklist.sql` (shipped in 0.11.43) both had
> the same typo in their post-COMMIT verification queries:
>
> ```sql
> SELECT polname, cmd     -- ← wrong
> FROM pg_policies
> WHERE ...
> ```
>
> `polname` is the column name on the **lower-level catalog table**
> `pg_policy`. The public-facing **view** `pg_policies` (which is what
> user-space queries should hit) exposes it as `policyname`. Postgres
> errors with `ERROR: 42703: column "polname" does not exist` and even
> hints the fix.
>
> **Why your DB is still fine.** The Supabase Web SQL Editor runs each
> statement in autocommit mode unless wrapped in a user-defined BEGIN.
> The migration's `BEGIN ... COMMIT` block runs as one transaction and
> COMMITs the schema changes; the verification SELECTs that follow are
> separate autocommit queries. So if you pasted m014 and saw the
> `polname` error AT THE BOTTOM, the table, enum, indexes, trigger,
> RLS and four policies are all already in your database.
>
> **One-line confirmation.** Paste this into the SQL Editor and Run:
>
> ```sql
> SELECT policyname, cmd
> FROM   pg_policies
> WHERE  schemaname = 'public'
>   AND  tablename  = 'song_production_checklist'
> ORDER  BY cmd, policyname;
> ```
>
> Expect 4 rows:
>
> | policyname                                | cmd     |
> |-------------------------------------------|---------|
> | song_production_checklist_delete_own      | DELETE  |
> | song_production_checklist_insert_own      | INSERT  |
> | song_production_checklist_select          | SELECT  |
> | song_production_checklist_update_own      | UPDATE  |
>
> If you see those 4 rows, **you are done** — no schema action needed.
> Deploy the 0.11.44 source archive so future fresh installs and any
> future re-runs of m013/m014 don't trip the same error.
>
> **If you haven't run m014 yet**: paste the FIXED `db/m014_song_production_checklist.sql`
> from the 0.11.44 archive — the verification block at the bottom will
> now succeed end-to-end.

---

## ✨ Update 0.11.43 — Song Production Checklist + Expanded Creator Roles

> **One new DB migration (`m014`). No env changes. No deploy-pipeline change. No new storage buckets.**
>
> Two coupled product items:
>
> 1. **Song Production Checklist.** Every song page now has a new
>    owner-managed checklist between Lyrics and Suggestions. The
>    owner can add named tasks (e.g. "מאסטרינג סופי", "עיצוב קאבר",
>    "קליפ וידאו", "קמפיין שיווק ברשתות"), with optional fields:
>    - **תפקיד נדרש** (free-text with autocomplete from a curated
>      Hebrew suggestions list — see CHECKLIST_ROLE_SUGGESTIONS).
>    - **שם האחראי/ת** (free-text name) AND/OR a link to a platform
>      profile (the linked profile renders as a clickable
>      avatar+name chip; the free-text name is the fallback if no
>      profile is linked, and it survives ON DELETE SET NULL of
>      the linked profile).
>    - **תאריך יעד** (DATE).
>    - **תיאור משימה** + **הערות פנימיות** (each ≤500 chars).
>    - **סטטוס**: ממתין → בעבודה → הושלם (click-to-cycle on the
>      pill).
>    Up/down chevrons reorder rows (no drag-and-drop — WCAG 2.2 SC
>    2.5.7 satisfied by absence). Only the song owner sees the
>    editing controls — non-owners (registered users and guests
>    alike) see the same checklist read-only; the section is hidden
>    entirely when no items exist yet for non-owners. RLS gates
>    every write at the DB level via JOIN to `songs.owner_id`, so
>    the UI's hide-buttons logic is a UX nicety, not a security
>    boundary.
>
> 2. **Expanded creator roles.** Both `EXPERTISE_TAGS` and
>    `LOOKING_FOR_TAGS` (the tag lists creators pick from on their
>    profile) gained 14+ new options covering finishing &
>    promotion: video editor, music-video director, animator,
>    graphic designer, cover designer, marketing manager, PR,
>    social-media manager, sales & licensing, digital distributor,
>    booking agent, copyright advisor, DJ, remixer, and more. The
>    lists are now ordered chronologically along the song lifecycle
>    and the change is purely additive — every previously-stored
>    profile tag continues to match.
>
> **Required action: run the single migration `db/m014_song_production_checklist.sql`** in your Supabase
> SQL Editor for every existing environment (production + any
> staging). Idempotent — safe to re-run. See Block B-14 below.

### Block B-14 — Run m014_song_production_checklist.sql

Open **Supabase Dashboard → your project → SQL Editor → New query**,
paste the contents of `db/m014_song_production_checklist.sql`, and
press **Run**.

What the migration does (in order):
1. Creates `checklist_status_enum` ('pending', 'in_progress', 'done')
   if it doesn't already exist (Postgres has no
   `CREATE TYPE IF NOT EXISTS`, so the file uses a `DO $$` guard).
2. Creates the `song_production_checklist` table with all CHECK
   constraints (title 1–200 chars, description ≤500, role ≤80,
   assignee_name ≤100, notes ≤500).
3. Adds three indexes: `(song_id, position)` (primary access pattern,
   ordered fetch on the song page), partial `(assignee_profile_id)
   WHERE NOT NULL` (future "tasks assigned to me" dashboard), partial
   `(song_id, status) WHERE status<>'done'` (future open-task
   dashboard).
4. Attaches `trg_song_production_checklist_updated_at` (reuses the
   shared `update_updated_at_column()` function from the base
   schema).
5. Enables RLS on the new table and creates four policies:
   - **SELECT** — gated through the parent song's visibility.
     Public songs' checklists are publicly visible; private songs'
     checklists are owner-only.
   - **INSERT / UPDATE / DELETE** — strictly the song owner. EXISTS
     sub-select on `songs WHERE songs.id = song_id AND songs.owner_id =
     auth.uid()`. Same JOIN-through pattern as `song_tags_*_own`.

After the migration runs, scroll to the bottom of the file — there
are six verification queries. Run them one by one and check:

- (a) The enum has exactly three values: `pending`, `in_progress`, `done`.
- (b) `information_schema.columns` returns the 13 columns of the new
  table.
- (c) `pg_class.relrowsecurity = true` for the new table.
- (d) `pg_policies` returns exactly 4 rows — one per command
  (`SELECT`, `INSERT`, `UPDATE`, `DELETE`).
- (e) `pg_indexes` returns 4 rows — pkey + the three named indexes.
- (f) `pg_trigger` returns one row: `trg_song_production_checklist_updated_at`.

If any query returns a different count, re-run the migration; it's
idempotent.

**Fresh installs** (running `db/schema.sql` for the first time on a
new Supabase project) don't need m014 — the schema already contains
the enum, table, indexes, trigger, RLS enable, and the four policies.

---

## ✨ Update 0.11.42 — Map black-tiles hotfix + Comment/Rating notifications + Creator Reviews

> **Three new DB migrations (`m011`, `m012`, `m013`). No env changes. No deploy-pipeline change.**
> Three coordinated items:
>
> 1. **Map black-tiles hotfix.** Opening "סינון יוצרים" → "סינון לפי
>    מרחק" on `/map` and dragging the radius slider used to leave the
>    tile pane apparently black until the slider stopped. The user's
>    initial suspicion (Leaflet/CartoDB tile format) was close but not
>    the root cause — the actual culprits were:
>    - An unbudgeted `map.fitBounds(bounds, { padding:[50,50], maxZoom:12 })`
>      call on every change of `filteredCreators` (including every
>      keystroke of the radius slider). Each fitBounds animates and
>      invalidates Leaflet's in-flight tile fetch queue, so the new
>      viewport's tiles started downloading, the next slider event
>      cancelled them mid-flight, etc. The CSS slate filter on
>      `.leaflet-tile-pane` amplified the "void" perception.
>    - Leaflet's default `subdomains: 'abc'` while CartoDB serves the
>      dark_all basemap from `a/b/c/d`. Under the fitBounds storm above,
>      requests converged on the three implicit hosts and the browser's
>      per-host concurrency cap (6 in-flight in HTTP/1.1) compounded
>      the stall.
>    Fix: explicit `subdomains: 'abcd'`, a 1×1 transparent `errorTileUrl`
>    (so any single 404 doesn't paint a broken-image icon), and a
>    `hasInitiallyFitRef` + `requestRefitRef` budget so `fitBounds` runs
>    only on (a) first render after `mapReady`, (b) explicit "clear all
>    filters" actions, (c) upstream `creators` prop changes. Filter-driven
>    changes leave the viewport alone — the dashed circle + crosshair
>    overlay are the visual feedback. Also: `window.resize` listener
>    calling `map.invalidateSize({ animate:false })` with paired cleanup;
>    `invalidateSize` after every markers rebuild + every distance overlay
>    rebuild; a `tileerror` handler that retries via `redraw()`.
>
> 2. **Notifications for song comments + ratings.** The
>    `notification_type_enum` already included `'new_suggestion'` and
>    `'new_rating'`, and `DashboardClient.tsx` already rendered those
>    types with icons (MessageSquare, Star) and accents — but nothing
>    was writing rows of those types. Two new triggers fill the gap:
>    - `m011` — AFTER INSERT on `song_suggestions`, writes a
>      `'new_suggestion'` notification with title
>      `'תגובה חדשה על השיר "{song.title}"'` and body
>      `'{author_name} · {type_label} · {preview}'` (type_label is
>      `תגובת טקסט / תגובת אודיו / תגובת וידאו / קישור / קובץ מצורף`),
>      `reference_id = song_id`, `reference_type = 'song'`. Click target
>      is `/songs/{song_id}`.
>    - `m012` — AFTER INSERT on `song_ratings`, same shape, body is
>      `'{rater_name} דירג/ה את השיר ב-N מתוך 5 כוכבים'`. INSERT-only
>      by design: the rating control upserts, so re-rating goes through
>      UPDATE and intentionally doesn't re-notify (avoid noise from
>      star-twiddling).
>    Both triggers are SECURITY DEFINER with explicit `search_path`,
>    EXCEPTION WHEN OTHERS so a notification hiccup never blocks the
>    parent write, and skip self-comments/self-ratings.
>
> 3. **Creator Reviews & Ratings (new feature).** Public 1–5 star + ≤1000
>    character text reviews of OTHER creators' profiles, with cached
>    aggregates on `profiles` (`average_review`, `review_count`), a
>    rating chip in the profile header anchored to `#reviews`, a
>    realtime-updated reviews list at the bottom of every profile page,
>    and a new `'new_creator_review'` notification with click target
>    `/pro/{your_username}#reviews`. New table `creator_reviews` with
>    strict RLS (anyone can read; only the reviewer can write/update/delete;
>    the reviewee CANNOT edit or delete reviews of themselves — peer
>    signal, not self-curated showcase). Click-only flow; full keyboard
>    support; existing review auto-loads into the editor for in-place
>    edit; one-click delete with confirm.
>
> **Three manual ops required** before deploying — run in Supabase SQL
> Editor, IN ORDER, for every existing environment:
>
> 1. `db/m011_song_suggestion_notification_trigger.sql`
> 2. `db/m012_song_rating_notification_trigger.sql`
> 3. `db/m013_creator_reviews.sql`
>
> All three are idempotent — safe to re-run. Verification SELECTs are
> included at the end of each file. m013 contains an `ALTER TYPE …
> ADD VALUE 'new_creator_review'` statement that Postgres requires to
> run OUTSIDE a transaction block; the file is structured so that
> statement runs alone (no BEGIN/COMMIT around it) and the rest of
> the migration follows in a single transaction. Just paste-and-run
> the whole file in the SQL Editor; it handles the split correctly.

---

## ✨ Update 0.11.41 — Team Selection on the Creator Map + legend overlap fix

> **One new DB migration (`m010`). No env changes. No deploy-pipeline change.**
> Two coordinated items:
>
> 1. **Team Selection on the Creator Map.** Every signed-in user can now
>    collect creators off the `/map` page into private *team cards*
>    below the map. Each team has:
>    - A name (default `"הצוות שלי"` for the first, `"צוות N"` for the
>      next), an optional accent color (cyan / violet / lime / amber /
>      pink — rotates by default), and a stable display order.
>    - A header `+` button in the top-right corner of every team card,
>      per spec — it creates a NEW empty team (not "add member to this
>      team"; for that, use the per-row "+ לצוות" button on the creator
>      list to the right of the map).
>    - A `⋯` action menu (rename inline / change color / delete with
>      confirm).
>    - Per-member chips with the creator's avatar + a `×` to remove.
>
>    The "+ לצוות" button on each creator-list row opens a popover
>    listing all your teams. `✓` next to a team means the creator is
>    already in it (clicking the row removes); `+` means add. A "צוות
>    חדש" footer creates a fresh team and adds the creator to it in one
>    step. The whole flow is **click-only — no drag-and-drop** (WCAG
>    2.2 SC 2.5.7 is satisfied by construction since there is no drag
>    to provide an alternative for).
>
>    **Privacy:** teams are owner-only. The new migration's RLS
>    policies (`creator_teams_select_own`, etc.) ensure no one — not
>    even creators who were added to a team — can see anyone else's
>    teams. No notification is generated when a creator is added.
>
> 2. **Map legend overlap fix.** The 0.11.40 distance filter introduced
>    a tall expandable panel in the top-left of the map. On shorter
>    viewports its `max-h-[70vh]` reached down far enough to overlap
>    the bottom-left legend, partially hiding it. The legend has now
>    moved to the right-side stack (combined with the existing
>    self-controls / register prompt), where the filter panel's
>    vertical sweep can't reach it. The two right-side stacks (search
>    at top, legend + self-controls at bottom) never overlap because
>    the map is at least 460px tall.
>
> **One manual op required** before deploying: in the Supabase SQL
> Editor, run `db/m010_creator_teams.sql` for every existing
> environment (production + any staging). It's idempotent — safe to
> re-run. Then pull the code and deploy as usual. The migration
> creates 2 tables (`creator_teams`, `creator_team_members`), 3
> indexes, 2 triggers (`updated_at` + `owner_id` lock), and 8 RLS
> policies. Verification SELECTs are included at the end of the file.

---

## ✨ Update 0.11.40 — Song upload-date integrity + map distance filter + zoom-button overlap fix

> **One new DB migration (`m009`). No env changes. No deploy-pipeline change.**
> Three coordinated product items:
>
> 1. **Song upload-date integrity.** Every song page now shows a clear,
>    absolute Hebrew upload date ("הועלה בתאריך 30/05/2026") next to the
>    existing relative form, with a `title` tooltip that spells the
>    full timestamp AND explains the date is system-generated and not
>    editable. AND the DB now ENFORCES that: new migration
>    `db/m009_lock_song_immutable_fields.sql` adds a BEFORE UPDATE
>    trigger that silently restores `songs.created_at` and
>    `songs.owner_id` from the OLD row before the update lands. So
>    neither the typed write path, the `as never`-cast path, nor a
>    direct PostgREST PATCH can rewrite the upload date or transfer
>    ownership of a song. The trigger is non-failing (silent revert
>    + a diagnostic `RAISE NOTICE`) so existing legitimate full-row
>    UPDATE calls from `EditSongForm` keep working — only the
>    protected columns refuse to move.
> 2. **Distance filter on the creator map.** The "סינון יוצרים" panel
>    has a new "סינון לפי מרחק" section: pick a reference point (the
>    map location saved on your profile, or any point you click on the
>    map), drag a 1–50 km radius slider, and the map markers + creator
>    list narrow to only those inside the circle. The radius is drawn
>    on the map as a translucent dashed circle with a crosshair marker
>    at the center; cyan tint when the reference is your profile,
>    violet when it's a point you picked.
> 3. **Filter-pill overlap fix.** The "סינון יוצרים" pill was sitting
>    on top of Leaflet's default +/- zoom buttons in the top-left
>    corner of the map. Moved the pill to `top-20 left-4` so it stacks
>    BELOW the zoom buttons in the same column.
>
> **One manual op required** before deploying: in the Supabase SQL
> Editor, run `db/m009_lock_song_immutable_fields.sql` for every
> existing environment (production + any staging). It's idempotent —
> safe to re-run. Then pull the code and deploy as usual.

---

## ✨ Update 0.11.39 — Real support email + visible BETA status

> **No DB migration. No env changes. No deploy-pipeline change.** Two
> small UX/copy adjustments:
>
> 1. **Support email**. The previous address `contact@gather-songs.com`
>    was a placeholder on the unowned project domain — mail sent there
>    would have bounced. Replaced with **`raamhumphries@gmail.com`**
>    (maintainer's actual inbox) in both the `/contact` page and the
>    "לשאלות ופניות:" line at the bottom of `/tos`. No contact FORM was
>    added — the project still has no server-side email pipeline; a
>    Gmail target is the most reliable destination until that's wired up.
> 2. **Visible BETA status**. Added a compact cyan→violet gradient `BETA`
>    pill in two places: inside the brand `<Link>` in the Navbar (sits
>    next to the "Gather Songs" wordmark, travels with it on every
>    route) and in the Footer's brand block. The Footer also now shows
>    a longer Hebrew explanation line directly under the tagline:
>    "האתר בגרסת BETA — פיצ'רים, ממשק ותהליכים עשויים להשתנות. תודה על
>    הסבלנות וההשתתפות." The pill has `aria-label="גרסת בטא"` + a
>    Hebrew `title` tooltip for screen readers and hover.
>
> Pull the code and deploy as usual — nothing to configure.

---

## 🚨 Hotfix 0.11.38 — Black map regression + new Contact page

> **No DB migration. No env changes. No deploy-pipeline change.** Two
> client-side fixes:
>
> (0.11.39 later changed the support email displayed on the Contact and
> TOS pages from `contact@gather-songs.com` to `raamhumphries@gmail.com`
> — see the banner above. The rest of the 0.11.38 fixes still stand.)
>
> 1. **Map went black in 0.11.37.** The tile URL was set to
>    `https://{s}.basemaps.cartocdn.com/dark_matter/{z}/{x}/{y}{r}.png` —
>    but CARTO serves the "Dark Matter" basemap under two different
>    conventions: `/gl/dark-matter-gl-style/style.json` is a Mapbox-GL
>    vector style (not for Leaflet raster), and `/dark_all/{z}/{x}/{y}.png`
>    is the raster path. There is no `/dark_matter/` raster URL —
>    everything 404'd and Leaflet drew nothing. Reverted the URL to
>    `/dark_all/`; the CSS slate-lift filter introduced in 0.11.37 is
>    unchanged and still produces the intended slate-charcoal aesthetic.
> 2. **`/contact` page added.** The footer link "צרו קשר" pointed at
>    `/about` by mistake. A new dedicated `/contact` page now exists
>    with a `mailto:` button (email address now `raamhumphries@gmail.com`
>    per 0.11.39), four category cards explaining what kinds of things
>    to write about, and a banner reminding users that creator-to-creator
>    messaging happens through the in-app inbox. Footer link updated
>    `/about` → `/contact`.

---

## ✨ Update 0.11.37 — Map theme coherence (dark slate) + proper focus zoom

> **No DB migration. No env changes. No deploy-pipeline change.** Two client-
> side fixes on `/map`:
>
> (0.11.38 hotfixed the tile URL — see the top of this guide. The slate
> aesthetic, focus zoom, and contact page additions all stand.)
>
> 1. **Map basemap is now dark slate.** The 0.11.35 light_all and 0.11.36
>    gray-filtered light_all both fought every panel on the page (filter
>    pill, search box, legend, popups, creator list, hover hint) — all of
>    which use the dark `.glass` token from the rest of the app. We're back
>    on a dark basemap (`dark_all` — the canonical raster path for "Dark
>    Matter") lifted with `filter: brightness(1.18) saturate(0.85)
>    contrast(1.05)` so it reads as slate-charcoal (≈ `#202028`) rather
>    than pure black. The basemap now sits in the same color family as the
>    rest of the app shell, every dark-glass overlay floats naturally on
>    it, and the neon markers (which were originally tuned for a dark
>    canvas) glow correctly.
> 2. **Focus zoom is now street-level.** Clicking a creator from the right-
>    column list or popup used to zoom the map to **13** (Leaflet's "town
>    overview" — the marker became a tiny dot lost in the borough). Now
>    zooms to **16** (Leaflet POI convention; a single marker sits clearly
>    on a recognizable street block). A `Math.max(currentZoom, 16)` guard
>    ensures users already drilled in further aren't pulled back out. For
>    markers inside a cluster, after the cluster auto-expands (≈ zoom 14
>    in dense areas) we now zoom in further to 16 — no more stopping at
>    the cluster-expansion zoom.

---

## ✨ Update 0.11.36 — Map gray tone + auto-login on signup

> **No DB migration. No deploy-pipeline change.** Two small visible changes:
>
> (Followed up by 0.11.37 which replaced the gray map with a coherent dark
> slate — see the top of this guide. The auto-login change below still
> applies and the one Supabase toggle is still relevant.)
>
> 1. The Creator Map (`/map`) basemap had a gray tone in 0.11.36; 0.11.37
>    replaced that with the dark slate described above.
> 2. **Signup auto-login** — A new registration now puts the user straight
>    into an authenticated first session, without a separate sign-in step.
>    `AuthModal.tsx` was destructuring only `error` from `supabase.auth.signUp`
>    and was throwing away the `data.session` Supabase returns when "Confirm
>    email" is off. Now it captures the session: present → `router.refresh()` +
>    close modal, absent → falls back to the existing "check your email" flow.
>
> ### ⚠️ One manual op (one-time) for the auto-login to actually take effect
>
> Open the Supabase dashboard for your project, then:
>
> 1. Sidebar → **Authentication** → **Providers** (some dashboards call this
>    "Sign in / Providers").
> 2. Click **Email**.
> 3. Toggle **Confirm email** OFF (also labelled **Enable email confirmations**
>    in some dashboard builds — same setting).
> 4. Save.
>
> After that, every new registration produces an immediately-active session
> for that first visit. If you prefer to keep email confirmation ON (e.g. for
> abuse-prevention reasons), the new code still works correctly — registrations
> just continue to require the email-link confirmation as before, and the
> modal will say "check your email".

---

## ✨ Update 0.11.35 — Creator Map: Light Background + Unique "Me" Marker

> **This version was a client-side visual change only. No DB migrations, no
> changes to the deploy configuration, and no manual action required.**
>
> What changed in the Creator Map (`/map`):
> 1. The basemap tiles were switched from dark style (CartoDB `dark_all`) to
>    **light** style (`light_all`) — streets and cities in Israel are much
>    more readable.
> 2. **Your own location marker** is now visually distinct from all other
>    creators — even if another creator has identical tags/expertise: a larger
>    marker with a pulsing glow, white ring, fixed brand gradient, and "Me"
>    label. It also stays always visible (outside any cluster). A "My Location"
>    legend chip was added.
>
> (0.11.36 followed up by giving the tile pane a gray tone — see the top of
> this guide.) Simply pull the code and deploy as usual.

---

## 🚨 Hotfix 0.11.34 — Fix Build Command in Cloudflare Workers Builds

> **If you deployed 0.11.33 and received a deploy error:**
> ```
> OpenNext project detected, calling `opennextjs-cloudflare deploy`
> ERROR Could not find compiled Open Next config, did you run the build command?
> ```
> This is not a code bug — it's a dashboard instruction that wasn't clear enough in 0.11.33.
>
> **Required manual action (10 seconds):**
> 1. dash.cloudflare.com → Workers & Pages → **gather-songs** → **Settings → Build**
> 2. In the **Build command** field, delete `npm run build` and enter:
>    ```
>    npx opennextjs-cloudflare build
>    ```
>    (Equivalent alternative: `npm run build:cloudflare` — a new script added in package.json)
> 3. **Deploy command** stays at default: `npx wrangler deploy`
> 4. Save → Trigger a new deploy (push a new commit, or "Retry deployment" on the failed one)
>
> **Why this happened:** Workers Builds runs build and deploy as two separate steps.
> While `next build` produces `.next/`, the deploy command (`wrangler deploy`)
> expects `.open-next/` — the output of `opennextjs-cloudflare build`. Without
> using the extended command, the first step doesn't produce what the second
> step is looking for. The INSTALL_GUIDE for 0.11.33 assumed the GitHub Actions
> path (where the command is written in the yml and runs correctly); this warning
> fixes the Workers Builds path.

---

## 🚨 Required Manual Action in This Version — Migration to Cloudflare

> **Version 0.11.33 changes the deploy platform from Netlify to Cloudflare Workers**
> via `@opennextjs/cloudflare`. **No new DB schema migrations** —
> Supabase stays identical.
>
> If upgrading from 0.11.32: all you need is this section (Cloudflare).
> If upgrading from 0.11.31 or older: there are also m007/m008 migrations for Supabase
> (detailed below).

After reading the project, there are two work blocks:
- **Block A** — Cloudflare + GitHub Secrets setup (required only if this is your first
  time on Cloudflare; if you already had a Pages project — you'll need to open a new Workers project)
- **Block B** — Supabase migrations (only if upgrading from 0.11.31 or older)

---

## 🌩️ Block A — Cloudflare Workers (Initial Setup)

### A.1 — Delete (or Ignore) the Old Pages Project

If you previously created a Cloudflare Pages project — it will no longer work with the new adapter.
Two options:

- **Delete**: dash.cloudflare.com → Workers & Pages → select the project →
  Settings → scroll to bottom → **Delete project**
- **Leave it**: won't cause damage if left empty, but will confuse you in the future

### A.2 — Create a New Worker

1. dash.cloudflare.com → **Workers & Pages → Create**
2. Choose **Workers** (not Pages! not Hello World!)
3. Name: `gather-songs`
4. Click Deploy on their default (Hello World) code — we'll replace it immediately
   with our actual deploy

### A.3 — Add Environment Variables to the Worker

In the Worker you just created:

**Settings → Variables and Secrets → Add variable** (once for each):

| Name | Type | Value | Source |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | **Plaintext** | `https://xxxx.supabase.co` | Supabase → Settings → API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | **Plaintext** | `eyJhbGci...` | Supabase → Settings → API → "anon public" |
| `SUPABASE_SERVICE_ROLE_KEY` | **Secret** (optional) | `eyJhbGci...` | Supabase → Settings → API → "service_role" |

**Note:** The anon key is "Plaintext" because it reaches the browser anyway —
no reason to hide it. The service role key — **must be a Secret** and must never
be exposed to the client.

### A.4 — Create a Cloudflare API Token (One-Time)

1. https://dash.cloudflare.com/profile/api-tokens → **Create Token**
2. Template: **"Edit Cloudflare Workers"**
3. Under Account Resources: select your account
4. Under Zone Resources: select "All zones" (or just the zone for your domain)
5. **Continue → Create Token** — copy the value **immediately** (Cloudflare won't show it again)

### A.5 — Find Your Account ID

dash.cloudflare.com → **Workers & Pages** → right sidebar → **Account ID**
(a 32-character string). Copy it.

### A.6 — Add 4 Secrets to GitHub

GitHub.com → your repo → **Settings → Secrets and variables → Actions → New repository secret** (repeat 4 times):

| Name | Value |
|---|---|
| `CLOUDFLARE_API_TOKEN` | From A.4 |
| `CLOUDFLARE_ACCOUNT_ID` | From A.5 |
| `NEXT_PUBLIC_SUPABASE_URL` | Same value as A.3 |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Same value as A.3 |

**Important:** The NEXT_PUBLIC_* values must be **both** in GitHub Actions (build time)
**and** in the Cloudflare Worker (runtime). Adding them in only one place — the build
will succeed and the deploy will fail, or vice versa.

### A.7 — Deploy: Choose One of Two Paths

**There are two deploy paths for Cloudflare. Choose one — not both:**

#### 🅰️ Path 1: Workers Builds (Dashboard Git Integration)

If you configured Git integration in the Cloudflare dashboard ("Connect to Git"):

1. dash.cloudflare.com → Workers & Pages → **gather-songs** → **Settings → Build**
2. **Build command:**
   ```
   npx opennextjs-cloudflare build
   ```
   ⚠️ **Not** `npm run build` — Cloudflare offers this as default, but it only
   runs `next build` and does not produce the `.open-next/` that the deploy needs.
   The correct command above runs both.
3. **Deploy command:** default — `npx wrangler deploy`
4. Save → push to main, or "Retry deployment" if there is a pending failed deploy.

> Alternative: in `package.json` there is a `build:cloudflare` script that does
> exactly this command. You can enter `npm run build:cloudflare` instead.

#### 🅱️ Path 2: GitHub Actions (the `.github/workflows/deploy-cloudflare.yml` file)

If you did **not** set up Git integration in the Cloudflare dashboard:

The file will run automatically on every push to main with no additional dashboard configuration.
In the **Actions** tab of the repo you will see the workflow start.

The file internally runs the correct command (`npx opennextjs-cloudflare build`).
Path 1's problem does not apply here.

> If you enabled **both** Workers Builds and GitHub Actions — you will get
> duplicate deploys (and a race on who wins last). Choose one. If you chose
> GitHub Actions, disable "Connect to Git" in the dashboard.

---

After a successful deploy you will receive a URL:
```
https://gather-songs.<your-account-subdomain>.workers.dev
```

The URL appears in the Action/Build output, and is always available in the dashboard.

### A.8 — Connect Custom Domain (Optional, Recommended)

Workers → gather-songs → **Settings → Domains & Routes → Add Custom Domain**

Enter `gather-songs.com` or your subdomain.

- If the domain is already on Cloudflare: SSL and routing are configured automatically
- If the domain is with another provider: Cloudflare will provide a CNAME record to add,
  or will recommend transferring the domain to Cloudflare (it's free)

### A.9 — Update Supabase With the New URL

Supabase → Authentication → **URL Configuration**:

- **Site URL:** `https://gather-songs.com` (or the `.workers.dev` URL temporarily)
- **Redirect URLs:** add all URLs:
  ```
  https://gather-songs.com/auth/callback
  https://gather-songs.com/**
  https://gather-songs.<your-account>.workers.dev/auth/callback
  https://gather-songs.<your-account>.workers.dev/**
  http://localhost:3000/auth/callback
  http://localhost:3000/**
  ```

  ⚠️ **Important:** The code sends `redirectTo: ${window.location.origin}/auth/callback`. If this domain is not whitelisted in Supabase — Supabase will reject the login.

### A.10 — Manual Deploy from Your Machine (Alternative to GitHub Actions)

If you want to skip GitHub Actions and deploy from your machine:

```bash
# One-time:
npx wrangler login

# On each deploy:
npm run deploy
```

The script does a full build + deploy + upload to Cloudflare. You still need the Worker
to exist (from A.2) and vars to be set (A.3).

---

## 📂 Block B — Supabase Migrations (Only if Upgrading from 0.11.31 or Older)

If your upgrade is from 0.11.32 → 0.11.39: only run `m009` (below). Skip the older sections.
If your upgrade is from 0.11.33+ to 0.11.40: only run `m009` (below).
If your upgrade is from 0.11.40 to 0.11.41: only run `m010` (below).
If your upgrade is from 0.11.41 to 0.11.42: only run `m011` + `m012` + `m013` (below) IN ORDER.

### ⭐ Version 0.11.42 — Comment notifications + Rating notifications + Creator Reviews (REQUIRED for this release)

#### Step 1 — `m011_song_suggestion_notification_trigger.sql`

1. Supabase Dashboard → your project
2. **SQL Editor → New query**
3. Open `db/m011_song_suggestion_notification_trigger.sql`, copy everything, paste
4. Click **Run**
5. Verify (a verification block runs automatically; you should see):
   - One row with `proname = 'create_suggestion_notification'`, `prosecdef = true`,
     `proconfig = {search_path=public, pg_temp}`.
   - One row with `tgname = 'on_suggestion_created'`, `table_name = song_suggestions`,
     `tgenabled = 'O'`.
6. Functional test: from a second account, post a text comment on a song you own.
   In Table Editor → `notifications`, a new row appears with `type='new_suggestion'`,
   `title='תגובה חדשה על השיר "..."'`, `reference_type='song'`, `reference_id` =
   the song id.

#### Step 2 — `m012_song_rating_notification_trigger.sql`

1. **SQL Editor → New query**
2. Open `db/m012_song_rating_notification_trigger.sql`, copy everything, paste
3. Click **Run**
4. Verify: similar verification block at the bottom — function exists with
   correct `search_path`, trigger attached to `song_ratings`.
5. Functional test: from a second account, rate a song you own 4 stars.
   In `notifications`, a new row with `type='new_rating'`, body
   `'... דירג/ה את השיר ב-4 מתוך 5 כוכבים'`. **Re-rate** the same song to
   5 stars — a NEW row should NOT appear (intentional; update path doesn't
   re-notify).

#### Step 3 — `m013_creator_reviews.sql`

1. **SQL Editor → New query**
2. Open `db/m013_creator_reviews.sql`, copy everything, paste
3. Click **Run** (do NOT manually split the file; Supabase's SQL Editor
   handles the leading `ALTER TYPE` outside the transaction correctly)
4. Verify (the file contains verification SELECTs at the bottom):
   - `enumlabel` list now includes `'new_creator_review'`.
   - `information_schema.columns` for `creator_reviews` shows the 7 columns.
   - `pg_trigger` shows 5 triggers on `public.creator_reviews`
     (updated_at + 3 stats + notification).
   - `pg_policies` shows 4 rows for `creator_reviews` (select_public,
     insert_own, update_own, delete_own).
   - `pg_publication_tables` shows `creator_reviews` is a member of
     `supabase_realtime`.
5. Functional test: visit `/pro/{some other user}` while signed in as
   yourself, click 5 stars, write "great collaborator!", click "פרסם ביקורת".
   The profile header chip should update to `5.0 (1 ביקורת)`; the review
   appears in the list. Switch to the reviewee's account — the navbar
   notification dot lights up within ~1s (Realtime), and `/dash` shows
   `ביקורת חדשה על הפרופיל שלך`. Clicking it lands on
   `/pro/{their username}#reviews` scrolled to the reviews section.

All three files are idempotent (DROP IF EXISTS / OR REPLACE / IF NOT
EXISTS) — safe to re-run.

**What happens without the migrations:**
- Without m011 — comments still post normally; the song owner gets no
  in-app notification. The dashboard's "התראות" panel stays empty for
  comments.
- Without m012 — ratings still record normally; the song owner gets no
  in-app notification.
- Without m013 — the review controls on profile pages will throw on
  submit (the `creator_reviews` table doesn't exist). The
  `'new_creator_review'` notification type also won't exist in the
  enum, so any future writer of that type would fail.

### ⭐ Version 0.11.41 — Team Selection on the Creator Map (REQUIRED if upgrading to this release or newer)

#### Step 1 — `m010_creator_teams.sql`

1. Supabase Dashboard → your project
2. **SQL Editor → New query**
3. Open `db/m010_creator_teams.sql`, copy everything, paste
4. Click **Run**
5. Verify: at the bottom of the results pane you should see the
   verification SELECTs return 2 tables, 3 indexes, 2 triggers, and
   8 RLS policies on the two new tables.

The file is idempotent — safe to run twice.

**What happens without the migration:** the map page renders fine but
the per-row "+ לצוות" button writes will fail with "relation
creator_teams does not exist", and the teams panel below the map will
just show the empty state for every user.

### ⭐ Version 0.11.40 — Lock songs.created_at + owner_id (REQUIRED for this release)

#### Step 1 — `m009_lock_song_immutable_fields.sql`

1. Go to Supabase Dashboard → your project
2. **SQL Editor → New query**
3. Open `db/m009_lock_song_immutable_fields.sql` on your machine, copy everything, paste
4. Click **Run**
5. Verify (paste into a new query):
   ```sql
   SELECT tgname FROM pg_trigger
   WHERE tgrelid = 'public.songs'::regclass
     AND tgname = 'trg_songs_lock_immutable';
   ```
   You should see one row returned.
6. Functional test — pick any song you own:
   ```sql
   SELECT id, created_at FROM songs LIMIT 1;
   -- Note the timestamp, then try to overwrite it:
   UPDATE songs SET created_at = '2000-01-01T00:00:00Z' WHERE id = '<that uuid>';
   SELECT id, created_at FROM songs WHERE id = '<that uuid>';
   ```
   The second SELECT should show the ORIGINAL timestamp (unchanged).
   In the SQL Editor's "Messages" tab you should see a NOTICE confirming
   the silent revert.

The file is idempotent — safe to run twice.

**What happens without the migration:** the UI date display still works
(it just reads `created_at` from the table), but a buggy or malicious
client could PATCH `created_at` directly via PostgREST and rewrite the
upload date. The DB trigger is the only durable guarantee.

### ⭐ Version 0.11.32 — Notification System, Map Fix, Navbar Message Badge

#### Step 1 — `m007_message_notification_trigger.sql`

1. Go to Supabase Dashboard → your project
2. **SQL Editor → New query**
3. Open `db/m007_message_notification_trigger.sql` on your machine, copy everything, paste
4. Click **Run**
5. Verify: send a test message to another account → in Table Editor → `notifications`
   table should have a new row with `type=new_message`.

#### Step 2 — `m008_notifications_realtime.sql`

1. **SQL Editor → New query**
2. Open `db/m008_notifications_realtime.sql`, copy everything, paste
3. Click **Run**
4. At the bottom of the results screen two verification rows will appear:
   - `schemaname=public, tablename=notifications` — table joined `supabase_realtime`
   - `relreplident=f` — REPLICA IDENTITY FULL was set

Both files are idempotent — safe to run twice.

**What happens without the migrations:**
- Without m007 — messages will send, but no notification will be created and no badge
  will appear in the navbar. The personal area will show messages only (no "My Notifications" section).
- Without m008 — notifications will be created and appear on refresh, but won't pop up
  "live" for someone sitting on the home page or personal area at that moment.

### ⭐ Version 0.11.31 — Realtime for Messages (If Not Yet Run)

If upgrading from 0.11.30 or older, first run:

1. **`db/m006_messages_realtime.sql`** — attaches `public.messages` to the Realtime
   publication + REPLICA IDENTITY FULL. Idempotent.

Without this file: sending works, but incoming messages will only appear after refresh.

### ⭐ Version 0.11.30 — Song Lyrics + Files in Suggestions (Historical)

If upgrading from 0.11.29 or older, first run:

1. **`db/m004_song_lyrics.sql`** — the `lyrics` column. Includes `BEGIN/COMMIT`.
2. **`db/m005_suggestion_file_enum.sql`** — the `'file'` value in the enum.
   ⚠️ **Run this file alone, without wrapping in a transaction** — `ALTER TYPE ADD VALUE`
   cannot run inside `BEGIN/COMMIT`. The file is already written this way.

Both migrations are idempotent.

> If this is a completely fresh environment running `db/schema.sql` from scratch — it
> already includes `lyrics` and the `'file'` value, so you can skip m004/m005.

### ⭐ Version 0.11.28 — Fix Registration with Google (If Not Yet Run)

If you haven't run the fix from an earlier version, first run `db/m003_fix_handle_new_user.sql`.

### Running Migration `m002` in Supabase (Old Installations)

1. Go to Supabase Dashboard → your project
2. **SQL Editor** → **New query**
3. Open `db/m002_public_song_files_select.sql` on your machine, copy all content and paste in SQL Editor
4. Click **Run**
5. Verify there were no errors — if successful, the query result will be empty

The file is idempotent — running it twice causes no damage.

**Without this step:** The build will pass, the app will load, but guests will try to listen
to a song and get a blank player (audio won't load). Registered users are unaffected.

---

## 🎯 What's New in Version 0.11.33

### 🌩️ Migration from Netlify to Cloudflare Workers

- The adapter we now use is **`@opennextjs/cloudflare`** (GA February 2026,
  officially recommended by Cloudflare).
- **The old Pages adapter (`@cloudflare/next-on-pages`) is deprecated on npm**
  and is not included in the project.
- **The application code itself did not change.** All files in `src/` are identical to 0.11.32.
  Only the build layer + deploy settings.
- There is no `runtime = 'edge'` anywhere. OpenNext works with Node.js runtime in Workers
  and does not support the edge directive.
- `next/image` with `unoptimized: true` — Workers do not run Next's image optimization service.

### New Files in This Version

| File | Purpose |
|---|---|
| `wrangler.jsonc` | Worker configuration (main, compatibility flags, assets binding) |
| `open-next.config.ts` | OpenNext configuration (default — no ISR, no KV needed) |
| `.github/workflows/deploy-cloudflare.yml` | Automatic build + deploy on push to main |

### Deleted Files

- `netlify.toml` — no longer relevant. If you are still running Netlify (for parallel testing),
  you'll need to keep a local copy — Netlify won't miss it after the push.

### Additional Upgrades from 0.11.32 (If You Skipped)

(The next section describes 0.11.32 — if you've already seen it, skip to "Testing" at the end.)

---

### ✅ Regressions Fixed

**1. Map showed no users at all after 0.11.31, and city search didn't focus.**
Root cause: the `leaflet.markercluster` plugin we added in the previous version expects `L`
as a global variable (`window.L`), but the dynamic import in Next.js doesn't bind it
to the window. As a result, map `init` threw an exception after the background (tiles) had
already loaded — refs were never set, `mapReady` stayed false, both markers and search (flyTo)
crashed.
**Fix:** setting `window.L = L` *before* `await import('leaflet.markercluster')`,
plus correct unwrap of the default export, plus a fallback to `L.layerGroup()` if the
cluster plugin fails to load for any reason (so markers appear anyway).

**2. Sending a message worked — but the recipient had no idea a message had arrived.**
There was no indicator in the system outside the inbox page itself.
**Fix:** added navbar badge showing unread message count + a glowing dot on the user avatar;
added a full notifications system (see below) that turns every incoming message into a
system notification.

### 🆕 New Features — Notifications System

- **"My Notifications" tab in the personal area (`/dash`)**:
  - Shows the 15 most recent notifications with an icon by type (`new_message`,
    `new_suggestion`, `new_rating`, `song_saved`, `new_follower`).
  - Clicking a notification marks it as read and navigates to the relevant destination
    (to the conversation, the song, the profile).
  - "Mark all as read" button.
  - New notifications appear "live" without refresh (via Realtime in m008).
- **"Recent Messages" panel in the personal area**:
  - The 8 most recent messages (both incoming and outgoing) with directional arrows.
  - Clicking opens the relevant conversation in `/inbox?to=<id>`.
- **Navbar badge**:
  - Number next to "Messages" — total unread messages received.
  - Number next to "Personal Area" — total unread notifications.
  - Cyan glowing dot on the avatar in desktop mode and on the hamburger on mobile.
  - Updates live via channel `navbar:<uid>` with two subscriptions
    (`messages` + `notifications`).
- **Automatic DB trigger**: every INSERT to the `messages` table creates a matching row
  in `notifications` with `type='new_message'`, the title = sender's name (display_name
  or username), and content = the first 100 characters of the message. The trigger is
  `SECURITY DEFINER` and has INSERT permission on the notifications table, so clients
  don't create notifications themselves — only the system does.

### 🔧 Dependency Changes

- **No** new dependencies in 0.11.32. `package.json` only bumped the version number.
- The next deploy will run `npm ci` with no change to the dependency tree.

---

### 📋 Permissions by User Type

| Action | Guest | Registered User |
|---|---|---|
| View all public content | ✅ | ✅ |
| **Listen to songs (including files)** | ✅ | ✅ |
| View map and profiles | ✅ | ✅ |
| Rate a song | ❌ warning | ✅ |
| Add a suggestion/reaction | ❌ warning | ✅ |
| **Download a file** | ❌ warning | ✅ |
| Save to favorites | ❌ warning | ✅ |
| Send a message | ❌ warning | ✅ |
| Appear on the map | ❌ warning | ✅ |
| Upload a song | ❌ redirect | ✅ |

---

## 🩹 Fixes from Previous Versions (Included in This Version Too)

### 🐛 Fixed (0.11.26): Type error in `SetLocationModal.tsx`
Added `as never` to the `.update()` payload, following the existing project pattern. All 13 write calls in the project are now consistent.

### 🐛 Fixed (0.11.25): `useRef` error in `MapSearch.tsx`
Changed to `useRef<NodeJS.Timeout | null>(null)` for compatibility with `@types/react@19`.

### ⚠️ Known Configuration Issue: Google Login
Google sign-in only works for the project owner. **This is not a code issue** — it's a configuration issue in Google Cloud Console + Supabase Auth. See the "Fixing the Google OAuth Issue" section at the end of this guide.

---

## 🎉 Features from Version 0.11.24

### Enhanced Creator Map
- ✅ Advanced filtering by expertise and "looking for" tags
- ✅ Israeli city and address search
- ✅ Set location by clicking the map
- ✅ Colored markers by expertise category
- ✅ Improved popups with full details
- ✅ Messaging restricted to logged-in users only

---

## 📦 Installation

### Prerequisites
- Node.js 18+
- npm or yarn
- Supabase account (see instructions below)

### Step 1: Clone the Project
```bash
# If this is a new project
git clone <repository-url>
cd gather-songs-v0.11.24

# Or: if updating from a previous version
# Just replace the existing directory with the contents of v0.11.24
```

### Step 2: Install Dependencies
```bash
npm install
```

### Step 3: Configure Environment Variables

Create a `.env.local` file in the project root:

```bash
# Supabase Configuration
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=

# (Optional) Service Role Key - server-side use only
SUPABASE_SERVICE_ROLE_KEY=
```

**How to find the values:**
1. Log in to your Supabase Dashboard
2. Select your project
3. Go to Settings → API
4. Copy:
   - `Project URL` → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon public` → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role` → `SUPABASE_SERVICE_ROLE_KEY` (optional)

⚠️ **Warning:** Never share the service_role key in client-side code!

### Step 4: Set Up the Database

For a fresh installation, run the following SQL scripts in Supabase SQL Editor:

```bash
db/schema.sql      # Tables, enums, RLS policies, handle_new_user trigger (already fixed)
db/m001.sql        # Column changes in songs table
db/m002_public_song_files_select.sql   # Listening for guests
db/m003_fix_handle_new_user.sql        # Fix/reinforce the registration trigger + backfill
db/pol.sql         # Storage bucket policies
```

**Run order:**
1. `schema.sql` — creates all tables (including the fixed version of `handle_new_user`)
2. `m001.sql` — column updates
3. `m002_…` — enables listening for guests
4. `m003_…` — safe to run on a fresh install too (idempotent); the backfill will just find nothing to fill
5. `pol.sql` — configures storage policies

### Step 5: Create Storage Buckets

Create 4 buckets in Supabase Storage:

| Bucket Name | Public/Private |
|-------------|----------------|
| `avatars` | Public |
| `song-covers` | Public |
| `song-files` | Private |
| `suggestion-files` | Private |

**How to create a bucket:**
1. Supabase Dashboard → Storage
2. Click "New bucket"
3. Enter the name
4. Choose Public/Private
5. Click "Create bucket"

### Step 6: Run the Project

```bash
# Development mode
npm run dev

# Open browser at
http://localhost:3000
```

---

## 🗺️ Using the Creator Map

### As a Regular User (Guest)
1. Browse to `/map`
2. View the map with all creators
3. Click "Filter Creators" to filter by tags
4. Use the search box to find a specific city
5. Click a marker to see creator details
6. **Restriction:** Cannot send messages without logging in

### As a Logged-In User
1. All Guest features
2. **Send message:** click "Send Message" in the popup
3. **Set location:** click anywhere on the map
   - A modal opens for confirmation
   - The system displays an approximate address
   - Edit the description if you want
   - Click "Save Location"
4. **Appear on map:** after setting a location, you appear automatically

---

## 🔧 Common Troubleshooting

### Map Doesn't Load
```bash
# Check leaflet is installed
npm list leaflet
# If not installed:
npm install leaflet @types/leaflet
```

### Error "Cannot read property 'lat' of undefined"
- Verify `map_lat` and `map_lng` are not null in the profile
- Check the map query includes `.not('map_lat', 'is', null)`

### Markers Not Appearing
1. Check that creators exist with:
   - `map_lat` and `map_lng` not null
   - `show_on_map = true`
2. Open Developer Console (F12) for errors

### Location Search Not Working
- Verify internet connection (external Nominatim API)
- Check for CORS blocking
- Try searching "Tel Aviv" or "Jerusalem" as a test

### Cannot Save Location
1. Verify you are logged in
2. Check RLS policies on `profiles` table:
```sql
-- Run in SQL Editor
SELECT * FROM pg_policies WHERE tablename = 'profiles';
```
3. Verify there is an UPDATE policy:
```sql
CREATE POLICY "profiles_update_own"
  ON profiles FOR UPDATE
  USING (auth.uid() = id);
```

---

## 🎨 Customization

### Changing Marker Colors
Edit the `getMarkerColor` function in `src/c/map/CreatorMap.tsx`:

```typescript
function getMarkerColor(tags: string[]): string {
  // Add your own categories
  const categories = {
    myCategory: ['tag1', 'tag2'],
  }
  
  if (tags.some((t) => categories.myCategory.some((c) => t.includes(c))))
    return 'linear-gradient(135deg, #FF0000, #00FF00)' // your color
  
  // ...
}
```

### Changing Popup Content
Edit `popupContent` in `CreatorMap.tsx`:

```typescript
const popupContent = `
  <div>
    // Add your content here
  </div>
`
```

### Changing the Default Location
Edit in `CreatorMap.tsx`:

```typescript
const map = L.map(mapRef.current!, {
  center: [32.0853, 34.7818], // Tel Aviv
  zoom: 12, // closer zoom
})
```

---

## 📊 APIs in Use

### Nominatim (OpenStreetMap)
- **Search:** `https://nominatim.openstreetmap.org/search`
- **Reverse:** `https://nominatim.openstreetmap.org/reverse`
- **Rate Limit:** 1 request/second (debounced at 300ms)
- **Free:** no API key required

**Usage Policy:**
- Israel focus: `countrycodes=il`
- Hebrew results: `Accept-Language: he`
- Polite debouncing to prevent spam

---

## 🚀 Deploy to Production

### Cloudflare Workers (Current Method — OpenNext)
```bash
# One-time installation of wrangler (Cloudflare CLI)
npx wrangler login

# Build + deploy in one command
npm run deploy

# Local preview of the Worker (helps test for regressions before deploy)
npm run preview

# Upload a version without publishing it automatically (gradual rollout)
npm run upload
```

Environment variable setup — **two places**:

1. **Cloudflare Dashboard** → Workers & Pages → gather-songs → Settings →
   Variables and Secrets — add NEXT_PUBLIC_* (Plaintext)
   and SUPABASE_SERVICE_ROLE_KEY (Secret) if in use.
2. **GitHub Secrets** (if using Actions workflow) — same values, so the
   cloud build can receive them at `next build` time.

### Vercel (Alternative — if you want to leave Cloudflare)
```bash
npm install -g vercel
vercel login
vercel

# Set Environment Variables in the Vercel Dashboard:
# Settings → Environment Variables
# Add: NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY
```

On Vercel you'll need to delete `wrangler.jsonc` and `open-next.config.ts` from the project
(otherwise Vercel's `next build` may get confused).

---

## 📞 Support

### Known Issues
See `CHANGELOG.md` for a full list of fixes and known issues.

### Reporting a Bug
1. Open Developer Console (F12)
2. Copy the error message
3. Create an Issue on GitHub with:
   - Description of the problem
   - Steps to reproduce
   - Error message from the console
   - Browser and OS

### New Features
Ideas for the future:
- Marker clustering
- Heat map by tags
- Custom marker icons
- GPS location sharing
- Search by radius
- Saved favorites on map

---

## 🔐 Fixing the Google OAuth Issue — "Works Only for Me, Not for Others"

If Google sign-in works only for one user (usually the project owner) and fails for other users — this is **not a code issue**. It's a configuration issue in three places that need to be fixed:

### Step 1 — Google Cloud Console → OAuth Consent Screen

The most likely reason: the OAuth Consent Screen is in **"Testing"** mode, and in this mode only approved users can sign in.

1. Go to https://console.cloud.google.com/
2. Select the relevant project
3. **APIs & Services → OAuth consent screen**
4. Check the **Publishing status**:
   - **"Testing"** → the problem is here
   - **"In Production"** → the problem is elsewhere (go to Step 2)

#### Option A — Quick Fix (up to 100 users)
- Scroll to **Test users**
- Click **+ ADD USERS** and add email addresses

#### Option B — Publish the App (Recommended for Production)
- Click **PUBLISH APP**
- Since your scopes are only `email`, `profile`, `openid` (not sensitive), publishing is **immediate and without Google Verification**
- From that moment — any Google user in the world can sign in

5. Verify these fields are filled:
   - **Application home page**: your domain (`https://gather-songs.com` or your Cloudflare `.workers.dev` domain)
   - **Authorized domains**: add your domains

### Step 2 — Google Cloud Console → Credentials

1. **APIs & Services → Credentials**
2. Click on the **OAuth 2.0 Client ID** of the Web Application

3. Under **Authorized JavaScript origins** — must contain:
   ```
   https://<supabase-project-ref>.supabase.co
   https://gather-songs.com
   https://gather-songs.<your-account>.workers.dev
   http://localhost:3000
   ```

4. Under **Authorized redirect URIs** — must contain:
   ```
   https://<supabase-project-ref>.supabase.co/auth/v1/callback
   ```
   ⚠️ This is Supabase's callback, **not** your site's. The callback in Google must point to Supabase.

### Step 3 — Supabase Dashboard → Authentication → URL Configuration

1. **Supabase Dashboard** → your project
2. **Authentication → URL Configuration**

3. **Site URL** — must be the final production domain:
   ```
   https://gather-songs.com
   ```
   (not localhost, not a temporary URL)

4. **Redirect URLs** — must include all domains from which login occurs:
   ```
   https://gather-songs.com/auth/callback
   https://gather-songs.com/**
   https://gather-songs.<your-account>.workers.dev/auth/callback
   https://gather-songs.<your-account>.workers.dev/**
   http://localhost:3000/auth/callback
   http://localhost:3000/**
   ```

   ⚠️ **Especially important:** The code sends `redirectTo: ${window.location.origin}/auth/callback`. If this domain is not in Supabase's whitelist — Supabase will reject the login.

### Step 4 — Supabase Dashboard → Authentication → Providers → Google

1. Verify Google is **enabled** (green toggle)
2. **Client ID** and **Client Secret** are filled in from Google Cloud Console
3. The **Callback URL** shown here — this is the URL that must appear in Google Cloud Console under "Authorized redirect URIs"

### Testing — How to Diagnose the Exact Error

If another user encounters the issue, ask them for a screenshot of the error. Each error points to a different problem:

| Error Message | Source | What to Fix |
|---|---|---|
| "Access blocked: ... has not completed the Google verification" | Google | OAuth Consent in Testing mode — go to Step 1 |
| "Error 400: redirect_uri_mismatch" | Google | Missing redirect URI — go to Step 2 |
| "redirected too many times" | Supabase | Redirect URLs not configured — go to Step 3 |
| Redirects to localhost instead of production | Supabase | Site URL set to localhost — go to Step 3 |
| "Invalid login URL" | Supabase | Site URL empty or wrong — go to Step 3 |
| Login succeeds but doesn't return to site | Code/Supabase | Check that profiles table is being created (see DEBUG_GUIDE.md) |

### Checking the Trigger in Supabase

After fixing the configuration, it's worth verifying that the `handle_new_user` trigger that creates the profile works for Google users too. In Supabase Dashboard → SQL Editor run:

```sql
SELECT id, email, raw_user_meta_data
FROM auth.users
ORDER BY created_at DESC
LIMIT 5;
```

Then:

```sql
SELECT p.id, p.username, p.display_name, u.email
FROM profiles p
JOIN auth.users u ON u.id = p.id
ORDER BY p.created_at DESC
LIMIT 5;
```

If a user appears in `auth.users` but not in `profiles` — the trigger did not run, pointing to an SQL issue. See `db/schema.sql` to check the `handle_new_user` trigger.

---

## 📚 Additional Documents

- `CHANGELOG.md` — Change history
- `.ai-context.md` — Project memory for AI systems
- `DEBUG_GUIDE.md` — Detailed diagnostic guide
- `db/schema.sql` — Database structure

---

**Version:** 0.11.39
**Last Updated:** 2026-05-30
**Maintainer:** Gather Songs Team
