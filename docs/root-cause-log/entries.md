# Root-Cause Log — full case studies

> Every documented bug in the project, in reverse chronological order (newest at top). Each entry gives the reproducer, the fix, the lesson, and a searchable H2 heading (`## §0.11.NN-X`) so you can `grep` for a specific incident tag from any editor.

> _Extracted from `.ai-context.md` during v0.11.82 docs reorg. The [INDEX.md](./INDEX.md) sibling file gives one-line summaries only — use that first if you're not sure which entry you need._

> **Note**: pre-0.11.60 historical hotfixes (0.11.18, 0.11.25, 0.11.26, 0.11.32, 0.11.34) live in [../changelog/archived/historical-hotfixes.md](../changelog/archived/historical-hotfixes.md) per Convention #22.

---


## §0.11.155-A — The signup guard was removed by a migration that said it had changed nothing else.

  Found 2026-12-21 while writing the D-6 RLS tests. Nobody reported it; no outage followed it. It surfaced sideways: a comment in `src/test/helpers/db.ts` justified a fixture guard by citing `handle_new_user()`'s `EXCEPTION WHEN OTHERS` block, and the code review checked **which version of the function actually runs**. It was not there.

  **Cause.** `m003_fix_handle_new_user.sql` was written after a real outage in which every new signup failed with "Database error saving new user" — a `SECURITY DEFINER` function without `SET search_path` could not resolve `public.profiles`, raised, and because the trigger is AFTER INSERT on `auth.users` in the same transaction, the account was rolled back with it. m003 fixed the cause **and** added a handler that logs a WARNING and returns NEW, so a failed profile insert could never do that again: "A failed profile insert must never block auth user creation." `m018` carried both forward. **`m034` (U-9, v0.11.143) rewrote the function to change one line — the `username` placeholder — and restated the body without the handler**, while its header says "Everything else in the function … is unchanged from m018". `CREATE OR REPLACE FUNCTION` has no notion of a partial change: whatever the new body does not restate is gone, silently. The `SET search_path` survived because it is on the signature, not in the body, so the original failure mode stayed closed and nothing ever looked wrong. Eleven releases passed.

  **Fix (v0.11.155, `db/m038_restore_signup_guard.sql`, OT-29).** m034's body verbatim — the diff against it is exactly the four lines of the handler — plus a comment saying why it must stay. m034 itself gets a correction note, **comment only**, since it has already run. Tested behaviourally rather than textually: force the profile insert to fail with an unsatisfiable CHECK, assert the account survives, then reinstate a guard-less stand-in and assert the same signup dies with `23514`. A second test asserts both halves of m003's fix are present in the function `pg_get_functiondef` returns, matching `EXCEPTION\s+WHEN\s+OTHERS` rather than the word — because the body's own comment contains the word, and a textual check would have stayed green through this very regression (Convention #31). **Ordering matters and is the easiest part to get wrong:** m034's `CREATE OR REPLACE` is unconditional, so every future re-run of m034 removes the guard again. m038 is step 17 of `RUN-ORDER.md`, after m034's re-run, and `verify-all-done.sql` now checks for the handler.

  **Lesson.** `CREATE OR REPLACE FUNCTION` replaces the whole body; a migration that rewrites a function to change one line must diff the old body, not retype it from memory — **and `db/schema.sql` is not the definition that runs** (Convention #34). The same release found the second half of that lesson independently: two tests asserted the `@handle` comes from the email, which `schema.sql` says and m034 changed. When a migration's own comment claims "everything else is unchanged", that is the claim most worth checking (Convention #30).

## §0.11.147-A — Every suggestion attachment was readable by every signed-in member.

  Found 2026-12-18 while reviewing the project against a fullstack course's requirements, reading `db/pol.sql` next to `db/schema.sql`. Not reported by anyone; no sign it was used.

  **Cause.** The `suggestion-files` bucket's read policy was `bucket_id = 'suggestion-files' AND auth.uid() IS NOT NULL`. The row it belongs to (`song_suggestions_select`) is visible only when the suggestion is not deleted and the song is public or the reader owns it. Because the browser talks to Supabase with the anon key, the storage policy is the whole gate, and it was looser than the row: any account could `createSignedUrl` for any path and `list()` the bucket — attachments on private songs, on deleted suggestions, and files left by a send whose upload succeeded and insert failed, with their file names (Latin characters survive `generateStoragePath`'s cleaning). The UI (`SongSuggestions.tsx`) only asks for files of suggestions it already shows, so nothing ever looked wrong. The comment in `pol.sql` also gave the wrong path shape (`{suggestion_id}`; it is `{uploader}/{songId}/{ts}_{name}`).

  **Fix (v0.11.147, `db/m035_suggestion_files_privacy.sql`, OT-26).** The blanket policy is replaced by `suggestion_files_select_visible`, `TO authenticated`: the uploader's own folder, or a non-deleted suggestion whose `file_path` is this object, on a song that is public or the reader's — and whose author is the uploader, because `file_path` is written by the member and could otherwise point at someone else's file (found by the new code-review subagent). A partial index on `song_suggestions.file_path` keeps the lookup cheap. Guests still read nothing; upload, update and delete were already own-folder only. Test: `src/test/suggestion-files-policy.test.ts` replays every storage policy in install order. Not run against a live Postgres from this machine; OT-26's last query lists every read policy on `storage.objects`, since permissive policies are OR'd.

  **Lesson.** A file is exactly as private as its row (Convention #32). When reviewing storage, read each bucket's policy next to the row policy of the table that points at the file — "signed in" is not a privacy rule, since anyone can sign up.

## §0.11.146-A — The reset link came back alive, and nothing was listening: signed in on the home page, no way to set a password.

  Reported by the operator on 2026-12-17, hours after v0.11.144 shipped: _"הקישור שמקבלים למייל פותח את האתר עם המשתמש, אבל לא מאפשר איפוס של הסיסמה, הוא פשוט פותח את הדף הראשי כמשתמש מחובר"_.

  **Cause.** v0.11.144 recognised a recovery arrival in exactly one place — `/auth/callback` — by exactly one signal, `exchangeCodeForSession`'s `redirectType`. That is the PKCE shape: the link returns as `?code=…` and the session is made on the server. Supabase can instead return the session in the URL **fragment**, `#access_token=…&type=recovery`, and **a fragment is never sent to a server**. In that shape the route receives no code, answers `missing_code`, redirects to `/?auth=login&error=missing_code` — and the browser carries the original fragment onto that URL, where supabase-js's `detectSessionInUrl` establishes the session without a word. Signed in, on the home page, with nothing to type a password into.

  The sign-in is what hid it. It looks like the link worked, because it did: the token was spent and a real session was issued. The missing piece sat on the other side of a boundary the design had not accounted for.

  **Why v0.11.144's verification did not catch it.** Every piece was checked and every piece was right: the allow list probed against the live project, the callback's routing in a unit test, the form in another, build and types clean. All of it was correct about a shape of the flow this project does not emit. The one check not run — clicking a link in a real mailbox — was the only one that crossed from `?code=` to `#access_token=`, and it was the check whose absence was stated in the release notes and then shipped around.

  **Fix (v0.11.146).** Three signals, any one enough, so the app no longer has to be right about which shape arrives:

  1. `redirectType === 'recovery'` in the callback (PKCE) — kept.
  2. A `gather_pwreset` cookie, left by the browser that submitted the form and read by the callback. A literal `"1"`, one hour, `SameSite=Lax`; cleared on the way out so a spent mark cannot divert the next ordinary sign-in. Same-browser only, which PKCE already requires — its code verifier is a cookie beside it. This one also removes the dependence on a field auth-js returns at runtime and omits from its published types.
  3. `<PasswordRecoveryWatcher>` in the root layout: reads `location.hash` on mount AND listens for `PASSWORD_RECOVERY`. The event can be emitted before the component mounts and the fragment can be stripped before the effect runs, so each covers the other's race.

  **Lesson.** A URL fragment is a client-side fact; a design that routes on it from a server route is routing on something it cannot see, and the failure is silent because the fragment still does its job in the browser. More general, and the expensive one here: **green pieces are not a green flow.** When a release's own notes name the check that was not run, that check is the release's weakest claim — and shipping on the strength of the others is how a fix reaches a user still broken. Either run it, or do not call the thing fixed.

## §0.11.145-A — The dashboard's "הצעות שנשלחו" card opened the member's own songs.

  Reported by the operator on 2026-12-17: _"לחיצה על הצעות שנשלחו מוביל לעמוד השירים שלי ולא להצעות"_.

  **Cause.** The dashboard's four stat cards are one array, and each card
  carries the page it opens. Three of them had a page to open; the fourth
  did not, and was given the nearest one:

  ```ts
  { label: t('dash.stat_my_songs'),         … href: localePath('/mine', locale) },
  { label: t('dash.stat_saved'),            … href: localePath('/favs', locale) },
  { label: t('dash.stat_suggestions_sent'), … href: localePath('/mine', locale) },  // ← the bug
  ```

  The count behind that card is `song_suggestions` where `author_id` = me —
  the suggestions this member wrote on **other people's** songs. `/mine`
  lists songs where `owner_id` = me. The two sets barely intersect: a
  member who had sent twelve suggestions clicked "12" and got their own
  three songs, with no suggestion anywhere on the page. Nothing errored,
  nothing was logged, and the number itself was right — which is why it
  survived from the card's introduction until the operator reported it.

  **Fix (v0.11.145).** The missing page, not a different link: `/sugg`
  ("ההצעות ששלחתי") lists exactly what the card counts, newest first,
  each row linking back to its song (`src/lib/sentSuggestions.ts` +
  `src/app/sugg/page.tsx`). The card points there. A test reads the card's
  line out of `src/app/dash/page.tsx` and fails if it ever says `/mine`
  again.

  **Lesson.** A count and the page it opens are one claim, and only the
  number was ever checked. Where a card's label says one thing
  ("suggestions sent") and its `href` names a page built around another
  table, the mismatch is visible in the source line itself — label and
  destination read side by side in that array, and the two had nothing to
  do with each other. Worth asking of every number that is also a link:
  *does the page behind it hold these rows?* The honest answer here was
  "there is no such page" — and a link to the nearest page is worse than
  no link, because it looks like an answer.

## §0.11.144-A — "איפוס סיסמה" שלח מייל עם קישור שמוביל לדף של Supabase שכתוב בו `{"error":"requested path is invalid"}`.

  Reported by the operator on 2026-12-17: _"איפוס הסיסמה שולח מייל עם קישור איפוס לא תקין"_. The email arrived, the template was right, the token was fine — and the link was dead.

  **Cause.** `resetPasswordForEmail` was called (v0.11.75) with

  ```
  redirectTo: `${origin}/auth/callback?next=${encodeURIComponent(localePath('/dash', locale))}`
  ```

  Supabase matches `redirect_to` against the Redirect URLs allow list over the **whole** url — query string included. The allow list holds two bare paths, `https://gather-songs.com/auth/callback` and `http://localhost:3000/auth/callback`, so `…/auth/callback?next=%2Fdash` matched nothing. A rejected `redirect_to` is replaced by the project's **Site URL**, which held `gather-songs.<account>.workers.dev` — the preview host, **with no `https://` scheme**. With no scheme Supabase emitted it as a relative `Location`, and the browser resolved it against the Supabase API host:

  ```
  https://<project>.supabase.co/gather-songs.<account>.workers.dev
  ```

  Supabase routes nothing there, so its gateway answered `{"error":"requested path is invalid"}`. Two independent faults in series; either alone would have been survivable.

  Which also explains why only this one flow broke. Sign-up confirmation and Google both pass a bare `${origin}/auth/callback`, which is on the list. Password reset was the single `redirectTo` in the codebase carrying a query string, and the single flow reported broken.

  **Reproducer, against the live project, no email and no state changed** — a bogus token is enough, because the allow-list check runs before the token is looked at:

  ```bash
  # honoured: comes back to us
  curl -sI ".../auth/v1/verify?token=bogus&type=recovery&redirect_to=https%3A%2F%2Fgather-songs.com%2Fauth%2Fcallback" | grep -i location
  #   location: https://gather-songs.com/auth/callback#error=access_denied&...

  # rejected: the same path with a query string
  curl -sI ".../auth/v1/verify?token=bogus&type=recovery&redirect_to=https%3A%2F%2Fgather-songs.com%2Fauth%2Fcallback%3Fnext%3D%252Fdash" | grep -i location
  #   location: /gather-songs.<account>.workers.dev#error=access_denied&...
  ```

  The second `location` is the whole bug in one line: relative, and therefore Supabase's host.

  **Fix (v0.11.144).** `redirectTo` is now the bare `${origin}/auth/callback`, locked by `src/test/auth-modal.render.test.tsx`. Nothing was lost: `/auth/callback` already defaults `next` to `/dash` and re-applies the locale from the `gather_locale` cookie, so the prefix the query string carried was being recomputed at the far end anyway — v0.11.75 built a parameter the destination ignored. The Site URL is **OT-25**: it is not needed for the flow to work, and it is what turns the next rejected redirect into a JSON error page instead of the home page.

  **Lesson.** An allow list that is matched as a string is matched over the query string too, and a redirect that a provider *silently replaces* fails far from where it was written — the stack trace is a URL in somebody's mailbox. Two cheap habits would each have caught this: keep provider-facing redirect URLs free of query parameters and let the destination decide, and probe the provider directly (a bogus token, one `curl`, no email) instead of reasoning about what it ought to do. The Site URL half had sat wrong since the workers.dev deploy, harmless until the day something needed a fallback.


## §0.11.144-B — And when the link was fixed, there was still no way to reset a password.

  Found while fixing §0.11.144-A, by grepping for `updateUser` — **no match anywhere in the codebase.**

  **Cause.** The flow was built as far as the session and no further. `resetPasswordForEmail` sent the mail, `/auth/callback` exchanged the code, and `next` sent the reader to `/dash`, signed in. There was no screen to choose a new password, and no entry point to one. So even with a perfect link, "שכחתי סיסמה" delivered a sign-in and left the forgotten password in force — the operator's second sentence, _"לא ניתן לאפס סיסמה"_, was a separate defect from the first, not a consequence of it.

  Nobody noticed because the end-to-end check for it (OT-1 step 8, item 9: _"חזור על התהליך עם שכחתי סיסמה"_) asks whether the email arrives and the link works. Both were true for a year. Neither is the feature.

  **Fix (v0.11.144).** `/auth/reset-password` (`src/app/auth/reset-password/page.tsx` + `src/c/auth/ResetPasswordForm.tsx`): new password, confirmation, `updateUser({ password })`, then `/dash` in the reader's language. `/auth/callback` sends a recovery session there instead of to `next`, recognising one by `redirectType === 'recovery'` from `exchangeCodeForSession` — read defensively, because auth-js 2.106 returns the field at runtime and leaves it out of the published `AuthTokenResponse` type. Locked by `src/test/auth-callback-recovery.test.ts` and `src/test/reset-password-form.render.test.tsx`, including the absent-field case: a version of auth-js that stops returning it must fall back to `/dash`, not throw.

  **Lesson.** "The email arrives and the link works" is a test of the plumbing, not of the feature — an acceptance check should name the thing the person came to do ("the old password no longer signs them in; the new one does"), which no amount of green plumbing can fake. And `grep` for the verb: a flow that never calls the API that performs its purpose is not an edge case, it is an unfinished flow, and one search finds it.


## §0.11.143-C — Two operator-task statuses were stale, and a session repeated them to the operator as fact.

  Found on 2026-12-15, only because the operator pushed back on a claim I had made.

  **Cause.** Operator statuses are written once, by whoever wrote the task, and nothing ever re-reads them against the live system. Two were wrong simultaneously:

  - **OT-1 (Resend email delivery).** `docs/operational/permission-model.md` carried the line "status: not yet confirmed done" and the status board showed ⏸️. Relying on it, I told the operator that *"OT-1 has not been done, and without it email confirmation does not work — new members never reach Tier 2 at all"*. That is a false, alarming statement about their live product. The data: of 11 accounts, 4 confirmed by clicking a real link (the gap between `confirmation_sent_at` and `email_confirmed_at` positive, longest 26.9 s), and 0 auto-confirmed, so `Confirm email` is ON and mail is being delivered. It had been working for an unknown length of time.
  - **OT-2 (publishing Google sign-in).** Written in v0.11.35 and never revisited, still asserting "today this works only for the account that created the project in Google Cloud". `SELECT provider, count(*) FROM auth.identities GROUP BY 1` returned **google = 7**.

  The operator had said "I think Resend does work" — the only reason either was caught.

  **Fix (v0.11.143).** Both corrected in every place they were written (the task file, the status board, and the prose in `permission-model.md`), each now carrying its evidence and the date it was taken. OT-2 is marked ❓ rather than ✅, because the database can show that more than one person signs in with Google but cannot show whether the consent screen is published or still in Testing with seven test users — the one screen to check is named instead. `permission-model.md` additionally carries a note not to re-assert the old claim without re-running the query. **Convention #30** generalises it.

  **Lesson.** A status line is a claim someone made once, not a fact about the system — and a stale ⏸️ is not harmless: it makes a session plan work that is already done, skip work that is not, and state things about the product that are untrue. Anything a status asserts about the database can be checked in seconds; where it asserts something outside the database, say so and mark it unknown rather than guessing in either direction. The deeper failure here was mine, not the document's: I relayed a document's claim to the operator in my own voice, with no hedge and no check, about their own product — which they knew better than I did.

## §0.11.143-A — Any member could write their own five-star review average.

  Found while reading `profiles` for the @handle work (v0.11.143), after the operator asked how a member could change her handle. Not reported by a user, and there is no sign it was used.

  **Cause.** Two things that are each reasonable and wrong together:
  - `GRANT SELECT, INSERT, UPDATE, DELETE ON profiles TO authenticated` (schema.sql, the v0.11.100 Data API grants) — UPDATE on the TABLE.
  - `profiles_update_own … USING (auth.uid() = id)` — a policy that checks WHOSE row it is and says nothing about WHICH column.

  So a signed-in member could write any column of their own row, with the public anon key, from the browser console:

  ```js
  supabase.from('profiles').update({ average_review: 5.0, review_count: 99 }).eq('id', myId)
  ```

  `average_review` / `review_count` are caches maintained by `update_creator_review_stats()` on `creator_reviews`. Nothing recomputed them on read, so a written value simply stood — on the profile, in search and in the creator list. On a site whose whole purpose is choosing who to work with, that is faked social proof.

  The same hole let `username` be set to `admin`, to mixed case (which breaks the exact-match lookups in `/pro`, `PartnerPicker` and the credit resolver) or to a megabyte of text, since the column had no CHECK and no length limit.

  **Fix (v0.11.143, m034).** The grant, not a constraint: `REVOKE UPDATE ON profiles FROM authenticated` and then `GRANT UPDATE (<list>)`, with `username`, `average_review`, `review_count`, `id`, `created_at` and `updated_at` left out. The list is built from `information_schema` at run time so the file does not need to know which earlier migrations have been applied — and so re-running it after a later migration picks up that migration's columns. A `NOT VALID` CHECK on `username` backs it up. Verify: `information_schema.column_privileges` for `authenticated` / UPDATE must not list the three.

  **Lesson.** An RLS policy answers "whose row", never "which column". A table that mixes member-editable fields with trigger-maintained ones therefore needs column-level grants — the policy cannot express it, and no amount of care in the client can. Worth asking of every cached aggregate: *who is allowed to write this, and what stops anyone else?* Also: the fix is now load-bearing for a routine action — adding a member-editable column to `profiles` requires re-running m034, which is why it is recorded in `docs/operational/permission-model.md` and in m034's own header rather than only here.

## §0.11.143-B — A test that passed in CI and failed on the operator's machine (line endings).

  Found in the v0.11.143 audit: `npm test` reported 5 failures in `hebrew-copy.test.ts`, all on `constants.ts`, a file the release never touched.

  **Cause.** `core.autocrlf=true` on a Windows checkout, so `src/lib/constants.ts` arrives with CRLF. The test strips the `LEGACY_TAG_ALIASES` block before searching for the known-bad Hebrew spellings, with `/export const LEGACY_TAG_ALIASES[\s\S]*?\n}\n/`. Against `\r\n}\r\n` that never matched, the block was not stripped, and the old spellings it legitimately holds — that is its entire purpose — failed all five assertions.

  **Fix (v0.11.143).** `\r?\n}\r?\n`. A sweep of the other tests that read source files found no second case.

  **Lesson.** A regex over a file's text in a repo with `autocrlf` must treat the newline as `\r?\n`. And the failure mode is the expensive one: green in CI, red for the person actually working, which spends their trust on a test that was never about their change.

## §0.11.140-A — "Newest first" → "mixed" lost the visit's mix (caught before release).

  Found in the v0.11.140 browser check; never shipped.

  **Cause.** `MixSeedSync` adds `?mix=` to the address bar with `history.replaceState` after load. The order toggle built its next URL from `useSearchParams`, which in the real browser did not have the new parameter yet. So "newest first" went to `?sort=new` without the seed, and "mixed" then started a new order (refresh too). The unit tests mock `useSearchParams` and could not see it.

  **Fix (v0.11.140).** `withLiveMix(searchParams)` (`src/lib/songOrder.ts`) takes `mix` from `window.location` when the router's parameters lack it. The toggle and the filters (chips, search box, clear) use it. Checked again in Chromium: the seed survives newest → mixed, refresh, a filter and "clear".

  **Lesson.** A parameter written outside the router (`replaceState`) must be read from `window.location` in handlers. Next's docs say the same. Anything that changes URLs gets a real-browser check, not only mocked tests.

## §0.11.139-A — Lint silently stopped running with the Next.js 16 upgrade.

  Found in the v0.11.138 audit; nothing reported by users.

  **Cause.** `npm run lint` was `next lint`. Next.js 16 removed that command, and the project had no `eslint.config.mjs` (ESLint 9 needs a flat config). Nothing in the release checklist ran lint, so from v0.11.112 to v0.11.138 no lint ran and nobody noticed. The first run found 54 errors, among them components declared inside components (rebuilt on every render), `any` in catch blocks and the clock read during render.

  **Fix (v0.11.139).** The Next 16 flat config, `"lint": "eslint ."`, the real findings fixed, deliberate patterns as documented rule decisions, `npm run lint` (0 errors) in the release audit — Convention #28.

  **Lesson.** After a framework upgrade, run every script in `package.json` once, not only build and test. A check that can't run must fail loudly, not disappear.

## §0.11.138-A — /songs and /net could only ever show the newest 48 / 60; /net's role filter dropped people past 1,000.

  Found in a code audit on 2026-11-23 (the operator asked whether filtering runs on the server); not reported by a user — there are few users yet.

  **Cause.**
  - Both pages read `.limit(48)` / `.limit(60)` with no next page, so every older song or creator was unreachable from the list, and the "N results" count was the page size, not the number of matches.
  - `/net`'s role and "open to collaborate" filters first read the ids of every match (Supabase returns at most 1,000 rows; the open list was capped at 500) and sent them back in `.in('id', [...])`. People past the cap silently disappeared, and a long id list makes the request URL too long for the server.
  - `/songs` put an unknown `type` / `readiness` / `contract` value straight into a Postgres enum comparison; the query failed and the page said "no songs". `q` went into `ilike` unsanitised, so `%` and `_` acted as wildcards.

  **Fix (v0.11.138).** Paging with `range` + `count: 'exact'` and a pager (`src/lib/listQuery.ts`, `src/c/ui/Pager.tsx`); `/net`'s tag filters became inner joins (`alias:table!inner(tag)` + `.in('alias.tag', …)`) and "open" a column filter, so the database filters in one query; values checked against the app's lists; `q` through `sanitizeSearchTerm`.

  **Lesson.** A list page needs a way past its first page from day one. Never filter by "read the ids, then `.in('id', ids)`": the id list is capped and the URL has a length limit — let the database join.

## §0.11.138-B — The /songs search box: one server render and one history entry per letter, and lost letters.

  Found in the same audit.

  **Cause.** The input's `onChange` called `router.push` with the new `q` on every key, and the input's value was read back from the URL. Each letter rendered the page on the server and added a history entry (Back went one letter at a time); while a navigation was pending the box showed the older URL value, so fast typing could drop letters. Separately, the filter `Chip` components were declared inside the render function, so React saw a new component type each render and rebuilt every chip (keyboard focus was lost after a click).

  **Fix (v0.11.138).** The box keeps its own state and updates the URL 350 ms after the last key with `router.replace`; it follows outside URL changes. `Chip` moved to module level in `SongFilters` and `PartnerFilters`, with `aria-pressed`.

  **Lesson.** Debounce text input that drives navigation, `replace` rather than `push` for it, and never read a text box's value back from the URL while the user types. Components are declared at module level, never inside another component.

## §0.11.136-A — About 8% of requests failed with "Worker exceeded CPU time limit".

  Found from the operator's Cloudflare screenshots on 2026-11-22: 7.97% 5xx in the Worker metrics; Observability → Events (filter `$metadata.error` exists) showed 9,659 error events in 7 days, almost all "Worker exceeded CPU time limit".

  **Cause.** On Workers Free each request gets about 10 ms of CPU. Next.js on OpenNext often needs more, above all on the first request after a quiet period. Three kinds of request kept going over it:
  - bot probes (`/wp-admin/…`, `*.php`, `/vendor`). Each one ran the middleware and rendered the full "not found" page; a burst of dozens a second on 19.11;
  - the link-preview images (`opengraph-image`), drawn per request with Satori + resvg, which is heavy;
  - some real pages (a song page, `/deals`, the home page).
  Nothing was cached: every request ran Next.js from the start.

  **Fix (v0.11.136).** `worker.ts` wraps OpenNext's worker (`src/lib/edgeCache.ts` decides):
  - probe paths → a bare 404 before Next.js starts;
  - link-preview images → kept in Cloudflare's free edge cache (Workers Cache API) for 15 minutes;
  - public pages for guests only (no Supabase auth cookie, full page loads only) → kept for 60 seconds;
  - the middleware no longer builds the Supabase client for guests (SC-3, first step).
  Checked on a real OpenNext build under `wrangler dev`: probe → 404, second guest load → `x-edge-cache: HIT`, signed-in / `/en` / RSC requests never cached.
  Optional: OT-20, a free WAF rule that stops the probes before the Worker runs at all.

  **Lesson.** On Workers Free, the CPU limit is the first limit you hit, not the request count. Answer what you can before Next.js starts, and cache what is the same for everyone. If misses still fail, the next steps are SC-2 in full (OpenNext's incremental cache) or the paid Workers plan; the operator's rule is to stay free while possible.

## §0.11.125-A — The "?" dialog for contract types opened inside its card, not over the page.

  Found in the browser check of v0.11.125, before release; not reported.

  **Cause.** The dialog was a `position: fixed; inset: 0` overlay rendered where its "?" button sits — inside the upload / edit / profile forms, which are `.glass` cards. Since §0.11.122-A fixed `.glass`, those cards really do have a `backdrop-filter`. Any element with a `backdrop-filter` (like `transform` or `filter`) becomes the containing block for `fixed` descendants. So the overlay was sized and centred on the card: on a phone it sat at the card's bottom edge, on a computer it ran off the bottom of the card. The jsdom tests can't see this, because they don't do layout.

  **Fix (v0.11.125).** `ContractTypesHelp` renders the overlay with `createPortal(…, document.body)`, as the map's phone filter sheet already did (§0.11.122-B). Checked in Chromium at 390 px: the dialog's parent is `<body>` and it covers the viewport.

  **Lesson.** Any `fixed` overlay that can render inside a card must be a portal to `<body>`. With real glass back on the site, "fixed" inside a `.glass` card means "fixed to the card".

## §0.11.122-B — The map's filter panel was covered by the map's other overlays (again and again).

  Reported by the operator on 2026-10-21 ("כל מה שקשור למפה בעת סינון תמיד היה בעיה"). It had been patched before: its position in v0.11.40, its z-index in v0.11.90.

  **Cause.** Five things float over the map in the same few hundred pixels: the filter button and panel, the search box, the legend, the "my location" buttons and the hints. Each fix moved one of them or raised a z-index. The panel's height was 70% of the window, not the map's, so it hung below the map. Nothing decided who owns the space while you filter. On a phone the panel is almost as wide as the map, so it always collided with something. And once the glass went see-through (§0.11.122-A) every collision showed.

  **Fix (v0.11.122).** A rule instead of positions. While the filters are open, the map shows no other overlay. On phones the filters open as a bottom sheet outside the map (a portal to `<body>`). On computers the panel lives inside the map and scrolls within its height. Picking a point closes the filters and the pick reopens them. Everything over the map uses the near-opaque `.map-overlay`. Tests: `map-filters.render.test.tsx`, `creator-map.render.test.tsx`.

  **Lesson.** When several overlays share a small surface, give one of them ownership of the surface while it's open, and stop tuning z-indexes and corners.

## §0.11.122-A — Every "glass" surface turned see-through: the CSS pipeline dropped the unprefixed `backdrop-filter`.

  Reported through its most visible symptom: the map's filter panel "became transparent in the recent versions".

  **Cause.** `.glass` and `.glass-lg` in `globals.css` wrote `backdrop-filter: blur(…)` and then `-webkit-backdrop-filter: blur(…)`. Since Next.js 16 (v0.11.112) the CSS pipeline is Lightning CSS. It treats the two as one property and keeps only the last, so the built CSS had only `-webkit-backdrop-filter`, which Chrome ignores. Reproduced with the bundled `lightningcss`: the old order keeps only the prefixed line, the new order keeps the unprefixed one. Every glass surface became 4% white with no blur. Most pages sit on a dark background, so it went unnoticed; over the map's tiles and markers it was obvious. Tailwind's own `backdrop-blur-*` utilities were fine, because Tailwind writes the prefixed line first.

  **Fix (v0.11.122).** The prefixed line comes first in both rules (checked in the production build's CSS). `css-backdrop-order.test.ts` scans every stylesheet under `src/` and fails on the reversed order; it fails on the old file.

  **Lesson.** A framework upgrade can change the CSS pipeline, and with it the meaning of "duplicate" declarations. After a major upgrade, compare the computed styles of a few key surfaces, not only the layout.

## §0.11.119-A — Role names stayed in Hebrew on English pages (map and partner search).

  Found while adding the open call to the map's popup, not reported.

  **Cause.** Role tags are stored in Hebrew (the canonical value), and `localizeRole()` turns them into English for display. The profile page and the map's filter panel called it. The map's creator list, the map popup (an HTML string built outside React), the partner-search cards and the partner-search filter chips printed the stored value as is. The English sweeps of `/map` and `/net` ran against an empty local database, so no creator, and no tag, ever rendered there.

  **Fix (v0.11.119).** Those four places go through `localizeRole(tag, locale)`. The URL and the filter still carry the Hebrew value. `map-open-call.test.tsx` checks the popup and the partner-search chips in English; both fail on the old code.

  **Lesson.** Display a stored canonical value through its `localize*` helper everywhere, not only where it was first noticed. English sweeps need sample data, or tag-rendering paths never run.


## §0.11.117-A — Partner search could not be filtered on a phone.

  Found while building v0.11.116 (adding the "open to collaborate" filter), not reported.

  **Cause.** `/net` put its filters only in a sidebar marked `hidden lg:block`, so below 1024px they were not rendered visibly at all, and nothing else offered them. `/songs` had a mobile sheet from the start, but `/net` was built from the desktop layout only. The 13-page phone sweep (v0.11.91) checked layout and overflow, not whether every control on the desktop page also exists on the phone, so it passed.

  **Fix (v0.11.117).** A "סינון" button below `lg` opens the same `PartnerFilters` in a bottom sheet: `src/c/ui/MobileFiltersDrawer.tsx`, a real dialog (focus trap, Escape, focus back to the button, page scroll locked). `mobile-filters-drawer.render.test.tsx` covers it.

  **Lesson.** A `hidden <breakpoint>:block` block needs a twin for the other widths, or a note on why not. In phone sweeps, also check that each control on the desktop page can be reached on the phone.


## §0.11.112-B — The Cloudflare build stopped: Next.js 15 reached its end of support.

  Found when PR #29's Cloudflare build failed after 40 seconds on 2026-10-21.

  **Cause.** OpenNext (the Cloudflare build tool) refuses a Next.js major version more than two years after its release (`checkNextVersionSupport` in `@opennextjs/aws`). Next.js 15 was released on 2024-10-21, so every build from 2026-10-21 on fails with "Next.js version 15.5.18 is not supported", including `main`. Nothing in the repo changed; the calendar did.

  **Fix (v0.11.112).** Next.js 16.4.2 (supported to 2027-10), `@opennextjs/cloudflare` 1.20.12, `wrangler` 4.151.3, `@sentry/nextjs` 11 (Sentry 9 doesn't allow Next.js 16; its new `dataCollection` is switched fully off to keep the old `sendDefaultPii: false` privacy). Checked with the real OpenNext build + wrangler locally.

  **Lesson.** Framework majors have an end date that breaks the build by itself. Upgrade a major before it turns two; the next one is Next.js 16 on 2027-10-21.


## §0.11.112-A — English pages (`/en/...`) rendered in Hebrew on Cloudflare.

  Found while checking §0.11.112-B on a real local Cloudflare build (OpenNext + wrangler), not reported. It affected the live site.

  **Cause.** The middleware rewrites `/en/about` to `/about` and puts the locale on the *response* (cookie + headers). On Cloudflare, OpenNext runs the middleware a second time on the rewritten `/about`. That run saw an un-prefixed path, set the locale to Hebrew and overwrote the first run's headers. `next dev` runs it once, so every sweep (which used `next dev`) saw English.

  **Fix (v0.11.112).** The first run also puts the locale and the visible path on the forwarded *request*, plus a marker (`x-gather-rewritten-from: /en/about`). The second run keeps English when the marker is an English path that rewrites to exactly the path being served (`src/lib/localeRewrite.ts`). `locale-rewrite.test.ts` runs the real middleware twice; the "stays English" test fails on the old code.

  **Lesson.** Check routing on the real deploy target's build (OpenNext + wrangler locally), not only `next dev`. Middleware may run more than once per request there.


## §0.11.110-A — The same contract letter meant two different things.

  Known since v0.11.88 (written up in `docs/design/contract-builder.md` §1); fixed as K-0 when the operator chose it.

  **Cause.** The contract types were letters A–E with their names written twice: once in `src/lib/constants.ts` (song cards, filters, upload / edit forms: A = "lead creator", B = "equal split", C = "producer-led", D = "open collaboration", E = "performance only") and once in the `/deals` guide's translations (A = "credit sharing", B = "arrangement & sharing", C = "licensing", D = "full rights transfer", E = "free co-writing"). The two lists drifted apart, so a song's card and the guide described different agreements.

  **Fix (v0.11.110).** One list of names (and one-sentence meanings) in `src/lib/constants.ts`, following the guide's meanings: שותפות שווה / שותפות לפי אחוזים / רישיון שימוש / העברת זכויות / יצירה חופשית. `/deals` reads them from there (its own `deals.*_label` keys and the letter badge are gone). Letters stay only in the database. Song owners get a one-time dashboard note to check their songs' types. `contract-names.render.test.tsx` checks the names and that `/deals` shows exactly the card names.

  **Lesson.** A label shown in two places must come from one source. If a guide explains a value, it should read the same map the form uses.


## §0.11.109-A — When no song could play, the player skipped round the queue forever.

  Found while checking §0.11.108-B in a browser without internet (the console filled with "Maximum update depth exceeded"), not reported.

  **Cause.** A failed track (`useMediaController`: YouTube / Spotify SDK didn't load, the audio file failed; `useResolvedSource`: signing failed) reports the error and then calls the same "ended" handler as a song that finished, so `ListeningMode` moves to the next one. Nothing remembered that the previous songs had failed too. With every song failing at once (YouTube blocked or offline), the moves never stopped.

  **Fix (v0.11.109).** `ListeningMode` wraps those automatic moves (`autoAdvance`): a move past a song that never played is counted, and when the count reaches the queue length it stops and shows a lasting message (`listening.all_failed`). A song that plays, play / next / previous, or a new queue resets it; a song that ended after playing never counts. +4 tests in `listening-mode.render.test.tsx`; checked in Chromium offline (stops at 3/3, no update-depth error).

  **Lesson.** Every "on error, try the next one" needs a limit. One lap of the list is a natural one.


## §0.11.108-B — Listening mode from a creator's profile played everyone's songs.

  Reported by the operator: _"כשנכנסים למצב האזנה מעמוד הפרופיל של משתמש הוא לא מסונן לשירים של אותו יוצר בלבד. זה מוביל לעמוד האזנה גנרי עם כל השירים."_

  **Cause.** Listening mode lived only on `/songs` (`SongsPageClient`), fed by that page's list. The profile had no listening mode of its own. The only link near a creator — "מצב האזנה" beside "more by <name>" on the song page (`KeepListening`) — pointed at plain `/songs`, which didn't even open the player; there, every public song played. Nothing carried "this creator" across.

  **Fix (v0.11.108).** `ListeningMode` takes an optional `creatorName`: the queue is the songs it's given, the panel shows one fixed source "השירים של <name>" instead of the four chips, and the empty message talks about the creator. The profile gets a "האזנה לשירים" button beside the songs heading (`ProfileListening`) that opens it with that profile's public songs; `/pro/<username>?listen=1` opens it straight away. On the song page, "more by" now links to `/pro/<username>?listen=1` ("האזנה לשירים של <name>") and "similar" to `/songs?listen=1`, which now opens the player. Tests: `creator-listening.render.test.tsx` (+7), +2 in `listening-mode.render.test.tsx`, +1 in `profile-page.render.test.tsx`. Checked in Chromium at 390px.

  **Lesson.** When a link means "this creator" / "this filter", the context has to travel in the URL and the target has to read it. A link to a generic page is not a filtered view.


## §0.11.108-A — "@username" showed as "username@" on Hebrew pages.

  Found in the v0.11.108 U-5 sweep of data pages (sample data, 390px screenshots), not reported.

  **Cause.** A Latin `@handle` inside an RTL line is reordered by the Unicode bidi algorithm: the leading "@" is a neutral character, so it moves to the visual end. The profile hero, song side panel and search results already wrapped it in `dir="ltr"`, but the inbox conversation header and the partner-search cards (`/net`) didn't. The profile hero's wrapper also forced the handle to the far side from the name.

  **Fix (v0.11.108).** `<span dir="ltr">@{username}</span>` in the inbox header and the `/net` cards; on the profile hero the span sits inside the line, so the handle lines up under the name. `src/test/username-direction.test.ts` scans every `.tsx` in `src/`: any `@{…username}` must have `dir="ltr"` on its line. It found exactly these two before the fix.

  **Lesson.** Mixed-direction text needs an isolating element (`dir="ltr"` / `<bdi>`). Put it on an inline span, not the block, so alignment follows the page.


## §0.11.107-B — On phones the songwriting editor was ~100px wide.

  Found in the v0.11.107 U-5 sweep (390px screenshots), not reported.

  **Cause.** `/write` laid the drafts sidebar (fixed `w-60`, 240px) and the editor side by side at every width. At 390px the editor kept about 100px, and song lines broke word by word.

  **Fix (v0.11.107).** Below `md` the page stacks: drafts on top (full width, up to 30vh, scrolls), the editor below at full width (342px at 390px). From `md` up it's unchanged. Checked with screenshots at 390 and 1280.

  **Lesson.** A fixed-width sidebar needs a phone layout. Screenshot every page at 390px with real content, not only the empty state.


## §0.11.107-A — Songwriting drafts: a button inside a button, and list roles that hid the buttons.

  Found in the v0.11.107 U-5 sweep (axe-core: `aria-required-children`; the dev overlay showed "2 Issues"), not reported.

  **Cause.** Each draft in `/write` was a `<button role="listitem">` with the delete `<button>` inside it. A nested button is invalid HTML: browsers and screen readers handle it unpredictably, and React warns. The `listitem` role also replaced the button role, so screen readers didn't announce drafts as buttons. With no drafts, the empty message sat inside an empty `role="list"`.

  **Fix (v0.11.107).** `<ul>` → one `<li>` per draft with two sibling buttons (open / delete). The list renders only when there are drafts. The new `songwriting.render.test.tsx` pins the behaviour (load, new, autosave, switch-saves, delete-asks) and the markup. axe is clean with and without drafts.

  **Lesson.** Never put an interactive element inside another. Use a row with siblings. Don't put ARIA list roles on buttons.


## §0.11.106-A — Four more internal links ignored the language.

  Found while splitting `MessagesClient.tsx` (C-14), not reported.

  **Cause.** These are the same class as §0.11.104-A. The grep in v0.11.104 only matched `href="/…"` string literals, and these were template literals or sat in other files:
  - the inbox's "@username" profile link (`` href={`/pro/${…}`} `` on a raw `<a>`);
  - the map's guest "join" button (`/?auth=register&reason=map`);
  - the guest "+ team" link in the creator list (`/?auth=login&reason=team`);
  - the attachment sign-in prompt in song suggestions (`/?auth=login&reason=attachment&returnTo=…`).

  English visitors landed on Hebrew pages or a Hebrew sign-in dialog.

  **Fix (v0.11.106).** All four go through `localePath(…, locale)` (it keeps the query: `/en?auth=…`). `src/test/locale-links.render.test.tsx` fails without the fix. Every remaining `` href={`/…`} `` in `src/` was checked: the rest use `LLink`, which localizes itself.

  **Lesson.** Grep for both `href="/` and `` href={`/ ``. A raw `<a>` is the risk; `LLink` is safe.


## §0.11.104-A — The sign-up "terms of use" link always opened the Hebrew page.

  Found while splitting `AuthModal.tsx` (C-12), not reported.

  **Cause.** The terms line under the sign-up form used a plain `<a href="/tos">`. Hebrew lives at un-prefixed paths and English at `/en/…` (Convention #20), so English visitors got the Hebrew terms. The Footer already used `localePath`. It also opened a new tab without `rel="noopener noreferrer"`.

  **Fix (v0.11.104).** `href={localePath('/tos', locale)}` plus `rel="noopener noreferrer"`. A test checks `/tos` for Hebrew and `/en/tos` for English; it fails without the fix. A grep found no other unlocalized internal `href`.

  **Lesson.** Every internal link goes through `localePath` / `LLink`, including a raw `<a>` that opens a new tab.


## §0.11.103-A — A stray "$" before the manual-entry help in "set my location".

  Found while splitting `SetLocationModal.tsx` (C-11), not reported.

  **Cause.** The help line under the "manual" tab was written as `${t('setloc.manual_help')…}` inside JSX text. That's template-literal syntax, so the `$` rendered literally: the line read "$הזנת קואורדינטות…".

  **Fix (v0.11.103).** `{t('setloc.manual_help')…}` in `src/c/map/LocationMethods.tsx`. A test asserts the help text has no leading "$" (it fails without the fix). A grep found no other `${…}` text nodes in `src/`.

  **Lesson.** In JSX, `{…}` interpolates and `${…}` doesn't. It only works inside a template string.


## §0.11.98-B — Map results "vanished" after filtering.

  Operator: _"לאחר סינון במפה הישויות נעלמות מהמפה"_.

  **Cause.** By design since 0.11.42, filter changes never move the map (re-framing on every radius-slider step caused a pan / zoom / tile-refetch storm and a half-black map). So when the user was zoomed into one area and the filter's matches were elsewhere, the map showed nothing while the list showed the matches.

  **Fix (v0.11.98).** `shouldFitToResults` (src/c/map/filterCreators.ts): re-frame on the first fit, on a requested re-fit, and when no filtered result is inside the visible map; otherwise keep the view. Used by `useCreatorMarkers.ts`; unit-tested; checked in the browser.

  **Lesson.** "Don't move the map" needs an exception for "nothing to see": a fix for one symptom (the tile storm) shouldn't leave the user with an empty view and no hint why.


## §0.11.98-A — The base map vanished when filtering by location (pick a point).

  Operator: _"המפה לא עובדת טוב, כשמסננים לפי מיקום מפת הבסיס נעלמת"_.

  **Cause.** In `CreatorMap.tsx` the Leaflet container `<div ref={mapRef}>` had a React-controlled `className` that changed with `isPickingDistanceCenter || canPlace` (the crosshair cursor). For a visitor who isn't signed in, entering pick mode changed it; React rewrote the node's whole `className`, removing the classes Leaflet (`leaflet-container`, `leaflet-touch`, …) and the basemap code (`basemap-invert`, v0.11.89) add imperatively — the tile layer stopped rendering. Present since the cursor class was added (0.11.40), made visible by the v0.11.89 basemap classes; not caused by the C-8 split (reproduced on the pre-split code).

  **Fix (v0.11.98).** The changing class moved to a wrapper `<div>`; the Leaflet container's `className` is constant. Test in `creator-map.render.test.tsx`.

  **Lesson.** Never let React own a changing `className` (or `style`) on a node a third-party library also mutates — put React's part on a wrapper.


## §0.11.95-C — Songs saved with links that never play (YouTube Shorts / blocked embeds, Spotify short or /intl-he/ links, Suno share links).

  Operator: _"אם מעלים שיר מיוטיוב כסרטון או שיר מ־suno בצורות מסויימות הם לא יתנגנו"_.

  **Cause.** The forms accepted any text (versions: any https URL), and the player parsers only knew a few shapes: YouTube `watch?v=` with `v` first / youtu.be / embed (not Shorts, live, `?feature=share&v=`); Spotify without the `/intl-he/` segment Israeli users get; Suno song ids taken from the path, so title slugs and `suno.com/s/…` share links gave no id. A YouTube video whose owner disabled embedding shows "Video unavailable" whatever the URL.

  **Fix (v0.11.95).** `src/lib/mediaLinks.ts` decides "will it play" for every link field (upload, edit, versions), stores the canonical link, and names the problem with a what-to-do message; `/api/media-check` asks YouTube oEmbed about embedding (fails open). The parsers in `src/lib/utils.ts` accept the same shapes, so stored links play too.

  **Lesson.** Validate media input against what the player can actually play, not just "is it a URL", and keep one definition of a playable link shared by the forms and the player.


## §0.11.95-B — Song page player: duration stuck at "--:--" and times like "0:2.200753".

  Found while building the S-5 mini player (390 px preview).

  **Cause.** (1) `<SongPlayer>` renders `<audio preload="metadata">` in the server HTML. The browser can load the metadata before hydration, so the `loadedmetadata` listener attached in `useEffect` never fires and `duration` stays 0 ("--:--"). (2) `formatDuration()` did `seconds % 60` without rounding; ListeningMode floored before calling it, the song page didn't.

  **Fix (v0.11.95).** The effect reads `el.duration` when `readyState >= 1` and also listens to `durationchange`; `formatDuration()` floors and returns "--:--" for Infinity / NaN. Tests in `mini-player-dock.render.test.tsx`.

  **Lesson.** Media elements in server-rendered HTML start loading before React hydrates — read their current state on mount, don't rely only on events. Formatting helpers should round themselves instead of trusting every caller to.


## §0.11.95-A — Upload form: silent partial saves and an orphaned cover (U-5b).

  Pinned by the C-6 behaviour lock in v0.11.94, fixed in v0.11.95.

  **Cause.** `submit()` treated audio upload, the `song_files` row and `song_tags` as "non-fatal" by ignoring their errors and redirecting anyway — so a song could be saved without its audio and nobody (user or monitoring) knew. The cover was uploaded before the song insert, and a failed insert left it in `song-covers` with nothing pointing to it. Smaller issues: a valid cover didn't clear a stale cover error, step 3 showed the raw Hebrew genre on `/en`, title / YouTube / Spotify weren't trimmed, the preview object URL leaked, file inputs weren't reset, the step dots had no names.

  **Fix (v0.11.95).** After the song exists, each failure is reported (`captureMonitoredError`, route `upload-song`) and listed on step 3 with a link to the song — no redirect, no second submit. A failed insert removes the just-uploaded cover. Plus the six small fixes (changelog v0.11.95).

  **Lesson.** "Non-fatal" must still be visible: report it and tell the user what didn't make it. Anything uploaded before the row that owns it needs a cleanup path when the row isn't created.


## §0.11.94-A — Non-words and machine-translated phrasing in the Hebrew UI ("מגיבורים", "ערכאי/ת", "לדקור").

  Operator report: _"מצאתי בעיות ניסוח ומלל בעברית בכמה מקומות וגם מילים לא אמיתיות כמו מגיבורים"_. A full review (all 1,440 translation rows + the Hebrew in `src/lib/constants.ts`) found 63 broken strings, 28 malformed slash-imperatives ("לחצ/י", "כתב/י") and six role names that aren't Hebrew ("ערכאי/ת" for arranger, "תופף/ת" for drummer, "בוקר/ת הופעות" for booking agent, …).

  **Cause.** Copy was written in English first and translated literally ("drop a pin" → "לדקור", "made with love" → "נוצר עם אהבה", "muted" → "מוחלש"), sometimes inventing words; slash-forms were built by appending "/י" to a past-tense stem. Nothing checked the Hebrew itself — tests only check that each key exists in both languages.

  **Fix (v0.11.94).** All strings corrected. The role names are also stored data, so `LEGACY_TAG_ALIASES` + `canonicalTag()` / `tagVariants()` (src/lib/constants.ts) map the old spellings wherever tags are read or filtered; optional m022 (OT-9) rewrites the stored rows. `src/test/hebrew-copy.test.ts` fails if any of the known bad forms returns, and keeps m022 equal to the alias list.

  **Lesson.** Write Hebrew copy natively, not from the English. Slash-imperatives are the masculine imperative + "/י" (לחץ/י, כתוב/י, סמן/י). When a string doubles as stored data (tags, roles, enums shown to users), renaming it needs an alias + a data migration, never a plain find-and-replace.


## §0.11.93-A — (design note) Version files reuse `song_files`, so no storage policy changes.

  Not a bug — recorded because it's the non-obvious decision in m021. A version's uploaded audio is stored the same way as a song's main file: an object under `song-files/{owner}/{song}/…` plus a `song_files` row (`is_primary = false`), and `song_versions.file_id` points at that row. The existing storage SELECT policy (`song_files_select_public_or_owner`, m002) already lets anyone read a file whose `song_files` row belongs to a public song, so listeners can play version files with no new storage policy. RLS on `song_versions` only allows a `file_id` of the same song.

  **Lesson.** Before adding a storage path, check which table the bucket's read policy joins through; reusing that table can make a new feature need zero storage changes.


## §0.11.92-A — A song with both an uploaded file and a YouTube link never offered the uploaded file.

  Found while building the song page redesign (S-1): `SongPlayer` rendered every source it was given, stacked, but its native audio player was gated `showNativePlayer = !!effectiveAudioUrl && !youtubeEmbed`. A creator who uploaded a recording AND pasted a YouTube link got only the video; the recording — the one the site counts plays for and lets registered users download — had no player.

  **Fix (v0.11.92).** The page now lists every source in a "ways to listen" column (`songSources()` in `src/lib/songPage.ts`) and passes the player only the chosen one (`?v=` → `pickSource()` → `playerPropsFor()`), uploaded file first by default. The gate in `SongPlayer` stays (it still guards callers that pass several sources) but the song page no longer hits it. Pinned by `song-page.test.ts`.

  **Lesson.** When a component silently picks one input over another, the page above it should make the choice visible — a hidden precedence rule is a feature nobody can find.


## §0.11.91-A — Song play counter never moved: `songs.play_count` had no writer, and listeners can't UPDATE other users' songs.

  Found in the U-5 UI pass (listed in the v0.11.88 UI plan): every song's `play_count` is 0. The schema comment said "auto-updated by triggers", but no trigger, function or client code ever wrote the column — and the page never showed it, so nobody noticed.

  **Cause.** Two gaps. (1) Nothing counted plays. (2) Even if the client had tried, `songs_update_own` lets only the owner UPDATE a song, so a listener's write would be filtered silently (the same RLS shape as §0.11.89-A).

  **Fix (v0.11.91).** `db/m020_song_play_count.sql` adds `record_song_play(p_song_id)` — SECURITY DEFINER, pinned search_path (Convention #25), public songs only, never the owner's own plays, +1 only. A transaction-local flag lets that one write through two guards: `lock_song_immutable_fields()` now also restores `play_count` on any other UPDATE, and the new `touch_song_updated_at()` skips the `updated_at` bump for a play. Client: `src/lib/playCount.ts` (once per song per browser session, never throws) wired into `SongPlayer`'s native `<audio>` and Listening Mode's `isPlaying`. The song page shows "N plays on the site" when > 0. Inert until the operator runs m020 (OT-7). Pinned by `play-count.test.tsx`.

  **Lesson.** A stats column needs a named writer. When adding one, ask "who is allowed to UPDATE this row?" — if it isn't the person whose action moves the number, the write must go through a SECURITY DEFINER function.


## §0.11.90-B — Creator reviews looked broken: the reviews list ignored fresh server data after publishing and stayed at "(0)".

  Operator report (phone screenshot, after v0.11.89): "בפרופיל של יוצרים ביקורות יוצרים לא עובד" — the reviews card read "ביקורות יוצרים (0) — עוד אין ביקורות" after publishing.

  **Cause.** `CreatorReviewsList` is a client component hydrated from the server (`initialReviews`). It stored the prop with `useState(initialReviews)` and never looked at it again. Publishing calls `router.refresh()`, which re-renders the server page and passes a NEW `initialReviews` containing the review — and the list ignored it. Only a realtime INSERT (when Supabase Realtime delivers for that table) or a full reload made it appear.

  **Fix.** `useEffect(() => setReviews(initialReviews), [initialReviews])` (Convention #3: prop → state sync goes through an effect). Pinned by `operator-fixes-0-11-90.render.test.tsx`, which fails with the effect removed. The average / count next to the name still depend on m019 (§0.11.89-A, OT-6).

  **Lesson.** `useState(prop)` is a snapshot. Any server-hydrated client list that the page refreshes with `router.refresh()` must resync from props — grep for `useState(initial` in client components when a "saved but not shown" report comes in.


## §0.11.90-C — Map filter panel covered by the legend and "my location" buttons on phones.

  Operator screenshot (390 px phone, after v0.11.89): with the filter panel open, the category legend and the self-location buttons float on top of the panel's controls.

  **Cause.** `MapFilters` (top-left) and the bottom-right overlay stack in `CreatorMap` were both `z-[1000]`; with equal z-index, DOM order decides, and the stack comes later. On wide screens they rarely meet; on a phone the open panel spans the map and runs into the stack.

  **Fix.** The filter wrapper uses `z-[1020]` while open (closed: unchanged `z-[1000]`). Verified with a headless 390 px screenshot and a render test.

  **Lesson.** Overlays that can grow (panels, menus) need a z-index above their siblings *while open*; "same layer, DOM order wins" holds only until the layout gets narrow.


## §0.11.90-A — The GitHub Actions deploy failed on every push since at least v0.11.77; the site kept updating only through Cloudflare Workers Builds.

  Found while confirming the v0.11.89 deploy (the operator asked to merge "so I can see the updated version on the site"). The `Deploy to Cloudflare Workers` workflow run for each merge (PR #2–#5) ended in **failure**, and so did every run back to at least v0.11.77 (June 2026).

  **Cause.** The job builds fine, then `cloudflare/wrangler-action@v3` installs its default wrangler **3.90.0** and runs `wrangler deploy`, which stops with `Missing entry-point … or the 'main' config field`. The project's config is `wrangler.jsonc`; JSON/JSONC config support arrived in wrangler 3.91, so 3.90 never saw it. The repo's own devDependency is `wrangler ^4`, but the action doesn't use it unless `wranglerVersion` is set.

  **Why nobody noticed.** Cloudflare **Workers Builds** (the dashboard Git integration, configured in v0.11.34) builds and deploys every push independently — its check ("Workers Builds: gather-songs") was green on every PR. The site updated; the red Action looked like noise.

  **Fix (v0.11.90).** The workflow is now `workflow_dispatch`-only, with `wranglerVersion: '4'` so a manual run can work. It is deliberately NOT restored to `push`: two deploy paths would race, and the Action's build carries only the two Supabase variables (no Sentry, no map-tile env), so if it finished last it would overwrite production with an under-configured build. Convention #11 updated.

  **Lesson.** A deploy pipeline that is always red stops being read. If two paths exist, keep exactly one automatic; and when a release "works" while CI says otherwise, find out which path actually shipped it.


## §0.11.89-A — Ratings never updated averages or counts (creators AND songs): cross-user stats triggers ran without SECURITY DEFINER and owner-only RLS filtered their UPDATE silently.

  Operator report (v0.11.88): "ניסיתי לדרג יוצר ולא הצלחתי. בדוק את כל סוגי הדירוגים." — rating a creator appeared to do nothing.

  **Investigation.**

  1. **Client code** — `CreatorReviewControl` upserts into `creator_reviews` on `(reviewee_id, reviewer_id)`; `SongRatingControl` upserts into `song_ratings` on `(song_id, rater_id)`. Both correct; the INSERT / UPDATE RLS policies on those tables allow the rater's own row.
  2. **The aggregates** — `songs.average_rating / rating_count` and `profiles.average_review / review_count` are maintained by AFTER triggers: `update_song_rating_stats()` (schema.sql) and `update_creator_review_stats()` (m013). Neither was `SECURITY DEFINER`, so each ran as the **rater** and issued `UPDATE songs|profiles … WHERE id = <someone else's row>`.
  3. **Why no error** — `songs_update_own` / `profiles_update_own` are `USING (auth.uid() = id/owner_id)`. RLS on UPDATE does not raise for rows outside the policy; it filters them. The statement succeeds with 0 rows affected, the trigger returns, the rating row commits. Every rating ever given was stored but never counted.
  4. **Why it slipped** — every other cross-user trigger (m007 / m011 / m012 notifications, m013's notification trigger, `handle_new_user`) *is* SECURITY DEFINER; these two predate the pattern (schema.sql) or copied the old one (m013's header even says "same pattern as update_song_rating_stats"). The save path also showed only "saving failed, try again" on any error, so even a hard failure would have been opaque.

  **Fix.**
  - `db/m019_fix_rating_stats_and_profile_cover.sql` — recreates both functions `SECURITY DEFINER SET search_path = public, pg_temp`, and recomputes all stored aggregates (only rows that differ). Run once by the operator (OT-6).
  - `src/test/trigger-security-definer.test.ts` — static guard: every `RETURNS TRIGGER` function that runs INSERT / UPDATE / DELETE must, in its latest definition across schema.sql + m001…mNNN, be SECURITY DEFINER with a pinned search_path. Verified: removing m019 makes exactly the two functions fail. Convention #25.
  - `src/lib/saveError.ts` — rating / review / profile saves now show the PostgREST error code in the message and report details to Sentry.

  **Lesson.** RLS on UPDATE/DELETE fails *closed and silent*. Any trigger that writes another user's row must be SECURITY DEFINER (with a pinned search_path — see §m003). "The write succeeded" from the client says nothing about what a trigger did downstream; test aggregates, not just the insert.


## §0.11.89-B — Creator map showed "API KEY REQUIRED" tiles: CARTO's keyless basemap CDN now serves a placeholder image.

  Operator screenshot (v0.11.88, phone): the map area shows a repeated "API KEY REQUIRED — carto.com/basemaps/apikey" pattern; markers and controls still work.

  **Cause.** `useLeafletMap.ts` loaded `https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png` without a key. CARTO now answers keyless requests with a normal 200 PNG that *reads* "API KEY REQUIRED" — so Leaflet's `tileerror` never fires and the 0.11.42 retry logic had nothing to react to.

  **Fix (v0.11.89).** `src/c/map/basemaps.ts`: an ordered provider list — keyless OpenStreetMap first, OSM France HOT as fallback, and an optional keyed provider from `NEXT_PUBLIC_MAP_TILE_*` env vars ahead of both (OT-5). Light tiles are inverted into the dark palette by the `basemap-invert` class (globals.css). Failover to the next provider when it delivers no tile at all (6 errors, 0 loads). Unit-tested in `src/test/basemaps.test.ts`.

  **Lesson.** A third-party "free" endpoint can degrade into a *successful* response with useless content; error handlers don't catch that. Keep providers swappable (one list, one env override) and prefer services whose free terms are documented (OSM's tile usage policy) — with a documented upgrade path (OT-5) for when traffic grows.


## §0.11.85-A — Email verification appeared broken because no external SMTP was configured; Supabase's built-in dev SMTP is 4/hour and lands in spam.

  Operator report: new users complete the signup form, see a success screen ("we sent you an email — click the link"), and then never receive the email. Effect: no user can complete registration beyond the operator themself; the "check your email" screen is a dead end.

  **Investigation.**

  1. **Code review of the signup path** — `src/c/auth/AuthModal.tsx` calls `supabase.auth.signUp({ email, password, options: { emailRedirectTo: '.../auth/callback' } })`. When `data.session` is null (Supabase's "email confirmation required" state), the code sets `success(t('auth.success_email_confirm'))` and hides the submit button. Correct behaviour for the confirmed-email flow. No OTP UI exists — the operator's phrasing "asked to enter a verification code" was a misinterpretation of "check your email and click the link".

  2. **Code review of the callback route** — `src/app/auth/callback/route.ts` calls `supabase.auth.exchangeCodeForSession(code)` on the incoming `?code=...` from the link, sets session cookies via `createServerClient`, and redirects to `next` (default `/dash`). Also correct — errors are surfaced back through `/?auth=login&error=exchange&reason=...` rather than swallowed. No bug.

  3. **Where the flow actually breaks** — the email itself was never delivered. Supabase's default SMTP is an internal service explicitly labelled dev-only in their docs: rate limit 4 emails/hour, poor sender reputation, most consumer providers (Gmail, Outlook, Yahoo) either bounce or route to spam. The success screen tells the truth about what the SDK did; the delivery layer just silently failed downstream.

  **Fix — operational, not code.** External SMTP wired via Resend. Full walkthrough in `INSTALL_GUIDE_v0.11.85.md`:

  - Resend account + verified `gather-songs.com` domain (SPF TXT + DKIM CNAMEs + DMARC TXT, all set to `DNS only` in Cloudflare to bypass proxy).
  - Resend API key → **Supabase Dashboard → Authentication → Emails → SMTP Settings**: `smtp.resend.com` / port `465` (SSL) or `587` (STARTTLS), user `resend`, password = the API key, sender `no-reply@gather-songs.com`.
  - Custom Hebrew HTML templates for **Confirm Signup** and **Reset Password** replacing Supabase's English defaults.

  **Small code addition — recovery UI.** Even with SMTP working, users lose emails to spam or accidental deletion. Added a "resend confirmation email" button + "check spam" hint on the confirmation-pending screen. Uses `supabase.auth.resend({ type: 'signup', email })`; rate-limited server-side by Supabase (1 request per 60s per email). See changelog v0.11.85 §(A) for detail.

  **Lesson — SMTP is silent when broken.** The chain (SDK → Supabase → provider → user inbox) has four places where a delivery can fail without surfacing to the client. Supabase's SDK returns success as soon as the request enters their queue; there is NO callback for "the SMTP handshake failed" or "the recipient's server rejected the message". The `auth.success_email_confirm` message is technically accurate ("we sent" — meaning "we handed off to a provider") but the user's mental model is "did it arrive". Two things help going forward:

  - **Check Resend → Logs after any complaint.** Every email attempt shows up with a delivery status (Delivered / Bounced / Complained). If the log doesn't have a row for a user's email, Supabase never dispatched it (likely `Confirm email` was turned off) — check Supabase settings. If the log has a row with "Bounced", check the address for typos. If it says "Delivered" but the user says no email arrived, it's in spam.
  - **The AuthModal resend button is the user's escape hatch.** Any future "email didn't arrive" report should include "did they try the resend button? did Resend Logs show a delivery?". The button + logs collapse the 4-layer failure into a 1-layer diagnosis.

  **What NOT to do.** Do NOT disable "Confirm email" and hope for the best — accounts without email confirmation can be created with typo'd addresses, then the user can never recover the account. Do NOT try to substitute a magic-link flow for the confirmation-link flow — Supabase's UI already routes both through the same endpoint; switching the SDK call doesn't change what fails. Do NOT increase the "sending rate" from a fresh domain — reputation systems interpret that as spam behaviour; let deliverability warm naturally (see the "sender-domain reputation warming" note in `deferred-work.md`).


## §0.11.78-A — Listening Mode play/pause stuck-spinner bug had two state-leak paths AND a brittle UI that amplified them.

  User report (v0.11.77 in production, on `/songs`): clicking PLAY in Listening Mode turned the button into a spinner instead of becoming Pause; the song kept playing audibly but there was no way to stop it short of closing the entire player. The investigation found three related issues that compounded into the user-visible failure.
  
  **Leak 1 — the resolving flag in `ListeningMode.tsx`'s URL-signing effect.** The effect used the standard `let cancelled = false; ...; return () => { cancelled = true }` shape, with the async signing IIFE checking `if (cancelled) return` after the `createSignedUrl` await. The leak: `setResolving(false)` was ONLY called inside the success/error branches that ran AFTER the cancellation check. Every OTHER exit path left the flag at whatever value it had:
  
  - `if (!currentSong) { setResolvedSource(null); return }` — leak if previous track had set resolving=true.
  - `if (!initial) { setResolvedSource(null); setCurrentIndex(...); return }` — same.
  - `if (initial.driver !== 'native' || initial.directAudioUrl) { setResolvedSource(initial); return }` — same.
  - `if (!initial.audioFilePath) { setResolvedSource(null); setCurrentIndex(...); return }` — same.
  - `if (cancelled) return` inside the IIFE — same.
  
  The reproducer: start on a native track (signing-pending → `resolving=true`), then rapidly advance to a non-native track BEFORE signing completes. Cleanup fires (`cancelled=true`), new effect body takes the non-native branch (`setResolvedSource(initial); return`) which never touches setResolving, old IIFE's signing eventually resolves and hits the `if (cancelled) return` early-exit WITHOUT clearing → `resolving` stuck true forever.
  
  Fix: `setResolving(false)` added to every early-return path (cheap, idempotent) AND to the `cancelled` branch inside the IIFE. Even if the new effect body sets resolving=true again right after, the explicit reset prevents a state where the new branch doesn't touch resolving and inherits the old value.
  
  **Leak 2 — `useMediaController`'s driver-error handlers didn't reset `isLoading`.** The YouTube `onError` handler (codes 2/5/100/101/150 — invalid id, html5 error, video not found, embedding disabled) called `onErrorRef.current(...)` + `onEndedRef.current()` but did NOT call `setIsLoading(false)`. If the YouTube IFrame Player fires `onError` BEFORE `onReady` (which happens when the video is unavailable for embedding, or when the videoId is malformed), `isLoading` was stuck at the `true` set when the source effect kicked off the YT load. Same shape on Spotify's `'error'` event listener.
  
  Fix: both handlers now call `setIsLoading(false)` defensively. The existing `if (epochRef.current !== myEpoch) return` guard is preserved BEFORE the setIsLoading so stale-epoch errors from a previous track don't reset the new track's loading state.
  
  **Brittleness — the play button's display logic.** The pre-fix JSX was:
  
  ```jsx
  disabled={!hasPlayableNow || resolving || isLoading}
  // ...
  {(resolving || isLoading) ? <Loader2 ... /> : isPlaying ? <Pause ... /> : <Play ... />}
  ```
  
  This produces the user-reported lockout from EITHER of the two leaks above: a stuck `resolving=true` OR a stuck `isLoading=true` means the button shows a spinner AND is disabled. The user hears audio but can't stop it.
  
  The robust contract is **isPlaying-first**: if the song is audibly playing, the button ALWAYS shows the Pause icon AND is enabled, regardless of any loading-flag state. The user's mental model is "I hear audio → press button → audio stops"; the button must honour that even if upstream state has a leak we haven't yet found.
  
  Fix: extracted the icon + disabled derivation into a pure helper `src/lib/media/playerButtonState.ts::derivePlayButtonState({isPlaying, resolving, isLoading, hasPlayableNow})`. The helper returns `{icon: 'play'|'pause'|'loader', disabled: boolean}` with `isPlaying` short-circuiting to `{icon: 'pause', disabled: !hasPlayableNow}` before the loading flags are even consulted. Pinned by 10 unit tests in `src/test/player-button-state.test.ts`, four of which are explicit regression cases for the bug (playing-with-resolving-leaked-true, playing-with-isLoading-leaked-true, etc.).
  
  **The signal to look for in future code review**: state flags whose lifecycle is "set true at the start of an async path, cleared in the success/error branch" need a complete enumeration of EVERY exit path from the effect, not just the happy-path branches. The cleanup function's `cancelled = true` is a SIGNAL to the async fn, not a state reset — if the async fn returns early on that signal, it must still reset whatever state it set. Equivalent to a missing `finally`. The defensive pattern is "set the loading state false at the top of every non-loading branch" rather than relying on the IIFE's branches alone to clear it.
  
  **The UI lesson**: when a UI element's behaviour depends on multiple state flags, ask "what's the user's escape hatch if any of these flags get stuck?" If the answer is "close the entire feature and start over", the disabled/icon logic needs an unconditional override for the dominant state (here `isPlaying`). State leaks happen; UI shouldn't trap the user when they do.


## §0.11.77-A — Server Action + `router.push` inside React 19's `startTransition(asyncFn)` is unreliable on Cloudflare Workers via OpenNext for cross-locale navigation.

  v0.11.72 introduced the URL-prefix locale routing (Hebrew un-prefixed, English at `/en/`). The `setLocale` function in `src/i18n/I18nProvider.tsx` was wired to:
  
  ```javascript
  startTransition(async () => {
    await setLocaleAction(next)   // Server Action: cookies().set + revalidatePath
    router.push(url)              // navigate to /en or /
  })
  ```
  
  This pattern is correct on paper for React 19 (async actions are first-class inside `startTransition`). It worked in development against `next start` on a local machine. But a user reported that the EN button on the deployed Cloudflare site "did nothing" — clicking it left the URL untouched, the page in Hebrew, and the button permanently disabled.
  
  The mechanics of the failure: `router.push(url)` doesn't return a promise, but it triggers internal state updates in Next.js's client router. React 19's `startTransition` keeps `isPending` (here `isChangingLocale`) `true` while those updates propagate. If the navigation never actually completes — because the destination's RSC payload fetch hangs, fails silently, or returns content the client router can't apply — the transition stays pending forever. The button is `disabled={isChangingLocale}`, so subsequent clicks are ignored.
  
  Why specifically Cloudflare Workers + OpenNext: the interaction between Next.js 15's middleware-rewrite, the Server Action's `revalidatePath('/', 'layout')`, and the subsequent `router.push` to a DIFFERENT URL has a window where the client router's cache invalidation, the RSC payload fetch, and the URL-bar update can desynchronise. Other environments (Vercel) tolerate the timing race; OpenNext's Workers runtime exposes it. Repro requires the deployed environment — it can't be reliably triggered in `next start` locally.
  
  **The fix** (v0.11.77) — bypass every layer that was implicated:
  
  1. Write the locale cookie via `document.cookie` directly. The cookie is `HttpOnly:false` by design (see `src/i18n/config.ts:LOCALE_COOKIE_NAME` block comment), so client-side writes are supported.
  2. Use `window.location.assign(url)` for the navigation, not `router.push`. Full page reload. The middleware on the next request handles everything correctly — sets the cookie via response header (redundant with step 1 but safe), sets the `x-gather-locale` header, rewrites internally.
  3. Replace `useTransition` with plain `useState` for the loading state. The full reload unmounts the React tree so we never need to set the state back to `false` ourselves.
  
  **Trade-off accepted**: a full page reload (~100-300ms) replaces the RSC swap. For a deliberate, rare action like language switching, this is acceptable in exchange for guaranteed-to-work reliability. The silent-no-op of the previous implementation was a much worse UX.
  
  **The signal to look for**: any time a Server Action is followed by `router.push()` to a DIFFERENT URL inside the same `startTransition`, ask whether a full page navigation would also work. If yes, prefer it — the RSC swap is an optimisation, not a guarantee. Especially relevant for navigation that crosses middleware-rewrite boundaries.
  
  **What this does NOT impair**: in-page interactions that don't cross URLs (form submissions, optimistic updates, etc.) are still fine with the Server Action + transition pattern. The bug surfaces specifically when the transition's net effect is "navigate to a new URL".


## §0.11.74-B — `.rpc()` calls under `supabase-js` typed clients inherit the same TS2345-narrowing issue as `.update/.insert/.upsert`

documented in Convention #18. The signature in `postgrest-js@2.106+` is `rpc<FnName, Args extends Schema['Functions'][FnName]['Args'] = never, ...>`. When the typed Database includes a `Functions` block, the Args type SHOULD be inferred from `Functions[FnName]['Args']` — but in practice the inference doesn't always propagate, and Args defaults to `never`. Passing an object literal then fails with `TS2345: Argument of type '{...}' is not assignable to parameter of type 'undefined'`.
  
  Same family as the `as never` cast required on writes; convention #18 is hereby extended to cover `.rpc()` payloads too. Every `.rpc('functionName', { ... } as never)` carries the cast. Long-term, when `@supabase/supabase-js` resolves the upstream type-inference issue (or we explicitly type via `Database['public']['Functions']['<fn>']['Args']`), we can remove the casts in a coordinated refactor. Don't remove them piecemeal — the build passes without them on some files and fails on others (same trap as Convention #18 spells out).


## §0.11.74-A — RLS `USING (true)` is unsafe on tables with mixed-sensitivity columns.

  The original `profiles_select_public USING (true)` policy was correct for a public-profile table — but `profiles` ALSO carried `phone`, `map_lat`, `map_lng`, `email_public`, `phone_public`, `map_location_label`. RLS in PostgreSQL is ROW-LEVEL, not column-level: a single SELECT policy is binary across the whole row. Any anon caller could `select phone from profiles` and bypass the privacy toggles the user had set.
  
  The application's `/map` page did the right thing functionally (WHERE `show_on_map = true`), but that filter is **applied at the application layer, not the DB**. A direct PostgREST query without the WHERE clause returns the same data. Application-side privacy filters are NOT a substitute for DB-level enforcement.
  
  **The lesson**: never use `USING (true)` SELECT policies on tables that hold any privacy-sensitive column, no matter how innocent the rest of the row looks. Two architectural patterns that solve this:
  
  1. **Split the sensitive columns into their own table** with owner-only RLS (`USING (auth.uid() = id)`) and a 1:1 FK back to the parent. Public reads of the parent stay safe because the parent no longer has sensitive columns. This is what v0.11.74 does — `profile_private` mirrors `profiles.id` and holds the six privacy-sensitive columns. For places where anon needs conditional access to the private data (the public map), expose a SECURITY-DEFINER-equivalent view with a WHERE that enforces the opt-in flag.
  
  2. **Column-level GRANTs** (PostgreSQL feature) — `REVOKE SELECT ON profiles FROM anon;` then `GRANT SELECT (id, username, ...) ON profiles TO anon;`. Less invasive than splitting tables, but requires owner-self reads to use a separate path (RPC or VIEW with SECURITY DEFINER) because column GRANTs are role-based, not row-aware.
  
  v0.11.74 chose pattern (1) — Option A in the analysis — because it also keeps PostgREST FK embeds (`profiles:owner_id (id, username, avatar_url)`) working without refactoring the ~12 call sites that depend on them. Pattern (2) would have required either renaming joins to point at a view (PostgREST doesn't infer FK relationships through views) or a column-level grant scheme that's harder to audit.
  
  **The signal to look for**: in any future code review, a `USING (true)` (or any non-restrictive USING) SELECT policy on a table is a red flag — open `\d+ <table>` and check every column for sensitivity. If even one column should be private, the policy must be restricted OR the column must move OR a column-level GRANT must constrain anon.


## §0.11.73-B — `next/og`'s `FontOptions.data` type is narrowed to

- **§0.11.73-B — `next/og`'s `FontOptions.data` type is narrowed to
  `ArrayBuffer | Buffer`, NOT `Uint8Array`.** At runtime, Satori
  accepts all three; at compile time, only the first two satisfy the
  type. Returning `Uint8Array` from a font-loader helper compiles
  fine in isolation but fails at the call site
  (`fonts: [{ data: getHeeboFontData(400), ... }]`) with TS2322. The
  fix is to convert inside the helper via `new Uint8Array(...).buffer`
  — but ONLY if the underlying buffer has no offset and no other
  views (which it does when freshly allocated). For pooled buffers,
  use `.slice(byteOffset, byteOffset + byteLength)` to return a
  clean copy. `Buffer` is intentionally avoided because it's
  Node-only — `ArrayBuffer` is the runtime-universal choice that
  also satisfies the type.


## §0.11.73-A — Next.js `opengraph-image.tsx` File Convention is

- **§0.11.73-A — Next.js `opengraph-image.tsx` File Convention is
  silently OVERRIDDEN if the route's `generateMetadata` also sets
  `openGraph.images`.** Next.js docs describe both surfaces as if they
  compose, but they don't: `openGraph` is REPLACED across sources (the
  same root-cause as §0.11.69-A documented for layout-vs-page
  composition). When v0.11.69 wired `openGraph.images: [song.cover_url]`
  on `/songs/[id]`, the cover URL became the canonical OG image even
  though we had also dropped an `opengraph-image.tsx` sibling. The
  rendered `<head>` showed the cover URL; the File Convention's
  generated `/songs/[id]/opengraph-image` route was BUILT and reachable
  but never advertised. Same trap for `twitter.images` and
  `twitter-image.tsx`.
  
  **Fix in v0.11.73**: new `useFileConventionImage?: boolean` flag on
  `buildPageMetadata`. When set, the helper does NOT emit
  `openGraph.images` or `twitter.images` — leaving the metadata
  silent on the image surface so Next.js's File Convention layer
  injects the auto-resolved `/route/opengraph-image` URL at render
  time. Implementation uses conditional spread:
  `...(useFileConventionImage ? {} : { images: [resolvedImageUrl] })`
  rather than setting `images: undefined`, because some Next.js
  metadata-renderer versions treat `undefined` differently from "key
  absent" (the former replaces; the latter inherits).
  
  **If you ever wire a NEW route to a File Convention image**:
  1. Drop the `opengraph-image.tsx` (or `.png` / `.jpg`) into the
     route folder.
  2. In the route's `generateMetadata`, pass
     `useFileConventionImage: true` to `buildPageMetadata`. Do NOT
     pass `imageUrl` — it would be ignored anyway.
  3. Verify with `curl -s https://gather-songs.com/<route> | grep og:image`
     — the rendered tag should reference `/<route>/opengraph-image`,
     not a user-content URL.
  4. The PRIVACY GATE moves into the File Convention itself. The
     `opengraph-image.tsx` is a public read endpoint regardless of
     the page's 404 / auth behaviour, so any "this row shouldn't be
     visible" logic must be duplicated there. See
     `src/app/songs/[id]/opengraph-image.tsx` for the canonical
     three-layer gate (missing row / `is_public=false` / missing
     title → brand default).


## §0.11.72-A — Next.js App Router does NOT support `i18n` config in

- **§0.11.72-A — Next.js App Router does NOT support `i18n` config in
  `next.config.js`, and the documented "subdirectory localization"
  pattern is `app/[locale]/...`.** The Pages Router had a built-in
  `i18n` config; the App Router (Next.js 13+) does NOT. The Next.js
  i18n routing docs recommend either subdomains (`en.example.com`)
  or path-prefix segments (`app/[locale]/...`). For a project that
  was built without `[locale]` segments from the start, retrofitting
  the segment-based approach means moving every page file under
  `[locale]` plus updating every internal `<Link href="...">` —
  ~70-100 files for gather-songs at the v0.11.71 state.
  
  **The middleware-rewrite alternative** taken in v0.11.72 is NOT
  documented as an official Next.js i18n pattern, but it works
  correctly because (a) middleware runs BEFORE the router resolves
  the page file to render, so `NextResponse.rewrite` can transparently
  map `/en/about` → `/about` without the router noticing the prefix,
  (b) the address bar shows the user-visible URL (rewrite, unlike
  redirect, doesn't change the URL the browser displays), (c) custom
  response headers (`x-gather-locale`, `x-gather-pathname`) let server
  components know about the user-visible URL for canonical+hreflang
  composition. The result is functionally equivalent to `app/[locale]`
  routing from Google's perspective, while leaving the existing file
  tree unchanged.
  
  **Caveats to remember if anyone touches the middleware in the future**:
  
  1. `request.nextUrl.clone()` is the ONLY safe way to build a rewrite
     target — it preserves the request's origin and prevents anyone
     from trying to rewrite to an external URL. Never accept the
     rewrite target from user input.
  
  2. The `x-gather-locale` / `x-gather-pathname` headers MUST be set
     on the response via `response.headers.set(...)`, NOT read from
     `request.headers.get(...)`. A user request could include
     `x-gather-locale: en` as a fake header; if middleware ever READ
     that value and trusted it, locale spoofing would be trivial.
     The pattern is: middleware always WRITES these headers, page
     components always READ them — never the other way.
  
  3. Supabase auth refresh logic must run BEFORE the rewrite. The
     order is: build the initial `supabaseResponse`, call
     `supabase.auth.getUser()` to refresh tokens, THEN decide whether
     to rewrite. If we rewrote first, the auth-cookie population on
     `supabaseResponse` would be discarded.
  
  4. When rewriting, the auth cookies (already on `supabaseResponse`)
     must be COPIED onto the rewrite response. The cookie iterator
     pattern at the end of the rewrite branch handles this; if it
     gets refactored, verify with `curl -I -b "sb-access-token=…"
     http://.../en/dash` that the auth survives.
  
  5. The matcher excludes `_next/static`, `_next/image`, favicon, and
     image asset extensions. If you add a new static-asset path that
     should be served identically in both locales (e.g. an
     `/api/<x>` route returning JSON regardless of locale), add it
     to the matcher exclusions OR add it to `LOCALE_INELIGIBLE_PATHS`
     inside the middleware.


## §0.11.69-A — Next.js does NOT deep-merge `openGraph` / `twitter` /

- **§0.11.69-A — Next.js does NOT deep-merge `openGraph` / `twitter` /
  `alternates` across layouts and pages.** Per the Next.js metadata
  docs: "Some keys are shallow-merged (`title`, `description`,
  `robots`), while others are REPLACED (`openGraph`, `twitter`,
  `alternates`)." So a root layout that sets, say,
  `openGraph: { siteName, locale, alternateLocale, images: [...] }`
  and a child page that sets
  `openGraph: { title, description, type, url }` does NOT compose into
  `{ siteName, locale, alternateLocale, images, title, description, type, url }`
  — the child's object REPLACES the parent's. The child page renders
  no `og:site_name`, no `og:locale`, no `og:image`, etc. Same for
  `twitter` (child rendered without `twitter:card`, `twitter:image`)
  and `alternates` (child rendered without `alternates.canonical`
  unless explicitly set).
  
  **Caught in v0.11.69 by live HTTP probing**: ran `curl http://…/about`
  and grep'd for `og:`/`twitter:`/`<link rel="canonical">`. The child
  page had `og:title`/`og:description`/`og:type`/`og:url` but missing
  `og:site_name`/`og:locale`/`og:image*` despite all four being set in
  the root layout. Build was clean, tsc was clean, the bug was invisible
  to static analysis.
  
  **Fix**: every child page emits the FULL `openGraph` and `twitter`
  blocks, including the "default" fields that conceptually live in the
  root layout. The shared `buildPageMetadata()` helper in
  `src/lib/seo.ts` centralises this — every call site passes
  `{ title, description, brand, canonical, locale, ... }` and the
  helper re-emits the full `og:` / `twitter:` set. The root layout's
  `openGraph` / `twitter` blocks still serve a purpose: they're the
  metadata Next.js falls back to if a route doesn't export its own
  `generateMetadata` (extremely unlikely in this app since every route
  exports one).
  
  **General rule for Next.js metadata**: assume nothing about merging.
  Verify with `curl` against `next start` — static analysis cannot catch
  the empty `<meta>` set on rendered pages. If you ever add a new
  `og:` or `twitter:` field as a "default" in the root layout, the
  helper in `src/lib/seo.ts` MUST also emit it for every child page or
  it will silently be missing on every route.


## §0.11.67-A — `returnTo` query parameter is an open-redirect attack

- **§0.11.67-A — `returnTo` query parameter is an open-redirect attack
  vector if not sanitized.** A guarded server component that captures
  the current path into a `returnTo=…` query for post-login navigation
  must validate that the path is internal — i.e. starts with `'/'` AND
  does NOT start with `'//'`. The protocol-relative `//evil.example.com`
  is the subtle case: `URL` and most router implementations treat it as
  EXTERNAL (the leading `//` skips the scheme and treats the next token
  as a host), but a naive `path.startsWith('/')` check passes it. Without
  the second check, an attacker can craft a phishing link that survives
  a successful sign-in — the user lands on the attacker's site after
  authenticating, often with browser-autofill happy to populate the
  fresh credentials. v0.11.67's three-layer defence pattern: (1) the URL
  builder (`buildAuthRedirectUrl` in `src/lib/constants.ts`) substitutes
  `'/'` if the path doesn't start with `/`; (2) the query-string reader
  (`sanitizeReturnTo` in `AuthModalTrigger`) rejects both non-`/` AND
  `//`-prefixed values; (3) the navigator (`navigateAfterLogin` inside
  `AuthModal`) re-runs both checks before calling `router.push`. Any
  one layer slipping is caught by the others. **General rule**: every
  value that becomes part of a URL the app navigates to must be
  validated at every layer it crosses. For internal-only navigation
  values, the rule is "starts with `/` AND does not start with `//`".
  For values that may be external (e.g. a user-submitted profile URL),
  use a real `URL` parse + allow-list of permitted hosts. Never trust
  a query parameter to be safe just because the previous layer in the
  call chain "should have" validated it.


## §0.11.59-A — Next.js `metadata.title.template` does NOT apply to the

- **§0.11.59-A — Next.js `metadata.title.template` does NOT apply to the
  same route segment that defined it.** A subtle, easy-to-miss reading of
  the Next.js docs. The pattern is: define `title.template = '%s | Brand'`
  in `app/layout.tsx`, then in every child page export
  `metadata: { title: 'Page Name' }`. Next.js composes the final string as
  `'Page Name | Brand'`. The catch is that `app/layout.tsx` and
  `app/page.tsx` BOTH live in the root route segment — `app/page.tsx` is
  the layout's same-segment sibling, NOT a child. So the template silently
  no-ops on the home page. The build is clean, type-check is clean, all
  child routes work — only the home page renders `<title>Page Name</title>`
  without the brand suffix. Caught in v0.11.59 by HTTP-probing the rendered
  HTML; would not have been caught by static analysis or by the (now
  habitual) `next build` static-page generation check. **Fix:** use
  `title.absolute` on `src/app/page.tsx` (and on any future root-segment
  file like an `error.tsx` if we ever add one). The Next.js docs phrase
  this as "title.template only applies to child route segments NOT the
  segment in which it's defined" — read carefully. The home page is a
  one-off; every other page in the app is in a child segment and gets the
  template normally. See also: convention #14.

- **`fs.readFileSync(process.cwd() + '/...')` does NOT work for source-tree
  asset files on Cloudflare Workers via OpenNext, even with `nodejs_compat`
  enabled.** OpenNext bundles imported JS modules and explicit static-asset
  directives, but `fs.readFileSync` calls against runtime-computed paths
  resolve against the Worker's actual filesystem (which is essentially
  empty — `process.cwd()` is `/`). The call throws ENOENT, and if the
  caller has a defensive `try/catch` the failure is silent. v0.11.54's
  i18n loader did exactly this; the `try/catch` returned empty dictionaries
  and every `t()` call fell through to the visible-key fallback, so users
  saw raw keys like `nav.discover_songs` instead of `גלה שירים`. **The
  correct pattern for shipping non-JS asset content (CSV, JSON, text) on
  Workers is to embed it into a TypeScript module at build time** — write
  a small Node script that reads the asset, escapes it for a template
  literal, and emits an `export const FOO = \`...\`` file. The runtime then
  `import`s the exported string. This works on every JS platform (Workers,
  Vercel, Netlify, Node, Bun, Deno) without bundler-specific config.
  v0.11.55 fixes the i18n loader this way: `scripts/build-translations.mjs`
  + `src/i18n/translations.generated.ts` + a rewritten `src/i18n/load.ts`
  that imports the string. If you ever add another asset file (markdown
  for the terms page, a static JSON config, a fixture for tests), do NOT
  reach for `fs.readFileSync` — write a codegen script and embed it.
  The same lesson applies to `?raw` URL imports: Next.js's Turbopack and
  webpack handle them differently, and OpenNext's bundler pass on top adds
  another layer of subtlety. A codegen step has zero coupling to any of
  these toolchains and is the boring-correct choice.

- **Excel-on-Windows opens `.csv` files in the local ANSI codepage by
  default, NOT in UTF-8.** A perfectly valid UTF-8 CSV with Hebrew or
  any other non-Latin-1 text will render as mojibake (`×¤×œ×˜×¤×•×¨×ž×ª`
  for Hebrew, `Ã©Ã ` for French, etc.) when the operator opens the file
  in Excel — the *file* is fine, the *viewer* is misinterpreting it.
  Two-part fix and BOTH parts matter:
  (1) Save the file **with a UTF-8 BOM** (the three bytes `EF BB BF` at
  the very start). The BOM is the magic-byte signature Excel scans for
  to override its default codepage and switch to UTF-8 on open. Without
  the BOM, Excel never knows the file is UTF-8 even if the bytes are
  valid UTF-8.
  (2) The runtime CSV parser MUST strip the BOM before yielding the
  first row's first key — otherwise the first key becomes
  `"\uFEFFkey_name"` and every `t()` lookup of that key silently misses
  and falls through to the visible-key fallback (so the FIRST translation
  in your file mysteriously won't work while everything else does). The
  `parseCsv.ts` parser handles this at line 26: `if
  (input.charCodeAt(0) === 0xfeff) { input = input.slice(1) }`. If you
  ever swap parsers (e.g. to papaparse), verify the replacement does
  the same thing.
  Also: when an operator edits the CSV in Excel and saves back, Excel's
  default Save As is "CSV (Comma delimited)" which writes in the LOCAL
  CODEPAGE regardless of how the file was opened — it will silently
  corrupt every Hebrew cell on save. The operator must explicitly pick
  **"CSV UTF-8 (Comma delimited)"** in the Save As dropdown. Google
  Sheets, VS Code, and LibreOffice Calc are all safe by default; only
  Excel needs the warning. Documented in `src/i18n/README.md` and
  `INSTALL_GUIDE_v0.11.54.md`. (Discovered intra-release in 0.11.54
  when the maintainer opened the freshly-shipped CSV in Excel and
  reported "the Hebrew column looks like strange symbols, not words".)

- **A bare `<audio ref={…} preload="…" />` element WITHOUT a `src`
  attribute AND without a `useEffect` that does
  `audioRef.current.src = url` plays NOTHING.** `el.load()` and
  `el.play()` against a source-less audio element fail silently —
  `play()`'s promise rejects with "no supported source", which
  every `.catch(() => setPlaying(false))` swallows. The UI looks
  fully wired (progress bar reads `duration || 100`, play button
  toggles state, skip buttons advance the queue), but no audio
  ever starts. This shipped in ListeningMode 0.11.46 and was only
  caught when a user reported that the player was "visually open
  but doesn't play". **Always bind the source one of two ways**:
  either `<audio src={effectiveUrl ?? undefined} …/>` (the JSX
  pattern `SongPlayer.tsx` uses) OR `useEffect(() => { if (el)
  el.src = url }, [url])`. Never trust that a `currentSrc` state
  variable somehow reaches the DOM — it doesn't unless you write
  one of those two lines. Fixed in 0.11.48 (single-line bind);
  the 0.11.49 multi-driver hook does the imperative-assignment
  variant inside `useMediaController` and obsoletes the JSX bind
  entirely.

- **The YouTube IFrame Player API and the Spotify IFrame API
  BOTH expose track-end events.** The 0.11.46 ListeningMode
  commit claimed "iframes don't expose a reliable `ended` event
  for auto-advance" and used that as the rationale for filtering
  YouTube/Spotify/Suno-only songs out of the queue. That claim
  is wrong. YouTube's `onStateChange` fires with `state === 0`
  (`YT.PlayerState.ENDED`) on natural finish, and `onError` codes
  100/101/150 cover unavailable/embedding-disabled videos.
  Spotify's `playback_update` event reports `{isPaused, position,
  duration}` in ms; `position >= duration && isPaused` is the
  end-of-track signal (whether full play for Premium users or
  30s preview for anon/free). Both SDKs also support `loadVideoById()`
  / `loadUri()` for swapping the track on a SINGLE long-lived
  player instance — no need to destroy/recreate iframes on every
  "next". Fixed in 0.11.49 with the multi-driver hook. Whenever
  you next think "iframes can't do X", first check the provider's
  official IFrame API docs — they probably can.

- **Don't hide the YouTube iframe with `display: none` if you
  want audio to keep playing.** Several browser/version combos
  treat `display:none` on the YT iframe as "iframe is gone" and
  pause audio. Use `position: fixed; left: -9999px; width: 1px;
  height: 1px; pointer-events: none` instead to move it off-screen
  while keeping it "in the page" — audio survives the move. This
  is what 0.11.49's `showVideo=false` state does on the YouTube
  mount div.

- **Spotify embed = 30s preview for anon/free users, period.**
  This is a Spotify business-policy limitation, not a technical
  one we can route around. Don't burn time looking for an API
  flag — there isn't one. Surface it honestly to the user (we
  show an amber `SPOTIFY_PREVIEW_NOTICE` whenever the active
  driver is Spotify) and let auto-advance carry them to the
  next track when the 30s ends.

- **Suno's `/embed/{id}` page cannot be iframed cross-origin WITHOUT THE
  SIGNED TOKEN.** Plain `https://suno.com/embed/{id}` (just a UUID, no query
  string) fails to render in third-party contexts — Chrome / Safari with
  strict default cookie policies (2026 defaults) block it, and Suno's
  X-Frame-Options / CSP `frame-ancestors` headers refuse off-origin framing
  for the bare URL. 0.11.45 attempted this and shipped a blank player slot.
  0.11.47 worked around it by switching to direct CDN audio
  (`https://cdn1.suno.ai/{id}.mp3` — Suno's `og:audio` meta-tag URL, used
  by yt-dlp / suno-api). But the CDN URL is undocumented, region-/account-
  sensitive, and started 403'ing for some users in 2026.
  **0.11.50 update:** Suno's Share dialog has an "Embed" tab that produces
  an `<iframe ... src="https://suno.com/embed/{id}?...">` snippet where the
  query string contains a signed token. That URL *can* be iframed
  cross-origin reliably — it's Suno's official third-party-playback API.
  The 0.11.50 schema stores it separately as `suno_embed_url` (page URL
  stays in `suno_url` for the external link). Songs uploaded before 0.11.50
  have only the page URL; they fall back to the 0.11.47 CDN approach via
  `getSunoEmbedSrc({suno_url, suno_embed_url})` deriving an embed src from
  the page URL. If you're adding a new Suno code path: prefer
  `getSunoEmbedSrc()` for player iframes, `getSunoPageUrl()` for external
  links, and use the CDN-audio path *only* in `ListeningMode` (where you
  need a real `ended` event for auto-advance, which cross-origin iframes
  can't supply). **Do NOT iframe `https://suno.com/embed/{id}` with just a
  bare UUID — only the Embed URL from the Share dialog (with the signed
  query string) is supported.**

- **Cross-origin iframe internal links can't be overridden from the parent
  page.** Concrete case: Suno's embed iframe shows a "SUNO" wordmark, and
  clicking it always opens Suno's homepage (not the specific song page,
  even though the song page URL is what the user pasted into our form).
  That's Suno's HTML, Suno's links, served from a different origin — the
  Same-Origin Policy means we cannot read, modify, or intercept anything
  inside that iframe, including its `<a>` tags' `href` attributes or
  click events. There is no `postMessage` API exposed by Suno that would
  let us reroute it either. The same constraint applies to YouTube and
  Spotify embeds: we can use the IFrame Player APIs they DO expose
  (`YT.Player`, Spotify `IFrameAPI.createController`) for playback
  control, but any branding/logo links inside their iframes go wherever
  the provider decided. If a user reports "clicking the provider's logo
  doesn't go where I expected" — they're right, it doesn't, and we
  can't fix that from inside our codebase. We CAN provide a prominent,
  obvious external link/button NEXT TO the iframe that goes to the URL
  the user pasted. (Fixed 0.11.51 by promoting the song-page link from
  `text-xs text-white/40` (essentially invisible) to a real bordered
  CTA button — users were genuinely missing the existing link and
  clicking the iframe's own logo instead.)

- **Faint text-link "secondary actions" get ignored.** Project-wide
  pattern observation: `text-xs text-white/40` (12px font at 40% opacity)
  reads as "decorative metadata" to most users, not "clickable thing
  that does something important". When the link is the ONLY way to
  reach a specific action — like "open the song page on Suno" — it
  must be styled as a real action. Use the project's standard pill
  button pattern (`px-3 py-1.5 rounded-lg border bg color text-sm
  font-medium`) for any link that is the user's intended path to
  something. Reserve `text-xs text-white/40` for genuine metadata
  (timestamps, character counts) that the user is not expected to
  interact with. (Realised 0.11.51.)

- **Third-party iframe APIs hate moving DOM.** YouTube's `YT.Player` and
  Spotify's `IFrameAPI.createController()` both *replace* their mount div
  with an iframe at construction time, and both keep the constructor's
  dimensions/parameters for the iframe's lifetime — they do NOT re-read
  the parent's CSS or resize when the parent re-renders. Two consequences
  to remember:
  (1) If you put the mount div inside a `{condition && (...)}` block,
  React will unmount the wrapper when `condition` flips, taking the
  iframe with it; any handle you still hold to the player object now
  points at a dead iframe. Subsequent `loadVideoById()`/`loadUri()`
  calls quietly do nothing. **Always render the mount div for the
  entire lifetime of whatever owns the player handle**; toggle
  visibility with CSS only (`position: fixed; left:-9999`, NOT
  `display: none` which mutes audio in iframe subtrees).
  (2) `new YT.Player(el, {width: W, height: H})` constructs the iframe
  at exactly W×H px. If your visible wrapper is smaller you'll see a
  clipped slice of the iframe (often the top-left corner, often black
  before the video frames up); if larger you'll see empty space. Pass
  the same W and H you actually want to display. ListeningMode uses
  240×135. (Fixed 0.11.50.)

- **`pg_policies` view exposes the column as `policyname`, not `polname`.**
  The underlying catalog table is `pg_policy` (with column `polname`),
  but the public view that user-space queries should hit is
  `pg_policies` — which renames the column to `policyname`. Using
  `polname` against `pg_policies` errors with `ERROR: 42703: column
  "polname" does not exist`. Affects only verification SELECTs at
  the bottom of migration files (m013 in 0.11.42, m014 in 0.11.43,
  both fixed in 0.11.44). The migration's own BEGIN/COMMIT block is
  unaffected, so the schema changes still land — only the post-COMMIT
  audit query fails. When you add a new migration with a verification
  block, double-check this column name. Also use `tablename` and
  `schemaname` (not `tablename`/`schema_name` — both views differ
  subtly).
- **A `SECURITY DEFINER` Postgres function MUST declare `SET search_path`.**
  Otherwise it runs with the definer's (`supabase_admin`) search_path, which
  excludes `public`; unqualified table refs fail and any AFTER-INSERT trigger
  on `auth.users` will roll back user creation. Always schema-qualify
  (`public.profiles`) AND set the path. (Found 0.11.28.)
- **`auth.users` triggers must never hard-fail.** Wrap profile-creation logic
  in `EXCEPTION WHEN OTHERS … RAISE WARNING … RETURN NEW;` so a profile hiccup
  cannot block signup. A missing profile is recoverable; a blocked signup is not.
- **OAuth callbacks must surface `error`/`error_description`.** A callback that
  only handles `?code` and silently redirects on failure produces an invisible
  login loop that is very hard to diagnose. (Fixed 0.11.28.)
- **Postgres `numeric`/`decimal` columns deserialize as STRINGS in Supabase JS.**
  `map_lat`/`map_lng` are `DECIMAL`, so they arrive as `"31.5"`, not `31.5`.
  Anything numeric (coords for Leaflet, math) must be `Number()`-coerced at the
  boundary. Symptom in 0.11.29: map markers silently absent (placed at NaN).
- **UI enum values must match the DB enum.** `SongSuggestions` used category
  keys (`arrangement`, `lyrics`...) that weren't in `suggestion_type_enum`
  (`text/audio/video/link`), so inserts could fail. Suggestion type is now
  derived from the attachment (audio/video/file/link/text). Enum gained `file`.
- **Async-initialized refs need a readiness flag, not just a null-guard.** The
  map markers effect guarded on `mapInstanceRef.current` and returned early
  because Leaflet's `import()` hadn't resolved yet — and since its deps didn't
  change afterward, it never re-ran, so the map stayed empty. Fix: a `mapReady`
  state set when init completes, included in the dependent effect's deps.
  General rule: if effect B depends on something effect A creates asynchronously,
  gate B on a state flag A flips — a ref check alone silently no-ops.
- **Profile is the source of truth for map presence.** City (geocoded) and a
  map pin (reverse-geocoded) both write `map_lat/lng/label/show_on_map` on the
  profile; the map query reads `show_on_map=true AND map_lat IS NOT NULL`.
- **A deep-link URL is only useful if BOTH sides honour it.** The CreatorMap
  popup linked to `/inbox?to=<id>` since day one — but the inbox page never
  read the `to` parameter and `MessagesClient` had no concept of "open a
  thread with someone you've never messaged". The link looked functional
  (browser navigates) but landed on an empty inbox with no compose UI.
  General rule when designing cross-page deep-links: the receiving page
  must (a) parse the param, (b) resolve it to a real entity, and (c) render
  a usable state for "entity exists but no data yet" — otherwise the link
  is a navigation no-op. (Fixed 0.11.31 by reading `?to=` in
  `src/app/inbox/page.tsx`, supporting `initialRecipient` in
  `MessagesClient`, and rendering a draft conversation with composer.)
- **Guest-gating URLs must surface a Hebrew explanation, not just open
  the modal.** `AuthModalTrigger` historically used `reason=...` only for
  describing OAuth callback errors. A `reason` without an `error` was
  ignored entirely — so `/?auth=login&reason=contact` opened the modal
  with no context, defeating the GuestPrompt principle ("every block
  must explain itself"). Fix: a separate `mapAuthReason()` table
  produces an informational Hebrew sentence per known reason and the
  modal renders it in cyan (not red) via the new `initialInfo` prop.
  When you add a new gated action, add the reason here too.
- **Supabase Realtime requires the table to be in the
  `supabase_realtime` publication.** A `.channel(...).on('postgres_changes',
  ...).subscribe()` call succeeds silently even when the table isn't in
  the publication — the channel reports SUBSCRIBED, but no events ever
  fire. Symptom: works after a refresh, never appears live. New tables
  that the client subscribes to must be added to the publication via a
  migration (see `db/m006_messages_realtime.sql` for the pattern, which
  also sets `REPLICA IDENTITY FULL` so filter columns are streamed).
- **`leaflet.markercluster` is a side-effecting Leaflet plugin.**
  `import('leaflet.markercluster')` must be awaited AFTER
  `import('leaflet')` resolves, because the plugin attaches
  `L.markerClusterGroup` to the L instance via side-effect. Doing the
  imports in parallel (e.g. `Promise.all`) can race and the global ends
  up undefined depending on browser cache state.
- **`leaflet.markercluster@1.5.3`'s UMD wrapper reads `L` as a FREE
  VARIABLE — i.e. `window.L` — not via `require('leaflet')`.** Inspect
  the dist file and you'll see the very first executable line is
  `var MarkerClusterGroup = L.MarkerClusterGroup = L.FeatureGroup.extend(...)`.
  No `require()`. The factory only receives `exports`. So a dynamic
  `import('leaflet')` that doesn't also set `window.L` will cause the
  plugin to throw `ReferenceError: L is not defined` on the first line,
  init aborts, and the map looks "alive" (tiles render) but never gets
  refs or markers. The fix is two-fold and BOTH parts matter:
  (1) `;(window as any).L = ((Lmod as any).default ?? Lmod)` BEFORE
  `await import('leaflet.markercluster')`; (2) unwrap `Lmod.default ??
  Lmod` everywhere we use `L`, because webpack's ESM-from-CJS interop
  snapshots namespace properties at init time — anything added later
  by a plugin (`markerClusterGroup`) lives ONLY on `default`. (Bug
  filed and fixed in 0.11.32; root cause discovered by reading
  `node_modules/leaflet.markercluster/dist/leaflet.markercluster-src.js`.)
- **Notification surfaces require BOTH the trigger AND the realtime
  publication.** `notifications` rows show up correctly on next
  navigation as soon as `m007_message_notification_trigger.sql` runs.
  For the dashboard panel and navbar badge to update LIVE you also
  need `m008_notifications_realtime.sql` (adds the table to
  `supabase_realtime`). Operators sometimes only run the trigger
  migration and report "notifications don't appear instantly" — that
  symptom maps to a missing m008, not a code bug.
- **TypeScript Update-types are NOT a server-side guard — they only
  protect the typed write path.** This project uses the
  `as never` cast convention on every `.update()`/`.insert()`/`.upsert()`
  call (see SUPABASE WRITE-CALL CONVENTION in the project rules) to
  work around a known supabase-js 2.49+ type-inference bug. That cast
  ALSO opts out of compile-time checks for which columns the call is
  allowed to touch. So even when `Database['public']['Tables']['songs']['Update']`
  carefully omits `created_at` and `owner_id`, a buggy or malicious
  client can still send those fields in the payload and PostgREST will
  apply them as long as the RLS UPDATE policy allows the row (which
  `songs_update_own` does for the song's owner). **Immutable columns
  MUST be enforced by a DB trigger**, not just by the Update type.
  Pattern: a BEFORE UPDATE trigger that silently restores the OLD value
  (`NEW.col := OLD.col`) — non-failing so legitimate full-row updates
  keep working, with a diagnostic `RAISE NOTICE` for visibility.
  See `db/m009_lock_song_immutable_fields.sql` (0.11.40) for the
  reference implementation locking `songs.created_at` + `songs.owner_id`.
  If you add a new "immutable after creation" column anywhere in the
  schema, copy that pattern. The same pattern is now also used on
  `creator_teams.owner_id` (0.11.41, see `lock_creator_team_owner()`).
- **HTML disallows nested buttons.** Don't put a `<button>` inside
  another `<button>` — the inner one won't fire reliably and React
  will warn in dev. If a single row needs MULTIPLE click-able regions
  (e.g. a primary "focus map" target AND a secondary "+ לצוות" action),
  wrap them in a `<div>` (or `<article>`) and use two sibling
  `<button>` children, each with its own `onClick`. Found 0.11.41 when
  adding the per-row "+ לצוות" button on the creator list — the row
  used to be a single `<button>` wrapping everything. Restructured to
  `<div><button>focus body</button><button>add to team</button></div>`.
- **Hoist shared state to a wrapper, don't sibling-pass through props.**
  When two sibling components on the same page need to read/write the
  same state (e.g. <CreatorMap />'s list row and <TeamsPanel />'s cards
  both mutate the user's teams), the right move is to introduce a new
  CLIENT wrapper component that owns the state and renders both as
  children — NOT to add a callback prop to the server-fetched page or
  to thread updates through context just to avoid one wrapper. The
  0.11.41 `<MapPageClient />` is the reference: server page does the
  initial fetch, hands `creators` + `initialTeams` to the wrapper, and
  the wrapper exposes a narrow `MapTeamHandlers` object to the map
  while keeping the teams panel fully internal.
- **`position: fixed` popovers must NOT be rendered inside a scrolling
  ancestor that uses `overflow-y-auto`.** Even though `position: fixed`
  is relative to the viewport, an ancestor with a CSS `transform`,
  `filter`, or certain `overflow` modes (Safari-quirky) can re-establish
  a containing block and clip the popover. The 0.11.41 `<AddToTeamMenu />`
  is rendered at the page level (sibling to `<SetLocationModal />`) and
  positions itself via `getBoundingClientRect()` from the anchor button
  — NOT inside the right-column scroller where the anchor lives.
- **Leaflet `fitBounds` on a slider-controlled effect dependency is a
  TILE-QUEUE STORM, not a one-off zoom.** A `useMemo` over
  `[creators, selectedExpertise, selectedLookingFor, distance]` mints
  a new array reference on every keystroke of a `<input type="range">`
  bound to `distance.radiusKm`. A markers effect with that memo in
  its dep array re-runs on every slider tick — and if the effect
  calls `map.fitBounds(...)` (animated), each tick invalidates the
  in-flight tile fetch queue. The visible symptom is a tile pane
  that stays apparently "black" (partial/no tiles) until the slider
  stops moving. The CSS slate filter on `.leaflet-tile-pane`
  (`brightness(1.18) saturate(0.85) contrast(1.05)`) amplifies the
  perception — half-loaded raster looks like a void rather than a
  blank canvas. **Fix pattern**: a ref-based "fit budget" —
  `hasInitiallyFitRef` + `requestRefitRef` — so `fitBounds` runs
  only on (a) first render after mapReady, (b) explicit "clear all
  filters" actions, (c) upstream prop changes (a fresh dataset
  landed). Filter-driven changes leave the viewport alone; visible
  overlays (a dashed circle, a crosshair pin) are the user feedback.
- **CartoDB tile URLs MUST set `subdomains: 'abcd'` explicitly.**
  CartoDB serves the dark_all basemap from `a/b/c/d`, but Leaflet's
  `L.tileLayer` defaults to `subdomains: 'abc'` when not specified.
  Under any heavy concurrent fetch (e.g. the fitBounds storm above),
  the missing `'d'` host means the browser's HTTP/1.1 per-host
  concurrency cap (6 in-flight) is reached sooner. Set the option
  even if it looks redundant: `subdomains: 'abcd'`. Also pair with
  `errorTileUrl` (an inline 1×1 transparent PNG) so a single 404
  doesn't paint a broken-image icon on top of the dark pane and
  amplify the "black map" perception.
- **Notification triggers are the canonical way to feed the
  notifications panel.** Each interaction surface (message, song
  comment, song rating, creator review, future "follow") gets a
  dedicated AFTER INSERT trigger that's SECURITY DEFINER, has
  `SET search_path = public, pg_temp`, and is wrapped in
  EXCEPTION WHEN OTHERS so a notification hiccup never blocks the
  parent write. The reference implementations are m007 (messages),
  m011 (suggestions), m012 (ratings), and m013's inline
  `create_creator_review_notification`. Skip self-events
  (commenter == song owner, rater == song owner, reviewer ==
  reviewee). Use `reference_id` + `reference_type` to route the
  click target in `DashboardClient.tsx → targetHref()` — and when
  a new type needs the viewer's username to build the URL (e.g.
  `new_creator_review` → `/pro/{username}#reviews`), thread the
  username through props rather than fetching client-side.
- **Browser autoplay policies block `audio.play()` before any
  user gesture.** Listening Mode (0.11.46) builds a queue, sets the
  audio element's `src` to a signed URL, and *would* like the very
  first track to start playing automatically the moment the user
  opens the panel. Chrome / Safari / Firefox all refuse this — the
  promise from `audioRef.current.play()` rejects with
  `NotAllowedError: The play() request was interrupted by a call
  to pause(), …` and the UI ends up in a confusing "appears to be
  playing but produces no sound" state. **Fix pattern**: gate all
  auto-play on a `hasUserPlayed` flag that flips on the first
  `togglePlay()` invocation. The track-change effect only calls
  `.play()` when the flag is true; on first load the audio waits
  for the user's first click on the big play button. This is the
  same pattern Spotify Web and YouTube Music use. Don't fight the
  policy — it cannot be disabled from JS, and "autoplay-policy"
  flags only exist in browser DevTools for developers.
- **`audio` elements need both `ended` AND `error` listeners for
  a hands-off queue.** A queue advance that only fires on `ended`
  dead-ends as soon as one track fails to load — a stale signed
  URL, a 404, or a codec the browser can't decode all surface as
  `error` events on the element, NOT as `ended`. Without an `error`
  listener, the listening mode looks "stuck on a silent track" with
  no indication of why. Pattern from 0.11.46: register both, and
  have both advance to the next queue index. Use the same handler
  body for both — by the time the user could care about a "skipped
  due to error" toast they've already clicked next anyway.
- **PostgREST `.or()` value lists need explicit quoting when values
  can contain commas — and Hebrew genre labels look safe but
  defensive quoting is cheap.** Listening Mode's `recommended`
  source builds
  `.or('genre.in.("רוק","פולק / אקוסטי",…),owner_id.in.(…)')`. The
  quoting matters because PostgREST splits the `.in.(…)` list on
  bare commas; a value with an unescaped comma (the
  `פולק / אקוסטי` genre contains a forward slash but no comma, and
  `היפ-הופ / ראפ` similarly is fine, so today this is theoretical —
  but the moment someone adds `"רוק, קלאסי-קל"` as a genre, an
  unquoted CSV would silently fragment). Pattern:
  ```ts
  const csv = values.map(v => `"${v.replace(/"/g, '\\"')}"`).join(',')
  query.or(`genre.in.(${csv}),owner_id.in.(${ids.join(',')})`)
  ```
  UUIDs in `owner_id.in.(…)` are fine without quotes (they have no
  commas and no special characters).
- **`createSignedUrl` failures should advance, not dead-end.** If a
  song's primary file path becomes unreachable (the song was made
  private, the file was deleted, the storage path drifted), the
  signing call returns `{ data: null, error: … }`. The Listening
  Mode track-change effect treats that as "advance to next" — same
  policy as `error` on the audio element. This keeps the queue
  alive even when the underlying data has shifted under the user's
  feet (e.g. a creator privatised a song while the queue contained
  it). The alternative — surfacing the error inline — would be
  noisier and less useful in a hands-off listening flow.
- **Effects that "shuffle a derived array" must guard against
  re-shuffling on every track advance.** The natural-looking
  `useEffect(() => { setQueue(shuffle(pool)); setIndex(0) }, [pool])`
  works only as long as the user doesn't advance to track 2. The
  moment `currentSong` (a derived value of `queue[index]`) is
  *read* inside the effect to preserve playback continuity, you
  have to choose: include it in deps and re-shuffle on every track
  change (wrong UX), or exclude it from deps and accept the
  exhaustive-deps lint suppression. The right answer is the latter,
  with a one-line `eslint-disable-next-line
  react-hooks/exhaustive-deps` comment that EXPLAINS the choice —
  per the project hook-hygiene rule. The 0.11.46 Listening Mode is
  the reference implementation.
- **`m002_public_song_files_select.sql` covers the Listening Mode
  guest path "for free".** The 0.11.27 storage policy already
  allows anon SELECT on files attached to public songs — which is
  exactly what `createSignedUrl` needs to do for a guest playing
  the `current` source. No additional storage policy was needed
  in 0.11.46. If you ever revoke that policy or change its JOIN
  semantics (anon access via `is_public = true`), the Listening
  Mode guest path breaks silently — the audio element gets
  `setCurrentSrc(null)` and the player shows "מכין את השיר…"
  perpetually. Worth a comment in any future migration that
  touches that policy.

---
