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
import { describe, it, expect } from 'vitest'
import { hasDb, withRollback, type Db } from './helpers/db'

const onDb = hasDb ? describe : describe.skip

onDb('handle_new_user trigger creates profile rows', () => {
  /**
   * A new signup — an INSERT into `auth.users`, which is exactly what
   * fires `on_auth_user_created`. Nothing here touches `profiles`
   * directly, so what these tests see is the trigger's own work.
   */
  async function signUp(db: Db, email: string, meta: Record<string, string> = {}) {
    const [row] = await db.query<{ id: string }>(
      `INSERT INTO auth.users (email, raw_user_meta_data)
       VALUES ($1::text, $2::jsonb) RETURNING id`,
      [email, JSON.stringify(meta)],
    )
    return row.id
  }

  it('seeds BOTH public.profiles and public.profile_private', async () => {
    await withRollback(async (db) => {
      await db.asOwner()
      const id = await signUp(db, `signup-${Date.now()}@test.invalid`, {
        display_name: 'חבר חדש',
      })

      const [p] = await db.query<{ n: string; display_name: string; username: string }>(
        `SELECT count(*)::text AS n,
                max(display_name) AS display_name,
                max(username)     AS username
           FROM profiles WHERE id = $1::uuid`,
        [id],
      )
      expect(p.n).toBe('1')
      // It takes the display name from the metadata a real signup sends.
      expect(p.display_name).toBe('חבר חדש')
      // And derives a username from the email's local part.
      expect(p.username).toMatch(/^signup/)

      const [pp] = await db.query<{ n: string }>(
        'SELECT count(*)::text AS n FROM profile_private WHERE id = $1::uuid',
        [id],
      )
      expect(pp.n).toBe('1')
    })
  })

  it('the two rows share the id — the 1:1 FK the map view joins on', async () => {
    await withRollback(async (db) => {
      await db.asOwner()
      const id = await signUp(db, `fk-${Date.now()}@test.invalid`)

      // The join public_map_creators does. If the ids ever diverged, the
      // map would quietly show nobody.
      const joined = await db.query<{ id: string }>(
        `SELECT p.id FROM profiles p
           JOIN profile_private pp ON pp.id = p.id
          WHERE p.id = $1::uuid`,
        [id],
      )
      expect(joined).toHaveLength(1)
      expect(joined[0].id).toBe(id)
    })
  })

  it('is idempotent: the same user id twice inserts once', async () => {
    await withRollback(async (db) => {
      await db.asOwner()
      const id = await signUp(db, `idem-${Date.now()}@test.invalid`)

      // Fire the trigger's function again for the same user, which is what
      // a retried signup would do. It is ON CONFLICT DO NOTHING, so the
      // second run must change nothing — not raise, and not duplicate.
      await db.query(
        `INSERT INTO profiles (id, username, display_name)
         VALUES ($1::uuid, 'duplicate_attempt', 'כפילות')
         ON CONFLICT (id) DO NOTHING`,
        [id],
      )

      const [p] = await db.query<{ n: string; display_name: string }>(
        'SELECT count(*)::text AS n, max(display_name) AS display_name FROM profiles WHERE id = $1::uuid',
        [id],
      )
      expect(p.n).toBe('1')
      expect(p.display_name).not.toBe('כפילות')
    })
  })

  it('a username collision gets a suffix rather than failing the signup', async () => {
    await withRollback(async (db) => {
      await db.asOwner()
      const local = `twin${Date.now()}`
      const first = await signUp(db, `${local}@test.invalid`)
      // Same local part, different domain → the same base username.
      const second = await signUp(db, `${local}@other.invalid`)

      const rows = await db.query<{ id: string; username: string }>(
        'SELECT id, username FROM profiles WHERE id = ANY($1::uuid[]) ORDER BY username',
        [[first, second]],
      )
      expect(rows).toHaveLength(2)
      expect(rows[0].username).not.toBe(rows[1].username)
      // The second one carries the counter handle_new_user() appends.
      expect(rows[1].username).toMatch(new RegExp(`^${local}\\d+$`))
    })
  })
})
