/**
 * src/test/rls-isolation.test.ts (v0.11.77)
 *
 * STUB. All tests in this file are `it.skip` for v0.11.77.
 *
 * What we WANT to verify:
 *   - User A cannot SELECT `profile_private` columns of User B
 *     (the v0.11.74 RLS hardening — owner-only USING clause).
 *   - User A cannot SELECT songs where `is_public=false` AND
 *     `owner_id != A.id`.
 *   - User A cannot SELECT messages where neither `sender_id`
 *     nor `recipient_id` equals `A.id`.
 *   - User A cannot UPDATE another user's profile, song, etc.
 *     (the RLS WITH CHECK clause).
 *   - User A cannot INSERT into `profiles.id` other than their
 *     own auth user id.
 *
 * Why this is stubbed:
 *   - RLS is enforced by Postgres. Without a real Postgres with
 *     the project's RLS policies installed, we can't validate the
 *     policies' behaviour. Mocking RLS in JS would just re-implement
 *     the policies — circular validation.
 *   - The supabase-js client masks the difference between
 *     "row doesn't exist" and "RLS denied SELECT" (both come back
 *     as empty array). The distinction is only visible at the
 *     Postgres `pg_*_inspect` system catalogues or via the raw
 *     PostgREST `Range-Unit: count` header — not via the JS client.
 *     A meaningful RLS test needs direct DB access.
 *
 * To complete this test (v0.11.78 or later):
 *   1. Same prerequisite as `profile-trigger.test.ts` — live
 *      `gather-songs-test` Supabase project with all migrations
 *      applied.
 *   2. Use the service-role key (server-side) to seed two test
 *      users + the data they own (profile + private + a public
 *      song + a private song + a message between them).
 *   3. Spin up ANON-key clients for each user (via the supabase-js
 *      `signInWithPassword` flow) and run the cross-user assertions
 *      listed in the docstring above.
 *   4. Tear-down deletes the test users (cascade handles owned rows).
 *
 * Until then, the explicit `it.skip` keeps these assertions
 * documented at the test level — a future contributor can see at
 * a glance which invariants the project considers load-bearing
 * for RLS, without having to dig through `db/pol.sql` + `m*.sql`.
 */
import { describe, it } from 'vitest'

describe('RLS isolation across users', () => {
  describe('profile_private (the v0.11.74 hardening)', () => {
    it.skip('user A cannot SELECT user B private columns (needs live DB)', () => {
      // Stub.
    })

    it.skip('user A cannot UPDATE user B private columns', () => {
      // Stub.
    })

    it.skip('public_map_creators view returns only opt-in users with valid coords', () => {
      // Stub. View is defined in m018.
    })
  })

  describe('songs', () => {
    it.skip('user A cannot SELECT user B private songs', () => {
      // Stub. Private = `is_public=false`.
    })

    it.skip('user A can SELECT user B PUBLIC songs', () => {
      // Stub. Public = `is_public=true`.
    })

    it.skip('user A cannot UPDATE user B song fields (any column)', () => {
      // Stub. Should pass for both public and private songs.
    })

    it.skip('user A cannot DELETE user B songs', () => {
      // Stub.
    })

    it.skip('immutable columns reject UPDATE even by owner', () => {
      // Stub. m009 locks: id, owner_id, created_at, contract_type.
      // Test: owner A tries to UPDATE these → policy denies via trigger.
    })
  })

  describe('messages', () => {
    it.skip('user A cannot SELECT messages where neither sender nor recipient', () => {
      // Stub.
    })

    it.skip('user A can SELECT messages where A is sender OR recipient', () => {
      // Stub.
    })
  })

  describe('profiles', () => {
    it.skip('any anon caller CAN SELECT every profile (public-by-design columns only)', () => {
      // Stub. v0.11.74 design: profiles table holds only public columns;
      // privacy-sensitive data moved to profile_private. So a USING(true)
      // policy is correct here.
    })

    it.skip('user A cannot UPDATE user B profile', () => {
      // Stub.
    })

    it.skip('user A cannot INSERT profiles.id != auth.uid()', () => {
      // Stub. The handle_new_user trigger creates the row; explicit
      // INSERT from user code should be rejected.
    })
  })
})
