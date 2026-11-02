````
# CONTINUATION PROMPT — gather-songs v0.11.129

> **How to use**: in a new chat, the operator writes something like
> _"המשך מ־CONTINUATION_PROMPT_v0.11.129.md"_. Read this file top to bottom,
> then `docs/operational/status-board.md`, then answer in Hebrew.
>
> **Continuation from**: v0.11.128 (the map: filter by services and
> details, built beside the map — new files, only added lines in the map;
> Convention #27). Before it: v0.11.127 (role-based profiles stage 3 in
> partner search — a chosen role opens its services and details as
> filters, `src/lib/detailFilters.ts`, `DetailFilterPanel`; no new SQL).
> Before it: v0.11.126 (role-based profiles stage 2b — the
> service page: services as cards + editor, "request a quote" → an inbox
> draft, a section bar for two-family profiles; the operator's batch day
> `docs/operator-tasks/WORKDAY.md`; no new SQL). Before it: v0.11.125 (the rights record R-0 + R-1 — honest
> wording, a default contract type, an append-only hash-chained `rights_log`,
> m029 / OT-16). Before it: v0.11.124 (role-based profiles, stage 2a — main
> role + professional details + facts strip, m028 / OT-15). Before it: v0.11.123 (role-based profiles, stage 1 — the
> page follows the role family, no migration); v0.11.122 (the map fixed for good — filters,
> legend under the map, no tile basemap — + see-through glass site-wide
> since Next 16, §0.11.122-A/B);
> v0.11.121 (K-3: the partner approves the agreement — m027 / OT-14); v0.11.120 (K-2: the
> agreement saved on the song — m026 / OT-13); v0.11.119 (the open call on the map +
> role names in English on /en/map and /en/net, §0.11.119-A); v0.11.118 (an open
> call on a song — #7, migration m025 / OT-12); v0.11.117 (partner-search filters on phones —
> `MobileFiltersDrawer`, §0.11.117-A); v0.11.116 ("קצת עליי" + "open to collaborate",
> migration m024 / OT-11); v0.11.115 ("build an agreement for this song"); v0.11.114 ("matches for you" on the dashboard); v0.11.113 ("songs I worked on" on the profile); v0.11.112 (Next.js 16 — v15's support ended and
> the Cloudflare build refused it, §0.11.112-B; English pages rendered in
> Hebrew on Cloudflare, §0.11.112-A). Before it: v0.11.111 (K-1: the
> contract builder questionnaire on /deals); v0.11.110 (K-0: clear contract type names from one
> source, §0.11.110-A); v0.11.109 (the listening-mode player stops after
> one lap when no song can play, §0.11.109-A); v0.11.108 (U-5 sweep of data pages with sample data;
> "@username" direction §0.11.108-A; creator-only listening mode on the
> profile, reported, §0.11.108-B). Before it: v0.11.107 /write on phones
> + draft list markup §0.11.107-A/B; v0.11.106 MessagesClient split C-14
> (the C-list is done) + four links follow the language §0.11.106-A;
> v0.11.105 MapPageClient split C-13;
> v0.11.104 AuthModal split C-12 + terms link locale fix §0.11.104-A; v0.11.103 SetLocationModal split C-11; v0.11.102 useMediaController split C-10; v0.11.101 seo.ts split C-9; v0.11.100
> Data API grants for Supabase's Oct 30 change + Convention #26 (grants); v0.11.99 compare two versions S-4; v0.11.98 map fixes + CreatorMap split C-8; v0.11.97
> ListeningMode split C-7; v0.11.96 real waveform S-8; v0.11.95 upload by member type, only links that play,
> upload fixes U-5b, mini player S-5.
> Everything below is current as of v0.11.128 (2026-11-02).

---

## §0 — Who you're working with (read first)

- **The operator** runs gather-songs.com alone. Writes in **Hebrew**, short
  messages, sometimes with phone screenshots. **Always answer in Hebrew**,
  plain language, step-by-step for anything they must do themselves. They
  are not a developer — no jargon without a one-line explanation.
- **Work style they asked for** (Convention #24): do the Claude-only work
  (🤖); everything that needs them (Supabase SQL, dashboards, accounts) is
  **deferred** to later and documented with a permanent Hebrew guide in
  `docs/operator-tasks/OT-N-*.md`. **Don't push them to do operator tasks.**
  They explicitly deferred OT-6, OT-7, OT-8 (and OT-9 is optional).
- **Release flow** (every version, no exceptions):
  1. work on the session's branch → commit → push;
  2. open a PR to `main` (body ends with the Claude Code footer the session
     gives you), subscribe to PR activity, arm a ~50 min safety check-in;
  3. report to them in Hebrew: what changed (numbered), what they need to
     do (usually "כלום"), and ask **"למזג את 0.11.NN?"**;
  4. merge **only** on their explicit "כן" (approval covers only that PR);
  5. after merge: cancel the check-in, reset the branch onto `origin/main`,
     push, continue to the next version.
  Typical approval: _"כן, תמזג ותמשיך ל־0.11.NN"_.
- **Who uses the site** (operator, v0.11.95): writers who only write
  lyrics, performers, producers and musicians — design every flow for all
  of them, and **don't show a feature to someone who can't use it**.
- **The operator's batch day** (operator, 2026-11-02): everything that needs
  them is collected in `docs/operator-tasks/WORKDAY.md` (Hebrew, in order,
  checkboxes, a link to each OT guide). Keep it current every release, like
  the status board — a new OT or decision goes there too.
- **THE MAP — Convention #27** (operator, 2026-11-02): _"המפה כרגע עובדת אז
  גם אם אתה מפצל את הקוד שים לב לא לשנות אסטרטגיה או משהו מהותי בקוד ואל
  תנסה ליעל אותו כדי לחסוך בשורות קוד. שיתפוס כמה קבצי קוד אם צריך"_.
  Earlier redesigns to save lines caused many bugs. New map features go in
  NEW files and reach the map through the smallest additions (a prop, a
  call, a slot); never rewrite / "simplify" existing map code; keep array
  and callback identities stable; run the map locks unchanged. Model:
  v0.11.128 (`docs/conventions/core.md` #27).
- **Summaries** (operator, v0.11.98): when a round of work is done, end with
  a FULL Hebrew summary in the chat (what changed, numbered; what they need
  to do; what's next) — not just a one-line status. Only in the chat — they
  don't want it added to repo files or rules (v0.11.101).
- **Before continuing after planning talk** they ask "is everything we
  discussed in the plan?" — check the status board + design docs and answer
  explicitly, item by item.
- They like to **see designs before building** (design canvas artifacts —
  §6) and to pick/combine options.
- **Netlify preview "ad"** (v0.11.99): on `deploy-preview-N--gather-songs.netlify.app`
  Netlify shows its own "Collaborate on projects… Create a free account" panel
  (the Netlify Drawer). It's Netlify's, only on previews, not in our code and
  not on gather-songs.com; the operator can turn it off in Netlify (Project
  configuration → Build & deploy → Deploy Previews → Netlify Drawer).
- They report bugs with screenshots; fix them in the current release and add
  a root-cause entry.
- **The rights record** (operator, 2026-11-02 — full decisions in
  `docs/design/rights-record.md` §0, §8): the contract type is a **declared
  intent, not a contract**; a default per person (public, every change logged
  publicly with what / when / why; the note only for its writer) and a type
  per song (filled in from the default; search stays per song); with
  collaborators a change needs **everyone**, the original owner has a **veto**
  and alone may **end the collaboration** (reason + notification + log);
  nothing is ever deleted. Timestamps: **free RFC 3161** (FreeTSA, DigiCert
  fallback). **No lawyer for now — never write "legal protection",
  "binding", "admissible", "clear ownership"** (a test guards the CSV); say
  "a record that helps keep things clear". Agreed: reasons as visible
  choices + optional note; owner may end but not change alone; a proposal
  with no answer closes after 14 days. **Open**: who counts as a collaborator
  vs. a credit (§8 Q4) — the operator asked for an explanation; the
  recommendation given: a credit is a public acknowledgement the owner adds
  alone (even free text); a collaborator is a member who went through "let's
  settle it", gets a vote, the internal record and the chat; crediting a site
  member offers them to become a collaborator. Wait for their answer before R-3.
- Commit/PR attribution lines and model-name rules come from the session's
  system prompt — follow those, never put a model name in repo content.

---

## §1 — The project in one screen

gather-songs.com — Hebrew-first Israeli platform for music creators:
upload songs, find collaborators (network + map), contracts guide, messages,
song production checklist, ratings / reviews, listening mode.

- **Stack**: Next.js 16 App Router (since v0.11.112; `src/middleware.ts` kept — Next 16 prefers `proxy.ts`, OpenNext runs middleware reliably) + Supabase (Postgres + RLS + Storage +
  Auth) + Cloudflare Workers via OpenNext. Hebrew UI un-prefixed, English at
  `/en/...` (middleware rewrite). i18n: `src/i18n/translations.csv` →
  `npm run build:i18n` → `translations.generated.ts` (commit both).
- **Deploy**: merge to `main` → **Cloudflare Workers Builds** deploys
  production automatically. The GitHub Actions deploy workflow is
  manual-only on purpose (§0.11.90-A) — don't restore it on push. Netlify
  also builds a deploy preview per PR (`deploy-preview-N--gather-songs.netlify.app`).
- **Tests**: Vitest + happy-dom + @testing-library/react. `npm test` =
  **1156 pass / 16 skipped / 0 fail** at v0.11.128 (the 16 need a test Supabase
  project — OT-3). `npx tsc --noEmit` must be 0 errors; `npm run build` must pass.

---

## §2 — Where everything is

| What | Where |
|---|---|
| **Status board — START HERE** (done / next 🤖 / waiting on operator 👤 / blocked 🔗) | `docs/operational/status-board.md` |
| Master doc index | `docs/INDEX.md` |
| Conventions (#1–#25), incl. Hebrew copy rules | `docs/conventions/` (`INDEX.md`, `ui-a11y-rtl.md` → "Hebrew copy") |
| Release notes, one file per version | `docs/changelog/v0-11-NN.md` + `docs/changelog/INDEX.md` |
| Bugs + lessons (`§0.11.NN-X`) | `docs/root-cause-log/entries.md` + `INDEX.md` |
| Feature backlog with detail | `docs/operational/deferred-work.md` |
| Component map | `docs/operational/component-map.md` |
| Permission / storage model | `docs/operational/permission-model.md`, `storage-buckets.md` |
| Operator guides (Hebrew, step-by-step) | `docs/operator-tasks/OT-*.md` |
| Design plans | `docs/design/song-page.md` (S-1…S-8), `ui-improvements.md` (U-*), `contract-builder.md` (K-*), `rights-record.md` (R-0…R-6 + the free-timestamp decision) |
| DB schema + migrations | `db/schema.sql`, `db/m001…m022*.sql` (applied in order, by the operator, in the Supabase SQL Editor) |

**Code map (the parts touched most recently):**
- Player: `src/c/sng/SongPlayer.tsx` (native audio + iframes; v0.11.96
  waveform `PlayerWaveform` + `src/lib/waveform.ts`, decoded after the
  first play; `dock` prop → phone mini player).
- Song page: `src/app/songs/[id]/page.tsx` composes `src/c/sng/page/*`
  (SongHero, SongSaveShare, SongVersionsPanel, SongTabs, SongSidePanel,
  KeepListening, MiniPlayerDock — the phone mini player, S-5, rendered by
  `<SongPlayer dock>`). Pure helpers `src/lib/songPage.ts` (sources, listen
  items, `?v=` / `?s=` / `?view=journey`, team, journey order); server
  reads `src/lib/songPageData.ts`.
- Song versions: owner page `src/app/songs/[id]/versions/page.tsx` +
  `src/c/sng/versions/*`; drafts / validation `src/lib/songVersions.ts`;
  tables from `db/m021_song_versions.sql` (**not run yet — OT-8**; the app
  behaves like v0.11.92 until it runs).
- Play counter: `src/lib/playCount.ts` → RPC `record_song_play`
  (`db/m020`, **not run yet — OT-7**).
- Ratings fix + profile banner: `db/m019` (**not run yet — OT-6**).
- Upload form: `src/c/sng/UploadSongForm.tsx` → `src/c/sng/upload/*`
  (v0.11.95: failures after the song exists → `saveWarnings` + link on
  step 3, never a silent redirect; cover cleanup on a failed insert;
  "what are you uploading?" — `KindChooser`: song / lyrics only / version
  of a writer's lyrics via `LyricsSourcePicker` + `src/lib/lyricsSource.ts`,
  m023 — **not run yet, OT-10**; the option is hidden until it runs).
- **Media links** (v0.11.95): one "will it play" check —
  `src/lib/mediaLinks.ts` (+ `useMediaLinkChecks`, YouTube embedding via
  `/api/media-check` → `useYouTubeEmbedCheck`) — used by the upload, edit
  and versions forms; the player parsers in `src/lib/utils.ts` accept the
  same shapes. Operator rule: **a link that won't play must not be
  saveable, and the user is told what to do.**
- Production checklist: `src/c/sng/SongProductionChecklist.tsx` →
  `src/c/sng/checklist/*`.
- Page guides (first-visit popup + Navbar "?"): `src/lib/pageGuides.ts`,
  `src/c/lay/PageGuide.tsx`.
- Role / tag spellings: `LEGACY_TAG_ALIASES`, `canonicalTag()`,
  `tagVariants()` in `src/lib/constants.ts` (old spellings still stored
  until optional `db/m022` — OT-9).

---

## §3 — Operator tasks (all deferred — don't push)

| # | Task | What it unlocks | Guide |
|---|---|---|---|
| OT-6 | run `m019` | ratings averages work; profile banner | `docs/operator-tasks/OT-6-run-m019.md` |
| OT-7 | run `m020` | song play counter | `OT-7-run-m020.md` |
| OT-8 | run `m021` | song versions (manager + song page) | `OT-8-run-m021.md` |
| OT-9 | run `m022` (optional) | stored role spellings cleaned | `OT-9-run-m022.md` |
| OT-10 | run `m023` | versions of a writer's lyrics (upload option, credit, list, notification) | `OT-10-run-m023.md` |
| OT-11 | run `m024` | "קצת עליי" line + "open to collaborate" (badge, /net filter) | `OT-11-run-m024.md` |
| OT-16 | run `m029` | the rights record: default contract type on the profile (public card + history), new songs start from it, a change asks why, append-only hash-chained log (check: `SELECT * FROM rights_log_check()`) | `OT-16-run-m029.md` |
| OT-15 | run `m028` | role-based profiles: main role + professional details + facts strip (also the services column for 2b and the indexes for stage 3) | `OT-15-run-m028.md` |
| OT-14 | run `m027` (after OT-13) | the partner approves the agreement (picker, approval box, notifications) | `OT-14-run-m027.md` |
| OT-13 | run `m026` | the agreement saved on the song (builder save box, "Agreement" tab) | `OT-13-run-m026.md` |
| OT-12 | run `m025` | open call on a song (song page, card + /songs filter, "open calls for you" on /dash) | `OT-12-run-m025.md` |
| OT-2 | Google sign-in → Production | everyone can sign in with Google | `OT-2-google-oauth-publish.md` |
| OT-1 | email delivery (Resend + DNS + SMTP) | sign-up / password emails | `OT-1-email-delivery-resend.md` |
| OT-4 | domain reputation warm-up (after OT-1) | mail not in spam | deferred-work |
| OT-3 | test Supabase project | the 16 skipped tests run | `OT-3-test-supabase-project.md` |
| ~~OT-5~~ | not needed since v0.11.122 (no tile basemap) | only to bring tiles back: `NEXT_PUBLIC_MAP_TILES=on` + key | `.env.example` |

OT-6/7/8/9/10/11/12/13/14/15/16 can be done in one sitting (OT-14 after OT-13) (same steps: GitHub → copy raw SQL →
Supabase SQL Editor → Run).

---

## §4 — Next (🤖) — in this order unless the operator says otherwise

Done in v0.11.99: **S-4 compare two versions** (design ב׳) — `/songs/[id]/compare`,
`src/lib/songCompare.ts`, `src/c/sng/compare/VersionCompare.tsx`; entry shown only
when two items have uploaded files.

0. **The rights record** (design `docs/design/rights-record.md`; operator:
   _"תתחיל כבר לעבוד ב־R-0 ו־R-1 לפני P-3"_). R-0 + R-1 ✅ v0.11.125:
   `db/m029_rights_record.sql` (tested on a local Postgres 16 —
   `apt` has `/usr/lib/postgresql/16`; init a cluster as user `postgres` in
   a dir it owns, stub `auth.uid()` / roles / storage, apply `schema.sql` +
   migrations; m001 errors there and is legacy), `src/lib/rightsHash.ts`
   (mirror of `rights_log_hash`, locked by rows Postgres wrote),
   `src/lib/rightsRecord.ts`, `src/c/deals/{ContractTypePicker,
   ContractTypesHelp,ChangeReasonPicker,ContractHistory}.tsx`,
   `src/c/pro/ProfileContractDefault.tsx`. Next stages, in the operator's
   order (ask): **R-2** free timestamps — a route that proxies an RFC 3161
   request for the latest `row_hash` (FreeTSA → DigiCert), a SECURITY
   DEFINER function that fills `tsa_*` once (the guard already allows only
   that), and "download the record" (rows + tokens + how to verify with
   `openssl ts -verify`); no SQL beyond that function. **R-3** collaborators
   + "let's settle it" (after the operator answers §8 Q4). **R-4** changes by
   agreement + veto + owner ends. **R-5** content hashes. **R-6** email
   (after OT-1).
0a. **The operator's picks (after v0.11.111, one release each):** _"3,4,5,6,7,8
   נשמעים מצוין תעשה אותם בבקשה"_ — #3 "songs I worked on" ✅ v0.11.113
   (`src/lib/profileCredits.ts`, `ProfileCredits`, hero chip `#credits`);
   #4 "matches for you" ✅ v0.11.114 (`src/lib/matching.ts`,
   `src/lib/matchingData.ts`, `src/c/dash/DashMatches.tsx`); #5 "build an agreement for this song" ✅
   v0.11.115 (`presetForType`, `ContractBuilder preset`, `/deals?type&song`);
   #6 "open to collaborate" + U-7 "קצת עליי" ✅ v0.11.116 (m024 / OT-11;
   `src/lib/profileExtras.ts` reads the two columns in their own query —
   supported=false before m024; `TaglinePrompt` on /dash; editor
   `extrasSupported`; /net `?open=1` + `PartnerFilters openSupported`).
   /net filters on phones ✅ v0.11.117 (`src/c/ui/MobileFiltersDrawer.tsx`, a
   reusable bottom-sheet dialog; `/songs` still has its older sheet without a
   focus trap and could move to it). #7 open call on a song ✅ v0.11.118
   (m025 / OT-12; `src/lib/openCall.ts` — roles from EXPERTISE_TAGS, max 3,
   note ≤ 200, `pgArray` quotes values for `.overlaps`; `SongOpenCall` under
   the player, `SongCard` line, `SongFilters openCallSupported` `?call=1`,
   `DashOpenCalls`). The map ✅ v0.11.119 (`getOpenCallsByOwner` →
   `MapCreator.open_calls`; popup box, list line, `MapFilters` toggle;
   `/map` passes `openCallSupported`). #8 K-2 ✅ v0.11.120 (m026 / OT-13;
   `src/lib/songAgreement.ts`, `SaveToSong` in the builder when the owner
   opens `/deals?song=`, per-song draft key kept only while it differs from
   the saved one, `AgreementView` tab + `?tab=agreement`). K-3 ✅ v0.11.121
   (m027 / OT-14: `songs.agreement_partner_id` + `song_agreement_responses`,
   an answer counts while `agreement_at` = `agreement_updated_at`; RLS owner +
   partner only; notification triggers `agreement_request` /
   `agreement_response`; `PartnerPicker`, `AgreementApproval`). **All the
   operator's picks 3–8 are done.**
   **Role-based profiles** (approved: _"דוגמאות פרופילים לפי תפקיד נראה מעולה
   אתה יכול לעשות את זה? תתחיל לתכנן שלבים לגרסאות הבאות ואז תתחיל לעבוד"_),
   one release each:
   - P-1 ✅ v0.11.123 — stage 1, no migration: `src/lib/profileRoles.ts`
     (`ROLE_KIND` for every EXPERTISE_TAG — a test fails when a new tag has
     none; family by tag count, tie → artist; kind = main family's first
     tag in EXPERTISE_TAGS order; `ctaKey` → `role.cta.<kind>`); the profile
     page renders `layout.sections` (artist: songs, credits, reviews;
     service: credits as "עבודות שעשיתי", reviews, songs — hidden from
     visitors when empty); `ProfileHero roles / ctaKey / creditsFirst`.
     Defaults taken from the design: arranger + vocal coach = service.
   - P-2 ✅ v0.11.124 — stage 2a, ONE migration m028 (OT-15):
     `profiles.primary_role` (≤60), `role_details` JSONB object (≤4000 B),
     `services` JSONB list (≤20000 B, for 2b) + indexes (primary_role,
     GIN jsonb_path_ops on role_details) — no new grants/policies. Read in
     its own query (`src/lib/roleProfile.ts`, `supported:false` before
     m028). Rules in `src/lib/roleDetails.ts`: `DETAIL_FIELDS` (switch /
     one / many with stable codes; labels `details.field|opt|fact.*` in the
     CSV, styles = GENRES via `localizeGenre`), `FIELDS_BY_KIND`,
     `cleanDetails` (drops junk), `detailsToSave` (only the ticked roles'
     fields), `detailFacts` (facts strip, max 6). `profileLayout(tags,
     primaryRole)` — a set, still-ticked main role decides; `kinds` = the
     roles' kinds, main first. Editor: `src/c/pro/RoleDetailsEditor.tsx`
     under expertise in `ProfileEditForm` (`detailsSupported` from
     `select('*')` keys on the edit page).
   - P-3 ✅ v0.11.126 — stage 2b, no new SQL: `src/lib/services.ts`
     (`SERVICES_BY_KIND` — 26 codes; a service = {code, turnaround?,
     remote?, note ≤ 200}; `cleanServices`, `servicesToSave`,
     `quoteMessage` / `quoteHref`, `draftFromParam`), `ServicesEditor`,
     `ProfileServices` (cards; quote slot), `QuoteRequest` (visible
     choices → `/inbox?to=…&text=…`; guests via `buildAuthRedirectUrl`),
     `ProfileSectionNav` + `profileNavLinks()` (two families → in-page
     links, not hidden tabs), `ProfileHero ctaHref` (`#quote`), inbox
     `initialText` + a multi-line composer. Section order now
     `artist: songs, services, credits, reviews` /
     `service: services, credits, reviews, songs`. The profile page is at
     exactly 500 lines — move logic out before adding to it.
   - P-4 (partner search) ✅ v0.11.127: `src/lib/detailFilters.ts`
     (`parseDetailFilters` — only the chosen role's fields / services;
     URL `d_<field>=<code>` or `=1`, `svc=<code>`; `detailContainment` —
     a "many" field as a list), `src/c/net/DetailFilterPanel.tsx` inside
     `PartnerFilters` (`detailsSupported`; a new role clears `d_*` /
     `svc`), `/net` probes `role_details, services` and adds
     `.contains('role_details', {...})` / `.contains('services',
     JSON.stringify([{code}]))` (supabase-js sends a string as is), cards
     get a "Services:" line.
   - P-4b ✅ v0.11.128 — the same filters on the map, WITHOUT a split
     (Convention #27): `src/lib/mapDetails.ts` (`getMapRoleBits`, own
     query, null before m028), `src/c/map/useMapDetailFilter.ts` (one role
     only; `apply` after `filterCreators`, same array when nothing chosen;
     stable `apply` / `clear`), `src/c/map/MapDetailFilters.tsx` (reuses
     `DetailFilterPanel`), `matchesDetails` in `detailFilters.ts`;
     `CreatorMap` 486 lines / `MapFilters` 476 — the next map feature must
     NOT be squeezed into them: new files + a slot / a prop.
   - **Next: M-1** (below) — boundaries also go in new files (an overlay
     hook beside `useLeafletMap`, a filter helper beside `filterCreators`),
     or the rights record R-2 (D-3) — ask the operator which first.
   - Then M-1 (below). **Map overlays (§0.11.122-B):** while
   the filters are open they own the map (`CreatorMap` hides search / legend
   / pin buttons; phones get a portal sheet, `lg`+ a panel inside the map);
   anything new floating on the map uses `.map-overlay` and must hide while
   the filters are open; the legend lives under the map. **No tile basemap**
   by default (operator's call): `mapOutline.ts` + generated
   `landOutline.ts` (Natural Earth land, no borders) and city names drawn in
   `useLeafletMap`; tiles only with `NEXT_PUBLIC_MAP_TILES=on`; OT-5 is
   obsolete; Leaflet CSS is imported in `layout.tsx` (no unpkg).
   **CSS (§0.11.122-A):** write `-webkit-` prefixed
   declarations BEFORE the unprefixed one — Lightning CSS keeps only the last
   (`css-backdrop-order.test.ts`). `songs` now has two links to
   `profiles`: always embed with the column (`profiles:owner_id (…)`).
   Display stored role tags through `localizeRole` everywhere (§0.11.119-A).
   **M-1 (operator, after v0.11.122):** _"תוסיף לגרסאות ההמשך להוסיף למפה
   גבולות של מדינות וערים ולהתחשב בהם בסינון"_. Operator's answers: _"הכי
   טוב יהיה גבולות של אזורים סטטיסטים אך גם גבולות רשויות מקומיות וערים זה
   מספיק"_ — local-authority (municipal) boundaries are enough, CBS
   statistical areas are the nicer option if the generated file stays small
   (simplify; self-hosted like `landOutline.ts`, no tiles). Country borders:
   not needed while there is only Israel; add a country filter when more
   countries join. Draw thin boundary lines on the outline map and add a
   city / authority choice in `MapFilters` (`filterCreators.ts`:
   point-in-polygon on the creator's map location; `profiles.city` is free
   text, don't trust it for this). Distance stays haversine. Order: after
   role-based profiles unless the operator says otherwise.
   Role-based profiles design (approved):
   https://claude.ai/artifact/FhF34MAP52MLHUPduBi4qR — two families, artists
   vs service providers; its "מה משתנה לפי תפקיד" table lists each role's
   facts strip and button.
   **Check routing on a real Cloudflare build** (`npx opennextjs-cloudflare
   build` with NEXT_PUBLIC_* set, then `npx wrangler dev`), not only `next
   dev` — the middleware runs twice there (§0.11.112-A).
0b. **Contract builder** — K-0/K-1 done; K-2 is #8 above.
0. **Listening mode** (v0.11.108–109): a creator mode (`creatorName` prop;
   `ProfileListening` on `/pro/<username>`, `?listen=1`; `/songs?listen=1`
   opens it too), and `autoAdvance` stops after one lap of songs that never
   played (§0.11.109-A; message `listening.all_failed`). Check it offline with
   a `zz-preview` page (`SongsPageClient` + YouTube songs, `initialListenOpen`).
0b. **U-5 sweep tool** (v0.11.107): dev server with a dummy Supabase + a
   playwright-core script over the public pages (he / en × 390 / 1280):
   sideways scroll, raw i18n keys, `lang`/`dir`, axe-core WCAG 2.1 AA
   (serious / critical) — `node_modules/axe-core/axe.min.js` injected with
   `addScriptTag`. At v0.11.107 all public pages are clean. Next U-5 targets
   were data pages — done in v0.11.108 with a temporary `zz-preview` page
   rendering the song / profile / inbox / dashboard components with long
   sample data (all clean after the "@username" fix). Remaining U-5 needs the
   operator's screenshots of real pages. Seed localStorage with `addInitScript` for /write.
1. **The C-list is done** (files over 500 lines): C-14 MessagesClient ✅
   v0.11.106 (505 → 75, `useInbox.ts` + `ConversationList.tsx` +
   `ChatPane.tsx`, lock `messages-client.render.test.tsx`); `constants.ts`
   (data) and `database.ts` (types) stay. Internal links: raw `<a>` must use
   `localePath` (grep `href="/` AND `` href={`/ ``; §0.11.104-A, §0.11.106-A).
   Earlier:
   C-13 MapPageClient ✅ v0.11.105 (567 → 104, `useCreatorTeams.ts` +
   `TeamsPanel.tsx`, lock `map-page-client.render.test.tsx`), C-12 AuthModal ✅ v0.11.104 (621 → 290, `useAuthForm.ts` +
   `AuthFields.tsx` + `GoogleSignInButton.tsx`, lock
   `auth-modal.render.test.tsx`), C-11 SetLocationModal ✅
   v0.11.103 (689 → 253, `useSetLocation.ts` + `LocationMethods.tsx` +
   `setLocationGeo.ts`, lock `set-location-modal.render.test.tsx`), C-10 useMediaController ✅
   v0.11.102 (709 → 478, `embedSdks.ts` + `mediaControllerTypes.ts` +
   `mediaDrivers.ts`, lock `media-controller.lock.test.ts`), C-9 seo.ts ✅ v0.11.101 (741 → 363,
   JSON-LD builders → `src/lib/seoSchema.ts`, lock `seo.lock.test.ts`), C-7 ListeningMode ✅ v0.11.97 (856 → 399,
   `src/c/sng/listening/`), C-8 CreatorMap ✅ v0.11.98 (753 → 442,
   `src/c/map/filterCreators.ts` + `useTeamMenu.ts` + 3 parts).
2. More **U-5** UI passes on data pages (song / profile / inbox / dash) —
   best with operator screenshots (optional).
3. Follow-ups listed in deferred-work: versions of a writer's lyrics
   (writer's consent, edit the reference, credit on cards) — after OT-10.
4. **Contract builder** — the operator asked for it (v0.11.110: _"תעשה את 3,
   שמות לסוגי החוזים וגם תעשה כל מה שניתן בלעדיי"_). K-0 ✅ v0.11.110 (names in
   `src/lib/constants.ts` CONTRACT_LABELS / CONTRACT_DESCRIPTIONS, `/deals`
   anchors `#contract-a…e`, `ContractHint`, `ContractNamesNotice`). K-1 ✅
   v0.11.111: `src/lib/contractBuilder.ts` (questions, type rules, warnings,
   clauses, `parseDraft`) + `src/c/deals/` (ContractBuilder, BuilderQuestion,
   BuilderTerms, BuilderSummary) on `/deals#builder`; draft in localStorage
   `gs_contract_builder_draft_v1`. **Next K-2** (saving on the song, owner-only
   via RLS, JSON column) and K-3 (both sides approve) need a migration — the
   operator's call; K-4 is a lawyer review. 🔗 items: F-1 karaoke, F-3 reviews phase 2, F-5
   private checklist notes, S-6 sing-along, S-7 chords.

---

## §5 — How we work (techniques that proved themselves)

- **Behaviour-lock-first splits**: write a render test against the original
  file, make it pass, split, run the same test unchanged (C-3, C-5, C-6).
  Good to delegate to an `Agent` with `isolation: "worktree"`; then
  `git cherry-pick` its commit and `git worktree remove` it (add
  `.claude/worktrees/` to `.git/info/exclude`).
- **Local visual checks** (data pages need sample data):
  `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:9 NEXT_PUBLIC_SUPABASE_ANON_KEY=dummy npx next dev -p 3123`,
  a temporary `src/app/zz-preview/page.tsx` rendering components with sample
  props (**never commit it**; delete it and `.next` afterwards), and
  playwright-core with `executablePath: '/opt/pw-browsers/chromium'`
  (install playwright-core in the scratchpad if missing; don't run
  `playwright install`). Check `scrollWidth === innerWidth` at 390 px. The
  first load after a compile can log a transient "Invalid or unexpected
  token" — reload before believing it. CDN hosts (unpkg, tiles) are blocked
  by the sandbox network.
- **Supabase writes**: `as never` on payloads; RLS is the real gate; a
  cross-user trigger must be `SECURITY DEFINER` + pinned `search_path`
  (Convention #25, enforced by a test); migrations must be idempotent
  (enforced by `migration-idempotency.test.ts` — no `CREATE TEMP TABLE`;
  use `DO $$` blocks, `IF NOT EXISTS`, `DROP … IF EXISTS` before
  `CREATE POLICY/TRIGGER`). Code that depends on a not-yet-run migration
  must work without it (detect missing table: `isMissingTable()` in
  `src/lib/songPageData.ts`).
- **Data API grants** (v0.11.100, Supabase change from 2026-10-30): every
  `CREATE TABLE` in `db/*.sql` must be followed in the same file by
  `GRANT SELECT … TO anon` (only if guests read it) and
  `GRANT SELECT, INSERT, UPDATE, DELETE … TO authenticated` / `service_role`;
  enforced by `src/test/migration-grants.test.ts`. RLS still gates rows.
- **Hebrew copy**: write it natively (rules in
  `docs/conventions/ui-a11y-rtl.md` → "Hebrew copy");
  `src/test/hebrew-copy.test.ts` lists forms that must never return.
  Renaming a string that is also stored data → alias + migration.
- **Client lists hydrated from server props** must resync with
  `useEffect(() => setX(prop), [prop])` (§0.11.90-B).
- **Audit before every release**: no `useRef<T>()` without initial value,
  no `useState(() =>`, no `console.log` in src, `dangerouslySetInnerHTML`
  only in `JsonLd.tsx`; doc links resolve (3 historical INSTALL_GUIDE links
  in v0-11-85/86 changelogs are known and fine).

---

## §6 — Design canvas

The operator's private design canvas (song page options A/B/C + "combined"
— the one that was built): https://claude.ai/artifact/3oRB37d7pUfs47Gdq9MxXh
(read it with the Artifact tool, `action: "read"`; new designs go on a new
canvas from the Design type unless they want this one extended).
S-4 compare options (v0.11.96): https://claude.ai/artifact/HzPooNEx8UqWsPJFPEaToc

---

## §7 — Hard constraints

Hebrew RTL primary · no new file > 500 lines (tests excepted) ·
behaviour-preserving refactors (≥ 967 pass) · no server-side Sentry ·
`as never` on Supabase writes · hooks hygiene · storage invariants ·
migration discipline · #25 · explicit columns on guest-reachable `profiles`
queries · sanitise before `.or()` · user hrefs via `safeExternalUrl()` ·
Conventions #22/#23/#24.

---

## §8 — Release checklist (every version)

Convention #23 (10 items) + #24:
- version: `package.json` (+ `npm install --package-lock-only`),
  `.ai-context.md`, `CHANGELOG.md` (rotate latest → prior), `README.md`;
- `docs/changelog/v0-11-NN.md` + row in `docs/changelog/INDEX.md`;
- status board (done row, 🤖 / 👤 / 🔗 tables, "עודכן לאחרונה"),
  deferred-work, component-map, design docs, root-cause entry if a bug;
- delete `INSTALL_GUIDE_v0.11.128.md` → create the next `INSTALL_GUIDE_v…md`
  (Hebrew first, "מה צריך לעשות?");
- delete this file → create the next `CONTINUATION_PROMPT_v0.11.NN.md` (v0.11.99 → v0.11.100 kept the 0.11 line; switch to 0.12.x only if the operator asks) (keep §0–§8,
  update §2–§4);
- audit greps, `npx tsc --noEmit`, `npm test`, `npm run build`, doc links →
  commit → push → PR → wait for "כן".

End of CONTINUATION_PROMPT_v0.11.129.md.
````
