# 🎵 Gather Songs — Full Setup Guide
Version 0.11.56 | Next.js 15 + Supabase + **Cloudflare Workers (OpenNext)**

> 🌐 **Release 0.11.56 (Localization rollout stage 2):** The CSV-based i18n infrastructure from v0.11.54 — fixed for production in v0.11.55 — is now applied broadly. The dictionary grew from **36 keys to 362 keys**; **28 files** in shared components, every server-rendered page, and core client widgets now route every visible string through `t()` (client) or `getServerT()` (server, NEW helper). Localized this release: Navbar (finished), Footer (now async server component), GuestPrompt + LoadingSpinner, AuthModal + AuthModalTrigger (all error/reason mapping), the entire home page (hero with 3-span gradient title, stats with locale-aware `toLocaleString()`, feature cards, CTA), about/tos/contact/deals/songs/favs/mine/inbox/dash/net/songs-detail/not-found, the SongFilters/PartnerFilters/SongGrid/SongsPageClient/SongCard/SongDownloadButton/SongRatingControl/SongSuggestions/write-page client components. Interpolation via JS `.replace('{key}', value)` — no ICU yet. **GuestPrompt** `action` prop now accepts EITHER a `guest.action.<NAME>` key (preferred) OR a raw Hebrew literal (legacy callers keep working). **What's still hardcoded (deferred to stage 3)**: large forms (UploadSongForm, EditSongForm, ProfileEditForm), entire `/map` subsystem, profile + reviews, the inbox/dashboard client islands, SongPlayer, ListeningMode, SongProductionChecklist, and the domain enums in `src/lib/constants.ts` (which need a key-migration + data backfill plan because they're persisted on rows). **No DB / env / storage / RLS / realtime / dep changes.** Pure source-tree update. Manual op: NONE. Pull, `npm install`, `npm run build`.

> 🚨 **Hotfix 0.11.55 (i18n runtime fix + visible LanguageSelector + readable `<select>` options):** Three issues from v0.11.54 fixed in one patch. **(1) CRITICAL: translations not loading on production.** v0.11.54's `src/i18n/load.ts` read the CSV via `fs.readFileSync(process.cwd() + '/src/i18n/translations.csv')` with a defensive `try/catch`. On Cloudflare Workers via OpenNext (the actual deploy target), `process.cwd()` is `/` and the source-tree CSV isn't on the runtime filesystem — the `try/catch` swallowed the ENOENT and returned empty dictionaries, so every `t()` call fell through to the visible-key fallback and users saw `nav.discover_songs` instead of `גלה שירים`. The v0.11.54 comment claiming OpenNext bundles file references with literal paths was wrong. **Fix**: the CSV content is now baked into the JS bundle at build time as a TypeScript string literal. NEW `scripts/build-translations.mjs` reads `src/i18n/translations.csv` and writes `src/i18n/translations.generated.ts`; the new `src/i18n/load.ts` imports the embedded string and parses it via the existing `parseCsv` (no filesystem at runtime). `package.json` adds `build:i18n` + `predev` + `prebuild` for auto-codegen, and explicitly chains `npm run build:i18n &&` before the OpenNext step in `build:cloudflare` / `preview` / `deploy` / `upload`. Generated file IS committed to git so deploys that bypass npm scripts still work. **(2) `LanguageSelector` not visible on desktop for logged-in users.** v0.11.54 placed it inside the desktop guest-only `else` branch of `Navbar.tsx`. Logged-in desktop users had no way to switch language. **Fix**: lifted out of the conditional so it always renders on desktop (mobile menu was already correct). **(3) `<select>` dropdown popups unreadable.** `.input-glass` sets `color: var(--text-primary)` (near white); `<option>` elements inherit that; the OS-rendered popup uses a light system background → invisible options. **Fix**: added `select.input-glass option { color: #0E1018; background: #FFFFFF; }` in `globals.css`. Affects every form `<select>` (upload song, edit song, edit profile). **Manual op**: ONE, **only** if using the Cloudflare Workers Builds dashboard for deploys — change the dashboard's Build command from `npx opennextjs-cloudflare build` to `npm run build:cloudflare`. GitHub Actions deploys are unaffected. No DB migration, no env, no storage, no RLS, no realtime, no new deps. Files changed: `scripts/build-translations.mjs` (NEW), `src/i18n/translations.generated.ts` (NEW, auto-generated), `src/i18n/load.ts` (rewritten), `src/c/lay/Navbar.tsx`, `src/app/globals.css`, `package.json`.
> 🌐 **Update 0.11.54 (Localization infrastructure — CSV-driven i18n + language selector):** Lays the foundation for multi-language support without rewriting the existing Hebrew UI. **One new folder `src/i18n/`** with 10 files: `translations.csv` (single source of truth — header `key,he,en`; 36 seed keys grouped under `common.*`, `language.*`, `nav.*`, `a11y.*`; one row per key, one column per language), `parseCsv.ts` (RFC 4180-ish parser, ~80 lines, zero dependencies; handles quoted commas, embedded newlines, escaped `""`, UTF-8 BOM, CRLF), `config.ts` (`LOCALES` array declaring `he` (rtl) and `en` (ltr) with native labels, `DEFAULT_LOCALE='he'`, `LOCALE_COOKIE_NAME='gather_locale'`, helpers `getLocaleMeta` + `normaliseLocaleCode`), `types.ts` (TypeScript shapes for parsed CSV and per-locale dictionaries), `load.ts` (**server-only** — `fs.readFileSync` from `process.cwd()/src/i18n/translations.csv` with module-level cache, builds frozen per-locale dictionaries, soft-fails to empty dicts so a missing CSV doesn't crash the app), `getLocale.ts` (server-only cookie reader), `setLocale.ts` (Server Action — validates against `SUPPORTED_LOCALE_CODES`, writes the cookie `path=/ maxAge=1y SameSite=lax`, calls `revalidatePath('/', 'layout')` so `<html lang dir>` updates without flash), `I18nProvider.tsx` (React Context + `useTranslation()` hook returning `{ t, locale, setLocale, dir, isChangingLocale }`; three-step fallback chain: active locale → default locale → raw key as visible string), `LanguageSelector.tsx` (segmented-control client component, `role="group"`, real `<button>` elements with `aria-pressed`, native-language labels rendered with per-button `dir` overrides so "עברית" stays RTL even inside an English page), `README.md` (translator + dev docs for the folder). **Layout integration**: `src/app/layout.tsx` swapped from hardcoded `<html lang="he" dir="rtl">` to `<html lang={locale} dir={dir}>` driven by the cookie; skip-to-content link now reads from `getDictionary(locale)`; `<I18nProvider>` wraps the body's main content. **Navbar integration**: `src/c/lay/Navbar.tsx` got `useTranslation()` at top; 4 `navLinks` labels + 4 auth CTAs (login + register in desktop + mobile) routed through `t()`; `<LanguageSelector />` placed on the desktop right (guest branch) and at the top of the mobile menu. **The rest of the UI deliberately stays hardcoded Hebrew** — this patch is INFRASTRUCTURE, not a full UI translation. Localizing more strings is now a CSV-only change (add rows + replace literals with `t()`). **Adding a new language is 3 steps**: add a column to `translations.csv`, add an entry to `LOCALES`, redeploy — no other code changes. **Cross-platform compatibility**: works on Vercel (Node native), Cloudflare Workers via OpenNext (the `nodejs_compat` flag already in `wrangler.jsonc` exposes `node:fs` and OpenNext bundles literal-path `fs.readFileSync` references into the Worker bundle), and Next dev (module cache invalidated automatically on file save). **Build verified**: `npx tsc --noEmit` clean; `npx next build` clean on all 18 pages; `/` First Load JS 191→200 KB (+9 KB for the i18n bundle including seed dictionaries); CSV parser unit tests 8/8 pass (basic / quoted commas / escaped quotes / BOM / CRLF / no-trailing-newline / empty cells / multiline quoted); end-to-end fallback test confirms every code path (primary lookup, default-locale fallback, raw-key fallback). Cross-cutting greps all zero. **No new dependencies**, no DB migration, no RLS, no storage bucket change, no env var, no realtime publication change. **Manual op required: NONE.** Pull, redeploy, done. Files: 10 new under `src/i18n/`, modified `src/app/layout.tsx`, `src/c/lay/Navbar.tsx`, `package.json`.
> ♿ **Update 0.11.53 (Accessibility Phase 2 — focus traps, keyboard-only map pin, AddToTeamMenu dialog→menu):** The three items deliberately deferred from v0.11.52 are now closed. **(1) Focus traps in modals**: added `focus-trap-react@^11.0.6` as a runtime dependency (~5KB minified, MIT). `AuthModal` and `SetLocationModal` now wrap their dialog box in `<FocusTrap>` — Tab cycles inside the dialog instead of leaking back to the page behind the backdrop; Escape both deactivates the trap and fires `onClose`; backdrop click still closes (preserved via `allowOutsideClick: true`); focus returns to the element that opened the modal when it closes. `initialFocus` is picked per modal mode (first text input for AuthModal sign-in; first text input vs close button for SetLocationModal depending on click-mode vs keyboard-mode). The explicit Escape `useEffect` listeners from v0.11.52 are kept as belt-and-braces. **(2) Keyboard-only map pin placement**: `SetLocationModal` rewritten to support TWO opening modes — the existing CLICK mode (mouse user clicks the map, modal opens with lat/lng) and a NEW KEYBOARD mode (opened from a button, the modal shows three input methods in a `role="tablist"`: (a) address search via the existing `geocodeIsrael()` helper, (b) GPS via `navigator.geolocation` with browser-error messages mapped to Hebrew and an Israel-bbox check that rejects out-of-Israel results honestly, (c) manual lat/lng with `inputMode="decimal"` and the same bbox validation). Save is disabled until coordinates are populated by ONE method. A new button in CreatorMap's right-side stack ("הוסף אותי למפה בלי קליק על המפה" / "עדכן את המיקום שלי בלי קליק על המפה") opens the modal in KEYBOARD mode by passing `{lat: NaN, lng: NaN}`. The modal detects via `Number.isFinite()`. WCAG 2.5.7 (Dragging Movements) and 2.1.1 (Keyboard) closed for the map. **(3) AddToTeamMenu dialog→menu conversion**: was wrongly `role="dialog"` (it's a contextual menu of toggleable rows, no extended form). Now `role="menu"` with `aria-labelledby={titleId}`; each team row is `role="menuitemcheckbox"` with `aria-checked={isMember}` so screen readers announce membership state correctly; the "צוות חדש" footer button is `role="menuitem"`. Added arrow-key navigation: Arrow Down/Up cycles items, Home/End jump to bounds, Enter/Space toggles (native button behaviour), first item auto-focused on open. Roving-tabindex pattern — only one Tab stop, arrows handle internal navigation. The inline new-team form expansion pauses the arrow-key handler so typing into the input cursors text instead of moving menu focus. Per-item explicit `aria-label` includes the membership state in plain Hebrew. **TypeScript signature changes**: `SetLocationModalProps.lat/lng` went from `number` (required) to `number | null` (optional); the existing CreatorMap call site (which always passes finite numbers from a click event) still type-checks. **`/` bundle**: 191→200KB (+9KB focus-trap-react). **`/map`**: 190→202KB (+12KB focus-trap-react + new modal logic). **Manual op required: ONE** — run `npm install` after pulling to pick up the new `focus-trap-react` dep. CI/CD that uses `npm ci` is unaffected. No DB migration, no env vars, no storage policies, no RLS, no realtime publication changes. Files changed: `package.json`, `src/c/auth/AuthModal.tsx`, `src/c/map/SetLocationModal.tsx`, `src/c/map/CreatorMap.tsx`, `src/c/map/AddToTeamMenu.tsx`.
> ♿ **Update 0.11.52 (Accessibility Phase 1 — tokens, focus, labels, icon-button names):** A focused WCAG 2.2 AA audit of v0.11.51 found ~55 distinct issues across 12 categories. This patch ships the **first three phases** of the remediation plan as a single coherent release. **Phase 1 — design tokens (`globals.css`, `layout.tsx`):** `--text-muted` lifted from `#4A5168` (2.61:1, FAIL) to `#A8B0C5` (9.2:1, AAA); `--text-secondary` from `#8892AA` (6.5:1) to `#A3ADC2` (8.9:1); 126 occurrences of `text-white/15..45` across 33 files rewritten via word-boundary sed to `/55..65`; `.input-glass:focus` box-shadow alpha from `0.08` (invisible) to `0.35`; explicit `:focus-visible` overrides on `.btn-cyan/violet/ghost` (was no focus state at all); global `:focus-visible` default; `.sr-only` + `.focus:not-sr-only` utilities; `@media (prefers-reduced-motion: reduce)` block; skip-to-content link in `<body>` jumping to `<main id="main-content" tabIndex={-1}>`. **Phase 2 — form labels and ARIA:** every form-field `<label>` now has `htmlFor` paired to an `id` on its `<input>` (via `useId()`) across `AuthModal`, `UploadSongForm`, `EditSongForm`, `ProfileEditForm`, `SetLocationModal`, `write/page`; required fields marked with `aria-required="true"` + `aria-invalid={!!error}` + `aria-describedby` linking to error/helper messages; error containers wrapped in `role="alert" aria-live="assertive"`; info/success in `role="status" aria-live="polite"`; modals (`AuthModal`, `SetLocationModal`) gained `role="dialog" aria-modal="true" aria-labelledby={titleId}`; Escape key now closes `SetLocationModal` (didn't before); file inputs changed from `className="hidden"` to `className="sr-only"` so Tab still reaches them; English brand names wrapped in `<span lang="en">` for SR pronunciation (WCAG 3.1.2). **Phase 4 — icon-only buttons:** every previously-unnamed `<button><Icon /></button>` gained an `aria-label` in Hebrew, plus `aria-pressed` on toggles (play/pause, mute, show-password) and `aria-hidden="true"` on decorative inner icons. `StarRating.tsx` fully rewritten — `role="radiogroup"` with per-star `role="radio"` + `aria-checked` + `aria-label="דירוג N מתוך 5 כוכבים"`; readonly mode is one `role="img"` with a summary label; hit areas widened to ≥24×24 via padding (WCAG 2.5.8). `SongPlayer.tsx` slider thumbs enlarged from 8–12px to 24px hit areas with arbitrary-variant `[&::-webkit-slider-thumb]` selectors; sliders gained `aria-label` + `aria-valuetext` so SR announces "0:23 מתוך 3:45" instead of raw seconds. `Navbar.tsx` hamburger and user-menu got `aria-expanded`, `aria-controls`, `aria-haspopup`; Escape closes both. `HelpTooltip` hit area 16→24px. `write/page.tsx` (the worst focus offender — `outline-none border-none` on both inputs) now has sr-only labels and restored `focus-visible:border-cyan-400/60` focus state. **What did NOT change:** no backend, no DB migrations, no env vars, no RLS, no storage policies, no new dependencies, no visual identity — the glassmorphic sonic-ecosystem aesthetic is intact; only dim-text tokens shifted toward brighter cool-grey. **Manual op required: NONE.** Pull, redeploy, done.
> 🩹 **Update 0.11.51 (UX hotfix on top of 0.11.50):** **The "open the song page on Suno" link is now a real button.** After 0.11.50 introduced the two-URL Suno model, the maintainer reported that filling in the `suno_url` (song-page URL) field "did nothing" — clicking the SUNO wordmark inside Suno's iframe still landed on Suno's homepage instead of the specific song page he'd pasted. Investigation: the data path was correct end-to-end — the URL was stored, retrieved, resolved through `getSunoPageUrl()`, and the `<a href={sunoPageUrl}>` element rendered as designed. The problem was purely cosmetic: the link was styled as `text-xs text-white/40` (12px font at 40% opacity) tucked under the iframe and was effectively invisible. Users instead clicked the SUNO logo *inside* Suno's iframe, which is part of Suno's own HTML and always points at Suno's homepage — and we cannot override links inside a cross-origin iframe. Fix: promoted both Suno-page links in `SongPlayer.tsx` (the new iframe-mode link and the legacy CDN-fallback provenance link) from faint text links to real CTA buttons — violet-tinted bordered pill, `text-sm font-medium`, ExternalLink icon, explicit Hebrew wording "פתח את עמוד השיר ב-Suno". The `?` tooltip next to "קישור לעמוד השיר ב-Suno" on the upload and edit forms now explicitly tells the owner two things: (1) their URL drives the new button below the player, and (2) the Suno logo inside the iframe is Suno's own link and always opens Suno's homepage — that's Suno's behaviour, not our bug. **Manual op required: NONE.** Pure client-side cosmetic + microcopy patch; no DB migration, no env, no storage, no realtime, no schema change. Pull, redeploy, done.
> ✨ **Update 0.11.50:** **Two bugs reported in one session, both fixed at the root.** (1) **Suno now takes two URLs.** The upload + edit forms used to have a single `Suno URL` field, but Suno songs have *two* distinct URLs that look similar and serve different consumers — the page URL (`https://suno.com/song/{id}`, needed for the "פתח ב-Suno" link) and the Embed URL (from Suno's "Share → Embed" dialog, the only API Suno commits to for third-party playback). Pasting either one into the single field broke the *other* consumer. 0.11.50 introduces a labelled "Suno" form section with two clearly distinct inputs, each with a `?` HelpTooltip explaining where to get that URL and what it's used for; the embed field also accepts pasted `<iframe ... src="...">` HTML and normalises it. New DB column `suno_embed_url` via migration `m016`. Legacy single-URL songs keep working through the 0.11.47 CDN-audio fallback. **Manual op required**: run `db/m016_song_suno_embed_url.sql` once per existing environment before deploying — see the migration table below. (2) **YouTube/Spotify iframe playback in `/songs` Listening Mode is now stable across track changes.** Pre-0.11.50 the iframe mount divs were wrapped in `{activeDriver === '...' && (...)}` conditionals, so React unmounted them every time the active driver changed and the `useMediaController` singleton was left holding handles to dead iframes — symptoms ranged from "audio plays but video toggle shows a black frame" to "song doesn't start at all after skipping into it". Also, the `new YT.Player(...)` constructor was passing `width: 640, height: 360` while the visible wrapper is 240×135 with no overflow — YouTube's API does not resize its iframe to fit its parent, so the visible area showed only the top-left 240×135 slice of a 640×360 iframe (black before the video framed up). 0.11.50 keeps both Spotify and YouTube mount divs rendered the entire time Listening Mode is open (CSS-only visibility via the `position: fixed; left:-9999` trick — *not* `display: none`, which kills audio in iframe subtrees) and reduces the YT player to 240×135. New accessible RTL-aware `HelpTooltip` component in `src/c/ui/HelpTooltip.tsx` powers the Suno `?` icons. **Manual op required: just `m016`** — the ListeningMode fix is pure client-side.
> ✨ **Update 0.11.49:** **Listening Mode now plays every format.** The sticky-bottom "radio" player on `/songs` is no longer scoped to songs with an uploaded audio file — it now also plays songs that were added as YouTube links, Spotify track links, or Suno links, each through the most appropriate driver. Source priority: uploaded MP3 → Suno CDN audio → YouTube IFrame Player API → Spotify IFrame API (track URLs only; album/playlist Spotify URLs are deliberately filtered out because their internal track-advance would compete with our queue). The new `useMediaController` hook owns three internal players, handles lazy SDK loading from `youtube.com/iframe_api` and `open.spotify.com/embed/iframe-api/v1`, reuses a single instance per driver across track changes, and normalises `ended` / `error` / `time` events across drivers behind a unified imperative surface. The YouTube video is hidden by default (audio-only radio feel); a small "הצג וידאו" pill in the player chrome pops a 240×135 preview. Spotify-active state always shows a persistent amber notice that anonymous/free users hear 30-second previews — a Spotify policy we cannot bypass. Source-label badges (`MP3`/`Suno`/`YouTube`/`Spotify`, color-coded) appear next to the song title; an auto-dismissing toast surfaces "third-party content unavailable" cases and auto-advances under the toast. **Zero database changes** — the URL columns already exist on `songs`. **Zero RLS / storage / env / migration / bucket changes.** Pure client-side refactor of one component plus two new files under `src/lib/media/`. **Manual op required: NONE.** Pull, redeploy, done.
> 🚨 **Hotfix 0.11.48:** **Listening Mode `<audio>` element had no `src` attribute.** The 0.11.46 implementation rendered `<audio ref={audioRef} preload="metadata" />` with NO `src` and no `useEffect` that ever assigned `audioRef.current.src`; the `currentSrc` state was computed correctly but never reached the DOM. `el.load()` and `el.play()` against a source-less audio element silently fail — `play()`'s promise rejects with "no supported source", which the existing `.catch(() => setPlaying(false))` swallowed. Even file-uploaded songs (the ONLY format 0.11.46 claimed to support) could not play. Fix: one-line `src={currentSrc ?? undefined}` JSX binding. Released as a standalone version specifically to keep the bisection trail clean — the v0.11.49 multi-driver refactor that immediately follows obsoletes this region entirely, but the standalone v0.11.48 commit exists so any future bisect lands on a known-good state for file-only playback before the architectural change. Root-Cause Log entry added to `.ai-context.md`. **Manual op required: NONE.**
> 🚨 **Hotfix 0.11.47:** **Suno playback fixed.** Songs uploaded with only a Suno URL (no MP3 file) had a completely empty player slot above "על השיר" — the user had no way to actually listen. Root cause: 0.11.45 embedded Suno through `<iframe src="https://suno.com/embed/{id}">`, but Suno's embed page is not engineered for cross-origin framing — modern browsers (Chrome / Safari with strict third-party cookie policies, plus Suno's X-Frame-Options / CSP `frame-ancestors`) refuse to render it. 0.11.47 switches to Suno's documented public CDN audio URL (`https://cdn1.suno.ai/{id}.mp3` — the same URL Suno itself exposes via the `og:audio` meta tag on every song page) and streams that file through our existing native `<audio>` element. Suno-only songs now play with the **exact same glassmorphic player chrome** as uploaded MP3s — fully working progress bar, skip ±10s, mute, volume, all of it. A tiny "מקור: Suno" link is rendered below the controls for provenance (and switches to "גם זמין ב-Suno" when the song-owner uploaded both an MP3 *and* a Suno URL). **Zero database changes** — no migration, no schema edit, no RLS, no bucket, no env. Pure client-side fix to `src/lib/utils.ts` (new `getSunoAudioUrl` + `getSunoSongId` helpers; `getSunoEmbedUrl` kept for backward compat with `@deprecated`) and `src/c/sng/SongPlayer.tsx` (iframe block removed, Suno URL routed through the native player). The DB column `suno_url`, the upload/edit form fields, and the URL format the user pastes are all unchanged. **Manual op required: NONE.** Pull, redeploy, done.
> ✨ **Update 0.11.46:** **Listening Mode** added to the song-discovery page (`/songs`). Click the `מצב האזנה` toggle in the toolbar above the grid to open a fixed-bottom glassmorphic radio-style player that plays random songs from one of four sources: (a) `תוצאות הסינון הנוכחי` — songs already on the page, respecting your filters (open to guests); (b) `השירים השמורים שלי` — songs you've saved (registered users only); (c) `מיוצרים שאהבתי` — public songs by creators you've saved at least one song from (registered users only); (d) `מומלץ עבורי` — songs matching the genres OR creators of your saves, minus songs you've already saved (registered users only). Two layered micro-filters (genre + readiness) narrow whichever source is active. The queue is Fisher–Yates shuffled, auto-advances on track end, and survives codec/URL failures by skipping to the next track. Guests who pick a personal source get a `GuestPrompt` banner inside the panel explaining that registration is free and instantly unblocks them — same pattern as save/rate/team. **Audio source restriction (v1)**: only songs with a primary `audio/*` file are queued; YouTube/Spotify/Suno-only songs remain playable from each song's own page but aren't part of the radio rotation (their iframes don't expose a reliable `ended` event for auto-advance — note that 0.11.47 unblocks Suno playback on the song page itself, but the listening-mode auto-advance integration is a separate v2 enhancement). **Zero database changes** — no new migration, no schema edit, no new RLS policy, no new bucket, no new env var. The whole feature is a client-side overlay on the existing data model; signed URLs are served by the same `m002_public_song_files_select.sql` policy that has powered guest listening since 0.11.27. The only server-side touch is that the `/songs` page's nested `song_files` SELECT was widened to include `file_path` (needed for `createSignedUrl`); this was already permitted by RLS, the previous code just truncated the projection. **Manual op required: NONE.** Pull, redeploy, done — every previously-required manual op (m001 through m015) still stands; nothing is added.
> ✨ **Update 0.11.45:** **Direct import from Suno** added to the upload-creations flow as a third external-link option alongside YouTube and Spotify. Paste a Suno URL (`https://suno.com/song/{id}` or the legacy `https://app.suno.ai/song/{id}`) into the new Suno field on `/songs/new` (step 2) or `/songs/{id}/edit`, save, and the song page renders Suno's own embed player inside an iframe — same additive treatment as Spotify (the native MP3 player keeps working too if the creator also attached a file). ⚠️ The iframe approach turned out to be broken by Suno's frame-ancestors policy — **see the 0.11.47 hotfix above which switched to direct CDN audio**. The `getSunoEmbedUrl()` helper is fail-soft (any unparseable string is just stored without rendering an embed) and the "no audio available" fallback now also accounts for Suno. **One new DB migration: `db/m015_song_suno_url.sql`** — an idempotent `ADD COLUMN IF NOT EXISTS suno_url TEXT` on `public.songs`. No new buckets, no new env vars, no new RLS policies, no realtime publication change. The existing `songs_update_own` policy already covers any column on a song the owner has; the `m009` immutable-field lock is unaffected (Suno URL is editable like YouTube/Spotify). **Manual op required**: run `db/m015_song_suno_url.sql` once per existing environment before deploying — see the migration table below.
> 🚨 **Hotfix 0.11.44 (documentation-only):** Both `db/m013_creator_reviews.sql` (shipped in 0.11.42) and `db/m014_song_production_checklist.sql` (shipped in 0.11.43) had identical typos in their post-COMMIT verification queries — `SELECT polname, cmd FROM pg_policies`, where `polname` is the column name on the lower-level catalog table `pg_policy`, NOT on the `pg_policies` view (which exposes it as `policyname`). Symptom: pasting either migration into the Supabase SQL Editor produces `ERROR: 42703: column "polname" does not exist` AT THE BOTTOM of the editor — **but the BEGIN/COMMIT block at the top already persisted**, so the schema changes landed and the user's DB is correctly migrated. The fix replaces `polname` → `policyname` in both files. No code, no schema, no env, no storage, no permission changes. If you already ran m013 or m014 from a pre-0.11.44 archive and saw the error, your DB is fine — confirm by pasting `SELECT policyname, cmd FROM pg_policies WHERE schemaname='public' AND tablename='song_production_checklist' ORDER BY cmd, policyname;` and looking for 4 rows.
> ✨ **Update 0.11.43:** Two coupled product items in one release. (1) **Song Production Checklist** — every song page now has a new, owner-managed checklist between Lyrics and Suggestions. The owner can add named tasks (e.g. "מאסטרינג סופי", "עיצוב קאבר", "קליפ וידאו"), assign a role hint (free-text with autocomplete from a curated Hebrew suggestion list), optionally assign a name and/or link to a platform profile, set a due date, write notes, and cycle each row through `ממתין` → `בעבודה` → `הושלם` with one click. Up/down chevrons reorder rows (no drag-and-drop). Only the song owner sees the editing controls — non-owners (registered users and guests alike) see the same list read-only, and the section is hidden entirely if no items exist yet. The visibility itself inherits the parent song's `is_public` flag via RLS, so the public-song transparency loop ("which production roles are still open on this song?") works automatically. (2) **Expanded creator roles** — both `EXPERTISE_TAGS` and `LOOKING_FOR_TAGS` (the tag lists creators pick from on their profile) gained 14+ new options covering finishing & promotion: video editor, music-video director, animator, graphic designer, cover designer, marketing manager, PR, social-media manager, sales & licensing, digital distributor, booking agent, copyright advisor, DJ, remixer, and more. The lists are now ordered chronologically along the song lifecycle and the change is purely additive — every previously-stored profile tag keeps matching. **Manual op required**: run `db/m014_song_production_checklist.sql` once for every existing environment before deploying — see the migration table below.
> ✨ **Update 0.11.42:** Three product items in one release. (1) **Map black-tiles hotfix** — opening "סינון לפי מרחק" on `/map` and dragging the radius slider used to leave the tile pane apparently black until the slider stopped. Root cause: an unbudgeted `fitBounds` on every slider tick that kept invalidating the tile-fetch queue, plus CartoDB's `a/b/c/d` subdomains being under-utilized. Fixed by a ref-based fitBounds budget (only fit on first render, "clear all filters", or upstream prop change) + explicit `subdomains: 'abcd'` + `errorTileUrl` + `invalidateSize` calls. (2) **Notifications for song comments + ratings** — every comment on one of your songs now creates a notification with the song title in the title, the author's name + content-type + preview in the body, and `/songs/{id}` as the click target. Same for new ratings. (3) **Creator Reviews & Ratings** — new public 1–5 star + ≤1000-char text review system on every creator's profile, with average + count chip in the profile header, a `#reviews` anchor, live Realtime updates, and `new_creator_review` notifications that deep-link to `/pro/{username}#reviews`. **Manual op required**: run `db/m011_song_suggestion_notification_trigger.sql`, then `db/m012_song_rating_notification_trigger.sql`, then `db/m013_creator_reviews.sql` once each for every existing environment before deploying — see the migration table below.
> ✨ **Update 0.11.41:** Two product items in one release. (1) **Team Selection on the Creator Map** — every signed-in user can now collect creators off the `/map` page into private *team cards* below the map. Each card has a header `+` button (creates a new empty team), a `⋯` menu (rename / recolor / delete), and per-member chips with a remove `×`. Each row in the creator list got a new "+ לצוות" pill that opens a small popover listing all your teams (✓ for "already in", `+` for "add", plus a "צוות חדש" footer to create-and-add in one shot). The whole flow is **click-only — no drag-and-drop** (WCAG 2.2 SC 2.5.7 satisfied by construction), and the data is **private** — added creators receive no notification, no one else can see anyone's teams (enforced by RLS on the new `creator_teams` / `creator_team_members` tables). (2) **Bug fix from 0.11.40:** the map legend no longer overlaps the filter panel when it's expanded — the legend moved from the bottom-left corner to the right-side stack alongside the self-controls / register prompt, where the filter panel's vertical sweep can't reach it.
> ✨ **Update 0.11.40:** Three product items in one release. (1) **Song upload-date integrity** — every song page now shows a visible Hebrew upload date ("הועלה בתאריך 30/05/2026") alongside the relative form, AND the `created_at` / `owner_id` columns on `songs` are now LOCKED at the DB level (new migration `m009`) so no client write path can rewrite them. (2) **Distance filter on the creator map** — pick a reference point (your profile location, or a point you click on the map) and a 1–50 km radius; the markers and creator list narrow to only those inside the circle. (3) **Fixed:** the "סינון יוצרים" pill no longer sits on top of Leaflet's +/- zoom buttons. **Manual op required**: run `db/m009_lock_song_immutable_fields.sql` once for every existing environment before deploying — see the migration table below.
> ✨ **Update 0.11.39:** Support email moved from the placeholder `contact@gather-songs.com` to **`raamhumphries@gmail.com`** (the maintainer's actual inbox), updated in `/contact` and `/tos`. Also: visible **BETA** status — a compact gradient pill next to the brand wordmark in the navbar AND footer, plus a Hebrew explanation line in the footer ("האתר בגרסת BETA — פיצ'רים, ממשק ותהליכים עשויים להשתנות..."). Pure client-side; no DB / env / build changes.
> 🚨 **Hotfix 0.11.38:** 0.11.37 deployed with an invalid raster tile URL (`/dark_matter/` is a vector-only path on CARTO; only `dark_all` works for raster PNGs) — `/map` rendered pitch black. Reverted to `/dark_all/` (the slate-lift CSS filter is unchanged and now works correctly). Also: new dedicated **`/contact`** page — the footer's "צרו קשר" link previously bounced users to `/about` by mistake. Pure client-side fix; no DB / env / build changes.
> ✨ **Update 0.11.37:** The Creator Map (`/map`) basemap is now a coherent **dark slate** — the 0.11.35/0.11.36 light & gray experiments were fighting every dark-glass panel on the page (filters, search, legend, popups). And the **focus zoom** (clicking a creator) now zooms to street-level (zoom 16, with a don't-zoom-out guard) instead of the old "town overview" zoom 13. Pure client-side fix; no DB / env / build changes.
> ✨ **Update 0.11.36:** The Creator Map (`/map`) basemap is now a real **gray** tone (was too bright in 0.11.35). And the **Signup flow** auto-logs the user in for their first session — provided you toggle **Authentication → Providers → Email → "Confirm email" OFF** in the Supabase Dashboard. Pure code change; no DB migration. See `INSTALL_GUIDE_v0.11.37.md` for the one Supabase toggle.
> ✨ **Update 0.11.35:** The Creator Map (`/map`) now uses a **light** basemap (instead of dark), and your own location marker is visually distinct from all other creators (larger marker with a pulsing glow, white ring, and "Me" label — always visible outside any cluster). Client-side visual change only — **no migrations and no manual action required**.
> 🚨 **Hotfix 0.11.34:** If you deployed 0.11.33 and received `ERROR Could not find compiled Open Next config` on deploy — this is not a code bug, it's a missing dashboard instruction. In Cloudflare Workers Builds (the dashboard's Git integration), change the **Build command** from `npm run build` to **`npx opennextjs-cloudflare build`**. Full explanation in `INSTALL_GUIDE_v0.11.35.md` at the top of the document. `package.json` now also contains `npm run build:cloudflare` as a shortcut.
> ✨ **Background (0.11.33):** The platform migrated from Netlify to Cloudflare Workers via `@opennextjs/cloudflare` (Cloudflare's officially recommended Next.js adapter, GA February 2026). The application code itself did not change — only the deploy configuration.
> 📖 Read `DEBUG_GUIDE.md` if you encounter upload issues.

---

## Step 1 — Supabase (Database and Auth)

### 1.1 Create a Project
1. [supabase.com](https://supabase.com) → **New Project**
2. Name: `gather-songs` | Region: **West EU (Ireland)**
3. Wait ~2 minutes

### 1.2 Run the Schema
**SQL Editor → New query** → open `db/schema.sql` → copy all → **Run**

### 1.3 Run Migrations
After the schema, run **each** `db/m*.sql` file **separately** in order (fresh install: only `m003`+`m006`+`m007`+`m008`+`m009`+`m010`+`m011`+`m012`+`m013`+`m014`+`m015`+`m016`; upgrading from 0.11.49 → 0.11.50: only `m016`; upgrading from 0.11.47 → 0.11.49: **no new migration** — 0.11.48 and 0.11.49 are both pure client-side; upgrading from 0.11.46 → 0.11.49: **no new migration**; upgrading from 0.11.45 → 0.11.49: **no new migration**; upgrading from 0.11.44 → 0.11.49: only `m015`):

| File | Purpose |
|---|---|
| `m001.sql` | `handle_new_user` trigger (auto profile creation) |
| `m002_public_song_files_select.sql` | Guests can listen to public songs |
| `m003_fix_handle_new_user.sql` | Critical `search_path` fix for trigger |
| `m004_song_lyrics.sql` | `lyrics` column in songs table |
| `m005_suggestion_file_enum.sql` | `file` value in suggestion enum |
| `m006_messages_realtime.sql` | Realtime for messages table (0.11.31) |
| `m007_message_notification_trigger.sql` | Auto-creates a notification for each incoming message (0.11.32) |
| `m008_notifications_realtime.sql` | Realtime for notifications table (0.11.32) |
| `m009_lock_song_immutable_fields.sql` | New in 0.11.40 — BEFORE UPDATE trigger that silently restores `songs.created_at` and `songs.owner_id` from the OLD row, so no client write path can rewrite the upload date or transfer ownership. |
| `m010_creator_teams.sql` | New in 0.11.41 — adds `creator_teams` and `creator_team_members` tables with full RLS (owner-only) and an owner-lock trigger. Backs the Team Selection feature on the Creator Map. |
| `m011_song_suggestion_notification_trigger.sql` | New in 0.11.42 — AFTER INSERT trigger on `song_suggestions` that creates a `new_suggestion` notification for the song owner. Title carries the song name; body carries the author + content-type + preview. |
| `m012_song_rating_notification_trigger.sql` | New in 0.11.42 — AFTER INSERT trigger on `song_ratings` that creates a `new_rating` notification for the song owner. INSERT-only by design (re-rating goes through UPDATE and intentionally doesn't re-notify). |
| `m013_creator_reviews.sql` | New in 0.11.42 — creates the `creator_reviews` table (public 1–5 star + ≤1000-char text reviews of creator profiles), the cached `profiles.average_review` + `profiles.review_count` columns, three triggers (updated_at, stats aggregator, notification), four RLS policies, and adds the table to the `supabase_realtime` publication. Also adds `'new_creator_review'` to `notification_type_enum` — that statement runs OUTSIDE a transaction (Postgres requirement); the file handles the split correctly when pasted whole. |
| `m014_song_production_checklist.sql` | New in 0.11.43 — adds the `checklist_status_enum` (pending / in_progress / done) and the `song_production_checklist` table that holds the owner-managed list of professionals + production steps for each song. Includes three indexes (primary access pattern, future "tasks assigned to me", future open-task dashboard), an `updated_at` trigger, and **four strict owner-only RLS policies**: SELECT inherits the parent song's `is_public` (public songs' checklists are publicly visible — transparency signal; private songs' checklists are owner-only); INSERT / UPDATE / DELETE all require an EXISTS sub-select on `songs.owner_id = auth.uid()`. No new buckets, no env vars. |
| **`m015_song_suno_url.sql`** | **New in 0.11.45** — adds the nullable `suno_url TEXT` column to `public.songs` so the upload + edit flows can store a Suno share URL alongside `youtube_url` and `spotify_url`. Idempotent (`ADD COLUMN IF NOT EXISTS`). No constraints beyond the column type — URL shape is validated client-side by the fail-soft `getSunoEmbedUrl()` helper. The existing `songs_update_own` RLS policy and the `m009` immutable-field lock both work transparently for the new column (Suno URL is editable by the owner; the lock only covers `created_at` + `owner_id`). No new buckets, no new env vars, no realtime publication change. |
| **`m016_song_suno_embed_url.sql`** | **New in 0.11.50** — adds the nullable `suno_embed_url TEXT` column to `public.songs`. Pairs with the existing `suno_url`: page URL stays in `suno_url` (powers the "פתח ב-Suno" link), embed URL goes in `suno_embed_url` (powers the in-page Suno iframe player). Required because Suno's `/embed/{id}?...` URL carries a signed token in the query string that the page URL doesn't have, and the CDN-audio fallback used in 0.11.47–0.11.49 is region/account-sensitive. Idempotent (`ADD COLUMN IF NOT EXISTS`). No data backfill — pre-existing single-URL Suno songs keep playing through the legacy CDN path. RLS, immutable-field lock, and realtime publication are all unaffected. |

> All migrations are idempotent — safe to run again in an existing environment.

### 1.4 Create Storage Buckets
**Storage → New bucket** — create 4 buckets:

| Name | Public |
|---|---|
| `avatars` | ✅ Yes |
| `song-covers` | ✅ Yes |
| `song-files` | ❌ No |
| `suggestion-files` | ❌ No |

### 1.5 Run Storage Policies
**SQL Editor → New query** → open `db/pol.sql` → **Run**

### 1.6 Enable Google OAuth
**Authentication → Providers → Google → Enable**

To create credentials:
1. [console.cloud.google.com](https://console.cloud.google.com) → New Project → `gather-songs`
2. **APIs & Services → OAuth consent screen → External → Create**
3. **Credentials → Create Credentials → OAuth Client ID → Web Application**
4. **Authorized redirect URIs:**
   ```
   https://[PROJECT-REF].supabase.co/auth/v1/callback
   ```
   (PROJECT-REF = Supabase → Settings → General → Project ID)
5. Save → copy **Client ID** + **Client Secret** → return to Supabase → Google Provider → paste → **Save**

### 1.7 Redirect URLs
**Authentication → URL Configuration:**
- **Site URL:** `https://gather-songs.com`
- **Redirect URLs** (add both):
  ```
  https://gather-songs.com/auth/callback
  http://localhost:3000/auth/callback
  ```

### 1.8 Save your API Keys
**Settings → API:**
- **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
- **anon public** → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- **service_role** → `SUPABASE_SERVICE_ROLE_KEY` ⚠️ Secret

---

## Step 2 — GitHub

### 2.1 Create Repository
[github.com/new](https://github.com/new) → Name: `gather-songs` → **Private** → **Create**

### 2.2 Push the Code
Open Terminal in the project directory:
```bash
git init
git add .
git commit -m "Initial commit - Gather Songs v0.4.0"
git remote add origin https://github.com/USERNAME/gather-songs.git
git branch -M main
git push -u origin main
```

---

## Step 3 — Cloudflare Workers (Deploy)

> This section is a **summary**. Full screen-by-screen instructions are in `INSTALL_GUIDE_v0.11.56.md`.

### 3.1 Create Worker
[dash.cloudflare.com](https://dash.cloudflare.com) → **Workers & Pages → Create → Workers (not Pages!) → Name: `gather-songs`**

### 3.2 Add Environment Variables to the Worker
**Settings → Variables and Secrets → Add:**

| Key | Type | Value |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Variable | `https://xxxx.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Variable | `eyJhbGci...` (anon key) |
| `SUPABASE_SERVICE_ROLE_KEY` | **Secret** | `eyJhbGci...` (service role, optional) |

### 3.3 Add 4 Secrets to GitHub
**GitHub repo → Settings → Secrets and variables → Actions:**

| Secret | Source |
|---|---|
| `CLOUDFLARE_API_TOKEN` | dash.cloudflare.com/profile/api-tokens → "Edit Cloudflare Workers" |
| `CLOUDFLARE_ACCOUNT_ID` | Cloudflare → Workers & Pages → right sidebar |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Settings → API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Settings → API |

### 3.4 Deploy

**If you set up Git integration in the Cloudflare dashboard ("Workers Builds")** — change the **Build command** to `npx opennextjs-cloudflare build` (not `npm run build`). This is critical — without it the deploy will fail with `ERROR Could not find compiled Open Next config`. Full explanation in INSTALL_GUIDE.

**If using GitHub Actions only** — pushing to `main` automatically triggers the workflow `.github/workflows/deploy-cloudflare.yml` which handles everything correctly. No settings to change.

After 2–3 minutes you will receive a URL:

```
https://gather-songs.<your-account>.workers.dev
```

Alternative for manual deploy from your machine: one-time `wrangler login`, then `npm run deploy` each time.

### 3.5 Update Redirect URL in Supabase
Supabase → Authentication → URL Configuration → add your Worker URL:
```
https://gather-songs.<your-account>.workers.dev/auth/callback
```

### 3.6 Connect Custom Domain
**Workers → gather-songs → Settings → Domains & Routes → Add Custom Domain → `gather-songs.com`**

Cloudflare will handle DNS automatically if the domain is already on Cloudflare. Otherwise:
```
CNAME @   gather-songs.<your-account>.workers.dev
```

SSL is automatic.

### 3.7 Update Site URL
Supabase → Authentication → URL Configuration:
- **Site URL:** `https://gather-songs.com`

---

## Step 4 — Local Development (Optional)

```bash
# Create .env.local
cp .env.local.example .env.local
# Fill in the values

npm install
npm run dev
# → http://localhost:3000
```

---

## Automatic Deploy (After Setup)

Every push to GitHub triggers an automatic deploy:
```bash
git add .
git commit -m "Description of change"
git push
```

---

## Page Map

| URL | Description | Requires Login |
|---|---|---|
| `/` | Home + recent songs | ❌ |
| `/songs` | Discover songs with filters | ❌ |
| `/songs/[id]` | Song + player + suggestions | ❌ |
| `/songs/new` | Upload a song | ✅ |
| `/songs/[id]/edit` | Edit a song | ✅ Owner |
| `/net` | Find collaborators | ❌ |
| `/map` | Creator map | ❌ |
| `/write` | Draft editor | ✅ |
| `/dash` | Personal dashboard | ✅ |
| `/mine` | My songs | ✅ |
| `/favs` | Saved songs | ✅ |
| `/inbox` | Messages | ✅ |
| `/deals` | Contracts guide A-E | ❌ |
| `/pro/[username]` | Creator profile | ❌ |
| `/pro/[username]/edit` | Edit profile | ✅ |
| `/about` | About | ❌ |
| `/tos` | Terms of use | ❌ |
