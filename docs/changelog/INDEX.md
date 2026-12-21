# 📝 Changelog — INDEX

> One-line summary per release, newest at top. Full release notes
> live in per-version files (`v0-11-82.md`, `v0-11-81.md`, …).
>
> **Handoff / install guides**: the per-release pairs that used to be
> deleted now live in [handoffs/](./handoffs/INDEX.md) (v0.11.152) — the
> footers of the entries below link there.
>
> **Archives**: releases pre-0.11.60 are consolidated in
> [archived/pre-0-11-60.md](./archived/pre-0-11-60.md) (renamed from
> `CHANGELOG_archive_pre_0_11_60.md` during v0.11.82 docs reorg).
> Quick-Index rows 0.11.71 → 0.11.25 (with rich per-release
> summaries from `.ai-context.md`) live in
> [archived/2026-q2-quick-index.md](./archived/2026-q2-quick-index.md).
>
> _Split from `CHANGELOG.md` during v0.11.82 docs reorg per_
> _Convention #22 — no content was shortened; all detail preserved_
> _verbatim in per-version files. The v0.11.79 entry was_
> _reconstructed from the Quick Index row (see_ [v0-11-79.md](./v0-11-79.md) _for the "why" banner)._

---

## Active release entries (0.11.60 → 0.11.155)

| Version | Date | Title | File |
|---|---|---|---|
| **0.11.155** | 2026-12-21 | D-8: the signup guard restored — m034 rewrote `handle_new_user()` without the `EXCEPTION` handler m003 added after a real signup outage, while claiming the function was unchanged. `m038` / **OT-29** puts it back (m034's body otherwise verbatim); m034 gets a correction note, comment only. Tested behaviourally, with a negative control that restores m034's version and watches the signup fail | [→](./v0-11-155.md) |
| 0.11.154 | 2026-12-21 | D-6 (2/2): every RLS invariant is tested — the remaining 13 filled in, 17 passing against Postgres 16 in CI, the v0.11.77 stubs gone. Each deny has a third member or a positive half beside it. Found: the author of a suggestion loses it when the song is unpublished (`song_suggestions_select` has no `author_id` branch — deferred for the owner), and that the @handle stopped coming from the email at m034 | [→](./v0-11-154.md) |
| 0.11.153 | 2026-12-20 | D-6 (1/2): RLS tested on a real Postgres — `db/test/harness.sql` + `apply.sh` build the database from the project's own SQL on a `postgres:16` service container (26 tables, 98 policies, no secrets, runs on Dependabot PRs); the first three of the 16 skipped security tests now run, including a negative control that proves the hiding comes from the policy's condition | [→](./v0-11-153.md) |
| 0.11.152 | 2026-12-20 | DOC-1: the handoff archive — the ten guides that changelog footers link to, recovered from the commits that deleted them into `docs/changelog/handoffs/` with an INDEX; Convention #23 step 6 now `git mv`s instead of deleting. 55 broken links → **0**, the first clean link check since v0.11.82 | [→](./v0-11-152.md) |
| 0.11.151 | 2026-12-20 | SEC-3: the dependency backlog — `npm audit fix` + `happy-dom` 15 → 21 (the reachable critical); the `@opennextjs/cloudflare` cluster refused because npm's "fix" is a downgrade to 0.2.1 (**Convention #34**), the vitest cluster deferred. QA-2: `.github/workflows/ci.yml` runs tsc, lint, tests and build on every PR, with placeholder env vars so Dependabot's PRs are checked too. CHK-1 confirmed | [→](./v0-11-151.md) |
| 0.11.150 | 2026-12-18 | CRS-2: publish time and suggestion count on the song card — a relative `<time>` under the creator and a suggestion count (zero included) in the footer, on every song grid; `suggestion_count:song_suggestions(count)` in the card's own query (`src/lib/songCardStats.ts`), under RLS, no SQL | [→](./v0-11-150.md) |
| 0.11.149 | 2026-12-18 | A11Y-1: image descriptions for screen readers — `songs.cover_alt`, `profiles.avatar_alt` / `cover_alt` (`m037`, OT-28, with the column grant m034 requires); an optional field under every uploaded image; the song card's cover is decorative without one. Squash-merge as Convention #33; no E2E as the test strategy; the mentor file's new opening | [→](./v0-11-149.md) |
| 0.11.148 | 2026-12-18 | CRS-1: follow other members — `user_follows` + `follow_stats()` + a `new_follower` trigger (`m036`, OT-27); a Follow button on profiles and the song page, public counts, private lists on `/following`, "only people I follow" on `/songs`, a dashboard card; a hidden h1 for `/write` | [→](./v0-11-148.md) |
| 0.11.147 | 2026-12-18 | The course files — `CLAUDE.md` with the workflow cycle, a `code-reviewer` subagent, `specs/product.md` (incl. why the browser talks to Supabase directly), `specs/stage-1.md` with a screen diagram, `specs/stage-1-checks.md` run on the live site; and SEC-2: the `suggestion-files` read policy let any signed-in member read and list every attachment, fixed by `m035` (OT-26, §0.11.147-A, Convention #32) | [→](./v0-11-147.md) |
| 0.11.146 | 2026-12-17 | PW-2: the recovery link that came back in a fragment — v0.11.144 routed recovery from `/auth/callback` by `exchangeCodeForSession`'s `redirectType`, which only exists in the `?code=` shape; Supabase returned `#access_token=…&type=recovery`, a fragment no server route can see, so the reader was signed in on the home page with nothing to type a password into. Recovery is now recognised three ways: `redirectType`, a one-hour `gather_pwreset` cookie read by the callback, and `<PasswordRecoveryWatcher>` on the fragment and the `PASSWORD_RECOVERY` event | [→](./v0-11-146.md) |
| 0.11.145 | 2026-12-17 | The dashboard's "הצעות שנשלחו" card opened "השירים שלי" — it counts the suggestions the member wrote on OTHER people's songs, so the page it opened could never hold one; the missing page was built: `/sugg` ("ההצעות ששלחתי") lists them newest first with the song, the owner, the type and what was written, paged in the database, gated and guided like every other member page (§0.11.145-A) | [→](./v0-11-145.md) |
| 0.11.144 | 2026-12-17 | PW-1: password reset actually resets the password — the reset email's `redirectTo` dropped its `?next=` query string, which Supabase's Redirect URLs allow list was rejecting (sending the reader to a scheme-less Site URL and from there to a Supabase JSON error page), and the new `/auth/reset-password` screen gives the recovery link somewhere to land: `updateUser({ password })` existed nowhere before, so the link only ever signed people in with the password they had forgotten | [→](./v0-11-144.md) |
| 0.11.143 | 2026-12-13 | U-9: the @handle is chosen by the member — a neutral placeholder at sign-up instead of the email local-part, a prompt after the first sign-in, a card in the profile editor with an explanation on every step, the old address forwarded or severed by the member's own choice (owner-only history, 90-day quarantine, look-alike refusal); m034 / OT-23 also replaces the blanket UPDATE on `profiles` with column-level grants, which closes the handle free-for-all and the self-written review average | [→](./v0-11-143.md) |
| 0.11.142 | 2026-11-25 | BH-1b: finding "Behind the song" — a line under the lyrics in the upload form (probes m033), an owner card under the player while it's empty ("Not now" per song, localStorage), the edit page's link moved under the lyrics, messages by situation (no lyrics / a song from a link / a writer's lyrics) | [→](./v0-11-142.md) |
| 0.11.141 | 2026-11-25 | BH-1: "Behind the song" — a song-page tab with the story (how it was born / line of thought / images) and explained lines (inline disclosure under the lines), an owner-only `/songs/[id]/behind` page; notes anchored to the text of their lines + occurrence, orphans kept for the owner; a version of someone's lyrics shows the writer's notes; m033 / OT-22 | [→](./v0-11-141.md) |
| 0.11.140 | 2026-11-23 | MIX-1: /songs in a per-visit mixed order — seed `?mix=` → a pivot in the UUID order + direction, read as one or two id ranges after two head counts (no SQL), kept by paging / Back / refresh / filters, new each visit; "מעורבב / החדשים קודם" switch; search and filters stay newest first; §0.11.140-A (the toggle dropped the seed — `withLiveMix`) | [→](./v0-11-140.md) |
| 0.11.139 | 2026-11-23 | QA-1: lint runs again — `eslint.config.mjs` (Next 16 flat config), `npm run lint` = `eslint .`, 54 errors → 0 (inner components → render functions, `any` → `unknown`, clock read in the effect, unused code / directives removed; media-controller DOM writes and the checklist's `t` kept with reasons); `set-state-in-effect` a warning (Convention #3), map untouched; Convention #28; §0.11.139-A | [→](./v0-11-139.md) |
| 0.11.138 | 2026-11-23 | SRV-1: /songs and /net filter and page on the server — `range` + `count` + a pager (only the newest 48 / 60 were reachable), `/net` role / looking-for as inner joins and "open" as a column filter (the id lists were cut at 1,000 / 500, §0.11.138-A), `/songs` search sanitised + unknown enum values ignored + search box debounced with `replace` (§0.11.138-B), filter chips at module level with `aria-pressed`; the map documented only (MAP-S1 … S3, operator's choice); lint not running recorded (QA-1) | [→](./v0-11-138.md) |
| 0.11.137 | 2026-11-22 | IMG-1: uploaded images shrunk in the browser (`src/lib/imageShrink.ts`) — song cover ≤ 1200 px and avatar ≤ 512 px as JPEG (resvg in the link previews can't draw WebP), banner ≤ 1600 px WebP; originals kept for GIF / SVG / HEIC / failures / no gain; OT-21 (enable Cloudflare R2 + two buckets) on the batch day | [→](./v0-11-137.md) |
| 0.11.136 | 2026-11-22 | Fewer server errors (§0.11.136-A, ≈8% 5xx were "Worker exceeded CPU time limit"): `worker.ts` wraps the OpenNext worker — bot probes → 404 before Next.js, link previews edge-cached 15 min and guest page loads 60 s (Workers Cache API, never for signed-in members or RSC requests); the middleware skips Supabase for guests (SC-3 first step); OT-20 optional WAF rule; IMG-1 (WebP uploads) recorded | [→](./v0-11-136.md) |
| 0.11.135 | 2026-11-22 | SC-12: storage alerts — `storage_room(bytes)` (m032 / OT-19) asked before every upload; a member sees "try again later" only when their files don't fit (10 MB reserve), the operator gets an in-app alert at 70% / 90% / refused; never blocks before m032 or on an error; the capacity estimate updated with real Cloudflare + Supabase numbers; R-3 / R-4 move to m033 / m034 | [→](./v0-11-135.md) |
| 0.11.134 | 2026-11-21 | SEC-1: Next.js 16.4.2 → 16.4.6 (moderate advisories) + OpenNext 1.20.18 — tested first in a separate worktree (tsc, tests, next + Cloudflare builds, the Worker under wrangler, 25 routes + clicks identical to the current version), then applied; no code changes | [→](./v0-11-134.md) |
| 0.11.133 | 2026-11-21 | CV-2: the song owner picks the cover style — nine styles in the genre's colour + "another variation" + "back to automatic", only in the upload form (media step; the new id is made in the browser so the saved cover is the previewed one) and the owner-only edit page; m031 (OT-18; owner-only by RLS, checked on Postgres 16), works before it via `withCoverColumns`; R-3 / R-4 move to m032 / m033 | [→](./v0-11-133.md) |
| 0.11.132 | 2026-11-21 | CV-1: every song without an image gets its own generated cover — colour family from the genre, one of nine music-inspired styles + shade + details from the song id (deterministic, ~4.5 KB SVG data URI, no title, an upload still wins); card, song page, search, profile credits, keep listening, dashboard open calls, listening strip and link previews (`src/lib/covers/`, `SongCover`); stage 2 (owner picks the style) spec'd in `docs/design/song-covers.md` | [→](./v0-11-132.md) |
| 0.11.131 | 2026-11-03 | SC-1: the map reads every creator, not only the first 1,000 (Supabase row cap) — `fetchAllRows` pages only past a full page, same single query below it; details read in chunks of 200 ids (`src/lib/fetchAllRows.ts`); map client untouched | [→](./v0-11-131.md) |
| 0.11.130 | 2026-11-02 | The rights record, R-2: free RFC 3161 timestamps (FreeTSA, DigiCert fallback; only the row hash leaves the site) asked after each change by `POST /api/rights/stamp` and kept by `attach_rights_timestamp()` (m030 / OT-17, once, own rows only); "outside timestamp" in the history; "download the record" JSON with how to check it (`src/lib/tsa.ts`, `rightsStamp.ts`, `recordExport.ts`, `RecordDownload`) | [→](./v0-11-130.md) |
| 0.11.129 | 2026-11-02 | M-1: boundaries on the map — 235 cities / councils at every zoom + 925 settlements of the regional councils from zoom 10 (Ministry of Interior statutory boundaries), every name without overlaps, and "City / local authority" in the map filters with a council's settlements (by map location, buttons with counts); built beside the map (Convention #27); generator `scripts/build-boundaries.mjs` | [→](./v0-11-129.md) |
| 0.11.128 | 2026-11-02 | The map: filter by services and professional details — beside the map, not inside it (new files: `mapDetails.ts`, `useMapDetailFilter.ts`, `MapDetailFilters.tsx`; the existing map files got only added lines); Convention #27: the map works, never restructure or "optimise" it | [→](./v0-11-128.md) |
| 0.11.127 | 2026-11-02 | Role-based profiles, stage 3 in partner search (P-4, no new SQL): a chosen role opens its services and professional details as filters (`svc=` / `d_<field>=`, JSON containment on m028's columns, a list field as a list); cards show the services; works before m028; the map follows in 0.11.128 | [→](./v0-11-127.md) |
| 0.11.126 | 2026-11-02 | Role-based profiles, stage 2b (P-3, no new SQL — m028's `services`): services as cards ("מה אני עושה", 26 codes by role; turnaround / remote / note) with an editor of switches; "request a quote" — visible choices → an inbox draft (`?text=`, multi-line composer); a bar of section links for two-family profiles; the operator's batch day (`docs/operator-tasks/WORKDAY.md`) + OT-4 guide | [→](./v0-11-126.md) |
| 0.11.125 | 2026-11-02 | The rights record, R-0 + R-1: honest wording (no "clear ownership" / "copyright protection"; `/deals#intent` — the type is a declared intent, not legal protection); a default contract type on the profile (public, with its change history) that fills in new songs; visible choices + "?" for the type; a change asks why; everything recorded in an append-only, hash-chained `rights_log`; one migration m029 (OT-16), works before it runs; §0.11.125-A (dialog trapped by `.glass`) | [→](./v0-11-125.md) |
| 0.11.124 | 2026-10-21 | Role-based profiles, stage 2a: the main role + professional details (switches and visible choices per role — voice type, instruments and level, turnaround, studio, remote…) in the profile editor, shown as a facts strip on the profile; one migration m028 (OT-15; also the services column for 2b), works before it runs | [→](./v0-11-124.md) |
| 0.11.123 | 2026-10-21 | Role-based profiles, stage 1 (no migration): the roles pick a family — artists lead with their songs, service providers with the work they did on others' songs, then reviews; roles under the name; the contact button worded by role ("בקשת הצעה", "הזמינו לסשן"…) | [→](./v0-11-123.md) |
| 0.11.122 | 2026-10-21 | The map fixed for good (no tile basemap — coastline + city names shipped with the site; legend under the map): glass was see-through site-wide since Next 16 (§0.11.122-A, CSS order); filters own the map while open — phone bottom sheet, desktop panel inside the map, other overlays hidden, pick closes/reopens (§0.11.122-B) | [→](./v0-11-122.md) |
| 0.11.121 | 2026-10-21 | K-3: the partner approves or comments on the agreement saved on the song (owner picks the partner; an edit cancels approvals; owner + partner only; notifications); one migration m027 (OT-14, after OT-13) | [→](./v0-11-121.md) |
| 0.11.120 | 2026-10-21 | K-2: the agreement saved on the song (owner-only save / edit / remove in the builder; read-only "Agreement" tab on the song page; contract type follows it); one migration m026 (OT-13), works before it runs | [→](./v0-11-120.md) |
| 0.11.119 | 2026-10-21 | The open call on the map (popup, list, filter; reads m025, no new migration) + role names in English on /en/map and /en/net (§0.11.119-A) + popup contrast | [→](./v0-11-119.md) |
| 0.11.118 | 2026-10-21 | An open call on a song (#7): owner picks up to 3 roles + a note under the player; card line + /songs filter (`?call=1`); "open calls for you" on the dashboard; one migration m025 (OT-12), works before it runs | [→](./v0-11-118.md) |
| 0.11.117 | 2026-10-21 | Partner-search (`/net`) filters on phones: a "סינון" button opens them in a bottom sheet (accessible dialog, `MobileFiltersDrawer`); before, phones could not filter (§0.11.117-A) | [→](./v0-11-117.md) |
| 0.11.116 | 2026-10-21 | "קצת עליי" (U-7: short line under the name, asked on the dashboard and in the editor) + "open to collaborate" (badge, /net filter); one migration m024 (OT-11), works before it runs | [→](./v0-11-116.md) |
| 0.11.115 | 2026-10-21 | "Build an agreement for this song": song page → /deals builder preset to the song's type and title; a saved draft is never replaced silently; new task U-7 ("קצת עליי") on the status board | [→](./v0-11-115.md) |
| 0.11.114 | 2026-10-21 | "Matches for you" on the dashboard: people looking for what I do, and people who do what I'm looking for (expertise ↔ looking-for tags) | [→](./v0-11-114.md) |
| 0.11.113 | 2026-10-21 | "Songs I worked on" on the profile: other people's public songs crediting the person (production list + version credits), with roles; header chip | [→](./v0-11-113.md) |
| 0.11.112 | 2026-10-21 | Next.js 16 (Next.js 15's support ended and the Cloudflare build refused it, §0.11.112-B) + English pages rendered in Hebrew on Cloudflare (§0.11.112-A) | [→](./v0-11-112.md) |
| 0.11.111 | 2026-10-20 | K-1: the contract builder questionnaire on /deals — switches and visible choices only, notes, own terms, live summary with the type, warnings, copy / print; a browser draft | [→](./v0-11-111.md) |
| 0.11.110 | 2026-10-20 | K-0: clear names for the contract types everywhere (cards, forms, /deals), one source, hint under the form select, one-time note for song owners (§0.11.110-A); "similar" listening keeps the genre | [→](./v0-11-110.md) |
| 0.11.109 | 2026-10-20 | The player stops after one lap when no song in the queue can play (YouTube blocked / offline), instead of skipping forever (§0.11.109-A) | [→](./v0-11-109.md) |
| 0.11.108 | 2026-10-20 | U-5 sweep of data pages with sample data (song / profile / inbox / dashboard): "@username" direction fixed in the inbox header and /net cards (§0.11.108-A) + static guard test; listening mode on a creator's profile plays only their songs (§0.11.108-B, reported) | [→](./v0-11-108.md) |
| 0.11.107 | 2026-10-20 | U-5 sweep of 12 public pages (he/en × 390/1280, axe): /write stacks on phones (§0.11.107-B) + valid draft-list markup (§0.11.107-A) | [→](./v0-11-107.md) |
| 0.11.106 | 2026-10-20 | MessagesClient split (C-14, last of the C-list): 505 → 75 lines + inbox hook, conversation list, chat pane; behaviour lock first (9 tests) + four internal links follow the language (§0.11.106-A) | [→](./v0-11-106.md) |
| 0.11.105 | 2026-10-20 | MapPageClient split (C-13): 567 → 104 lines + team-state hook and teams panel; behaviour lock first (11 tests) | [→](./v0-11-105.md) |
| 0.11.104 | 2026-10-20 | AuthModal split (C-12): 621 → 290 lines + form hook, fields, Google button; behaviour lock first (17 tests) + the sign-up terms link follows the language (§0.11.104-A) | [→](./v0-11-104.md) |
| 0.11.103 | 2026-10-20 | SetLocationModal split (C-11): 689 → 253 lines + hook, method tabs, Israel bounds; behaviour lock first (13 tests) + stray "$" in the manual-entry help fixed (§0.11.103-A) | [→](./v0-11-103.md) |
| 0.11.102 | 2026-10-20 | useMediaController split (C-10): 709 → 478 lines + SDK loaders, types, per-driver controls; behaviour lock first (13 tests) | [→](./v0-11-102.md) |
| 0.11.101 | 2026-10-20 | seo.ts split (C-9): 741 → 363 lines, JSON-LD builders → `src/lib/seoSchema.ts`; behaviour lock first (23 snapshots) | [→](./v0-11-101.md) |
| 0.11.100 | 2026-10-20 | SQL files ready for Supabase's Data API change (2026-10-30): explicit GRANTs after every `CREATE TABLE` (m021, schema.sql, m010/13/14/18) + `migration-grants.test.ts` | [→](./v0-11-100.md) |
| 0.11.99 | 2026-10-20 | Compare two versions (S-4, design ב׳): `/songs/[id]/compare` — one player, A/B switch from the same second; entry only when two items have uploaded files | [→](./v0-11-99.md) |
| 0.11.98 | 2026-10-20 | Map: base map and results no longer vanish when filtering (§0.11.98-A/B) + CreatorMap split (C-8): 753 → 442 lines + pure filters, team-menu hook, 3 parts; behaviour lock first (17 tests) | [→](./v0-11-98.md) |
| **0.11.97** | 2026-10-19 | ListeningMode split (C-7): 856 → 399 lines + 5 parts and a queue hook, behaviour lock first (21 tests) | [→](./v0-11-97.md) |
| **0.11.96** | 2026-10-19 | Real waveform in the song player (S-8) + three S-4 compare designs on a canvas | [→](./v0-11-96.md) |
| **0.11.95** | 2026-10-19 | Upload by member type (lyrics only / song / version of a writer's lyrics — m023, OT-10) + only links that play (YouTube embedding check) + upload fixes (U-5b) + phone mini player (S-5) + two player fixes | [→](./v0-11-95.md) |
| **0.11.94** | 2026-10-19 | Hebrew copy review (63 strings, 6 role names + aliases, m022/OT-9) + song journey (S-3) + UploadSongForm split (C-6) + handoff | [→](./v0-11-94.md) |
| **0.11.93** | 2026-10-19 | Song versions (S-2): m021 + owner versions manager + versions on the song page (OT-8) | [→](./v0-11-93.md) |
| **0.11.92** | 2026-10-19 | New song page (S-1): combined layout — hero, ways to listen (`?v=`), tabs, creator / team / keep listening | [→](./v0-11-92.md) |
| **0.11.91** | 2026-10-19 | Song play counter (m020, OT-7) + SongProductionChecklist split (958 → 295) + three checklist fixes | [→](./v0-11-91.md) |
| **0.11.90** | 2026-10-18 | Page guides on every page (first-visit popup + Navbar "?") + deploy pipeline cleanup | [→](./v0-11-90.md) |
| **0.11.89** | 2026-10-18 | Map fixed (keyless OSM), ratings root cause + m019, rich profile page | [→](./v0-11-89.md) |
| **0.11.88** | 2026-10-18 | Navbar split (behaviour-locked) + search phase 2: tags, expertise, city | [→](./v0-11-88.md) |
| **0.11.87** | 2026-10-18 | Site-wide search (Navbar dialog + `/search` page + JSON-LD SearchAction) + landing hover-reveal test | [→](./v0-11-87.md) |
| **0.11.86** | 2026-10-18 | Claude-only release: status board + Convention #24 + `safeUrlForCss` hardening + AuthModal split + React render tests | [→](./v0-11-86.md) |
| **0.11.85** | 2026-07-18 | Email verification via external SMTP + confirmation-pending recovery UI | [→](./v0-11-85.md) |
| **0.11.84** | 2026-07-18 | Landing page rewrite: hero-centred tile composition | [→](./v0-11-84.md) |
| **0.11.83** | 2026-07-17 | Convention #23 (per-release documentation maintenance discipline) | [→](./v0-11-83.md) |
| **0.11.82** | 2026-07-17 | Documentation reorganization (code-zero) + Convention #22 | [→](./v0-11-82.md) |
| **0.11.81** | 2026-07-17 | Profile dynamic Open Graph images | [→](./v0-11-81.md) |
| **0.11.80** | 2026-06-06 | Error monitoring — Option A hybrid (CF Workers Observability + Sentry browser-only) | [→](./v0-11-80.md) |
| **0.11.79** | 2026-06-06 | File-splitting refactor: CreatorMap + ListeningMode _(reconstructed from Quick Index)_ | [→](./v0-11-79.md) |
| **0.11.78** | 2026-06-06 | Listening Mode play/pause stuck-spinner bug fix | [→](./v0-11-78.md) |
| **0.11.77** | 2026-06-06 | EN-button hotfix + Vitest scaffold | [→](./v0-11-77.md) |
| **0.11.76** | 2026-06-06 | Documentation archive split (first split-release) | [→](./v0-11-76.md) |
| **0.11.75** | 2026-06-06 | Locale-aware in-app `<Link>` references | [→](./v0-11-75.md) |
| **0.11.74** | 2026-06-05 | Security patches: RLS hardening + open-redirect + popup XSS + `dangerouslySetInnerHTML` removal | [→](./v0-11-74.md) |
| **0.11.73** | 2026-06-05 | Per-song dynamic Open Graph image (SEO Foundation +1) | [→](./v0-11-73.md) |
| **0.11.72** | 2026-06-05 | SEO Foundation Phase 4: hreflang via URL-prefix routing | [→](./v0-11-72.md) |
| **0.11.71** | 2026-06-05 | SEO Foundation Phase 3: schema.org JSON-LD structured data | [→](./v0-11-71.md) |
| **0.11.70** | 2026-06-04 | SEO Foundation Phase 2: dynamic sitemap.xml | [→](./v0-11-70.md) |
| **0.11.69** | 2026-06-04 | SEO Foundation Phase 1: descriptions + canonicals + OG/Twitter + robots.txt | [→](./v0-11-69.md) |
| **0.11.68** | 2026-06-04 | Closes v0.11.67's "Identified but deferred" list — GuestPrompt anti-pattern | [→](./v0-11-68.md) |
| **0.11.67** | 2026-06-04 | Heading hierarchy on `/` and `/songs` + auth redirect with context | [→](./v0-11-67.md) |
| **0.11.66** | 2026-06-04 | Song detail page: heading hierarchy + DOM order | [→](./v0-11-66.md) |
| **0.11.65** | 2026-06-04 | ListeningMode read-along lyrics panel + `<SongLyricsView>` extraction | [→](./v0-11-65.md) |
| **0.11.64** | 2026-06-04 | Per-stanza ARIA grouping inside `<SongLyrics>` | [→](./v0-11-64.md) |
| **0.11.63** | 2026-06-04 | Lyrics language tag (`<pre lang>`) + prominent layout for `lyrics_only` songs | [→](./v0-11-63.md) |
| **0.11.62** | 2026-06-04 | Lyrics surfacing — semantic `<section>`, `<pre>`, `dir="auto"`, deep-link anchor | [→](./v0-11-62.md) |
| **0.11.61** | 2026-06-03 | Close the two deferred a11y items from 0.11.60 | [→](./v0-11-61.md) |
| **0.11.60** | 2026-06-03 | Accessible live-region announcements for filter / search results | [→](./v0-11-60.md) |

---

## Archived release entries

- **0.11.71 → 0.11.25** — Quick-Index summaries preserved in
  [archived/2026-q2-quick-index.md](./archived/2026-q2-quick-index.md)
  (relocated from `.ai-context-archive-2026Q2.md` during v0.11.82
  docs reorg). This file gives one-paragraph summaries per release
  rather than full entries.
- **0.11.59 → 0.11.15** — Full release notes preserved in
  [archived/pre-0-11-60.md](./archived/pre-0-11-60.md) (renamed
  from `CHANGELOG_archive_pre_0_11_60.md` during v0.11.82 docs
  reorg).
- **Historical hotfixes deep-dives** (0.11.18, 0.11.25, 0.11.26,
  0.11.32, 0.11.34) —
  [archived/historical-hotfixes.md](./archived/historical-hotfixes.md).
  Case-study format, not release notes.

---

## How to add a new release entry

When you cut a new release:

1. Create `docs/changelog/v0-11-NN.md` with the full release entry.
2. Add a row at the top of the "Active release entries" table above.
3. Update `CHANGELOG.md` at the repo root — it's a slim redirector.
4. Update `.ai-context.md` at the repo root — the Current Version
   line + "read these first" pointers.
5. **Per Convention #22**: never shorten this file. When it grows
   too large, split it (e.g. move older entries to
   `archived/YYYY-QN.md`) and add a note here explaining what
   moved where.
