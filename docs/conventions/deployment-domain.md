# Deployment, Localization, RPC, and Link Conventions

> Conventions #11, #12, #19, #20, #25 cover deployment (Cloudflare Workers via OpenNext), the domain-enum localization pattern (Hebrew source-of-truth + reverse-lookup), the two-table UPDATE-via-RPC pattern (for atomic multi-row writes), the locale-aware in-app `<Link>` handling, and (#25, v0.11.89) SECURITY DEFINER on cross-user trigger functions.

> _Extracted from `.ai-context.md` during v0.11.82 docs reorg. Numbers preserved from the original for stable cross-references._

---


## 11. Deployment — Cloudflare Workers via OpenNext

As of v0.11.33 the project deploys to **Cloudflare Workers**, not Pages
or Netlify. The adapter is **`@opennextjs/cloudflare`** (1.0 GA Feb 2026).

Hard rules:
- **NEVER add `export const runtime = 'edge'`** to a page or route.
  OpenNext explicitly does not support the Edge runtime directive.
  The adapter wraps everything in a Node.js-compatible Worker context
  itself. The audit grep is in the project rules — keep it green.
- **NEVER reintroduce `@cloudflare/next-on-pages`** — it's deprecated
  on npm and Cloudflare itself recommends against it.
- **Build chain**: `next build` → `opennextjs-cloudflare build`
  → outputs `.open-next/worker.js` + `.open-next/assets/`.
  Both folders are gitignored.
- **`compatibility_date` must be ≥ 2025-04-01** in `wrangler.jsonc`
  or `process.env` won't be populated and the Supabase client will
  fail at boot with "Missing Supabase URL".
- **`compatibility_flags = ["nodejs_compat"]`** is mandatory.
- **Image optimization is OFF** (`images.unoptimized: true` in
  `next.config.ts`). Workers don't run Next.js's image service.
  If high-res photo content becomes a feature, integrate Cloudflare
  Images via a custom loader.
- **Env vars live in TWO places**:
  1. GitHub Actions secrets — used at build time by the workflow
     (`.github/workflows/deploy-cloudflare.yml`)
  2. Cloudflare Workers dashboard variables/secrets — used at
     runtime by the deployed Worker
  Both must be in sync. Updating only one is a class of bug worth
  remembering: "build succeeded, app errors at runtime because the
  Worker has empty env".
- **The Cloudflare Pages dashboard's Git auto-deploy does not support
  OpenNext.** Use the GitHub Actions workflow we ship, or run
  `npm run deploy` manually after `wrangler login`.
- **Workers Builds (the dashboard's Git integration for Workers projects)
  DOES work**, but its default Build command is `npm run build` which
  only runs `next build` and does NOT produce `.open-next/`. The deploy
  step (`wrangler deploy`) auto-detects OpenNext and calls
  `opennextjs-cloudflare deploy`, which expects `.open-next/` to exist
  — so without changing the Build command, every deploy fails with
  "Could not find compiled Open Next config". The fix is to set the
  dashboard's Build command to `npx opennextjs-cloudflare build` (or
  the `npm run build:cloudflare` script we ship in package.json from
  v0.11.34 onward). The Deploy command can stay default. **This is
  Convention 10's most-stepped-on landmine — Cloudflare's dashboard
  defaults work for a Next.js project, but not for an OpenNext one.**
- **v0.11.90 — production is deployed by Workers Builds only.** The
  GitHub Actions workflow had been failing on every push since at least
  v0.11.77 (its `wrangler-action` default, wrangler 3.90.0, can't read
  `wrangler.jsonc`), so in practice Workers Builds was already the only
  working path. The workflow is now `workflow_dispatch`-only (manual
  fallback, wrangler pinned to `'4'`). Don't put it back on `push`
  without removing Workers Builds first: two deploy paths race, and the
  workflow's build only carries the two Supabase variables. The env-var
  bullet above therefore reads, today: **build-time variables live in
  the Workers Builds settings in the Cloudflare dashboard**, runtime
  variables in the Worker's Variables and Secrets. §0.11.90-A.
- **v0.11.136 — the Worker entry is `worker.ts`**, not `.open-next/worker.js`
  directly (wrangler `main`). It imports the OpenNext worker (so
  `opennextjs-cloudflare build` must run first, as before) and adds bot-probe
  404s + a short edge cache (`src/lib/edgeCache.ts`, §0.11.136-A). Any new
  public page that is the same for every guest can join `GUEST_PAGES`; any
  page that shows per-visitor content without a Supabase cookie must NOT.


## 12. Domain-enum localization — reverse-lookup pattern (v0.11.58)

The platform persists Hebrew strings on DB rows for several enum-like
fields: `songs.genre`, `songs.song_type`, `songs.readiness`,
`songs.contract_type`, `profiles.expertise_tags[]`,
`profiles.looking_for_tags[]`, `song_production_checklist.status`,
plus a handful of `LISTENING_SOURCE_*` / `MEDIA_SOURCE_*` source
codes that are technically English enums but get hardcoded label
maps. Localizing them by **migrating the DB** would require a
constants→key migration, a data backfill of every existing row, and
an irreversible change to what the form payload looks like at the
network layer. That's the wrong tradeoff for a UI translation.

The pattern adopted in v0.11.58 instead:

**Persisted values stay canonical.** Hebrew text remains the source of
truth on every row that's already in the DB. New writes also use the
canonical Hebrew (or canonical enum code, for `song_type` /
`readiness` / `contract_type` / `checklist_status`). No migration, no
backfill, nothing breaks.

**Display swaps via a `localize*()` helper** in `src/lib/constants.ts`.
For each enum group there's a parallel `*_EN` map, and a tiny helper
that picks the right map based on the active locale:

```ts
// In src/lib/constants.ts
export const GENRES = ['פופ', 'רוק', 'מזרחית', /* … */] as const
const GENRE_HE_TO_EN: Record<string, string> = {
  'פופ':    'Pop',
  'רוק':    'Rock',
  'מזרחית': 'Mizrahi',
  // …
}
export function localizeGenre(value: string, locale: 'he' | 'en'): string {
  if (locale === 'he') return value
  return GENRE_HE_TO_EN[value] ?? value
}
```

**Usage rule.** When you DISPLAY a stored enum value, pipe it through
the helper. When you STORE it (form submission, URL query string,
filter chip key), use the raw value — the helper is display-only.

```tsx
// ✅ DO — display localized, persist canonical
<span>{localizeGenre(song.genre, locale)}</span>          // chip label
<option key={g} value={g}>{localizeGenre(g, locale)}</option>  // select option

// ❌ DON'T — never persist the localized output
await supabase.from('songs').update({ genre: localizeGenre('פופ', 'en') } as never)
//                                            ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^ would write 'Pop' to DB
```

The 14 helpers exported as of v0.11.58: `localizeGenre`,
`localizeRole` (covers expertise_tags + looking_for_tags),
`localizeSongType`, `localizeReadiness`, `localizeContractLabel`,
`localizeContractShortLabel`, `localizeChecklistStatus`,
`localizeListeningSourceLabel`, `localizeListeningSourceShortLabel`,
`localizeListeningSourceDescription`,
`localizeListeningSourceEmpty`, `localizeListeningGuestBlock`,
`localizeMediaSourceLabel`, `localizeMediaSourceTooltip`,
`localizeSpotifyPreviewNotice`, `localizeMediaUnavailableToast`.

**Hooks / utilities that can't read `useTranslation()` directly** use
the same pattern via a prop bag. v0.11.58 example: `useMediaController`
previously emitted 7 hardcoded Hebrew error sentences when the player
hit YouTube / Spotify / audio-file errors. Refactored to accept an
`errorMessages: { notReady, noAudioUrl, youtubeUnavailable, … }` prop
that the consumer (ListeningMode) builds via `useMemo(() => ({
  notReady: t('media.err_not_ready'), … }), [t])` and passes in. The
hook tracks it via a `useRef` so locale flips don't tear down the
player. Same pattern applies anywhere a hook or pure utility needs to
emit a user-visible string — keep the t() calls in the component, pass
pre-resolved strings in.

**When NOT to use this pattern.** When you genuinely need to migrate
the data layer (e.g. changing the enum codes themselves because a new
DB constraint requires it). For UI translation alone — never. The
reverse-lookup pattern is strictly cheaper, safer, and reversible.


## 19. Two-table UPDATE pattern via RPC (v0.11.74)

When a single user action conceptually updates fields that physically live in TWO tables, the client MUST go through a PL/pgSQL RPC function. Direct sequential `.update()` calls are forbidden for this pattern because they cannot give atomicity guarantees — if the second one fails, the database is left in an inconsistent state.

The canonical example shipped in v0.11.74 is `update_my_map_location(p_show_on_map, p_map_lat, p_map_lng, p_map_location_label)`:

- `show_on_map` lives on `profiles` (the public opt-in flag).
- `map_lat`, `map_lng`, `map_location_label` live on `profile_private` (owner-only RLS).
- All three changes happen together when the user places, moves, or removes a pin.

The RPC is `LANGUAGE plpgsql SECURITY INVOKER` — caller's RLS still applies. The function body does an UPDATE on `profiles` and an `INSERT ... ON CONFLICT (id) DO UPDATE` on `profile_private`. PL/pgSQL function bodies execute in an implicit transaction with savepoint semantics: if either statement raises, both roll back. The function also enforces business rules at the DB level (Israel bounding-box for coordinates, lat/lng-must-travel-together, label length cap) so client-side bypass is impossible.

**Three callers in v0.11.74**:
1. `src/c/pro/ProfileEditForm.tsx` — `geocodeIsrael(city)` succeeds → RPC with `show_on_map=true`.
2. `src/c/map/SetLocationModal.tsx` — explicit pin placement → RPC with `show_on_map=true`.
3. `src/c/map/CreatorMap.tsx` — `removeFromMap()` → RPC with `show_on_map=false` and all coords `null`.

**When to add a new RPC**:

- Two or more `.update()` calls in sequence that the user perceives as one action.
- The action MUST land atomically (no half-completion path that leaves the DB in a weird state observable to other readers).
- Any business rule that the DB can enforce more cheaply than the client (range check, scheme check, uniqueness across rows).

**When NOT to add an RPC**:

- Single-table UPDATEs (`.update()` on one table is already atomic).
- Independent updates whose order doesn't matter and where partial completion is acceptable.
- Reads — RPCs returning data are valid but a typed `.from('view_or_table').select(...)` is usually cleaner.

**Convention for naming the RPC**:

- Prefix `update_my_` / `delete_my_` / `set_my_` makes the owner-scoped intent obvious.
- All parameters prefixed `p_` (PostgreSQL standard) so they don't collide with column names inside the function body.
- `SECURITY INVOKER` unless there's a specific reason for `SECURITY DEFINER` (then it MUST `SET search_path = public, pg_temp` to avoid the search_path attack — see §0.11.46-A in the historical Root-Cause Log).
- `REVOKE EXECUTE ... FROM PUBLIC, anon; GRANT EXECUTE ... TO authenticated;` — never let anon execute, even if the function checks `auth.uid() IS NULL` internally.

**TypeScript registration** — every new RPC MUST be added to `Database['public']['Functions']` in `src/t/database.ts` with explicit `Args` and `Returns`. Otherwise the `.rpc()` typed helper narrows Args to `never` (see §0.11.74-B). Even with the registration, every `.rpc('fnName', { ... } as never)` callsite carries the `as never` cast — Convention #18 applies to RPC payloads too.

**Migration mechanics** — the RPC's `CREATE OR REPLACE FUNCTION ...` lives in BOTH `db/schema.sql` (for fresh installs) AND the migration that introduced it (for existing environments). Future modifications go into a new migration (`db/m<N+1>_...sql`) and ALSO update `db/schema.sql`. Never silently edit a function that's already been deployed.

---


## 20. Locale-aware in-app `<Link>` references (v0.11.75)

v0.11.72 introduced URL-prefix locale routing (Hebrew at un-prefixed paths, English at `/en/...`). The SEO layer was correct — every page has a canonical URL per language and Google indexes them separately. But every internal `<Link href="/songs">` rendered the bare `/songs` for everyone, so a user on `/en/about` clicking that link landed on the Hebrew version of `/songs`. v0.11.75 closes that UX gap.

**The contract**:

```
Surface                  How href resolves           Locale source
─────────────────────────────────────────────────────────────────
Client <LLink>           localePath(href, locale)    useTranslation()
Server <Link>            localePath(href, locale)    getServerT()
buildAuthRedirectUrl     localePath both host and    parameter
                         returnTo (when locale set)
router.push (client)     localePath(target, locale)  useTranslation()
window.location.href     localePath(host, locale)    useTranslation()
CreatorMap popup HTML    localePath(href, locale)    parameter from component
```

**For client components** — replace `import Link from 'next/link'` with `import { LLink as Link } from '@/c/ui/LLink'`. Every JSX `<Link>` keeps its previous form; the wrapper applies `localePath()` only when the href starts with `/` and isn't protocol-relative. External URLs, anchor links, and `mailto:` / `tel:` schemes pass through untouched. Don't introduce a NEW `<Link>` import from `next/link` in a client component — always go through `<LLink>`.

**For server components** — call `getServerT()` (already required for translations) which returns `{ locale, t }`. Then call `localePath(href, locale)` manually at each `<Link href=…>` site. Server components can't use the client-only `<LLink>` wrapper (it depends on the React Context provided by `<I18nProvider>`). There's no `<ServerLLink>` because the pattern is already terse enough manually — adding a helper would just hide the explicit `locale` flow that helps reviewers see what's localised.

**For `redirect(buildAuthRedirectUrl(...))`** — the helper now accepts an optional third `locale` argument. Pass it from `getServerT()`. Both the modal host (`/?auth=…`) and the `returnTo` get localised so post-sign-in navigation preserves the user's chosen language end-to-end. The `/auth/callback` route's existing strip-and-reapply of the `next` prefix (v0.11.72) handles any double-prefix edge case as defence in depth.

**For `router.push()` and `window.location.href`** — when the target is an internal path that starts with `/`, wrap it in `localePath(target, locale)`. `router.replace()` of the CURRENT path (e.g. `AuthModalTrigger`'s URL-cleanup after modal close) does NOT need the wrap because the existing path already carries the locale prefix.

**For Leaflet popups (the `CreatorMap` special case)** — popups are HTML strings injected into the DOM, not React nodes, so `<LLink>` can't reach them. The popup builder takes `locale: LocaleCode` as a parameter; the three internal hrefs are wrapped in `localePath()` at template-string time. The `locale` value is added to the markers `useEffect` dependency list so popups rebuild when the user switches language mid-session.

**Deliberate skip**: the Navbar's `<Link href="/?auth=login">` and `<Link href="/?auth=register">` stay BARE (no `reason`, no `returnTo`). The `<LLink>` wrapper localises the URL host automatically — so they correctly point at `/en/?auth=login` on English pages — but the URL stays bare because the global header sign-in CTA has no action context to convey. This is an explicit product decision, not an oversight; see Open Issues.

**Adding a new component with internal links**:

1. Decide client vs server.
2. Client: `import { LLink as Link } from '@/c/ui/LLink'` and use `<Link>` as before.
3. Server: `const { t, locale } = await getServerT()`, then `<Link href={localePath('/x', locale)}>`.
4. If the link target embeds dynamic data (`/songs/${id}`), the dynamic interpolation goes BEFORE `localePath()`: `localePath(\`/songs/${id}\`, locale)`. Don't try to interpolate dynamic data INTO an already-localised path — `localePath()` doesn't know about your placeholders.
5. For redirects (`redirect(buildAuthRedirectUrl(...))`), pass `locale` as the third argument.

---

---

## 25. Cross-user trigger functions are SECURITY DEFINER with a pinned search_path (v0.11.89)

**The rule.** A trigger function that runs an INSERT / UPDATE / DELETE
(on any table) must be declared

```sql
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
```

**Why.** A trigger runs with the privileges of whoever fired it. When
its write lands on a row owned by another user — a song's rating
average, a profile's review count, a notification for someone else —
owner-only RLS filters it. On UPDATE / DELETE that is *silent*: 0 rows,
no error. Both rating aggregates were dead this way until v0.11.89
(§0.11.89-A). `SET search_path` is required with SECURITY DEFINER so the
function can't be hijacked through the caller's search path (§m003).

**The check.** `src/test/trigger-security-definer.test.ts` reads
schema.sql + every `db/m*.sql` in install order and fails if the latest
definition of any such function lacks either clause. A new migration
that redefines a trigger function must keep both.

**Not covered.** Functions that only modify `NEW` (the `updated_at`
triggers, m009's immutable-field lock) run no statements and stay
SECURITY INVOKER.

---

## 26. Every new table gets explicit Data API grants

**Established**: v0.11.100 (2026-10-20), after Supabase's notice: from
**2026-10-30** new tables in `public` no longer get Data API access by
themselves; supabase-js answers "permission denied" until a `GRANT` runs.

**The rule.** Every `CREATE TABLE` in `db/schema.sql` / `db/m*.sql` is
followed, in the same file, by:

```sql
GRANT SELECT ON public.<table> TO anon;                                  -- only if guests read it
GRANT SELECT, INSERT, UPDATE, DELETE ON public.<table> TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.<table> TO service_role;
```

RLS still decides the rows; the grant only opens the door. Private tables
(`profile_private`, `messages`, `notifications`) get no `anon` grant.

**Check.** `src/test/migration-grants.test.ts`.

---

## 29. A column members must not write needs a column-level GRANT — and a CHECK added to a live column is looser than the data, NOT VALID (v0.11.143)

**Why.** An RLS policy answers *whose row* this is. It cannot answer
*which column*. `profiles_update_own … USING (auth.uid() = id)` with
`GRANT UPDATE ON profiles TO authenticated` therefore let every member
write every column of their own row — including `average_review` and
`review_count`, caches that a trigger maintains, so **a member could write
their own five-star average** (§0.11.143-A). Careful client code cannot
prevent this: the anon key and a browser console are enough.

**What — part 1: the grant.** On a table members write, hand out UPDATE
per column, not on the table:

```sql
REVOKE UPDATE ON public.<table> FROM authenticated;
GRANT UPDATE (<the member-editable columns>) ON public.<table> TO authenticated;
```

Leave out: the identity column, anything a trigger maintains (aggregates,
`updated_at`), and anything that may only change through a vetted RPC.
Build the list from `information_schema.columns` inside a `DO $$` block
rather than typing it, so the migration does not need to know which
earlier migrations have been applied, and so re-running it after a later
migration picks up that migration's columns.

**The cost, which must be written down where it will be read:** a new
member-editable column is **not writable until it is granted**. Record it
in the migration header AND in
[`../operational/permission-model.md`](../operational/permission-model.md) —
not only in a root-cause entry, because this bites during ordinary feature
work, not during debugging.

**What — part 2: the CHECK.** When adding a CHECK to a column that already
holds live data:

- Make the bounds **looser than the app's own rule**, wide enough that no
  existing row can violate them. A CHECK is re-evaluated on every later
  UPDATE of a row, *including one that does not touch the constrained
  column* — so a constraint tighter than the data leaves those members
  unable to save that record at all, and the only way out is editing their
  data to satisfy a constraint. For `username`: `{1,64}` in the CHECK
  (stops abuse), 2–30 in `change_my_username()` (the nice rule).
- Add it **`NOT VALID`**. It binds every future INSERT / UPDATE immediately,
  takes no table scan, and judges no existing row. Promote it later with
  `ALTER TABLE … VALIDATE CONSTRAINT …` (SHARE UPDATE EXCLUSIVE — reads and
  writes keep working) once a read-only pre-flight query shows no row
  violates it.
- Ship that pre-flight query in the migration header, and say in it that
  rows it returns are handled **with** the member, never by rewriting their
  data so the constraint passes.

**Check.**

```sql
-- the protected columns must NOT be listed
SELECT column_name FROM information_schema.column_privileges
 WHERE table_name = '<table>' AND grantee = 'authenticated'
   AND privilege_type = 'UPDATE';

-- a CHECK added this way should read convalidated = false until promoted
SELECT conname, convalidated FROM pg_constraint WHERE conname = '<name>';
```

First applied in `db/m034_username_choice.sql` (v0.11.143, OT-23). Related:
Convention #26 (Data API grants — the table-level grant this narrows),
Convention #19 (an RPC when one statement cannot express the rule).

---

## 31. A diagnostic query has to be able to fail for the right reason (v0.11.143)

**Why.** Over one session of checking a live database, every one of these
went wrong at least once, and each produced a confident wrong answer rather
than an error:

**1. Reserved words as identifiers.** `SELECT … AS check … ORDER BY area, check`
failed with `42601: syntax error at or near "check"`. Postgres accepts a
reserved word after `AS` but not bare in `ORDER BY` — and Supabase's
appended `limit 100` made the caret point at the limit, not the alias.
Never alias a column `check`, `value`, `order`, `user`, `table`, `all`.
Use `item`, `result`, `task`, `applied`.

**2. A proof made of nothing needs a positive control.** "No rows returned"
proved the three protected columns were not writable — but an empty result
also happens when the query is wrong, the view is empty, or the filter never
matches. Always pair it: row **G** counts the columns that must be absent
(expect 0) and row **H** counts the columns that must be present (expect
"not 0"). G alone proves nothing. H is what makes G evidence.

**3. Labels sort as text.** `'OT-6'` … `'OT-9'` sorted *after* `'OT-10'`
… `'OT-23'`, so the four earliest tasks landed at the bottom of the output
and the operator reasonably read it as "the check skipped them". Zero-pad:
`OT-06`.

**4. Look where the object actually lives.** The m002 check reported
`MISSING` because it looked for a policy on `public.song_files`. The policy
is on **`storage.objects`** — it governs the bucket. A `public.song_files`
table does exist, for the file metadata, which is exactly what made the
mistake plausible. Confirm the schema, not just the name.

**5. Build the values from the source of truth, not from a test.** The m022
check used the short forms from `hebrew-copy.test.ts` (`'שותפ/ה'`,
`'מנגן/ית'`) while the migration renames full tags
(`'שותפ/ה לכתיבה'`, `'מנגן/ית תווים'`). With `IN` only one of six could ever
have matched — and it checked one of the four tables the migration touches.
Read the migration and take its own list.

**6. Inference is not verification, and must not be reported as it.**
"m001–m018 must be applied, because `schema.sql` is the consolidated
baseline and contains those objects" is sound reasoning and was in fact
correct — but it is not a check, and it was offered as though it were. When
the operator asked for proof, writing the check took minutes and found a
(false) `MISSING` worth investigating. Say "I reason that…" or run it.

**7. `\r?\n`, never `\n`, in a regex over a repo file.** With
`core.autocrlf=true` a Windows checkout gives CRLF, and `/…\n}\n/` silently
matches nothing — green in CI, red on the operator's machine
(§0.11.143-B).

**What.** Read-only diagnostics belong in `docs/operator-tasks/*.sql` rather
than only in chat, so the next reader gets a corrected query instead of
re-deriving one. State in a comment what the query does **not** cover
(`which-migrations-ran.sql` says why `m001`–`m018` and the non-SQL tasks are
absent) — an apparently short list should explain itself.

And when the result will be pasted into a conversation, return **counts and
dates only**: no email addresses, no user ids. `where-are-we.sql` is built
that way on purpose.

**Check.** Before handing a query over: does it name a reserved word; can a
zero result be told apart from a broken query; do the labels sort the way
they read; does every object reference name the right schema; did the
expected values come from the code they describe?

## 32. A stored file is exactly as private as the row it belongs to (v0.11.147)

**Why.** The browser talks to Supabase with the anon key, so a Storage policy
is the only thing between a member and every object in a bucket — the app's
own screens are not a gate. The `suggestion-files` read policy said only
`auth.uid() IS NOT NULL`, while the `song_suggestions` row it belongs to was
limited to public songs and the song's owner. So any signed-in member could
read, and `list()`, every attachment: on private songs, on deleted
suggestions, and orphans left by a failed send. Nothing looked wrong in the
UI, because the UI only ever asked for files it was allowed to show
(§0.11.147-A, fixed by `db/m035_suggestion_files_privacy.sql`).

**What.**
- A bucket's SELECT policy says, in SQL, **the same rule as the row policy of
  the table that points at the file** — usually by joining on the column that
  stores the path (`s.file_path = objects.name`) and repeating its
  conditions (`is_deleted = FALSE`, `is_public OR owner_id = auth.uid()`).
- **If the path column is written by the member** (here `file_path` —
  the insert policy checks only `author_id`), also require that the file
  sits in that row's author's folder
  (`(storage.foldername(objects.name))[1] = s.author_id::TEXT`). Otherwise
  anyone can point a row of their own at someone else's file and read it.
- Plus the uploader's own folder (`(storage.foldername(objects.name))[1] =
  auth.uid()::TEXT`), so an upload is never unreadable to its author.
- Index the path column the policy looks up.
- `auth.uid() IS NOT NULL` alone is never a read rule for a private bucket.
  It means "anyone with an account", and anyone can make one.

**Check.** `src/test/suggestion-files-policy.test.ts` replays every storage
policy in install order and fails if the blanket policy comes back. For a new
private bucket, add the same kind of test. On the live database, list every
`SELECT` / `ALL` policy on `storage.objects` — not only the ones with the
bucket's name, since permissive policies are OR'd — and read each `qual` next
to its table's row policy (m035's last query does this for one bucket).

---

## 34. `npm audit fix --force` may propose a DOWNGRADE — read the version before running it (v0.11.151)

**Why.** On 2026-12-20 the project had ~56 open Dependabot alerts. `npm audit`
offered, for four of them (`terser`, `@node-minify/terser`, `@opennextjs/aws`
and `@opennextjs/cloudflare` itself):

```
fix available via `npm audit fix --force`
  → @opennextjs/cloudflare@0.2.1
```

The project ran `@opennextjs/cloudflare@1.20.18` at the time (`1.21.2` from v0.11.151 on). **`0.2.1` is a downgrade of
more than a major version**, to a release from before the adapter supported the
project's Next.js version at all. `npm audit fix --force` would have taken it,
the Cloudflare build would have broken, and the break would have landed on the
one path that publishes the live site.

npm picks the newest version with no known advisory, and when the advisory is
in the newest line it will happily walk backwards. "Fix available" is not a
promise that the fix is forward.

**What.**
- Never run `npm audit fix --force` unreviewed. Run plain `npm audit fix`
  (semver-compatible only), then look at what is left.
- For each remaining advisory read the proposed version and compare it with the
  installed one. A proposal lower than what is installed is rejected, and the
  advisory is recorded in `docs/operational/deferred-work.md` instead.
- Judge a dev-only advisory by what it can reach. The test runner and the
  bundler never run on the live site; a bump that needs a coordinated major
  upgrade (vitest + `@vitejs/plugin-react` together) is its own piece of work,
  not something smuggled into another release.
- Whatever the audit says, the release is only safe once `npx tsc --noEmit`,
  `npm run lint`, `npm test` and `npm run build` all pass on the new lockfile.

**Check.** `npm ls @opennextjs/cloudflare` prints a 1.x version.

---

## 35. `CREATE OR REPLACE FUNCTION` replaces the WHOLE body — diff it, and read the migrations, not `schema.sql` (v0.11.155)

**Why.** `m034` set out to change one line of `handle_new_user()` — the
`username` placeholder — and restated the body without m003's
`EXCEPTION WHEN OTHERS` handler. Postgres has no notion of a partial change:
what the new body does not restate is gone, with no error and no warning. The
handler existed because every signup once failed; it was gone for eleven
releases, and **m034's own header says "Everything else in the function … is
unchanged from m018"** (§0.11.155-A).

The same release hit the other half of this twice over: two tests asserted the
`@handle` is derived from the email, which is what `db/schema.sql` says — and
which m034 changed in v0.11.143. **`db/schema.sql` is the starting point, not
the current definition.** The function that runs is whichever migration last
rewrote it.

**What.**
- A migration that rewrites a function **diffs the old body first**, and says
  in its header what changed *and what it deliberately kept*. Never retype a
  body from memory or from `schema.sql`.
- To learn what a function does today: `pg_get_functiondef` on the live
  database, or the newest `db/mNNN_*.sql` that touches it — in that order.
  `grep -l '<function name>' db/m*.sql | sort -V | tail -1`.
- A `CREATE OR REPLACE` in a migration that the operator may run **again**
  (m034 is re-run whenever a `profiles` column needs its grants rebuilt) makes
  every later fix to that function conditional on running after it. Say so in
  `RUN-ORDER.md`, in both files, and add a check to `verify-all-done.sql`.
- Check for a restored property by its **executable shape**, not a keyword:
  `pg_get_functiondef` returns the body's comments too, so
  `LIKE '%EXCEPTION%'` matches a comment that says "never remove this
  EXCEPTION block" — exactly what a copy-paste keeps while dropping the code
  (Convention #31).

**Check.** For any function a migration has rewritten more than once:

```sql
SELECT pg_get_functiondef('public.handle_new_user'::regproc) ~ 'EXCEPTION\s+WHEN\s+OTHERS';
```
