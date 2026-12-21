# Deferred Work — v0.11.82+

> **Extracted from `.ai-context.md` during v0.11.82 docs reorg.** This is the "what's queued for future releases" list. Items are unordered by relative priority; individual releases pick 1-2 based on complexity and current context. The v0.11.81 planning session captured the initial list from operator input; every release can add/close items here.

---

> **v0.11.86 — ownership tags.** Every open item below now carries a
> **Who acts** line: 🤖 Claude alone · 👤 operator action needed ·
> 🔗 Claude writes the code but it is blocked on an operator task. The
> one-screen summary (what's done / what's next / what waits on the
> operator) is [`status-board.md`](./status-board.md) — Convention #24.
> Operator step-by-step guides live in [`../operator-tasks/`](../operator-tasks/).

This section is the canonical "what's next" list — the operator asked for these items to be recorded for future release cycles. Items are unordered relative priority; individual releases pick 1-2 based on complexity and current context.

### ✅ Landing page redesign for new users — CLOSED in v0.11.84

Closed in v0.11.84 with a different shape than originally scoped.
The v0.11.81 note anticipated a "welcome hero + real embedded
`<CreatorMap>` + feature cards + latest-songs feed" combination.
During v0.11.84 planning the operator reshaped the direction: no
real map (a decorative tile instead), no latest-songs feed on `/`
(moved to `/songs` entirely), and no auth-based split (unified for
everyone). The delivered result is a hero-centred composition
with 8 navigation tiles arranged around a `Gather-Songs` +
`לקחת חלק ביצירה` hero band. See
[`docs/changelog/v0-11-84.md`](../changelog/v0-11-84.md) for the
full delta. The `<CreatorMapEmbed>` extraction the original note
imagined stays deferred — nothing in the shipped landing needs
it.

### ✅ React-component test infrastructure (added by v0.11.84) — CLOSED in v0.11.86

Closed in v0.11.86. `@testing-library/react` +
`@testing-library/dom` + `@testing-library/user-event` added as dev
deps. Two render-test files shipped:
`src/test/landing-composition.render.test.tsx` (5 tests — 8 tiles,
expected hrefs in Hebrew and `/en` English, H1/H2/H3 hierarchy,
detail paragraph per tile) and
`src/test/confirmation-pending-recovery.render.test.tsx` (4 tests —
behaviour lock for the component extracted from AuthModal). The
optional hover-reveal stretch for `<SectionTile>` was not done; it
stays open as status-board item **C-2** (🤖). _(v0.11.87: C-2 done —
`src/test/section-tile.render.test.tsx`.)_ See
[`../changelog/v0-11-86.md`](../changelog/v0-11-86.md). Original
note preserved below per Convention #22.


The landing composition shipped without a rendering test because
the project has no React component testing library
(`@testing-library/react`) set up — only pure-logic tests exist.
A pure-text i18n-contract test was added instead
(`src/test/landing-i18n-keys.test.ts`), but a proper JSX
smoke-render of `<LandingComposition>` and `<SectionTile>` would
catch tile-slot regressions the i18n contract does not.

**What this release should build**:
- Add `@testing-library/react` + `@testing-library/user-event` as
  dev deps.
- One rendering test for `<LandingComposition>` that asserts: 8
  tiles present, each carries a resolved href pointing at one of
  the expected route strings, primary tiles carry H2, secondary
  H3.
- Optional stretch: one hover-reveal test for `<SectionTile>`
  (mock `matchMedia`, assert the `.landing-tile-detail` visibility
  contract).

**Estimated size**: small — 2-3 hours.

### ✅ `safeUrlForCss()` hardening for scheme-relative URLs (soft spot since v0.11.79) — CLOSED in v0.11.86

Closed in v0.11.86: `//host` and `/\host` are now rejected before the
site-relative `/` accept; the pinned "known soft spot" test flipped to
a hardened assertion plus two new pins. See
[`../changelog/v0-11-86.md`](../changelog/v0-11-86.md). Original note
preserved below per Convention #22.

`src/c/map/markerStyles.ts::safeUrlForCss()` accepts URLs starting with `/` — including `//host.example/...` (a scheme-relative URL that a browser resolves as `https://host.example/...`). Not exploitable today (avatar URLs come from Supabase, not user-controlled input), but flagged as a soft spot at v0.11.79. Fix: extend the validator to reject `startsWith('//')` before the `startsWith('/')` accept. One-line change + one test update in `src/test/marker-styles.test.ts` (the pinned "current behaviour — known soft spot" assertion flips from documented-current to documented-hardened).

**Estimated size**: trivial — 30 minutes.

### 🎤 LRC karaoke (time-synced lyrics in Listening Mode)
Time-synced lyrics highlighting the current line as the song plays. Requires a new `songs.lyrics_lrc` column (DB migration — next free number; `m019` was taken by the v0.11.89 rating fix), an LRC-format parser (`src/lib/media/lrc.ts`), and a per-line render inside `ListeningModePanel.tsx` tied to `currentTime` from `useMediaController`.

**Considerations**:
- The existing `SongLyrics` component renders full lyrics as-is; the LRC path is additive.
- Migration m019 needs to be idempotent + atomic per Convention #19.
- Editing the LRC content requires a new field on the upload/edit song form.

**Estimated size**: medium — 5-8 hours.

**Who acts** (v0.11.86): 🔗 — Claude writes the parser, UI and the
migration file; the operator must run `m019` in the Supabase SQL
Editor before it works on the live site. Status-board item **F-1**.

### ✅ Site-wide search bar — CLOSED in v0.11.87

Closed in v0.11.87 (status-board C-1), with no migration as planned:
`src/lib/search.ts` (`sanitizeSearchTerm` + `searchSite`, two parallel
queries), `<NavSearch>` dialog in the Navbar (desktop + mobile),
`/search?q=` results page (no-JS GET form, `noindex`), and the JSON-LD
`SearchAction` in `buildWebsiteSchema()`. Follow-ups are tracked as
**C-4** (search by tags / city) below. See
[`../changelog/v0-11-87.md`](../changelog/v0-11-87.md). Original note
preserved below per Convention #22.

A cross-table search UI in the Navbar: songs by title, profiles by name. Unblocks the JSON-LD `SearchAction` in `buildWebsiteSchema()` (currently omitted per v0.11.71 because there's no search).

**Considerations**:
- A single Supabase RPC (or view) that unions `songs` + `profiles` and returns typed rows.
- Client-side debounce + focus trap in the Navbar.
- Locale-aware result links via `localePath()`.

**Estimated size**: medium — 6-10 hours.

**Who acts** (v0.11.86): 🤖 — buildable with no migration: two
parallel `ilike` queries against public-by-design columns (public
`songs`, and `profiles` with an explicit column list — never
`SELECT *` on a guest-reachable query). A unified RPC/view can follow later
as an optimisation (that step would be 🔗). Status-board item **C-1**.

### ✅ Split `Navbar.tsx` (surfaced by v0.11.87) — CLOSED in v0.11.88

Closed in v0.11.88 (C-3): `Navbar.tsx` 551 → 342 lines; new
`UserMenu.tsx` (178), `MobileNavMenu.tsx` (134), `navTypes.ts` (21).
A 12-test behaviour lock (`src/test/navbar.render.test.tsx`) was
written against the unsplit Navbar first and passes unchanged after.
Original note preserved below per Convention #22.


`src/c/lay/Navbar.tsx` is 551 lines — over the 500-line limit for
source files. It was already 543 before v0.11.87; the search button
added 8. Natural extraction: `<UserMenu>` (desktop dropdown + its
Escape handling) and `<MobileNavMenu>` (the hamburger tray), both
taking `navLinks` / `authLinks` / `onLogout` as props. Behaviour must
stay identical (badges, realtime counters stay in Navbar).

**Estimated size**: small — 1-2 hours.

**Who acts**: 🤖. Status-board item **C-3**.

### ✅ Search phase 2 — tags, expertise, city (surfaced by v0.11.87) — CLOSED in v0.11.88

Closed in v0.11.88 (C-4). RLS check done first: `song_tags_select`
allows reads when the parent song is public (or to its owner);
`expertise_tags_select_public` is `USING (true)` — no new policy
needed, item stayed 🤖. `searchSite()` now runs a round of tag lookups
before the main queries and adds `id.in.(…)` (UUIDs only) to their
`.or()`; creators also match on `city`. Hits carry `matched_tag`,
shown as a `#tag` chip. See
[`../changelog/v0-11-88.md`](../changelog/v0-11-88.md). Original note
preserved below per Convention #22.


v0.11.87 searches song **titles** and creator **display name /
username** only. Natural next step: also match song tags
(`song_tags.tag`), creator expertise (`profile_expertise_tags.tag`) and
`profiles.city`. `city` is a plain `.or()` addition; tags need a
two-step lookup (tag → ids → `.in('id', ids)`), the same shape `/net`
already uses for its expertise filter.

**Considerations**:
- Verify `song_tags` is guest-readable for public songs before
  building on it (the `/songs` page embeds it, so it likely is). If a
  new RLS policy is needed, the item becomes 🔗.
- Every new term interpolation goes through `sanitizeSearchTerm()`.

**Estimated size**: medium — 3-5 hours.

**Who acts**: 🤖 (pending the RLS check above). Status-board item **C-4**.

### 🎨 UI improvements — map, ratings, profile, page guides, UI pass (surfaced by v0.11.88)

> **v0.11.89 progress**: **U-1 ✅** (keyless OSM basemap + failover,
> §0.11.89-B) · **U-2 ✅** (rich profile page + rebuilt editor) ·
> **U-3a ✅** (real save errors + Convention #25 test) · **U-3 / U-4**
> code shipped (`m019`, banner upload/display) — waiting only on the
> operator running `m019` (**OT-6**). **v0.11.90**: **U-6 ✅** (page
> guides on 17 routes). **v0.11.91**: U-5 part 1 — play counter code +
> `m020` (waits on **OT-7**), three checklist fixes, 13 static routes
> checked at 390 px (clean). **U-5** stays open (data-driven pages next).
> New 🔗 **F-5**: checklist "internal notes" are hidden from visitors in
> the UI since v0.11.91 but still readable via the API on public songs —
> needs a migration moving them to an owner-only table/column.
> See [`../changelog/v0-11-89.md`](../changelog/v0-11-89.md).

Operator report (with a phone screenshot of the creator map) and
follow-up answers, verified against the code — full findings, plan and
draft copy in [`../design/ui-improvements.md`](../design/ui-improvements.md):

- **U-1** creator-map basemap: CARTO tiles now return "API KEY
  REQUIRED" → keyless OSM tiles + the existing dark CSS filter +
  fallback provider. **Who acts**: 🤖 (urgent). Optional nicer dark
  style with a provider key: **OT-5** (👤).
- **U-3** ⚠️ **both rating types are broken in the database**: the stats
  triggers `update_creator_review_stats` (m013) and
  `update_song_rating_stats` (schema.sql) are not `SECURITY DEFINER`,
  so when user A rates user B's profile / song, the trigger's UPDATE of
  B's row is silently filtered by the owner-only RLS policy — the
  rating row is saved, but averages and counts never change. Fix =
  migration `m019` (SECURITY DEFINER + fixed `search_path` + backfill
  of all existing stats). **Who acts**: 🔗 — the operator runs `m019`
  once (**OT-6**). The code half (**U-3a**, 🤖): surface real save
  errors + a static test that cross-user trigger functions are
  SECURITY DEFINER.
- **U-2** profile 2.0: contact button, about card, social links
  (stored but never rendered), summary card, completeness meter,
  rebuilt edit form. No migration. **Who acts**: 🤖.
- **U-4** profile banner (`cover_url`) — in the same `m019`. **Who
  acts**: 🔗 (OT-6).
- **U-6** first-visit page guide popup on every page (draft copy for 17
  routes in the design doc), localStorage, "?" to reopen, global
  opt-out. **Who acts**: 🤖.
- **U-5** page-by-page UI pass; first finding: `songs.play_count` is
  never incremented by any code. **Who acts**: 🤖 (may need a small
  migration → 🔗, to be checked).

### 📜 Contract builder — toggle + multiple-choice questionnaire (surfaced by v0.11.88) — K-0 / K-1 done

Operator request, then refined: only on/off toggles and visible
multiple-choice buttons (no dropdowns, no typed values), notes on every
answer plus unlimited custom terms, only the song owner can edit, and
plain names instead of letters (Claude's choice: שותפות שווה · שותפות
לפי אחוזים · רישיון שימוש · העברת זכויות · יצירה חופשית). Parked in
v0.11.88; the operator asked for it in v0.11.110 (_"תעשה את 3, שמות לסוגי
החוזים וגם תעשה כל מה שניתן בלעדיי"_). No lawyer review yet, so the
design stays open. Design: [`../design/contract-builder.md`](../design/contract-builder.md).

- ✅ **K-0** (v0.11.110) the new names everywhere, one source; fixed the
  contradiction between `CONTRACT_LABELS` and `/deals` (§0.11.110-A).
- ✅ **K-1** (v0.11.111) client-only builder on `/deals#builder`.
- ✅ **K-2** (v0.11.120, m026 / OT-13 — run 2026-12-15) persist on the song, owner-only edits via RLS.
- ✅ **K-3** (v0.11.121, m027 / OT-14 — run 2026-12-15) the partner approves or comments; notifications both ways.
- **K-4** lawyer review. **Who acts**: 👤.

### 🧾 The rights record — R-3 … R-6 (surfaced by v0.11.125)

R-0 + R-1 shipped in v0.11.125 (m029 / OT-16); R-2 (free RFC 3161
timestamps + "download the record") in v0.11.130 (m030 / OT-17). Still to
do, in the operator's order (design: [`../design/rights-record.md`](../design/rights-record.md)):

- **R-2 follow-ups** (not urgent): when there are many rows, stamp the head
  of the chain once an hour instead of after each change (§6); a stamp is
  only asked by the person who made the change — rows written by a trigger
  for someone else (R-3 onward) get covered by the next stamp in the chain.
  The real TSAs were never reached from the sandbox: the first stamp in
  production is the real end-to-end check (OT-17 step 3).
- **R-3 — song collaborators + "let's settle it"** — waits for the
  operator's answer to §8 Q4 (collaborator vs. credit; recommendation in
  §8.1).
- **R-4 — changes by agreement**: everyone approves, the owner vetoes,
  the owner alone may end the collaboration; one open proposal per song;
  a stale proposal closes; no answer → closes after 14 days.
- **R-5 — content hashes** (lyrics / files) in the record.
- **R-6 — an email copy** — after OT-1.
- **Note:** `ContractHint` (`src/c/sng/ContractHint.tsx`) is no longer used
  by the forms, which now use `ContractTypePicker`. It stays for its test
  and a possible song-page use; remove it when nothing needs it.

### ✂️ Source files over the 500-line limit (surfaced by v0.11.88)

The 500-line rule applies to NEW files; these predate it or grew past
it. Line counts at v0.11.88 (excluding tests and the generated i18n
file):

| Lines | File | Note |
|---|---|---|
| 1027 | `src/lib/constants.ts` | data tables — may be fine to split by domain, low risk |
| ~~958~~ 295 | `src/c/sng/SongProductionChecklist.tsx` | **C-5 ✅ v0.11.91** — hook + 4 files in `src/c/sng/checklist/` |
| ~~856~~ 399 | `src/c/sng/ListeningMode.tsx` | **C-7 ✅ v0.11.97** — `src/c/sng/listening/` (queue hook + 5 parts); lock test `listening-mode.render.test.tsx` |
| ~~753~~ 442 | `src/c/map/CreatorMap.tsx` | **C-8 ✅ v0.11.98** — `filterCreators.ts`, `useTeamMenu.ts`, `MapModeHints` / `MapSelfControls` / `MapHelp`; lock test `creator-map.render.test.tsx` |
| ~~741~~ 363 | `src/lib/seo.ts` | **C-9 ✅ v0.11.101** — JSON-LD builders → `src/lib/seoSchema.ts`; lock test `seo.lock.test.ts` |
| ~~730~~ 74 | `src/c/sng/UploadSongForm.tsx` | **C-6 ✅ v0.11.94** — `src/c/sng/upload/` (hook + 3 steps + form helpers); lock test `upload-song-form.render.test.tsx` |
| ~~709~~ 478 | `src/lib/media/useMediaController.ts` | **C-10 ✅ v0.11.102** — `embedSdks.ts`, `mediaControllerTypes.ts`, `mediaDrivers.ts`; lock test `media-controller.lock.test.tsx` |
| ~~689~~ 253 | `src/c/map/SetLocationModal.tsx` | **C-11 ✅ v0.11.103** — `useSetLocation.ts`, `LocationMethods.tsx`, `setLocationGeo.ts`; lock test `set-location-modal.render.test.tsx` (+ the stray "$" fix, §0.11.103-A) |
| ~~621~~ 290 | `src/c/auth/AuthModal.tsx` | **C-12 ✅ v0.11.104** — `useAuthForm.ts`, `AuthFields.tsx`, `GoogleSignInButton.tsx`; lock test `auth-modal.render.test.tsx` (+ the terms link locale fix, §0.11.104-A) |
| ~~619~~ 394 | `src/app/songs/[id]/page.tsx` | ✅ v0.11.92 — song page redesign moved pieces to `src/c/sng/page/` + `src/lib/songPage*.ts` |
| 588 | `src/t/database.ts` | type definitions — can stay |
| ~~567~~ 104 | `src/c/map/MapPageClient.tsx` | **C-13 ✅ v0.11.105** — `useCreatorTeams.ts`, `TeamsPanel.tsx`; lock test `map-page-client.render.test.tsx` |
| ~~505~~ 75 | `src/c/msg/MessagesClient.tsx` | **C-14 ✅ v0.11.106** — `useInbox.ts`, `ConversationList.tsx`, `ChatPane.tsx`; lock test `messages-client.render.test.tsx` (+ four link-locale fixes, §0.11.106-A) |

**Method** (proven on Navbar in v0.11.88): write a behaviour-lock
render test against the current file, split, run the same test
unchanged. One or two files per release, biggest first.

**Who acts**: 🤖. C-5 ✅ v0.11.91, C-6 ✅ v0.11.94, C-7 ✅ v0.11.97, C-8 ✅ v0.11.98, C-9 ✅ v0.11.101, C-10 ✅ v0.11.102, C-11 ✅ v0.11.103, C-12 ✅ v0.11.104, C-13 ✅ v0.11.105, C-14 ✅ v0.11.106. **The list is done**; `constants.ts` (data) and `database.ts` (types) stay.

### ✅ Upload form — issues surfaced by the C-6 split (v0.11.94, status board U-5b) — CLOSED in v0.11.95

Pinned as current behaviour by `src/test/upload-song-form.render.test.tsx`
(update the lock test when fixing each):

1. A rejected cover's error stays after a valid cover is picked (audio clears it).
2. Step 3 shows the raw Hebrew genre on `/en` (no `localizeGenre`).
3. Title / YouTube / Spotify are saved untrimmed (only Suno + lyrics_lang are cleaned).
4. The cover goes to `song-covers/{uid}/tmp_<ts>/…` and is never moved; a failed song insert leaves it orphaned.
5. Silent failures: audio upload / `song_files` insert (the song saves without audio, no message), `song_tags` insert, profile lookup error.
6. Minor: cover preview object URL never revoked; file inputs not reset (same file can't be re-picked after a rejection); step buttons lack `type` / `aria-label` / `aria-current`; the unreachable "title required" check in `submit()`.

**Who acts**: 🤖 (U-5b). **All six fixed in v0.11.95** (§0.11.95-A); the
lock test asserts the fixed behaviour.

### 🎛️ Versions of a writer's lyrics — follow-ups (surfaced by v0.11.95)

Shipped in v0.11.95 behind m023 (OT-10): a song can point at another
member's public lyrics; credit + "versions of these lyrics" + a
notification. Possible next steps, only if the operator wants them:
- **writer's consent** — a per-song "open for versions" switch, or
  versions that wait for the writer's approval before they show on the
  lyrics page (needs a column / table → migration);
- **edit the reference** — the edit-song form doesn't change
  `lyrics_source_song_id` yet (re-upload, or ask);
- show "lyrics: <writer>" on song cards and in search.

**Who acts**: 🤖 after OT-10 (🔗 for the consent option).

### 🧪 Un-skipping the 16 stub tests
Cross-references the Open Issue above. Requires a `gather-songs-test` Supabase project, applied migrations, `.env.test` file with `TEST_SUPABASE_URL` + `TEST_SUPABASE_SERVICE_KEY`, then un-skipping `profile-trigger.test.ts` (3 tests) followed by `rls-isolation.test.ts` (13 tests). Mostly operational (Supabase Dashboard) rather than code work.

**Estimated size**: small — 2-3 hours if the operator provisions the project promptly.

**Who acts** (v0.11.86): 🔗 — blocked on operator task **OT-3**
([guide](../operator-tasks/OT-3-test-supabase-project.md)).
Status-board item **F-4**.

### ⭐ Profile review system phase 2
The auth-redirect reason `review` was added in v0.11.68 and the `CreatorReviewControl` component is wired for the guest-block path, but the actual review UI is minimal. Phase 2 would build a proper review composition flow (rating stars + optional text + edit/delete controls for the reviewer + moderation queue for the profile owner).

**Estimated size**: medium — 4-6 hours.

**Who acts** (v0.11.86): 🔗. Re-scoped during v0.11.86 triage: the
reviewer's own edit + delete controls already exist in
`CreatorReviewControl.tsx` (m013's `creator_reviews_update_own` /
`_delete_own` policies back them). What remains is the moderation
queue for the profile owner, which needs a new column/policy (e.g. a
`hidden_by_owner` flag the reviewee may set) — that is a migration
the operator must run. Status-board item **F-3**.

### 📧 Locale-aware email templates (surfaced by v0.11.85)

Supabase's email templates are **global per event** — one Confirm-Signup
template, one Reset-Password template, etc. v0.11.85 installed Hebrew
versions per operator instruction, but a future English-speaking user
who hits register/reset gets the same Hebrew email. Three workarounds
worth evaluating when the problem becomes real:

1. **Bilingual template** — put Hebrew above English (or vice versa) in
   the same HTML. Ugly but zero engineering.
2. **Supabase Edge Function on the auth webhook** — subscribe to
   `auth.email_send`, read the user's stored locale from `user_metadata`
   (would need to be set by the client at signup), rewrite the email
   body accordingly. Cleaner but adds a new function to maintain.
3. **Two Supabase projects** — one Hebrew, one English, route new signups
   by locale. Extreme; not recommended unless the split becomes
   product-strategic.

**Estimated size**: small (option 1, 30 min) → medium (option 2, 4-6 h)
→ large (option 3, 8+ h).

**Who acts** (v0.11.86): 🔗 — depends on **OT-1** (email delivery)
being done first; every option ends with the operator installing the
template or function in Supabase. Status-board item **F-2**.

### 📈 Sender-domain reputation warming (v0.11.85 — monitoring)

Not a code item — an ops one. The first ~50-100 emails from a fresh
domain (`no-reply@gather-songs.com`) often land in spam even when
SPF + DKIM + DMARC are all green. This is normal deliverability
warming behaviour, not a bug. Actions when this happens:

1. Watch **Resend → Logs** for the "Delivered" vs "Bounced" ratio.
2. Ask the first few beta testers to mark the email as "not spam" /
   move it to inbox — this trains Gmail's / Outlook's reputation
   model faster.
3. Do NOT raise the sending volume artificially — natural growth is
   what reputation systems expect.
4. If deliverability stays bad after ~200 emails, consider adding a
   `send.gather-songs.com` subdomain to isolate transactional mail
   from any future marketing mail (recommended by Resend and
   Postmark alike).

**Estimated size**: zero code, ongoing monitoring.

**Who acts** (v0.11.86): 👤 — operator task **OT-4**, starts after
**OT-1**.

### 📈 Scaling to tens of thousands of users — SC-1 … SC-11 (surfaced 2026-11-03, after v0.11.130)

**Operator's decision (2026-11-03):** record only, change nothing now.
In the operator's words: _"כל עוד זה עובד ואין הרבה משתמשים אין סיבה לעשות
שינוי מהותי שיעלה כסף. כרגע אין משתמשים משלמים ולכן אין איך לממן את התשלום
גם אם הוא קטן יחסית. כרגע עדיף שהכל יהיה חינם."_ So everything stays on the
free tiers. **Revisit when the site reaches a few thousand active users**, or
earlier if one of the "early warning" signs below shows up. Status-board
item **SC**.

Source: a capacity review for a target of 60–70K monthly active users
(~1–3K at peak at the same time). Prices are approximate and must be checked
on the providers' pages before acting.

**Early warning signs (check these from time to time — free):**
- Cloudflare dashboard → Workers → requests per day nearing **100K/day**
  (the free-plan limit; requests over it fail).
- Supabase dashboard → Usage: egress nearing the free quota, DB size, or
  Realtime peak connections nearing the free limit. **Storage size is now
  watched by the site itself** (v0.11.135, SC-12 — an alert at 70% / 90%).
- ~~The map shows **~1,000 creators**~~ — fixed in 0.11.131 (SC-1).
- Nominatim / OSM tiles start failing or returning 403/429 (see SC-6, SC-7).
- Resend: daily/monthly send limit reached (see SC-10).

**Code items (🤖 — no cost by themselves, but do them only when needed):**

| ID | What | Where | Why |
|---|---|---|---|
| ~~SC-1~~ | ✅ **0.11.131** — done ([changelog](../changelog/v0-11-131.md)): reads every creator page by page past 1,000; same single query below that. _Original note:_ The map loads **all** map creators with no `limit` → load by visible area (bounding box) or cluster on the server | `src/app/map/page.tsx` (`public_map_creators` query) | Supabase returns at most 1,000 rows by default — beyond that creators vanish from the map silently; the payload also grows with every creator. **The first item likely to bite, even on the free tier.** |
| SC-2 | **Full version waits for 👤 OT-21** (bucket `gather-songs-cache`). **v0.11.136 — first step done:** guest page loads (`/`, `/songs`, a song, a profile, `/net`, `/map`, `/deals`, `/about`, `/tos`, `/contact`) kept 60 s and link-preview images 15 min in the free Workers Cache API by `worker.ts` (§0.11.136-A). Still open: Page caching: add an OpenNext incremental cache (KV / R2) + `revalidate` for public pages (song page, profile, `/songs`) | `open-next.config.ts`, the page files | Every page is SSR'd per request and queries Supabase each time |
| SC-3 | **v0.11.136 — first step done:** no auth cookie → the middleware skips the Supabase client entirely. Still open: Middleware: replace `auth.getUser()` with `getClaims()` (asymmetric JWT keys, verified locally) and skip it when there is no auth cookie | `src/middleware.ts` (~line 188) | Today every page load (guests too) makes a network call to Supabase Auth |
| SC-4 | Listening mode: narrower `select` instead of `*` + joins, and `createSignedUrls` (one call) instead of one signed URL per track | `src/c/sng/useListeningPool.ts` | Up to 200 songs × full rows + N signed-URL calls per queue |
| SC-5 | DB: run Supabase **Performance Advisor**; make sure indexes exist on hot filters (`songs.owner_id`, `songs.is_public`, `songs.created_at`, `song_saves.user_id`) and RLS policies use `(select auth.uid())`. **v0.11.138 addition:** the text searches (`/songs` title, `/search`, Navbar) use `ilike '%…%'`, which a normal index can't serve — at tens of thousands of rows add `pg_trgm` GIN indexes on `songs.title`, `profiles.display_name` / `username` / `city`, `song_tags.tag`, `profile_expertise_tags.tag`; and a `(is_public, created_at desc, id desc)` index for the paged `/songs` list | `db/` (a new migration) | Not checked in depth yet |
| SC-6 | Location search: the public Nominatim server is queried while typing — its usage policy forbids autocomplete. Option that stays free: search locally in the authority / settlement data already in the project | `src/c/map/MapSearch.tsx` (~line 121), `src/lib/geo.ts` | Will be blocked at volume |
| SC-7 | Map tiles come from `tile.openstreetmap.org`, which is not meant for heavy traffic → a tile provider, or self-hosted PMTiles on R2 | `src/c/map/basemaps.ts` (already accepts a URL from an env var) | OSM tile usage policy |
| SC-8 | Load test (k6 or similar) before a big launch / campaign | — | To see what breaks first |

**Paid / account items (👤 — they cost money, so only when there is income or real need):**

| ID | What | Approx. cost / month |
|---|---|---|
| SC-9 | Cloudflare **Workers Paid** (free = 100K requests/day) | ~$5–15 |
| SC-10 | Supabase **Pro** + compute upgrade (Small/Medium); Realtime connections over the included amount (the site opens up to 4 channels per signed-in user: Navbar, Inbox, Dashboard, reviews) | ~$50–115 |
| SC-11 | **Waits for 👤 OT-21** (enable R2 + bucket `gather-songs-audio`). **Audio to Cloudflare R2** (storage ~$0.015/GB, **free egress**) + a 128 kbps playback copy instead of streaming the original (up to 20 MB). This is the biggest cost lever: at ~15 plays per user per month × ~6 MB ≈ 5 TB/month, Supabase egress would cost ~$150–500/month vs. ~$5–10 on R2 | ~$5–10 (vs. $150–500 if left on Supabase) |
| — | Email: Resend paid plan once signups exceed the free quota (depends on OT-1) | ~$20 |
| — | Map tiles / geocoding provider (if SC-6 / SC-7 are not solved for free) | $0–50 |
| — | Sentry Team (only if the free error quota runs out) | $0–26 |

**Estimated total at 60–70K users:** ~$80–240/month with SC-11 (audio on R2);
~$225–725/month without it. Optional: Supabase PITR backups (~$100/month).

**Capacity estimate on the free tiers — updated 2026-11-22 with real numbers**
(asked by the operator; the first estimate of 2026-11-21 was from assumptions only).

_Real usage, from the operator's screenshots (2026-11-22):_

| Source | Number | What it means |
|---|---|---|
| Cloudflare zone, 30 days | 61.11k requests, "3.04k unique visitors", 4 GB, 3% cached | Counts every request, static files too. "Unique visitors" are IP addresses — mostly bots and link previews, not people |
| Cloudflare Worker, 30 days | 30.38k requests (≈1,000 / day; ≈650 without one bot burst of ≈11.5k on 4 Nov) | **This is what counts toward the 100K / day limit.** Static files (`_next/static`, `public/`) are served without the Worker and don't count |
| Worker status codes | 2xx 15.29k · 3xx 560 · **4xx 12.11k (40%)** · **5xx 2.42k (7.97%)** | 4xx = mostly bots probing paths that don't exist. **5xx needs a look** (Observability → Investigate, filter on status ≥ 500) — server errors, not a capacity problem |
| Supabase, 15 days (7–22 Nov) | Storage **49 MB / 1 GB (5%)** · DB 29 MB / 500 MB (6%) · Egress 0.053 GB + cached 0.06 GB of 5 GB each · Realtime peak 2 / 200 · **MAU 1** | MAU 1 = only one signed-in member was active this cycle (most likely the operator). The "5–9 users" are accounts or guests |

_The estimate now:_
- **The first wall is Supabase Storage** (1 GB, it only grows): 49 MB today →
  roughly **100–180 creators who upload audio**, depending on how much each one
  uploads. Listeners take no space.
- **Then Supabase egress** (5 GB / month, ≈2% used): roughly **150–400 active
  members** (was 70–100 in the first estimate).
- **Cloudflare Workers** (100K requests / day, ≈1% used): ≤ 70 Worker requests
  per member per day → roughly **700–1,500 members active per day** (≈1,400 in
  the realistic case). Bot traffic doesn't grow with the community.
- Realtime (200), the DB (500 MB) and Auth (50K MAU) come much later.
- **The 1 GB is probably shared with the org's second Supabase project** — check
  it has no files.
- **Watch**: ✅ **v0.11.135 (SC-12)** — the site tells the operator itself at
  70% / 90% of the storage and when a member was refused (m032 / OT-19, below).
  Start SC-11 (audio to R2, free) at the 70% alert.

### CPU limit on Workers Free — §0.11.136-A (found 2026-11-22)

The Worker's 5xx (≈8%) were "Worker exceeded CPU time limit" (≈10 ms per
request on the free plan): bot probes, link-preview images, some real pages.
v0.11.136: `worker.ts` (404 for probes, edge cache for previews + guest pages)
+ SC-3's first step. 👤 OT-20 (optional, free): a WAF rule that blocks the
probes before the Worker. **Watch** Observability → Events, filter
`$metadata.error` exists: if real pages keep failing, next is SC-2 in full
(OpenNext incremental cache on R2 / KV, needs a bucket — 👤) and only then the
paid Workers plan ($5/month, 30 s CPU), per the operator's "free first" rule.

### IMG-1 — smaller uploaded images ✅ v0.11.137

> Done in v0.11.137 (`src/lib/imageShrink.ts`). **Change from the plan below:**
> song covers and avatars are re-encoded as **JPEG**, not WebP — the
> link-preview images (Satori + resvg) can't draw WebP (a WebP cover rendered
> as a black square, checked with next/og). Banners → WebP. Checked in
> Chromium: a 24 MB 4000×3000 image → 91 KB cover (1200×900), 7 KB avatar,
> 104 KB banner; GIF unchanged. Original note kept below (Convention #22).


The operator asked whether converting uploads to SVG would help. **SVG is not
the right format for photos** (an SVG of a photo either wraps the same bitmap —
bigger — or traces it into a heavy, ugly vector; SVG uploads can also carry
scripts, so the site must not accept them). The idea behind it is good: in the
browser, before upload, **shrink and convert to WebP** (canvas `toBlob('image/webp')`):
song cover ≤ 1200 px, avatar ≤ 512 px, banner ≤ 1600 px, quality ≈ 0.82.
Typical phone photo 2–5 MB → 80–250 KB. Helps the first capacity wall
(Supabase Storage) and egress, and pages load faster. Doesn't change the
Worker CPU (images come straight from Supabase). Audio is the big part — that's
SC-11 / a 128 kbps copy. Files: `upload/useUploadSong.ts`, `ProfileEditForm`,
a new `src/lib/imageShrink.ts`. GIF / already-small images kept as they are.

### SC-12 — storage alerts ✅ v0.11.135 (m032 / OT-19)

The operator's request (2026-11-22): _"תוסיף אזהרה למשתמשים והודעה נפרדת ושונה
לי כשאין מקום יותר … עדיף שאקבל הודעה לפני שהמקום נגמר ועדיף שמשתמשים לא
יקבלו הודעה כל עוד יש מקום למה שהם מעלים"_.

- `storage_room(p_bytes)` (SECURITY DEFINER) — asked right before every
  upload (song audio + cover, profile avatar + banner, a version's file, a
  suggestion attachment) with the total size. Room ⇔ used + bytes ≤ limit −
  10 MB reserve. Answers only true / false.
- **Members**: a message (`storage.full`) only when their files don't fit;
  nothing is written. No files (links only, lyrics only) → nothing is asked.
- **Operator**: an in-app notification (`storage_warning`) at 70%, at 90%, and
  when a member was refused; a higher level at once, the same level again
  after 3 days; reset under 70%.
- Settings in `site_capacity` (one row, RLS without policies): `limit_bytes`
  (1 GB), `reserve_bytes` (10 MB), `operator_id` (set once in OT-19).
  **After adding space, update `limit_bytes`** (OT-19 has the line).
- Never blocks by mistake: before m032, on an error or anything unexpected,
  the upload goes on as before.
- Not covered: Supabase egress (plays) — no alert yet; watch Supabase →
  Usage, or move audio to R2 (SC-11), which removes that limit too.

**The map at scale:**
- Every visit loads every creator, so the page grows with the community.
  - SC-1 removed the 1,000-row cutoff.
  - At about 5,000 creators that is roughly 1–2 MB of data per visit.
  - The browser clusters markers well up to about 10K.
  - The fix then is SC-2 / loading by visible area (Convention #27 applies).
- Location search uses the public Nominatim server (SC-6). Its policy
  forbids search-as-you-type, so it will be blocked at volume. This is the
  map's first real limit and has a free fix.
- No tiles by default (v0.11.122), so the OSM tile limit (SC-7) applies only
  if tiles are turned back on.
- First-load speed: M-2.

**SC-11 update — R2 is likely free at this scale:**
- R2's free tier (as recalled: 10 GB storage, zero egress) would cover the
  audio of about 800 such users.
- It removes the egress limit on plays.
- So SC-11 is the **first** item to do once uploads grow, and it probably
  costs nothing.
- Move audio uploads to R2 (or new uploads first) and keep a 128 kbps
  playback copy.

**Suggested order when the time comes:** ~~SC-1~~ (done in 0.11.131),
~~SC-12~~ (storage alerts, done in 0.11.135)
→ SC-3, SC-2, SC-4, SC-5 (free, lower the load so the free tiers last longer)
→ SC-6, SC-7 (free alternatives first) → SC-9 → SC-11 → SC-10.

**Who acts**: 🤖 SC-1 … SC-8, SC-12 (code) · 👤 SC-9 … SC-11 (accounts + payment) · 👤 OT-19 (run m032).
Status-board item **SC** — deferred by the operator until there are thousands
of users.

### 🎨 Generated song covers — stage 2: the owner picks the style (CV-2, surfaced by v0.11.132)

> ✅ **Code done in v0.11.133** — works live after **OT-18** (m031). The
> operator approved CV-1 live (D-4) and asked that only the owner can edit
> it and only in the song's own options: the picker lives in the upload
> form's media step and the owner-only edit page; RLS `songs_update_own`
> limits writes to the owner (checked on Postgres 16). See
> [`../changelog/v0-11-133.md`](../changelog/v0-11-133.md). Original note
> preserved below per Convention #22.

Stage 1 (CV-1, v0.11.132) gives every song without an uploaded image its
own generated cover:
- the colour family comes from the genre;
- one of nine styles, the shade and the details come from the song id.

Code: `src/lib/covers/`, `src/c/ui/SongCover.tsx`. Design + decisions:
[`../design/song-covers.md`](../design/song-covers.md).

The operator's follow-up idea (2026-11-21): _"במקום שמשתמש יוכל רק להעלות
תמונה, אולי הוא יוכל לבחור איך ייראה הדפוס והאלמנטים של השיר שלו. הגוון
הוא לפי הז'אנר, לכן את זה הוא לא יוכל לקבוע, אך את השאר למה לא?"_ — agreed,
with the rule **"style + shuffle yes, colour no"**, and only after stage 1 is
approved live.

**What to build** (full spec in the design doc, §2):

1. **A migration** — the next free number; m031 / m032 are earmarked for
   R-3 / R-4. _(v0.11.133: took m031; R-3 / R-4 move to m032 / m033.
   v0.11.135: m032 went to SC-12; R-3 / R-4 move to m033 / m034.
   v0.11.141: m033 went to BH-1 "Behind the song"; R-3 / R-4 move to m034 / m035.
   v0.11.143: m034 went to U-9; v0.11.147: m035 went to SEC-2; v0.11.148: m036 went to
   CRS-1 follow; v0.11.149: m037 went to A11Y-1; **v0.11.155: m038 went to
   D-8 — R-3 = m039, R-4 = m040.**)_
   - `songs.cover_style TEXT NULL`, with a CHECK limiting it to the nine
     keys. NULL means automatic.
   - `songs.cover_variant INTEGER NOT NULL DEFAULT 0`, with
     `CHECK (cover_variant >= 0)`.
   - It must be idempotent.
   - Check that `m009` (the lock on immutable song fields) and the songs RLS
     let the owner update both columns.
   - A new OT guide + a row in `WORKDAY.md`.
2. **Works before the migration runs.** Detect the columns the same way
   `openCallSupported` does. If they are missing, there is no picker and the
   cover stays automatic.
3. **The picker** — in the upload form's media step and in `EditSongForm`:
   - nine thumbnails in the colour of the genre currently chosen in the form;
   - an "אוטו׳" tag on the automatic style until the owner chooses;
   - "🎲 ערבב וריאציה" → `variant + 1`; if no style is chosen yet, it first
     fixes the current automatic style (`coverAutoStyle(id)`);
   - "חזרה לבחירה אוטומטית" → `null` / `0`;
   - no colour control at all;
   - an upload still wins;
   - a new song needs its id before insert (or a temporary preview id), so
     that the saved cover matches the preview.
4. **Display:** every `SongCover` caller passes `cover_style` / `cover_variant`.
   The generator already accepts both and is tested for them. The columns go
   into those queries, behind the detection in (2).
5. **Translations:** the style names (he / en — the table is in the design
   doc) and the picker labels go in `translations.csv`.

**Estimated size**: medium — about one release.

**Who acts**: 🔗 — code done (v0.11.133); live after the operator runs
**OT-18**. Status-board item **CV-2**.

### 🔒 Next.js security advisories (SEC-1, surfaced by v0.11.132)

> ✅ **Done in v0.11.134** — Next.js 16.4.6 + OpenNext 1.20.18, tested first
> in a separate worktree (the operator asked for a fork; GitHub does not fork
> a repo into its own account), then applied. See
> [`../changelog/v0-11-134.md`](../changelog/v0-11-134.md). **Still open,
> low priority:** `npm audit --omit=dev` reports 12 findings in build /
> local-dev tooling (glob / minimatch, browserslist, wrangler / miniflare /
> undici, the Sentry bundler plugin) — bump them when fixed versions appear
> within their current majors; never `npm audit fix --force`. Original note
> preserved below per Convention #22.

While building v0.11.132:
- `next build` and `next dev` stopped once with "Your version of Next.js is
  affected by a known security vulnerability". Both run normally on the
  second try.
- `npm audit --omit=dev` confirms **moderate** advisories for
  `next 16.0.0 – 16.4.4`. The site runs **16.4.2**; the fix is in **16.4.5+**.
  They cover `use cache` / Cache Components leaks, an SVG check in image
  optimisation, Edge-runtime header exposure, and response injection in
  self-hosted fetch forwarding. Most are in features the site doesn't use
  (no `use cache`, no Edge runtime — OpenNext), but the version should still
  move.
- The audit also flags **high** advisories in transitive dependencies of
  `@opennextjs/aws` / `@opennextjs/cloudflare` (glob / minimatch,
  body-parser, undici). Its proposed `npm audit fix --force` would
  *downgrade* OpenNext to 0.3.0, a breaking change. **Don't run it.**

**What to do**:
- Bump `next` to the latest 16.4.x (and `eslint-config-next` if present).
- Check for a newer `@opennextjs/cloudflare` 1.x that pulls in fixed
  dependencies.
- Then the full check: `npx tsc --noEmit`, `npm test`, `npm run build`,
  `npm run build:cloudflare`, a local `preview`, and the AGENTS.md note
  (read `node_modules/next/dist/docs/` for anything that changed).
- Ship it as a release on its own, so a problem points at one thing.

**Who acts**: 🤖 — the operator said yes (D-5, 2026-11-21) on one condition:
_test it separately first_ (they suggested a GitHub fork), and only then
change the project. Status-board item **SEC-1**.

### 🗺️ The map's first load is slow (M-2, surfaced 2026-11-21)

The operator, while checking the v0.11.134 preview: _"הטעינה הראשונה של
המפה היא עדיין איטית"_. This is not new, and not from 0.11.132–134: measured
the live version against the new one side by side, the map was the same or
slightly better.

**The map has no tiles** (none since v0.11.122). The likely costs on a first
visit are:
- `src/c/map/authorityBoundaries.ts`: about 250 KB, loaded and decoded at
  every zoom by `boundaryData.ts`;
- `settlementBoundaries.ts`: about 485 KB, loaded from zoom 10;
- the `public_map_creators` read.

**Ideas** — measure first, then pick:
- a simplified, smaller authority file for low zooms;
- load the boundaries after the map is painted, not before;
- cache the decoded shapes between visits.

**Rule:** Convention #27 applies. New files and the smallest hooks only, no
restructuring, and the map locks run unchanged. **Start only after the
operator's explicit OK.**

**Who acts**: 🤖 — but only with the operator's OK (map rule #27). No SQL, no
operator task. Status-board item **M-2**.

### 🗺️ The map and server-side filtering — MAP-S1 … MAP-S3 (surfaced by v0.11.138)

The operator asked (2026-11-23) to move filtering to the server everywhere,
"also the map", if that is the right thing. `/songs` and `/net` moved
(v0.11.138, SRV-1). For the map they were asked first and chose **"רק לתעד,
לא לגעת"** — record only, the map code stays as it is. Convention #27 applies
to all three items: start only after the operator's explicit OK.

**Why the map filters in the browser (and why that is right for now):** the
whole list is loaded once, then the filters (roles, open call, details, area,
distance), the legend and the area counts react instantly with no request.
Moving the filters alone to the server would add a round trip per click and
save nothing, because with no filter the map still needs everyone.

| ID | What | Where | Change |
|---|---|---|---|
| MAP-S1 | Open calls are read with a cap of 300 (`MAP_OPEN_CALLS_LIMIT`); past 300 open calls on public songs, "only creators with an open call" silently misses people and popups miss their calls | `src/lib/openCall.ts` (`getOpenCallsByOwner`), called from `src/app/map/page.tsx` | Server only: page through them with `fetchAllRows` (as SC-1). The map's client code is untouched |
| MAP-S2 | Each creator's full `bio` is sent to the browser, but the popup shows the first 100 characters (`buildPopupHtml`) | `src/app/map/page.tsx` (the `creators` mapping) | Server only: send `bio.slice(0, 101)` — the popup's "longer than 100 → 100 + …" rule gives exactly the same text |
| MAP-S3 | Move the map itself to the server: load by visible area (bounding box) with the filters applied in the database and clustering on the server | a new RPC + PostGIS (a migration, 👤), the map's data hooks | A redesign of the filters, legend, area counts and list — the kind of change #27 forbids without a plan the operator approved. **Signs it is time:** the map's data (the `/map` page response) passes ~1–2 MB, or ~5,000 creators on the map, or the first load (M-2) gets slower with more creators |

**Who acts**: 🤖 for MAP-S1 / MAP-S2 (no SQL), 🤖 + 👤 (PostGIS migration) for
MAP-S3 — all only with the operator's OK. Status-board item **MAP-S**.

### ✅ Lint doesn't run (QA-1, surfaced by v0.11.138) — CLOSED in v0.11.139

**Done in v0.11.139** ([changelog](../changelog/v0-11-139.md), Convention #28): `npm run lint` = `eslint .` with the Next 16 flat config, 0 errors. Left as warnings on purpose: 39 × `react-hooks/set-state-in-effect` (Convention #3 pattern — rewrite one only when that component is changed anyway) and 9 in the map (#27, only with the operator's OK). _Original note:_

`npm run lint` runs `next lint`, which Next.js 16 removed, and the project has
no `eslint.config.mjs` — so no lint has run since the upgrade (v0.11.112). A
trial with the recommended Next 16 flat config
(`eslint-config-next/core-web-vitals` + `/typescript`) found **58 errors, 44
warnings**: `react-hooks/set-state-in-effect` × 39, `react-hooks/static-components`
× 11, `react-hooks/immutability` × 4, `no-explicit-any` × 2, a few more; plus
unused variables and `<img>` warnings. Some are in map files (#27).

**Plan:** add `eslint.config.mjs` + `"lint": "eslint ."`; fix the non-map
findings file by file with tests; the map's findings only with the operator's
OK (or switched to warnings for the map folder). v0.11.138 already fixed the
ones in the files it touched (`SongFilters` / `PartnerFilters` chips, unused
imports on `/songs`).

**Who acts**: 🤖 — with the operator's OK (it touches many files). Status-board
item **QA-1**.


---

### 🏷️ The @handle — follow-ups (surfaced by v0.11.143)

Three things v0.11.143 deliberately left alone, each with the reason.

**1. `display_name` is still the real name Google supplies.** For a Google
sign-up, `handle_new_user()` takes `raw_user_meta_data->>'full_name'`, so a
member's legal name becomes their display name without them typing it. The
handle no longer leaks their email, but this field may be leaking more: a
display name appears everywhere on the site, far more than the handle does.
NOT changed in v0.11.143 because rewriting people's visible names behind
their backs is its own surprise, and the field is already editable. What is
probably right: tell a member who asks about privacy that the field is there
(OT-23 says so), and consider a one-time prompt for anyone whose
`display_name` still exactly equals Google's value. **Who acts**: 👤 decides,
🤖 builds.

**2. `VALIDATE CONSTRAINT username_format`.** The CHECK ships `NOT VALID` on
purpose (Convention #29). Promoting it is a one-liner under a weak lock, and
should happen once the operator has run m034's pre-flight query and seen no
rows. **Who acts**: 👤 — listed at the end of
[OT-23](../operator-tasks/OT-23-run-m034.md).

**3. The `username` / monitoring-sanitiser mismatch is now resolved, but
worth re-checking.** `src/test/monitoring-sanitize.test.ts` asserts that
`username` is NOT sensitive. That was true in principle and false in fact
while handles were email-derived; from v0.11.143 new handles are neutral, so
the assertion is honest again for anyone who signs up from here on. It stays
dishonest for existing members until they choose a handle — which is exactly
what the dashboard prompt is for. Nothing to build; re-read this once most
members have `username_chosen = true`. **Who acts**: 🤖 (a read, later).

**Not deferred — rejected, with reasons** (so they are not revisited blind;
the full reasoning is in [`../changelog/v0-11-143.md`](../changelog/v0-11-143.md)):
deriving the handle from `display_name` (Hebrew letters all become `_`, and it
would turn a harmless display-name edit into a silent URL break); an
"anonymous mode" that hides the @ (the @ *is* the URL — hiding the label hides
it from nobody, and it would cut the member off from credits and rights
agreements); and a permanent `/pro/u/<id>` address (rescues none of the links
already shared, moves the auth user id into the canonical tag and the sitemap,
and a permanent unchangeable identifier is the opposite of what a member
seeking anonymity wants).

---

### 💾 Nothing watches the DATABASE disk — and that one has a cliff (surfaced 2026-12-15)

> **The action lives in [OT-24](../operator-tasks/OT-24-capacity-monitoring-gaps.md)** — what to do, what has already been ruled out, and the three triggers that make it relevant. This section is the background.

`m032` / OT-19 watches **file storage**: `storage_room()` sums
`storage.objects` against `site_capacity.limit_bytes` (default 1 GiB) and
writes a `storage_warning` notification at 70% / 90%. That is the bucket —
audio and images.

**The database disk is a separate quota, it is not watched by anything, and
it fails harder.** From Supabase's own documentation
(`guides/platform/database-size`, read 2026-12-15):

- Free plan disk is **2 GB**, separate from the 1 GB of file storage.
- *"When disk usage reaches 95%, Supabase puts your database into read-only
  mode."*
- *"If the disk becomes full, Postgres shuts down. It stays down until you
  upgrade to the Pro Plan."*
- Read-only is discovered through errors, not warnings: SQLSTATE `25006`
  (`cannot execute INSERT in a read-only transaction`) and `53100`
  (`disk_full`). The docs point at the Logs Explorer, not a notification.

So the failure mode is: the site silently stops accepting any write —
uploads, messages, ratings, profile edits — and the only signal is errors in
the logs.

**And Supabase does not email about it.** The billing FAQ says only "you will
be notified when you exceed the Free Plan quota" without ever saying how, no
notification-settings path is documented anywhere, and
`guides/platform/cost-control` says plainly that setting budgets or
*"receiving notifications when certain costs are reached"* is not available
and is a future plan. The documented way to see where you stand is the
organization usage page: `https://supabase.com/dashboard/org/_/usage`.

**Not urgent at the time of writing** — 11 members, 14 songs, so the database
holds very little. Worth doing before any growth:

1. Cheapest: look at the usage page now and then. Zero code.
2. Extend `storage_room()` / `site_capacity` to also read
   `pg_database_size(current_database())` and raise the same
   `storage_warning` at 70% / 90% of the disk quota. The notification
   plumbing already exists; only the measurement is missing.
3. The email bridge (below) would make either of these reach an inbox.

**Who acts**: 🤖 for (2), 👤 for (1).

### 📧 Notifications never leave the site (surfaced 2026-12-15)

> **The action lives in [OT-24](../operator-tasks/OT-24-capacity-monitoring-gaps.md)** — what to do, what has already been ruled out, and the three triggers that make it relevant. This section is the background.

The operator asked for the storage alert to arrive by email. It cannot:
`site_capacity.operator_id` is a `UUID` pointing at `profiles`, and the
alert is a row in `public.notifications` — an in-app bell, not a message.

And the app has **no way to send an arbitrary email at all**. Verified: no
Resend API key in `.env.example` (only Supabase, Sentry and map tiles), no
mail library, and the only API routes are `media-check` and `rights`. Resend
is wired as Supabase Auth's SMTP, which sends confirmation and password
resets from Supabase's own templates and nothing else.

To make any notification reach an inbox: a Database Webhook on inserts into
`notifications` → an Edge Function → the Resend API, with the key as a
Supabase secret. Scoping it to `type = 'storage_warning'` first keeps the
blast radius small; the same bridge would later serve messages and agreement
requests, and can send to more than one address, which an `operator_id`
cannot.

**Who acts**: 🤖 — with the operator's OK (it needs a Resend API key stored
as a secret).

---

### ⚠️ When audio moves to R2 (SC-11), the storage alert goes BLIND (surfaced 2026-12-15)

> **The action lives in [OT-24](../operator-tasks/OT-24-capacity-monitoring-gaps.md)** — what to do, what has already been ruled out, and the three triggers that make it relevant. This section is the background.

`storage_room()` measures one thing: `SELECT sum(...) FROM storage.objects` —
Supabase's buckets. SC-11 moves the **audio** to Cloudflare R2, and audio is
the bulk of the bytes.

So the day SC-11 ships, `site_capacity` starts reporting plenty of room
while the place the files actually live is unmonitored. The alert does not
break loudly; it keeps answering, and keeps answering "fine". **Changing the
measurement is part of SC-11, not a follow-up to it.**

What stays on Supabase after SC-11, and still needs watching:
- the **database** (2 GB on Free, read-only at 95% — the harder cliff, and
  the R2 move does nothing for it);
- the `avatars` bucket (avatars and profile banners).

**And Cloudflare does not offer an R2 usage alert.** Checked the
documentation on 2026-12-15:
- There is **no R2-specific alert** in Cloudflare Notifications; the
  available-notifications page does not mention R2 at all.
- The closest is the generic **"Usage Based Billing"** notification —
  *"Included with: Professional plans or higher"* and *"available to
  Pay-as-you-go accounts only"* — and the docs **do not confirm R2 is among
  the products it supports** (the only examples given are Argo Smart Routing
  and Load Balancing). Not usable as things stand.
- Monitors (Alerts > Monitors) run on SQL API datasets; R2's datasets are
  **GraphQL**, so R2 monitors are not documented either.
- The documented route is to query the **R2 GraphQL Analytics API** —
  dataset `r2StorageAdaptiveGroups`, fields `payloadSize`, `metadataSize`,
  `objectCount`; needs an `accountTag` filter; 31-day maximum query range.
- Free tier, quoted: *"Storage 10 GB-month / month"*, Class A 1M req/month,
  Class B 10M req/month, **egress free**.

So after SC-11 the options are the same shape as today: look at the R2
dashboard (R2 > Overview > bucket > Metrics), or poll the GraphQL API on a
schedule and raise the existing `storage_warning` notification from it —
which would keep everything inside the site, with no email bridge and no
third-party API key, per the operator's decision of 2026-12-15 to avoid the
extra attack surface.

**Who acts**: 🤖, as part of SC-11.

---

### ✅ 55 dead "Handoff / install" links in the changelog archive — CLOSED in v0.11.152

Convention #23 step 9 (doc link integrity) reports **53 broken internal
links** — and none of them are new. _(53 when this was written; 55 by
v0.11.151, as two more releases deleted their pair. And see the v0.11.152
entry: the script in step 9 could not actually see these links at all — the
53 and 55 both came from ad-hoc checkers.)_ Every per-release changelog entry ends
with a footer linking to the handoff and install guides of its own release:

```
Handoff: `CONTINUATION_PROMPT_v0.11.NN.md` · install: `INSTALL_GUIDE_v0.11.NN.md`.
```

Step 6 of the same convention deletes both files each release and creates
the next pair. So the footer of every past entry points at a file that no
longer exists; only the newest entry's footer resolves. Two further quirks
are visible in the current set: a sweep at some point rewrote 29 of those
footers to all point at the same `CONTINUATION_PROMPT_v0.11.141.md`, and
several entries (v0-11-134 … v0-11-140, v0-11-85, v0-11-86) link to an
install guide one or more versions away from their own.

Nothing in the product is affected — these are links between documents, and
the content they pointed at was never deleted silently: the release's own
entry is the record, which is exactly what Convention #22 asks for.

**Not fixed here on purpose.** The obvious repair is to rewrite 53 lines
across ~45 historical entries, and Convention #22 says history is split, not
edited. The cheap and honest fixes, for whoever picks this up:

1. drop the footer's link and keep the file *name* as plain text (it still
   says which handoff belonged to that release), or
2. keep the links but stop deleting the two files — archive them under
   `docs/changelog/handoffs/`, which also preserves them per #22, or
3. leave the archive alone and narrow the step-9 script to the files a
   release actually touched (what v0.11.145 did to verify its own work).

Option 2 is the only one that makes the link check pass *and* keeps the
history; it costs one small folder and one extra `git mv` per release.

**Done in v0.11.152, by option 2.** The ten guides that changelog entries
actually link to were recovered from the commits that deleted them and now
live in `docs/changelog/handoffs/` with an INDEX; the 55 footers point there;
the files' own `./docs/…` paths were adjusted for the new depth and each
carries a banner saying so. Convention #23 step 6 now says `git mv` instead of
delete, so it stays at zero. The repository's history holds 104 such guides —
only the reachable ones were copied in, deliberately, to keep the folder from
becoming a megabyte nobody reads.

**The link check is now meaningful**: `0` broken links across `docs/`,
`specs/` and the root files, for the first time since v0.11.82.

---

### 🖼️ Image descriptions for screen readers (A11Y-1, surfaced 2026-12-18)

> ✅ **Built in v0.11.149** (`m037` / OT-28) — see
> [`../changelog/v0-11-149.md`](../changelog/v0-11-149.md). Two changes from the
> plan below: upload previews read the description being typed (not the file
> name), and the field sits under the whole image row, full width. Original
> note kept below (Convention #22).

The operator asked: _"משתמש שמעלה תמונה חייב לכתוב לה תיאור? אם לא אז איך
יכול להיות שאנחנו עומדים בתנאי נגישות?"_ — checked in the code.

**What happens today** (every `<img>` / `<Image>` in `src/c/`):

| Image | `alt` today | Verdict |
|---|---|---|
| Generated cover (`src/c/ui/SongCover.tsx`) | `""` + `aria-hidden` | Right — decorative, the title is always beside it |
| Uploaded song cover — card (`src/c/sng/SongCard.tsx:122`), song page (`src/c/sng/page/SongHero.tsx:62`) | the song title | Names the song, says nothing about the picture; on the card the title is also written next to it, so a screen reader hears it twice |
| Uploaded cover elsewhere (`KeepListening`, `ProfileCredits`, `ListeningTrackInfo`) | `""` | Acceptable only while the picture adds nothing beyond the title next to it |
| Avatar — profile (`src/c/pro/ProfileHero.tsx:102`) | the display name | Names the person, not the picture |
| Small avatars beside a name (cards, reviews, lists, team chips) | `""` | Right — the name is beside them |
| Profile banner (`ProfileHero.tsx:93`) | `""` (comment: decorative) | Only true if the banner carries no information; a member can upload anything |
| Upload previews (`MediaStep.tsx:60`, `ImageUploadField.tsx:75`) | `""` | Gives the uploader no confirmation of which file they picked |

**The gap:** no upload form (song upload, edit song, profile edit) asks for a
description, so a picture with real content (a band photo, text on the image,
a poster) reaches a screen-reader user as the title or name only. WCAG 2.1
**1.1.1 Non-text Content (level A)** asks for a text alternative that serves the
same purpose. The axe-core sweep of v0.11.107 (WCAG 2.1 AA, public pages) was
clean, and that is expected: an automated check sees that `alt` exists, not
whether it describes the picture. So "axe is clean" does not cover this.

**What to build:**
1. **A migration** (the next free number; idempotent, Convention #19):
   `songs.cover_alt TEXT NULL`, `profiles.avatar_alt TEXT NULL`,
   `profiles.cover_alt TEXT NULL` (banner), each `CHECK (char_length(...) <= 300)`.
   Owner-only writes come from the existing `songs_update_own` /
   profile RLS; check that m009 (immutable song fields) doesn't block it.
2. **Works before the migration runs** — detect the columns the same way
   `openCallSupported` does; without them, no field and today's behaviour.
3. **A field "תיאור התמונה (לא חובה)"** with the hint "מה רואים בתמונה — בשביל
   מי שמשתמש/ת בקורא מסך", under each image picker: the upload form's media
   step, `EditSongForm`, `ProfileEditForm` (avatar + banner). Shown only after an
   image is chosen. Not mandatory — forcing it gets "תמונה" typed in.
4. **Display:** `alt = description ?? today's value`. On `SongCard`, when there
   is no description, use `alt=""` instead of the title (the title is already
   written next to it). The banner gets `alt` only when a description exists.
5. **Upload previews:** `alt` = the chosen file's name, so the uploader hears
   what they picked.
6. **Translations** in `translations.csv` (he / en); a test that every uploaded
   image component passes the description through.

**Estimated size**: medium — about one release.

**Who acts**: 🔗 — Claude writes the code, the migration and its OT guide; the
operator runs the SQL. Status-board item **A11Y-1**.

---

### 🧪 Three small gaps the v0.11.151 review left open

**1. The committed generated translations can go stale without any check
failing.** `scripts/build-translations.mjs` writes a `// Generated at:
<timestamp>` banner into `src/i18n/translations.generated.ts`, which is
committed and which the tests read. A PR that edits `translations.csv` and
forgets `npm run build:i18n` passes tsc, lint, tests and build with a stale
module. A `git diff --exit-code` freshness guard in CI is the obvious fix, and
it is impossible while the timestamp changes on every run — the banner already
carries the source SHA-256, which is the part that actually identifies
staleness. **Size**: small. **Who acts**: Claude, with the operator's nod,
since dropping the timestamp changes a file every local build touches.

**2. `npm run lint` cannot fail on warnings.** It is `eslint .`, which exits 0
with `48 problems (0 errors, 48 warnings)`. The 48 can become 148 with no
signal from QA-2. A `--max-warnings 48` ratchet would catch growth, but it
also changes the owner's local runs — **ask before adding it**.

**3. wrangler's subtree is no longer dev-only in the lockfile.** Because
`@opennextjs/cloudflare` is a production dependency and *peer*-depends on
`wrangler`, wrangler 4.176 and everything under it — including a nested
`vitest@5.1.2` and `happy-dom` — are now non-dev entries. Nothing about what
ships changed (the Worker bundle contains none of it), but `npm audit
--omit=dev` and Dependabot will now classify some of those packages as
*production* findings. **Expect the vitest cluster below to look different at
the next triage, and read the dependency path before believing the label.**

---

### 📦 Two dependency clusters left open on purpose (SEC-3, v0.11.151)

v0.11.151 closed most of the ~56 Dependabot alerts with `npm audit fix` plus
`happy-dom` 15 → 21. Two clusters were left, each for a stated reason.

**1. `@opennextjs/cloudflare` — 4 moderate advisories (`terser`,
`@node-minify/terser`, `@opennextjs/aws`, the adapter itself).**
npm's proposed fix is `@opennextjs/cloudflare@0.2.1`, a **downgrade** from the
installed `1.21.2` (`1.20.18` before v0.11.151) — a release from before the adapter supported this
project's Next.js. Taking it would break `build:cloudflare`, which is the only
path that publishes the site. **Do not run `npm audit fix --force` here**
(Convention #34).

- What they actually are: sourcemap / minifier issues in a **build-time**
  tool. The Worker that serves the site does not contain `terser`.
- **When this closes by itself:** when the adapter ships a 1.x release that
  bumps its own `terser`. Watch `@opennextjs/cloudflare` releases; re-run
  `npm audit` after any adapter upgrade.
- **Who acts**: Claude, on a future release — check the adapter's version
  first, never the audit's suggestion.

**2. The `vitest` cluster — 9 packages, 3 critical (`vitest`, `tinypool`,
`vite`, `@vitest/coverage-v8`, `@vitest/mocker`, `vite-node`, `esbuild`,
`glob`, `minimatch`, `test-exclude`).**
All dev-only: the test runner and its bundler, which never reach the live
site. The fix is `vitest@5` + `@vitest/coverage-v8@5`, **three majors** up
from `2.1.9`. `npm i -D vitest@^5 @vitest/coverage-v8@^5` is refused on a peer
conflict, so `@vitejs/plugin-react` has to move in the same step.

- **Size**: medium. It is a toolchain upgrade, not a dependency bump: vitest 3,
  4 and 5 each changed config and mocking APIs, and the project has **103 test
  files / 1,537 tests** riding on them.
- **How to do it when it is its own release**: bump `vitest`,
  `@vitest/coverage-v8` and `@vitejs/plugin-react` together, read each major's
  migration notes, run the suite, and expect `vitest.config.ts` and the
  `vi.mock` call sites to need edits. Do not bundle it with feature work — if
  it goes wrong, it should be one revert.
- **Who acts**: Claude, when the operator schedules it.

---

### 🔍 D-7 — a member's suggestion disappears when the song is unpublished (surfaced by the RLS tests, v0.11.154)

**What is true.** `song_suggestions_select` (`db/schema.sql:960`) is
`is_deleted = false AND EXISTS (the song is public OR mine)` — there is **no
`author_id = auth.uid()` branch**, and no migration adds one. So for a
suggestion on a song that is neither public nor yours, the author cannot
SELECT their own row. The attachment follows (m035 mirrors this policy, which
is correct — the RLS tests confirm both).

**Reachable:** B unpublishes a song after A commented on it. A's suggestion
then vanishes from `/sugg` ("ההצעות ששלחתי") and from the dashboard count.

**Three corrections to the first draft of this entry, because the owner was
nearly asked to decide on a false premise:**

1. **This was already a conscious decision, not a discovery.** `src/lib/sentSuggestions.ts:12-16`
   (v0.11.145) says it plainly: _"when a song's owner makes it private, the
   suggestion leaves the count and the page together."_ The tests confirmed an
   intended behaviour; they did not find a bug.
2. **"A cannot withdraw it" was wrong.** Nothing in the application writes
   `is_deleted` — there is no delete path in `SongSuggestions.tsx` at all. A
   could not withdraw a suggestion in *any* state, so nothing was lost here.
3. **Adding the `author_id` branch would NOT bring the `/sugg` listing back.**
   That query embeds the song with `songs!inner` (`src/lib/sentSuggestions.ts:99`),
   and `songs_select` still hides an unpublished song from A, so PostgREST
   drops the parent row from the rows *and* the count. Restoring the listing
   needs a second change as well — a left join with a placeholder, or relaxing
   `songs_select`, which is a much bigger privacy decision.

**So the real choice is narrower than it looked:**

- **Leave it.** It is the documented intent, nothing is actually lost, and the
  owner's "this is not for anyone" extends to what is attached.
- **Add `OR author_id = auth.uid()`** to the SELECT policy. The author's row
  becomes readable again — which matters if a withdraw button is ever built —
  at the cost of leaking one bit (the song still exists) to someone who had
  already seen it. **It does not fix `/sugg` on its own.**

**Size**: small for the policy alone; medium if the listing is meant to come
back too. **Who acts**: the operator decides, then Claude. The behaviour is
pinned by a test either way (`rls-isolation.test.ts` asserts the author's
UPDATE matches no rows), so a drift would now be caught.

---

### ◐ D-8 — m034 dropped the guard m003 added after a real signup outage — CLOSED in v0.11.155, **live only once OT-29 runs**

**This one is a genuine regression, live since v0.11.143, and the migration's
own comment says it did not happen.**

`m003_fix_handle_new_user.sql` exists because of an incident: every new signup
failed with _"Database error saving new user"_. The root cause was a missing
`SET search_path`, and m003 fixed it two ways — the search_path, **and** a
belt-and-braces handler so a failed profile insert could never again roll back
the `auth.users` INSERT:

```sql
EXCEPTION
  WHEN OTHERS THEN
    RAISE WARNING 'handle_new_user() failed for user % : %', NEW.id, SQLERRM;
    RETURN NEW;
```

`m018` kept it. **`m034` (U-9, v0.11.143) rewrote the function without it** —
while its own header states: _"The only change to handle_new_user(): `username`
becomes a neutral placeholder … Everything else in the function … is unchanged
from m018."_ Verified: `m018`'s body has the `EXCEPTION` block, `m034`'s has no
`EXCEPTION` at all. The `SET search_path` — the actual m003 fix — **is** still
there, so the original failure mode stays closed.

**How bad is it?** Narrow today. The `user_<hex8>` placeholder cannot fail the
username CHECK, the UNIQUE loop handles collisions, and `profiles` has no
length constraints to trip. But the safety net is gone: **any** future error in
that function now fails the signup outright, which is exactly the class of
outage m003 was written for, and nothing would warn first.

**The operator chose to restore it** (2026-12-21). Done in v0.11.155:

- **`db/m038_restore_signup_guard.sql`** — m034's body verbatim with the
  handler added back. Runs as **OT-29** (two minutes; the site behaves
  identically before and after, so it is not urgent).
- **m034 carries a correction note** at the top of its section 10 — **comment
  only**, because it has already run on production. It now says the paragraph
  below is inaccurate, what is missing, that `search_path` is still fine, and
  that m038 holds the current definition.
- **Tested behaviourally, with a negative control**
  (`src/test/profile-trigger.test.ts`): force the profile insert to fail,
  assert the account survives, then put m034's version back and assert the
  same signup fails with `23514`. A second test asserts both halves of m003's
  fix are in the function *that runs* (`pg_get_functiondef`, `proconfig`) —
  the distinction that let this hide for eleven releases.

**Numbering:** `m038` had been pencilled in for R-3; it is taken, so
**R-3 = m039, R-4 = m040**.

---

### 🚫 Not deferred — rejected, with reasons: community groups and Likes (CRS-2 / CRS-3, decided 2026-12-18)

The fullstack course lists "groups" as an optional extension and asks for a
Like count on each post. The operator decided against both; the reasons are in
[`specs/product.md` §6](../../specs/product.md#6-החלטות-מוצר-ולמה) and the rule
is in `CLAUDE.md`, so a future session does not build them "to close a gap".

- **No community groups, group agreements or group chat.** The site is a
  process: a creator brings in the professionals they lack to finish a song.
  Every song has one owner; every agreement and credit is one-to-one
  (`songs.agreement_partner_id` is a single profile). A group blurs who owns
  which part of a song and who is credited for it. What covers the need:
  `creator_teams` (private lists), open calls, the production checklist
  (task → role → assignee → status), one agreement per song, version credits,
  one-to-one chat.
- **Stars, not Likes.** Most songs are works in progress; a 1–5 rating that a
  rater can update as the song improves says more than a binary Like.

Not ruled out by this, and compatible with the principle: anything that stays
owner-led and one-to-one — e.g. R-3's per-song collaborators, where the owner
still decides who is a partner.

**Who acts**: nobody, unless the operator reopens it.
