/**
 * src/test/rls-isolation.test.ts  (v0.11.153 — D-6; stub since v0.11.77)
 *
 * RLS isolation between members, against a REAL Postgres.
 *
 * Why this matters more here than it would elsewhere: the browser talks
 * to Supabase with the anon key, so **RLS is the authorisation layer**
 * (`specs/product.md`, `CLAUDE.md`). 56 policies are the only thing
 * between one member's data and another's — and SEC-2 (v0.11.147) showed
 * what a hole in that layer looks like.
 *
 * These assertions were written as `it.skip` in v0.11.77 because they
 * need a database. They now have one: `db/test/apply.sh` builds it in CI
 * from `db/schema.sql` and every migration, unchanged, on a `postgres:16`
 * service container. The plan, and what this does NOT prove, are in
 * `docs/design/rls-tests.md`.
 *
 * Release 1 of 2 — three tests: one isolation, one view, and the
 * negative control. The remaining 13 follow.
 *
 * Locally `DATABASE_URL` is unset and the whole file skips, so
 * `npm test` on the owner's machine is unchanged.
 */
import { describe, it, expect } from 'vitest'
import { hasDb, withRollback } from './helpers/db'

const onDb = hasDb ? describe : describe.skip

onDb('RLS isolation across users', () => {
  it('a member cannot read another member\'s private song, and CAN read their public one', async () => {
    await withRollback(async (db) => {
      const { a, b, publicSongOfB, privateSongOfB } = await db.seed()

      await db.asUser(a.id)
      const visible = await db.query<{ id: string }>(
        'SELECT id FROM songs WHERE owner_id = $1',
        [b.id],
      )
      const ids = visible.map((r) => r.id)

      // Both halves matter. Without the second, a policy that hides
      // everything would pass the first and the site would be empty.
      expect(ids).toContain(publicSongOfB)
      expect(ids).not.toContain(privateSongOfB)

      // And the owner still sees their own private song.
      await db.asUser(b.id)
      const bSees = await db.query<{ id: string }>(
        'SELECT id FROM songs WHERE owner_id = $1',
        [b.id],
      )
      expect(bSees.map((r) => r.id)).toContain(privateSongOfB)
    })
  })

  it('public_map_creators shows only members who opted in with real coordinates', async () => {
    await withRollback(async (db) => {
      const { a, b } = await db.seed()

      // m018: the view joins profiles to profile_private and requires
      // `profiles.show_on_map` AND both coordinates. A opts in properly.
      await db.asOwner()
      await db.query('UPDATE profiles SET show_on_map = TRUE WHERE id = $1', [a.id])
      await db.query(
        `UPDATE profile_private SET map_lat = 32.0853, map_lng = 34.7818
         WHERE id = $1`,
        [a.id],
      )
      // B also opted in, but has no coordinates — the half that the old
      // application-side filter used to get wrong. Must not appear.
      await db.query('UPDATE profiles SET show_on_map = TRUE WHERE id = $1', [b.id])
      await db.query(
        'UPDATE profile_private SET map_lat = NULL, map_lng = NULL WHERE id = $1',
        [b.id],
      )

      await db.asGuest()
      const shown = await db.query<{ id: string }>(
        'SELECT id FROM public_map_creators',
      )
      const ids = shown.map((r) => r.id)
      expect(ids).toContain(a.id)
      expect(ids).not.toContain(b.id)
    })
  })

  /**
   * THE NEGATIVE CONTROL.
   *
   * Everything above passes if the policies work. It ALSO passes if the
   * harness quietly grants everyone BYPASSRLS, if `auth.uid()` returns
   * NULL and the queries happen to return nothing, or if `asUser` never
   * took effect — a suite that connects to a database and asserts
   * nothing looks exactly like a suite that works.
   *
   * v0.11.152 found precisely that failure mode in the documented link
   * check: a check that could not fail, quoted for two years as proof.
   * So this test drops a policy, proves the isolation above FAILS
   * without it, and puts it back (the ROLLBACK does that anyway).
   *
   * If this test ever fails, do not "fix" it — it means the other tests
   * stopped measuring anything.
   */
  it('the isolation test fails when the policy is removed (proving it tests the policy)', async () => {
    await withRollback(async (db) => {
      const { a, b, privateSongOfB } = await db.seed()

      // With the policy in place: hidden.
      await db.asUser(a.id)
      const before = await db.query<{ id: string }>(
        'SELECT id FROM songs WHERE id = $1',
        [privateSongOfB],
      )
      expect(before).toHaveLength(0)

      // Take the policy away, inside this transaction only.
      await db.asOwner()
      const policies = await db.query<{ policyname: string }>(
        `SELECT policyname FROM pg_policies
         WHERE schemaname = 'public' AND tablename = 'songs' AND cmd IN ('SELECT','ALL')`,
      )
      expect(policies.length).toBeGreaterThan(0)
      for (const p of policies) {
        await db.query(`DROP POLICY "${p.policyname}" ON songs`)
      }

      // Now the same read must expose it — otherwise the test above was
      // passing for some reason other than the policy.
      await db.asUser(a.id)
      const after = await db.query<{ id: string }>(
        'SELECT id FROM songs WHERE id = $1',
        [privateSongOfB],
      )
      expect(after).toHaveLength(1)
      expect(after[0].id).toBe(privateSongOfB)

      // And prove the switch itself works: a guest with no claim is not B.
      await db.asGuest()
      const whoami = await db.query<{ uid: string | null }>(
        'SELECT auth.uid() AS uid',
      )
      expect(whoami[0].uid).toBeNull()
      await db.asUser(b.id)
      const asB = await db.query<{ uid: string }>('SELECT auth.uid() AS uid')
      expect(asB[0].uid).toBe(b.id)
    })
  })
})

/**
 * Still to come in release 2 of 2, kept as names so the invariants stay
 * visible: A cannot SELECT or UPDATE B's `profile_private`; A cannot read
 * messages it is not party to; A cannot UPDATE B's profile, song or
 * suggestion; A cannot INSERT a `profiles` row under another id.
 */
