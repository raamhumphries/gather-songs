/**
 * src/test/profile-trigger.test.ts (v0.11.77)
 *
 * STUB. All tests in this file are `it.skip` for v0.11.77.
 *
 * What we WANT to verify:
 *   - When a new user signs up via Supabase Auth, the
 *     `handle_new_user()` trigger (defined in m003, updated in m018)
 *     fires and creates BOTH:
 *       (a) a row in `public.profiles` keyed by `auth.users.id`
 *       (b) a row in `public.profile_private` keyed by the same id
 *   - The two-row guarantee is what keeps `/map` and the profile
 *     editor from blowing up when reading the private partner table
 *     of a freshly-signed-up user.
 *
 * Why this is stubbed:
 *   - The trigger fires inside Supabase Postgres. We have no live
 *     dev Supabase instance attached to the test environment.
 *   - A pure mock of `auth.users` INSERT → triggered RLS-restricted
 *     row in two tables is brittle: it would just re-encode the
 *     trigger DDL into JavaScript and tell us nothing about what
 *     production actually does.
 *
 * HOW TO COMPLETE THESE — updated v0.11.153.
 *
 * The plan below this line used to say "create a dedicated
 * `gather-songs-test` project in Supabase and wire a service-role key".
 * **That plan was considered and rejected** (`docs/design/rls-tests.md`
 * §2): it needs an account resource, a secret in GitHub, and keeping two
 * live projects in step — which is why it sat undone for 75 releases.
 *
 * There is a database now, and no secret. `db/test/apply.sh` builds one
 * on a `postgres:16` service container from `db/test/harness.sql` plus
 * the project's own SQL, and the `rls` job in `.github/workflows/ci.yml`
 * already runs THIS FILE against it. So these three need no new
 * infrastructure at all — only bodies, written like the ones in
 * `rls-isolation.test.ts`: `withRollback` from `./helpers/db`, `seed()`
 * for two members (which inserts into `auth.users`, i.e. fires the very
 * trigger these assert on), and `hasDb` so the file still skips itself
 * on the owner's machine.
 *
 * They are items 10–12 of release 2 of 2; the list is at the foot of
 * `rls-isolation.test.ts`.
 */
import { describe, it } from 'vitest'

describe('handle_new_user trigger creates profile rows', () => {
  it.skip('seeds public.profiles AND public.profile_private (needs live Supabase)', () => {
    // Stub — see file docstring for what to implement.
  })

  it.skip('the seeded rows have matching id values (FK 1:1)', () => {
    // Stub — see file docstring.
  })

  it.skip('the trigger is idempotent on re-running (same user id no double-insert)', () => {
    // Stub — see file docstring. NOTE: the trigger fires on INSERT
    // into auth.users; double-firing would mean an auth glitch, but
    // the trigger uses INSERT ... ON CONFLICT DO NOTHING for safety.
  })
})
