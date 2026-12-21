# RLS tests on a real Postgres — the plan

> **Status: DONE.** Approved by the owner on 2026-12-20 (two releases), built
> in **v0.11.153** (harness, CI job, three tests) and **v0.11.154** (the
> remaining invariants — 17 tests pass against Postgres 16 in CI).
>
> Kept as the record of why it was built this way. **§5 — what this does NOT
> prove — is still live and still true**: these tests measure the policies on
> the same engine the live database runs, not Supabase's own wiring of
> `auth.uid()`. §6 is the decision as it was put, and the owner chose two
> releases.

---

## 1. Why this is the biggest gap in the project

The project review of 2026-12-18 put it first: **16 security tests are written
but skipped.** They sit in `src/test/rls-isolation.test.ts` and
`src/test/profile-trigger.test.ts` as `it.skip` with empty bodies.

That matters more here than it would elsewhere, because of how this project is
built. `specs/product.md` and `CLAUDE.md` both say it plainly: **the browser
talks to Supabase with the anon key, so RLS is the authorisation layer.** There
are **56 `CREATE POLICY` statements** and **51 `SECURITY DEFINER` functions** in
`db/`. They are the only thing standing between one member's data and another's.

Everything else in the project is tested — 1,540 tests across 104 files. The
one layer that actually enforces security is tested by **assertions that never
run**. And it is not hypothetical: **SEC-2 (v0.11.147)** found a storage policy
that let any signed-in member read every attachment on the site, private songs
included. That bug lived in exactly the layer these tests would cover.

## 2. Why they were skipped, and why that reasoning is now out of date

The stubs say so themselves, and the reasoning was sound at the time:

> RLS is enforced by Postgres. Without a real Postgres with the project's RLS
> policies installed, we can't validate the policies' behaviour. Mocking RLS in
> JS would just re-implement the policies — circular validation.

That is right, and it is why they must not be faked. The stubs then propose:

> Same prerequisite as `profile-trigger.test.ts` — live `gather-songs-test`
> Supabase project with all migrations applied.

**This is the part that is out of date.** A second Supabase project means a
second account resource, a service-role key living in GitHub secrets, a
migration drift problem between two live projects, and a test suite that is
slow, networked and flaky. It is also why nobody has done it in 75 releases.

**There is a cheaper path that did not exist in the plan: run Postgres in CI.**
GitHub Actions service containers give a throwaway `postgres:16` per job. The
project has already proved this works — complex migrations were tested on "a
local PostgreSQL 16" before shipping (`CONTINUATION_PROMPT`, m029), with
`auth.uid()` and the roles stubbed.

| | Supabase test project | Postgres in CI |
|---|---|---|
| Cost | a second project on the account | **nothing** |
| Secrets | service-role key in GitHub secrets | **none** |
| Runs on Dependabot PRs | no (secrets unavailable) | **yes** |
| Speed | network round-trips | **local socket** |
| Drift | two live projects to keep in step | **schema.sql + migrations, every run** |
| Proves | Supabase's RLS | **Postgres's RLS — the same engine** |

The one thing the Supabase project would prove and this will not: that
PostgREST and GoTrue wire `auth.uid()` the way we assume. That is covered
separately, and honestly, in §5.

## 3. What would be built

**`db/test/harness.sql`** (new) — the stubs that let `db/schema.sql` run on a
plain Postgres:

- `CREATE SCHEMA auth; CREATE SCHEMA storage;`
- `auth.users` with the columns the schema's foreign keys need.
- `auth.uid()` reading `current_setting('request.jwt.claims')` exactly as
  Supabase does — so a test "becomes" a user by setting that one GUC, which is
  the same mechanism PostgREST uses.
- The `anon`, `authenticated` and `service_role` roles, and the storage tables
  the policies in `db/pol.sql` reference.

**`.github/workflows/ci.yml`** — a second job, `rls`, with a `postgres:16`
service container. It applies `harness.sql`, then `db/schema.sql`, then every
`db/mNNN_*.sql` in order, then runs the assertions. The existing `checks` job
is untouched.

**`src/test/rls-isolation.test.ts` and `profile-trigger.test.ts`** — the 16
`it.skip` bodies filled in, talking to `postgres://localhost` through `pg`
(one new devDependency), **skipped automatically when `DATABASE_URL` is not
set**, so `npm test` on the owner's machine behaves exactly as it does today.

That last point matters: this adds nothing to the local workflow. It only adds
a job in CI.

## 4. What the 16 tests would actually assert

Already written as names in the stubs; this is what each becomes.

**Isolation** — with A's JWT set, A cannot:
- SELECT B's `profile_private` columns (the v0.11.74 hardening)
- UPDATE B's `profile_private`
- SELECT B's songs where `is_public = false`
- SELECT messages where A is neither sender nor recipient
- UPDATE B's profile, song or suggestion
- INSERT a `profiles` row with an id that is not A's

**And can** — the other half, which is what makes the first half meaningful:
- SELECT B's **public** songs
- SELECT its own rows everywhere

**Views and triggers**
- `public_map_creators` returns only opt-in members with valid coordinates
- the `auth.users` trigger seeds `profiles` **and** `profile_private`
- the seeded rows share an id (the 1:1 FK)
- the trigger is idempotent — the same user id twice inserts once

**A negative control.** One test that **asserts a policy's absence is caught**:
drop a policy, prove the isolation test fails, restore it. Without this the
whole job can silently degrade to "connected to a database and asserted
nothing" — the exact failure mode v0.11.152 found in the link check, where a
check that could never fail was being quoted as evidence.

## 5. What this will NOT prove, said plainly

- **Not that Supabase's PostgREST and GoTrue set the JWT claim as assumed.**
  The harness sets `request.jwt.claims` the way Supabase documents, but it is
  our assumption being tested against itself. The live site is the only proof
  of that, and the `CHK` checks on the status board are how it gets made.
- **Not storage policies end-to-end.** `storage.objects` can be stubbed and its
  policies exercised, but the bucket behaviour around them is Supabase's.
  SEC-2's fix is covered by `suggestion-files-policy.test.ts` reading the SQL;
  this would add the row-level half.
- **Not performance.** RLS has a cost at scale; this says nothing about it.

## 6. The decision

**What I need from you is a yes or a no, and one choice if yes.**

The work is **medium** — roughly a full session: the harness is the fiddly part
(getting `db/schema.sql` to apply cleanly on a bare Postgres), the 16 tests
themselves are straightforward once it does. It touches no application code and
nothing that can reach the live site: worst case the new CI job fails and gets
removed.

**The choice, if yes:** do it in one release, or in two —

- **One release.** Harness, job, all 16 tests, negative control.
- **Two.** First the harness, the CI job and **three** tests (one isolation,
  one view, the negative control) — enough to prove the approach works and to
  see it fail on a dropped policy. Then the remaining 13. Slower, but if the
  harness turns out to be a swamp, you find out after a small release instead
  of a large one.

I would pick **two**, because the risky part is the harness and nothing else,
and a small first release makes that risk cheap.

**If no** — that is a reasonable answer too. The tests have been skipped for 75
releases and the site has not been breached; the policies are reviewed by the
`code-reviewer` on every change, and Convention #25 and #32 cover the patterns.
In that case I would like to replace the stubs' "To complete this test" section
with the reason they are staying skipped, so the next session does not re-plan
this from scratch.
