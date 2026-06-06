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
 * To complete this test (v0.11.78 or later):
 *   1. Create a dedicated `gather-songs-test` project in Supabase
 *      (or use Supabase Local Dev — see `.ai-context.md` Open
 *      Issues).
 *   2. Run all of `db/m*.sql` against it.
 *   3. Add a test that:
 *        - Inserts a user via `supabase.auth.admin.createUser(...)`
 *          (requires the service-role key — server-side only).
 *        - SELECT-counts both target tables; expects exactly 1
 *          row each, with `id` matching the auth user id.
 *        - Cleans up by deleting the auth user (cascade should
 *          take care of the profile rows).
 *   4. Wire env vars `TEST_SUPABASE_URL` / `TEST_SUPABASE_SERVICE_KEY`
 *      via a `.env.test` file (gitignored), loaded by the Vitest
 *      setup file.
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
