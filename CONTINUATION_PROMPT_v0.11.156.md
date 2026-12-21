````
# CONTINUATION PROMPT — gather-songs v0.11.156

> **How to use**: in a new chat, the operator writes something like
> _"המשך מ־CONTINUATION_PROMPT_v0.11.156.md"_. Read this file top to bottom,
> then `docs/operational/status-board.md`, then answer in Hebrew.
>
> **Continuation from**: v0.11.155 (**D-8 — the signup guard restored**).
> `m003` was written after a real outage where EVERY signup failed; it fixed
> the cause (`SET search_path`) AND added an `EXCEPTION WHEN OTHERS` handler so
> a failed profile insert could never roll back the account. m018 kept both;
> **m034 rewrote the function with only the first**, while its header says the
> rest is unchanged. **`db/m038_restore_signup_guard.sql` / OT-29 — WAITING ON
> THE OPERATOR**; the site behaves identically until it runs. m034's body is
> carried over verbatim and only the handler is added; **m034 itself got a
> correction note, COMMENT ONLY — never change SQL in a migration that has
> already run.** Tested behaviourally with a negative control: force the
> profile insert to fail, assert the account survives, then put m034's version
> back and assert the same signup fails with 23514. **Migration numbers moved:
> m038 went to D-8, so R-3 = m039 and R-4 = m040.** Before it: v0.11.154
> (**D-6 release 2 of 2 — DONE: all 17 RLS
> tests pass against Postgres 16 in CI**, and the `it.skip` stubs that sat in
> the repo since v0.11.77 are gone). Covered: `profile_private` isolation,
> `profiles` insert/update, `songs` update/delete, the m009 immutable lock,
> `messages` both halves, the SEC-2 suggestion-files regression, and the signup
> trigger. **Every deny test has Carol — a third member party to nothing — or a
> positive half beside it; keep that shape when adding more.**
> **TWO THINGS WRITING THEM FOUND, both worth knowing:**
> (1) **A DECISION IS WAITING FOR THE OPERATOR** — `song_suggestions_select` is
> `is_deleted = false AND EXISTS (song public OR mine)` with **no `author_id`
> branch**, so when an owner unpublishes a song the person who commented loses
> their own suggestion (invisible on `/sugg`, cannot withdraw it). Reachable,
> not a security hole, arguable either way; written up in `deferred-work.md`.
> **Ask the operator before changing it** — it is a product call, not a bug fix.
> (2) **The @handle has NOT come from the email since m034** (U-9, v0.11.143):
> it is a neutral `user_<uuid8>` placeholder, and that shape is how the CHECK
> recognises "never chosen". Two tests asserted the old behaviour and failed.
> **The function a migration last rewrote is the one that runs** — read the
> migrations, not just `db/schema.sql`. Before it: v0.11.153 (**D-6 release 1 of 2 — RLS tested on a real
> Postgres**; the operator approved `docs/design/rls-tests.md` on 2026-12-20 and
> chose two releases). **`.github/workflows/ci.yml` now has an `rls` job** on a
> `postgres:16` service container: `db/test/apply.sh` builds the database from
> `db/test/harness.sql` + `db/schema.sql` + `db/pol.sql` + every migration
> UNCHANGED (26 tables, 98 policies, RLS on all 26), then runs the tests. No
> secrets, no Supabase test project, so it runs on Dependabot's PRs too.
> **`m001` is skipped and only it** — it reshapes the ORIGINAL songs table and
> cannot apply to today's schema.sql; the reason is in the script, keep that
> list short. **Three of the 16 skipped security tests now run**
> (`src/test/rls-isolation.test.ts` + `src/test/helpers/db.ts`): cross-user song
> isolation (both halves), the `public_map_creators` opt-in, and **a negative
> control** that makes the hidden row appear twice — RLS off, then the policy
> replaced by `USING (true)`. **Do not "simplify" that control**: its first
> version dropped the policy and passed for the opposite reason (RLS on with no
> policy denies everything), which is the exact trap it exists to catch.
> **Four things the real database taught us, all noted in the code — do not
> re-learn them**: (a) three migrations ALTER the `supabase_realtime`
> publication, which the harness must create; (b) 42P18 — cast a parameter that
> passes through a function call or `jsonb_build_object`; (c) 22P02 — a guest
> leaves the claims GUC empty and `''` is not JSON, so `auth.uid()` must NULLIF
> the setting BEFORE the ::JSONB cast or it dies instead of answering "nobody";
> (d) role switching belongs in the TS client, always RESET before SET — only
> the session user may switch to an arbitrary role, and `RESET ROLE` inside a
> SECURITY DEFINER function returns to the role before the call. Locally
> `DATABASE_URL` is unset so the file skips itself; `npm test` is unchanged.
> **Release 2 of 2 is the remaining 13**, kept as names at the foot of the test
> file. Before it: v0.11.152 (DOC-1 — the handoff archive). Convention #23
> step 6 deleted each release's `CONTINUATION_PROMPT` / `INSTALL_GUIDE` pair when
> it wrote the next, while every past changelog entry's footer links to its own:
> 55 dead links across 45 entries, which step 9 reported at every release for two
> months. **`docs/changelog/handoffs/` now holds the ten guides those footers
> reach**, recovered from the commits that deleted them; the footers point there;
> and **step 6 now says `git mv`, not delete — follow it, this release was the
> first to.** Only ten of the 104 in history were copied in, on purpose: the
> reachable ones. Inside each, the TEXT IS UNCHANGED and only its own relative
> paths were adjusted for the new depth (each says so in a banner) — do not
> "tidy" them further. **The link check now reports 0** for the first time since
> v0.11.82, so it is finally a check that can fail: keep it there.
> Also re-run that release: `specs/stage-1-checks.md` was re-run on the live site
> at 0.11.151 — **18 pass, 0 partial** (was 17/1 on 0.11.146); `/write` got its
> `<h1>` in 0.11.148 and the code reviewer has run on every release since
> 0.11.147, so both old gaps are closed. Before it: v0.11.151 (SEC-3 + QA-2, from the 2026-12-18 project
> review). **SEC-3** — the repo went public, Dependabot woke up, and nobody had
> looked: ~56 open alerts (7 critical, 19 high) and 16 open bot PRs. Closed with
> `npm audit fix` (semver-only, two passes) + `happy-dom` 15 → 21 (the one
> reachable critical: VM context escape in the TEST DOM). **Two clusters left
> open on purpose, both in `deferred-work.md` — do not "fix" them casually:**
> (a) `@opennextjs/cloudflare` — npm's proposed fix is `0.2.1`, a DOWNGRADE from
> `1.20.18` that would break the only path that publishes the site; this is now
> **Convention #34**, and `npm audit fix --force` is banned unreviewed;
> (b) the `vitest` cluster (9 packages, 3 critical, dev-only) — needs
> `vitest` + `@vitest/coverage-v8` + `@vitejs/plugin-react` moved together,
> three majors, with 103 test files riding on it: its own release, never a
> passenger. **QA-2** — `.github/workflows/ci.yml` (new) runs tsc, lint, tests
> and build on every PR and push to `main`, with PLACEHOLDER Supabase env vars
> on purpose, so it also runs on Dependabot's PRs where secrets are
> unavailable. It does NOT replace `Workers Builds`, which is still the deploy
> gate. **A fact worth keeping: Netlify is NOT failing** — it went green when
> the repo went public; the red X on PRs is `Workers Builds` on Dependabot's
> PRs, and `Pages changed` = neutral is informational, not a failure.
> **CHK-1 is done** (operator, 2026-12-20: the two-account follow check —
> "הוספתי עוקב והורדתי אותו ממשתמש ונראה שעובד מצוין"), so m036's embeds are
> confirmed against the real database; **CHK-2 (image descriptions) is still
> open**. Before it: v0.11.150 (CRS-2 — publish time and suggestion count on
> the song card, the last open course gap: a relative `<time>` on its own line under the creator
> (exact date as its title, `suppressHydrationWarning` on that element only) and the
> suggestion count, zero included, in the footer — on `/songs`, `/mine`, `/favs`,
> `/pro/:handle`. `src/lib/songCardStats.ts`: `SUGGESTION_COUNT_EMBED` =
> `suggestion_count:song_suggestions(count)` in the card's own query, under
> `song_suggestions_select` RLS (so it equals the song page's tab); a row without it
> shows no number. No SQL, no operator task. Course gaps are now all closed — CRS-1
> built, CRS-2 built, CRS-3 and Likes closed as decisions). Before it: v0.11.149 (A11Y-1 — image descriptions for screen
> readers: `db/m037_image_descriptions.sql` / **OT-28, ran 2026-12-18** (steps 1–2 passed) — `songs.cover_alt`,
> `profiles.avatar_alt` / `cover_alt`, CHECK ≤ 300, and `GRANT UPDATE (avatar_alt,
> cover_alt) ON profiles` because `profiles` is per-column since m034 and the
> profile form sends ONE update. `src/lib/imageAlt.ts`, `src/c/ui/ImageAltInput.tsx`;
> asked in `ImageUploadField` (full width under the image row), the upload form and
> `EditSongForm` — only once the columns exist and only with an image; read in
> `SongCard` (or decorative), `SongHero` (or the title), `ProfileHero` (photo: or the
> name; banner: or decorative). **The operator's decisions this release, all written
> down — don't re-open them:** squash-merge is deliberate (Convention #33: AI work =
> many small commits; one commit on main = one release = one deploy = one revert);
> **no end-to-end test suite is the STRATEGY, not a gap** — never describe it as
> missing, never propose adding one; the mentor file's opening says the project
> predates CLAUDE.md and the course's method. OT-27 (m036) ran 2026-12-18; its step 3
> (two accounts) is still the operator's. Before it: v0.11.148 (CRS-1 — follow other members, on the plan the
> operator approved: `docs/design/follow.md`; decisions F-A = public counts,
> private lists, F-B = no new-song notifications). `db/m036_user_follows.sql` /
> **OT-27** (ran 2026-12-18): `user_follows` (RLS: read only rows you are in),
> `follow_stats()` SECURITY DEFINER (anon may call — guests see counts; NOT
> counter columns on `profiles`, Convention #29), a SECURITY DEFINER
> `new_follower` trigger (one per pair per 7 days). Code: `src/lib/follow.ts`
> (every read falls back to `supported:false`), `src/c/pro/FollowButton.tsx`
> (`hero` / `compact`), `ProfileHero` + `SongSidePanel` props `follow` /
> `viewerId`, `/songs?following=1` (one query, `FOLLOWING_EMBED` `!inner`
> through the owner — never an id list), `DashFollowing` on `/dash`,
> `new_follower` links to the follower's current handle, `/following` (two link
> tabs, gated `view-following`). **The PostgREST embeds were never run against a
> real database** (no Supabase locally) — OT-27 step 3's two-account check is the
> first real test; if `/songs?following=1` or `/following` come back empty or
> erroring, look at the column hints first (`profiles!owner_id`,
> `user_follows!followee_id`). Also a hidden h1 on `/write`. The operator wants
> UI added inside the site's existing lines — nothing moved, nothing restyled.
> Before it: v0.11.147 (the course files + SEC-2). **The operator is
> presenting this project in a fullstack course (10X DEV)**; `FOR_COURSE_MENTOR.md`
> at the root maps the course's requirements onto the project, in Hebrew, for the
> mentor — keep it true when features change. This release added the course's
> files: **`CLAUDE.md`** (the workflow cycle as agent instructions — READ IT; it is
> now loaded every session), **`.claude/agents/code-reviewer.md`** (run it on the
> branch diff before a PR), **`specs/product.md`** (incl. the justification for the
> browser talking to Supabase directly: RLS as the authorisation layer, Workers
> Free's 10 ms CPU / 100K requests, Realtime WebSockets), **`specs/stage-1.md`**
> (Mermaid screen diagram, acceptance criteria) and **`specs/stage-1-checks.md`**
> (run on the live site 2026-12-18: 16 pass / 1 partial / 1 not checked; `/write`
> has no `<h1>`). And **SEC-2 (§0.11.147-A)**: the `suggestion-files` read policy
> in `db/pol.sql` was `auth.uid() IS NOT NULL`, so any account could read and
> `list()` every attachment, private songs included; **`m035` / OT-26** replaces it
> with the row's rule (uploader's folder, or a non-deleted suggestion on a song
> that is public or the reader's) — **Convention #32**, test
> `src/test/suggestion-files-policy.test.ts`. **OT-26 ran on 2026-12-18** — the
> broad check passed (one read policy reaches the bucket; `storage_room`'s owner
> bypasses RLS). Also: `tech-stack.md` no longer says Vercel; K-2 / K-3 were
> still listed as open in deferred-work / status-board although they shipped in
> 0.11.120–121 — corrected; A11Y-1 (image descriptions for screen readers) added
> to the backlog. **Course gaps (2026-12-18)**: CRS-1 follow — the operator wants it; the plan is
> `docs/design/follow.md`, waiting for their approval and two decisions. CRS-2 —
> Likes closed as a decision (stars instead, `specs/product.md` §6); still open:
> publish time + comment count on the feed card (small, no SQL). CRS-3 — closed as a
> decision: NO community groups / group agreements / group chat (one owner per
> song, one-to-one collaboration — also a rule in `CLAUDE.md`). Before it: v0.11.146 (PW-2 — the reset link came back with the session in
> the URL fragment, which no server route sees; recovery is now recognised by
> `redirectType`, a one-hour `gather_pwreset` cookie, and
> `<PasswordRecoveryWatcher>` on the fragment / `PASSWORD_RECOVERY` event —
> §0.11.146-A). Before it: v0.11.145 (the dashboard's "הצעות שנשלחו" card opened
> "השירים שלי" — §0.11.145-A. The card counts `song_suggestions.author_id` = me,
> i.e. what the member wrote on OTHER people's songs; `/mine` lists songs they own,
> so the page it opened could never hold one of the things it counted. The right
> page did not exist, so this release built it: **`/sugg`** ("ההצעות ששלחתי") —
> `src/lib/sentSuggestions.ts` (`song_suggestions` by `author_id`, the song as an
> `!inner` embed, `range` + `count: 'exact'` 20 a page per SRV-1, `withCoverColumns`
> for m031) + `src/app/sugg/page.tsx`, registered like every other member page
> (`robots.ts`, the `view-suggestions` auth reason, a `pageGuides.ts` guide, absent
> from `edgeCache.ts`'s public list). What it shows is RLS's answer
> (`song_suggestions_select`), the same policy the dashboard count goes through, so
> the two always agree. A test reads the card's line out of `src/app/dash/page.tsx`
> and fails if it points at `/mine` again. No SQL. **It was written as 0.11.144;
> the parallel PW-1 release merged first and took that number, so everything was
> renumbered to 0.11.145 / §0.11.145-A before merging — worth knowing that two
> sessions were cutting releases the same evening.** **Lesson worth carrying: a number
> that is also a link makes two claims, and only the number had ever been checked —
> worth asking of every stat card whether the page behind it holds those rows.**
> Before it: v0.11.144 (PW-1 — password reset actually resets the password, by
> another session: the reset email's `redirectTo` carried a `?next=` query string,
> which Supabase's Redirect URLs allow list rejected, so the reader landed on a
> Supabase JSON error page (§0.11.144-A); behind it `updateUser` appeared nowhere in
> the codebase, so the recovery link only signed people in on /dash with the
> forgotten password still in force (§0.11.144-B). New `/auth/reset-password`
> screen, reached from `/auth/callback` by `redirectType === 'recovery'`;
> `src/lib/auth-redirect.ts` gained `PASSWORD_RESET_PATH`. **OT-25** (fix the
> Supabase Site URL — it is saved without `https://`) is a safety net, not a
> prerequisite, and is the one operator task added since.) Before it: v0.11.143 (U-9 — the @handle is chosen by the member,
> not derived from their email: `src/lib/username.ts` (pure rules — format,
> reserved list, `usernameSkeleton` look-alike gate, Hebrew→Latin suggestion)
> + `src/lib/usernameChange.ts` (the four round trips, `supported:false` before
> m034), `src/c/pro/UsernameField.tsx` (the editor card, outside the form,
> `HelpTooltip` on every step), `src/c/dash/UsernamePrompt.tsx` (asked after the
> FIRST SIGN-IN, not at sign-up — a Google sign-up sees no form and the trigger
> fires before email confirmation), the old-address redirect in
> `/pro/[username]` + its `generateMetadata`, and m034 / OT-23. Forwarding the
> old address is the MEMBER's choice: off means `username_history.profile_id`
> is NULL, quarantined but not traceable. m034 also replaced the blanket
> `UPDATE ON profiles` with column-level grants — which closed
> **§0.11.143-A: any member could write their own five-star review average**
> — and added Convention #29. §0.11.143-B: `hebrew-copy.test.ts` failed only on
> Windows (CRLF vs `\n}\n`). **OT-23 is the one operator task worth pushing
> gently** — until it runs, both holes stay open. Before it:
> v0.11.142 (BH-1b — finding "Behind the song":
> `BehindPrompt` owner card under the player while empty, `BehindHint` under
> the lyrics in upload / edit, `ownerLines()` messages for no lyrics / songs
> from links / a writer's lyrics; no SQL). Before it:
> v0.11.141 (BH-1 "Behind the song" — the story of a
> song + explained lines: `src/lib/songBehind.ts` (notes anchored to the TEXT
> of their lines + `occurrence`; orphans kept for the owner), the tab
> `src/c/sng/behind/SongBehind.tsx`, the owner page `/songs/[id]/behind`
> (`BehindStoryForm`, `BehindNotesEditor`), m033 / OT-22; design
> `docs/design/song-behind.md`). Before it:
> v0.11.140 (MIX-1 — /songs in a per-visit mixed order:
> `src/lib/songOrder.ts` (seed `?mix=` → pivot + direction in the UUID order,
> two id ranges, no SQL), `MixSeedSync`, `SongOrderToggle`, `withLiveMix`
> (§0.11.140-A); search / filters / `?sort=new` stay newest first). Before it:
> v0.11.139 (QA-1 — lint runs again: `eslint.config.mjs`,
> `npm run lint` = `eslint .`, 0 errors, Convention #28; §0.11.139-A). Before it:
> v0.11.138 (SRV-1 — `/songs` and `/net` filter and page
> in the database: `src/lib/listQuery.ts` + `src/c/ui/Pager.tsx`, `range` +
> `count: 'exact'`; `/net` role / looking-for as hidden `!inner` embeds, never
> an id list (§0.11.138-A); `/songs` `q` sanitised, enum values checked, the
> search box debounced with `router.replace` (§0.11.138-B); filter chips at
> module level with `aria-pressed`. The map: the operator chose "record only"
> — MAP-S1 … S3 in deferred-work. Lint doesn't run — QA-1). Before it:
> v0.11.137 (IMG-1 — `src/lib/imageShrink.ts` shrinks song
> covers (≤ 1200 px) / avatars (≤ 512 px) to JPEG and banners (≤ 1600 px) to
> WebP before upload — JPEG because resvg in `opengraph-image` can't draw WebP;
> OT-21 = enable Cloudflare R2 + buckets `gather-songs-audio` /
> `gather-songs-cache`, added to the batch day). Before it: v0.11.136 (§0.11.136-A — ≈8% 5xx were "Worker exceeded
> CPU time limit" on Workers Free: `worker.ts` (new wrangler `main`) wraps
> `.open-next/worker.js` — probe paths → 404, link previews edge-cached 15 min,
> guest full-page loads of public pages 60 s (`src/lib/edgeCache.ts`); the
> middleware skips Supabase without an auth cookie; OT-20 optional WAF rule;
> IMG-1 recorded). Before it: v0.11.135 (SC-12 — storage alerts: `storage_room(bytes)`
> in `db/m032_storage_capacity.sql` (OT-19) is asked before every upload via
> `src/lib/storageRoom.ts`; a member sees `storage.full` only when the files
> don't fit; the operator gets `storage_warning` notifications at 70% / 90% /
> refused; the capacity estimate in deferred-work updated with real numbers).
> Before it: v0.11.134 (SEC-1 — Next.js 16.4.2 → 16.4.6 +
> `@opennextjs/cloudflare` 1.20.18, tested first in a separate worktree:
> builds, the Worker under wrangler, 25 routes + clicks compared with the
> old version; no code changes). Before it: v0.11.133 (CV-2 — the song owner picks the cover
> style: `src/c/sng/CoverPicker.tsx` only in the upload media step and the
> owner-only edit page; m031 / OT-18 adds `cover_style` / `cover_variant`;
> `src/lib/covers/choice.ts` `withCoverColumns` keeps explicit selects
> working before m031). Before it: v0.11.132 (CV-1 — every song without an uploaded
> image gets its own generated cover: genre → colour family, song id → one of
> nine music-inspired styles + shade + details; deterministic SVG via
> `src/lib/covers/`, shown by `src/c/ui/SongCover.tsx` as an `<img>` data URI
> wherever a song thumbnail appears and in the song link preview; no SQL;
> design `docs/design/song-covers.md`). Before it: v0.11.131 (SC-1 — the map reads every creator, also
> past Supabase's 1,000-row cap: `src/lib/fetchAllRows.ts` pages only when the
> first, unchanged query returns a full page; `getMapRoleBits` reads in chunks
> of 200 ids; the map's client code untouched; no SQL). Before it: v0.11.130 (the rights record R-2 — free RFC 3161
> timestamps after each change, FreeTSA → DigiCert, `src/lib/tsa.ts`,
> `POST /api/rights/stamp`, m030 / OT-17; "download the record" JSON).
> Before it: v0.11.129 (M-1 — city / council boundaries at
> every zoom + settlements of the regional councils from zoom 10, every
> name without overlaps, a filter by city / council / settlement; Ministry
> of Interior data, generated by `scripts/build-boundaries.mjs`; beside the
> map, Convention #27). Before it: v0.11.128 (the map: filter by services and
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
> Everything below is current as of v0.11.140 (2026-11-23).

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
- **Scalability + "fix what isn't standard"** (operator, 2026-11-23, SRV-1):
  _"האפליקציה צריכה להיות סקאלבילית. אם תוך כדי אתה עולה על עוד נקודות
  בעיתיות או לא סטנדרטיות תקן אותן ותתעד ותגיד לי. אם זה משהו רציני תשאל
  לפני שאתה עושה."_ — small fixes found on the way: do, document, report;
  anything large (many files, the map, a migration): ask first. **Lists**:
  every list page filters in the database and pages (`src/lib/listQuery.ts`,
  `Pager`); never "read ids, then `.in('id', ids)`" — join instead.
  **The map's filtering** stays in the browser — asked 2026-11-23, answer
  _"רק לתעד, לא לגעת"_ (MAP-S1 … S3, deferred-work); MAP-S1 / S2 are
  server-only and small, still only with their OK.
- **"Behind the song"** (operator, 2026-11-25, BH-1 — decisions in
  `docs/design/song-behind.md`): the story + line-by-line explanations, all
  optional, written only by the song's owner. They saw a mockup first
  (https://claude.ai/artifact/5SgpQdCZRUYsUYKMXf8w2Y) and dropped the "kind"
  picker (_"נראה לי מיותר"_). Built with the explanation opening inline under
  its lines (the centre column is too narrow for a side panel). Audience
  interpretations (BH-2) are only an idea — ask before building.
- **Song order on /songs** (operator, 2026-11-23, MIX-1): with no search /
  filter, a different mixed order on every visit, stable while browsing,
  plus "מעורבב / החדשים קודם". Don't replace it with a plain random order
  (breaks paging and Back).
- **THE MAP — Convention #27** (operator, 2026-11-02): _"המפה כרגע עובדת אז
  גם אם אתה מפצל את הקוד שים לב לא לשנות אסטרטגיה או משהו מהותי בקוד ואל
  תנסה ליעל אותו כדי לחסוך בשורות קוד. שיתפוס כמה קבצי קוד אם צריך"_.
  Earlier redesigns to save lines caused many bugs. New map features go in
  NEW files and reach the map through the smallest additions (a prop, a
  call, a slot); never rewrite / "simplify" existing map code; keep array
  and callback identities stable; run the map locks unchanged. Model:
  v0.11.128 (`docs/conventions/core.md` #27).
- **Money — keep everything free** (operator, 2026-11-03): _"כל עוד זה עובד
  ואין הרבה משתמשים אין סיבה לעשות שינוי מהותי שיעלה כסף. כרגע אין משתמשים
  משלמים… כרגע עדיף שהכל יהיה חינם"_. Never propose a paid plan / service as
  the next step. The scaling work for tens of thousands of users is recorded
  as **SC-1 … SC-11** in `docs/operational/deferred-work.md` (early-warning
  signs, order, approximate costs) and waits until there are thousands of
  users; only SC-1 was done (v0.11.131, at the operator's request). Free
  code items (SC-2 … SC-8) only when the operator asks or a warning sign
  shows up.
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
- **Song covers** (operator, 2026-11-21 — full decisions in
  `docs/design/song-covers.md` §0): songs without an image get a generated
  cover — **colour family from the genre, style / shade / details from the
  song id, no title on the cover, an uploaded image always wins**, in every
  place a song thumbnail appears. Nine styles (sound circle, oscilloscope,
  strings, keys, flowing staff, soundscape, ripples, VU meter, geometric
  poster); the operator removed the vinyl record. They went through five
  mockups first and liked seeing them. **Stage 2 (CV-2) ✅ v0.11.133** — the
  owner picks the style + "another variation", **never the colour**. Their
  rule (2026-11-21): _"שלא יהיה אופציה לאנשים שאינם בבעלים לערוך את זה,
  וככלל זה צריך להיות באפשרויות שקשורות לשיר ולא בשום מקום אחר"_ — the
  picker lives ONLY in the upload form and the owner-only edit page.
- **Capacity / storage alerts** (operator, 2026-11-22): real usage is tiny
  (Supabase storage 49 MB / 1 GB, MAU 1; Worker ≈1,000 requests / day, 40%
  4xx from bots, 8% 5xx = the CPU limit — addressed in v0.11.136, §0.11.136-A;
  ask the operator for Observability → Events with the filter
  `$metadata.error` exists a week later. Their UI has no free-text
  `status >= 500`; the saved URL used `filters=[{key:"$metadata.error",
  operation:"exists"}]`). Estimate: storage
  first (≈100–180 uploading creators), Supabase egress (≈150–400 active),
  Cloudflare (≈700–1,500 active / day). Their rule for alerts: _"עדיף שאקבל
  הודעה לפני שהמקום נגמר ועדיף שמשתמשים לא יקבלו הודעה כל עוד יש מקום למה
  שהם מעלים"_ — SC-12 ✅ v0.11.135. Any new upload path must call
  `checkStorageRoom` first. When the 70% alert comes, SC-11 (audio to R2,
  free) is the move; after space grows, `site_capacity.limit_bytes` must be
  updated (OT-19 has the line).
- **Images — IMG-1 ✅ v0.11.137** (operator asked 2026-11-22 whether uploads
  could be converted to SVG — answered no; they approved shrinking in the
  browser). Any new image upload path should call `shrinkImage` with a
  purpose; if the image is drawn by `opengraph-image`, its target must stay
  JPEG / PNG (resvg can't draw WebP).
- **Cloudflare R2 — OT-21** (operator, 2026-11-22: put everything that needs
  them on the batch day, _"כולל הפתיחה של חלופה לsupabase בcloudflare"_). When
  they say "R2 מוכן": add the bindings to `wrangler.jsonc` (never before — a
  binding to a missing bucket fails the deploy), then SC-2 in full (OpenNext
  R2 incremental cache, bucket `gather-songs-cache`, binding
  `NEXT_INC_CACHE_R2_BUCKET`) and SC-11 (audio to `gather-songs-audio` + a
  128 kbps playback copy), one release each. Check the current OpenNext docs
  for the R2 cache setup before writing it.
- **Framework upgrades** (operator, 2026-11-21, about SEC-1): test them
  separately first — they suggested a GitHub fork — and only then change
  the project; never upgrade without checking it works.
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
  **1447 pass / 16 skipped / 0 fail** at v0.11.145 (the 16 need a test Supabase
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
- **Lint** (v0.11.139, QA-1, Convention #28): `eslint.config.mjs` — the Next 16
  flat config; `npm run lint` must be 0 errors (release audit). Warnings kept
  on purpose: `react-hooks/set-state-in-effect` (Convention #3) and the map
  folder (#27). Never declare a component inside a component; a disable
  comment needs its reason. Fix unused directives with
  `npx eslint --fix --fix-type directive <paths>` (it leaves blank / `{ }`
  lines behind — delete them).
- **Behind the song** (v0.11.141, BH-1, m033 / OT-22): `src/lib/songBehind.ts`
  (`splitLyrics` like `SongLyricsView`; `anchorFor` = the lines' text +
  `occurrence`; `resolveLineNotes` → placed / orphans, one note per line;
  `getSongBehind` → `supported: false` before m033, its own missing-table check
  because client components import the module; `buildBehindView`). The tab
  `src/c/sng/behind/SongBehind.tsx` (after "Lyrics"; visitors only when it has
  content; explanation inline under its lines; all kept in the HTML with
  `hidden`). Owner page `src/app/songs/[id]/behind/page.tsx` + `BehindStoryForm`
  + `BehindNotesEditor`. Entry points (v0.11.142): `BehindPrompt` under the
  player (owner, while `behindIsEmpty`; "Not now" per song in localStorage),
  `BehindHint` under the lyrics field (upload form probes m033 itself; the
  edit page passes `behindHref`), the tab's "Edit" link. The upload lock test
  leaves the `song_story` probe out of its call log. A version
  of someone's lyrics shows the writer's notes. Server props resync by
  adjusting state during render, not in an effect (#28). Test
  `song-behind.test.tsx`. `src/app/songs/[id]/page.tsx` is 516 lines (was
  over 500 before) — move the tab building out if it grows again.
- **Mixed song order** (v0.11.140, MIX-1): `src/lib/songOrder.ts` — seed
  `?mix=<12 hex>` → `mixPivot` + `mixDescending`; `planMixPage` over the
  wrapped id order; `getMixedPage` in `src/app/songs/page.tsx` (two head
  counts + id ranges); only without search / filter / `?sort=new`.
  `MixSeedSync` writes the seed with `replaceState`; any /songs control that
  builds a URL must use `withLiveMix(searchParams)` (§0.11.140-A — the router
  may not have the seed yet). Test `song-order.test.tsx`. Operator's choice:
  mixed per visit + "מעורבב / החדשים קודם" switch.
- **Server-filtered lists** (v0.11.138, SRV-1): `src/lib/listQuery.ts`
  (`firstParam`, `parsePage` ≤ 200, `pageRange`, `pageCount`, `pageQuery`,
  `oneOf`; 48 songs / 60 people per page), `src/c/ui/Pager.tsx` (plain
  locale-aware links). `/songs`: `range` + `count: 'exact'` + `order('id')`
  tie-break, `sanitizeSearchTerm`, enums / genre checked, past the end →
  redirect to page 1; `SongsPageClient` `total` / `pager`; `SongFilters`
  search box = local state + 350 ms debounce + `router.replace`
  (`SONG_SEARCH_DEBOUNCE_MS`). `/net`: one query — `expertise_match` /
  `looking_match` `!inner` embeds only when that filter is on (an inner
  join without a filter would drop people without tags), `.eq('open_to_collab')`
  after a probe. Test `server-lists.test.tsx`. Lint: `npm run lint` is
  broken (Next 16 removed `next lint`, no `eslint.config.mjs`) — QA-1; to
  check a file meanwhile, put the flat config from the Next docs in a
  temporary file in the repo root and pass it with `-c`.
- **Image shrinking** (v0.11.137, IMG-1): `src/lib/imageShrink.ts`
  (`SHRINK_TARGETS`, `shrinkImage(file, purpose, deps?)` — injectable
  decode / encode; the original on any doubt), used in
  `upload/useUploadSong.submit` (cover, before `checkStorageRoom`) and
  `ProfileEditForm.save` (avatar, banner). Test `image-shrink.test.ts`; the
  real canvas path was checked in Chromium by bundling the file with esbuild
  into a page.
- **Edge layer** (v0.11.136): `worker.ts` (repo root, wrangler `main`; `//
  @ts-ignore` import of `./.open-next/worker.js`) + `src/lib/edgeCache.ts`
  (`isProbePath`, `cachePolicy` — `GUEST_PAGES` list, `OG_PATH`;
  `isStorable`; `hasAuthCookie`, also used by `src/middleware.ts`, which
  now has `refreshAuth()` + `routeLocale()`). Test `edge-cache.test.ts`.
  Verify with `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:9
  NEXT_PUBLIC_SUPABASE_ANON_KEY=dummy npm run build:cloudflare` then
  `npx wrangler dev --port 8799 --var …` and curl for `x-edge-cache`.
  Clean `.open-next .wrangler .next` afterwards. A new public page that is
  the same for every guest may join `GUEST_PAGES`.
- **Storage alerts** (v0.11.135, SC-12): `db/m032_storage_capacity.sql`
  (`site_capacity` one row, RLS without policies; `storage_room(p_bytes)`
  SECURITY DEFINER, members only, answers true / false, writes
  `storage_warning` notifications for `operator_id`; any failure → true;
  tested on Postgres 16 with stubbed `storage.objects`), `src/lib/storageRoom.ts`
  (`checkStorageRoom` — 'full' only on explicit `false`; `uploadBytes`;
  `STORAGE_FULL_KEY`), called in `upload/useUploadSong.submit` (cover +
  audio, before anything is written), `ProfileEditForm.save`,
  `SongVersionsManager`, `SongSuggestions`; `DashboardClient` icon
  `HardDrive`. Tests `storage-room.test.ts` + three in the upload lock (its
  fake client has `rpc` only when `mocks.room` is set).
- **Song covers** (v0.11.132, CV-1): `src/lib/covers/` — `palette.ts`
  (`COVER_GENRES` genre → [hue, sat], FNV-1a `coverHash`, xorshift32
  `coverRng`, `coverPalette` — always 3 draws, so a genre change never
  changes the style), `styles.ts` (the nine styles on a 400×400 canvas,
  key content in x 50..350 / y 100..300; `<use>` / `<pattern>` keep a cover
  ~4.5 KB), `index.ts` (`generateCoverSvg`, `coverDataUri` (memoised),
  `coverBase64Uri` for `next/og`, `coverAutoStyle`; `style` / `variant`
  inputs, used by CV-2). v0.11.133 (CV-2): `choice.ts` (`readCoverChoice`,
  `coverChoiceUpdate`, `withCoverColumns` — asks with `cover_style,
  cover_variant`, retries without only on "no such column";
  `coverChoiceSupported` probe for `/songs/new`), `src/c/sng/CoverPicker.tsx`
  (in `upload/MediaStep` via `useUploadSong(…, coverPicker)` — the new id is
  `crypto.randomUUID()` after mount, sent with the insert — and in
  `EditSongForm` via `cover` from the edit page). `src/c/ui/SongCover.tsx` — hook-free `<img>`
  (no `dangerouslySetInnerHTML`). Callers keep `cover_url ? <img> :
  <SongCover>`: SongCard, SongHero, SearchResultList, ProfileCredits,
  KeepListening, DashOpenCalls, ListeningTrackInfo; song OG image. Test
  `src/test/song-covers.test.tsx` pins seeds + automatic styles — changing
  the hash / RNG / draw order / style order would give every song a new
  cover.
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

## §3 — Operator tasks — EVERY SQL FILE IS APPLIED (m001–m037; m035–m037 on 2026-12-18). Two site checks are deferred by the operator: CHK-1 (follow, two accounts) and CHK-2 (save a profile / song with an image description) — on the status board; don't push them

> **`m019` … `m034` have all been run, and `m034` was re-run last so the
> column grants cover the columns the later files added.** Verified with
> `docs/operator-tasks/verify-all-done.sql`: 26 of 27 rows matched, and the
> 27th (`site_capacity.operator_id` unset) was fixed the same day.
> `m001`–`m018` verified separately with `verify-baseline-m001-m018.sql`.
> `ALTER TABLE profiles VALIDATE CONSTRAINT username_format` has also run.
>
> **Do not plan work on the assumption that a migration is pending.** The
> table below is kept for its "what it unlocks" column only. Before relying
> on any status here, re-run `which-migrations-ran.sql` — Convention #30.
>
> **Still open** (not SQL): OT-20 (WAF rule, optional), OT-21 (enable R2),
> OT-3 (test Supabase project), OT-4 (domain reputation), and **OT-24**
> (capacity monitoring gaps — triggered by a 70% alert, by starting
> OT-21/SC-11, or by `25006`/`53100` in the logs).
> **OT-1 and OT-2 are done** — both statuses were stale and were corrected
> on 2026-12-15 against the data (§0.11.143-C).

| # | Task | What it unlocks | Guide |
|---|---|---|---|
| ~~OT-6~~ ✅ | ran `m019` | ratings averages work; profile banner | `docs/operator-tasks/OT-6-run-m019.md` |
| ~~OT-7~~ ✅ | ran `m020` | song play counter | `OT-7-run-m020.md` |
| ~~OT-8~~ ✅ | ran `m021` | song versions (manager + song page) | `OT-8-run-m021.md` |
| ~~OT-9~~ ✅ | ran `m022` (optional) | stored role spellings cleaned | `OT-9-run-m022.md` |
| ~~OT-10~~ ✅ | ran `m023` | versions of a writer's lyrics (upload option, credit, list, notification) | `OT-10-run-m023.md` |
| ~~OT-11~~ ✅ | ran `m024` | "קצת עליי" line + "open to collaborate" (badge, /net filter) | `OT-11-run-m024.md` |
| ~~OT-22~~ ✅ | ran `m033` | "Behind the song": the tab on the song page + the owner's `/songs/[id]/behind` page | `OT-22-run-m033.md` |
| ~~OT-23~~ ✅ | ran `m034` — **the one worth pushing gently** | the member chooses their own @handle (editor card + dashboard prompt); **and it closes §0.11.143-A (self-written review average) + the unconstrained handle**. Has a read-only pre-flight query to run FIRST | `OT-23-run-m034.md` |
| ~~OT-28~~ ◐ | ran `m037` 2026-12-18 (steps 1–2); step 3 deferred → CHK-2 on the status board | image descriptions live | `OT-28-run-m037.md` |
| ~~OT-27~~ ◐ | ran `m036` 2026-12-18 (steps 1–2); step 3 deferred → CHK-1 on the status board | follow live | `OT-27-run-m036.md` |
| ~~OT-26~~ ✅ | ran `m035` (2026-12-18; broad check passed) | attachments in suggestions readable only by someone who can see the suggestion (SEC-2, §0.11.147-A). Independent: no m034 re-run after it | `OT-26-run-m035.md` |
| OT-25 | fix the **Site URL** in Supabase — one field, saved without `https://`, so a rejected email link resolves against Supabase's own host (v0.11.144, PW-1). A safety net: the code no longer depends on it | every email link keeps working even if a `redirectTo` is ever rejected again | `OT-25-supabase-site-url.md` |
| OT-21 | enable Cloudflare R2 + create `gather-songs-audio` / `gather-songs-cache` (no public access) | SC-11 (audio to R2) and SC-2 in full | `OT-21-enable-r2.md` |
| OT-20 | WAF custom rule blocking probe paths (optional, free) | probes stop before the Worker | `OT-20-block-bot-probes.md` |
| ~~OT-19~~ ✅ | ran `m032` + set `operator_id` (one line) | storage alerts: the operator at 70% / 90% / refused, members only when their file won't fit | `OT-19-run-m032.md` |
| ~~OT-18~~ ✅ | ran `m031` | the owner picks the song's cover style (upload + edit song) | `OT-18-run-m031.md` |
| ~~OT-17~~ ✅ | ran `m030` (after OT-16) | the rights record's external timestamps (`attach_rights_timestamp`) — then change the default and reload: the history shows the stamp. **The first real TSA call** (the sandbox can't reach FreeTSA / DigiCert) | `OT-17-run-m030.md` |
| ~~OT-16~~ ✅ | ran `m029` | the rights record: default contract type on the profile (public card + history), new songs start from it, a change asks why, append-only hash-chained log (check: `SELECT * FROM rights_log_check()`) | `OT-16-run-m029.md` |
| ~~OT-15~~ ✅ | ran `m028` | role-based profiles: main role + professional details + facts strip (also the services column for 2b and the indexes for stage 3) | `OT-15-run-m028.md` |
| ~~OT-14~~ ✅ | ran `m027` (after OT-13) | the partner approves the agreement (picker, approval box, notifications) | `OT-14-run-m027.md` |
| ~~OT-13~~ ✅ | ran `m026` | the agreement saved on the song (builder save box, "Agreement" tab) | `OT-13-run-m026.md` |
| ~~OT-12~~ ✅ | ran `m025` | open call on a song (song page, card + /songs filter, "open calls for you" on /dash) | `OT-12-run-m025.md` |
| OT-2 | Google sign-in → Production | everyone can sign in with Google | `OT-2-google-oauth-publish.md` |
| OT-1 | email delivery (Resend + DNS + SMTP) | sign-up / password emails | `OT-1-email-delivery-resend.md` |
| OT-4 | domain reputation warm-up (after OT-1) | mail not in spam | deferred-work |
| OT-3 | test Supabase project | the 16 skipped tests run | `OT-3-test-supabase-project.md` |
| ~~OT-5~~ | not needed since v0.11.122 (no tile basemap) | only to bring tiles back: `NEXT_PUBLIC_MAP_TILES=on` + key | `.env.example` |

OT-6/7/8/9/10/11/12/13/14/15/16/17 can be done in one sitting (OT-14 after OT-13, OT-17 after OT-16) (same steps: GitHub → copy raw SQL →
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
   `src/c/pro/ProfileContractDefault.tsx`. **R-2 ✅ v0.11.130** (m030 /
   OT-17): `src/lib/tsa.ts` (RFC 3161 DER build / parse, no deps — the
   sandbox can't reach any TSA; test against a local one: `openssl ts
   -query/-reply` with a self-made CA + a cert with extendedKeyUsage
   critical timeStamping, fixture `src/test/fixtures/tsa-reply.der`),
   `src/lib/rightsStamp.ts` (newest own row → FreeTSA → DigiCert; kept only
   if granted, same digest, time within a day), `POST /api/rights/stamp`,
   `requestStamp()` (keepalive, fire-and-forget) after each save and after
   an upload with m029, `attach_rights_timestamp()` (once, own rows),
   `ContractHistory` stamp line, `RecordDownload` + `src/lib/recordExport.ts`.
   Next stages, in the operator's order (ask): **R-3** collaborators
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
   - M-1 ✅ v0.11.129 (the operator corrected the first draft: settlements
     inside the councils, names everywhere without overlaps, lines at every
     zoom): GENERATED `src/c/map/authorityBoundaries.ts` (235) +
     `settlementBoundaries.ts` (925, `parent` = council index) by
     `scripts/build-boundaries.mjs` from the Ministry of Interior's
     statutory boundaries via github.com/tzagim/geojson-israel (clone it
     read-only with `GIT_LFS_SKIP_SMUDGE=1 git clone --depth 1`, pass the
     `geojson-israel-municipalities` folder; never run code from inside a
     cloned dataset; devDependencies `polygon-clipping`, `polylabel`;
     rings delta-encoded, SCALE 10000). Client: `boundaryData.ts` (cached
     lazy loaders + decode), `authorityGeo.ts`, `labelPlacement.ts` (pure,
     greedy, map city names as obstacles), `useBoundaryLabels.ts`,
     `useAuthorityOverlay.ts` (outlines every zoom, settlements ≥ 10,
     chosen in cyan, labels), `useAreaFilter.ts` (authority → settlement),
     `MapAreaFilter.tsx` (`area` prop via `areaSlot`). Only npm + GitHub
     are reachable from the sandbox; CBS statistical areas: no source.
   - **CreatorMap is at 495 lines.** The next map feature must NOT add
     lines there: give it its own component rendered by `MapPageClient`
     beside `CreatorMap`, or (only if it must share CreatorMap's state) ask
     the operator before moving anything — Convention #27.
   - The rights record R-2 ✅ v0.11.130 (see item 0).
  - **SC-1 ✅ v0.11.131** (the map past 1,000 creators): `src/lib/fetchAllRows.ts`
    — `fetchAllRows(firstTry, page)` runs the old query as is, and only on a
    full page (1,000) re-reads in `id` order with `.range()`; `inChunks` for
    `.in('id', …)` (200 ids, 4 at a time). Used in `src/app/map/page.tsx` and
    `src/lib/mapDetails.ts`; tests `src/test/fetch-all-rows.test.ts`. The
    operator's warning when asking: the map broke after almost every change
    (tiles, location filter, symbology over the filters, vanishing labels) —
    so it was fixed on the server only, Convention #27. Reuse these helpers
    for any other list that can pass 1,000 rows. SC-2 … SC-11: deferred (see
    §0 "Money").
  - **CV-1 ✅ v0.11.132**, **CV-2 ✅ v0.11.133** (m031 / OT-18 — see §2 code
    map and `docs/design/song-covers.md`).
  - **IMG-1 ✅ v0.11.137** — images shrunk before upload (see §2).
  - **§0.11.136-A ✅ v0.11.136** — the CPU-limit fixes (see §2).
  - **SC-12 ✅ v0.11.135** — storage alerts (see §2 code map, §0 "Capacity").
  - **SEC-1 ✅ v0.11.134** — Next.js 16.4.6, OpenNext 1.20.18. How it was
    tested (reuse for any framework bump): a `git worktree` with its own
    `npm ci`; tsc / tests / `npm run build` / `npm run build:cloudflare`;
    `npx wrangler dev --port … --var NEXT_PUBLIC_SUPABASE_URL:http://127.0.0.1:9
    --var NEXT_PUBLIC_SUPABASE_ANON_KEY:dummy` for both the old and the new
    build; one Playwright script against both ports (set
    `localStorage['gs.pageGuides.v1']={"seen":[],"off":true}` or the
    first-visit guide covers the page). 12 audit findings remain in build /
    local-dev tools — never `npm audit fix --force` (downgrades OpenNext).
   - **SRV-1 ✅ v0.11.138** — see §2. Open from it (ask first): MAP-S1 / S2
     (server only), MAP-S3 (the map on the server — big), QA-1 (lint).
   - **QA-1 ✅ v0.11.139** — lint (see §2).
   - **MIX-1 ✅ v0.11.140** — mixed song order (see §2).
   - **BH-1 ✅ v0.11.141** — "Behind the song" (see §2; works after OT-22).
   - **BH-1b ✅ v0.11.142** — entry points + messages by situation (see §2).
   - **DOC-1 ✅ v0.11.152** — the handoff archive, 0 broken links (see the top). **What is left from the 2026-12-18 review, and what each needs**: (1) **the 16 skipped security tests** — the biggest real gap; the stubs (`src/test/rls-isolation.test.ts`, `profile-trigger.test.ts`) ask for a live `gather-songs-test` Supabase project, but a `postgres:16` service container in the CI workflow would do it with no project, no secret and no cost — schema.sql + the 37 migrations with `auth.uid()` stubbed, then the cross-user assertions in SQL. **Plan it and ask the operator before building** (CLAUDE.md step 3). (2) **the vitest toolchain** — tried on 2026-12-20 and backed out on purpose: `vitest@5` drags `vite` 5→8 and `@vitejs/plugin-react` 4→6, four majors with 103 test files riding on them, and npm refuses every ordering without `--legacy-peer-deps`. It is dev-only and closes the 4 remaining critical alerts; give it its own release. (3) ~32 `any` in `src/`. (4) The three small gaps in `deferred-work.md` (generated-translations freshness, a `--max-warnings` ratchet, wrangler's subtree now non-dev). **Operator's own**: CHK-2 (image descriptions), CHK-3 (branch protection — the QA-2 check is advisory until `main` requires it), CHK-4 (confirm Workers Builds' Node version is ≥ 22.19).
   - **SEC-3 + QA-2 ✅ v0.11.151** — the dependency backlog and PR checks (see the top). **Still open from the 2026-12-18 review, in the operator's likely order**: (1) re-run `specs/stage-1-checks.md` on the current version — it still says it ran on 0.11.146; (2) the 16 skipped security tests, which need a separate test database; (3) the vitest toolchain upgrade; (4) ~32 `any` in `src/`; (5) 55 dead links in archived changelog entries, all to deleted `CONTINUATION_PROMPT` / `INSTALL_GUIDE` files.
   - **CRS-2 ✅ v0.11.150** — publish time + suggestion count on the song card (see the top). CRS-1 follow shipped in v0.11.148. CRS-3 and Likes are closed as product decisions — do not build them. **Next: ask the operator**: D-3 (R-3 after D-2 (+ R-4), R-5 content
     hashes), **A11Y-1** (image descriptions for screen readers — the
     operator raised it 2026-12-18; no upload form asks what is in the
     picture; plan in deferred-work, one migration → 🔗), or anything new. Migration numbers: **R-3 = m039, R-4 = m040** (m038 went to D-8 in v0.11.155) (m034 went to U-9, m035 to SEC-2, m036 to CRS-1 follow, m037 to A11Y-1)
     (m031 went to CV-2, m032 to SC-12, m033 to BH-1).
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
   `gs_contract_builder_draft_v1`. K-2 ✅ v0.11.120 and K-3 ✅ v0.11.121 (see
   0a above; their SQL ran 2026-12-15). Open: K-4, a lawyer review (👤). 🔗 items: F-1 karaoke, F-3 reviews phase 2, F-5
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
- delete `INSTALL_GUIDE_v0.11.145.md` → create the next `INSTALL_GUIDE_v…md`
  (Hebrew first, "מה צריך לעשות?");
- delete this file → create the next `CONTINUATION_PROMPT_v0.11.NN.md` (v0.11.99 → v0.11.100 kept the 0.11 line; switch to 0.12.x only if the operator asks) (keep §0–§8,
  update §2–§4);
- audit greps, `npx tsc --noEmit`, `npm test`, `npm run build`, doc links →
  commit → push → PR → wait for "כן".

End of CONTINUATION_PROMPT_v0.11.156.md.
````
