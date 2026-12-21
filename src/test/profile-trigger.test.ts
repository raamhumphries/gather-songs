/**
 * src/test/profile-trigger.test.ts (v0.11.77)
 *
 * WRITTEN in v0.11.154. (A stub from v0.11.77 until then — the text below
 * is kept because it explains why it stayed one for 77 releases.)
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
 * HOW THESE WERE COMPLETED — v0.11.153 built the machinery, v0.11.154 the
 * bodies.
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
 * These are items 10–12 of the D-6 contract, plus a fourth on handle
 * collisions; the full list is at the foot of `rls-isolation.test.ts`.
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

      // And the @handle is a NEUTRAL PLACEHOLDER, deliberately not derived
      // from the email. That is U-9 / m034 (v0.11.143): the member chooses
      // their own handle, and `user_…` is the shape the m034 CHECK uses to
      // recognise "never chosen" and prompt for one.
      //
      // The first draft of this test asserted the OLD behaviour — a handle
      // taken from the email's local part — and failed here. It was reading
      // handle_new_user() as schema.sql defines it, before m034 replaces it.
      // Worth remembering: the function a migration last rewrote is the one
      // that runs.
      expect(p.username).toMatch(/^user_[0-9a-f]{8}$/)
      expect(p.username).not.toContain('signup')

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

  it('is idempotent: firing the trigger twice for one user inserts once', async () => {
    await withRollback(async (db) => {
      await db.asOwner()
      const id = await signUp(db, `idem-${Date.now()}@test.invalid`, {
        display_name: 'מקורי',
      })

      // Re-enter handle_new_user() ITSELF for a user that already has a
      // profile. A scratch table shaped like auth.users carries the same
      // trigger, so inserting the existing id makes the function hit its
      // own ON CONFLICT — which is the invariant being tested.
      //
      // The first draft ran the test's own `INSERT … ON CONFLICT DO
      // NOTHING` instead, which never re-entered the function at all: it
      // asserted that Postgres implements ON CONFLICT. Deleting the clause
      // from m034 would have left it green.
      await db.query(`
        CREATE TEMP TABLE retry_users (LIKE auth.users INCLUDING DEFAULTS);
        CREATE TRIGGER retry_trigger AFTER INSERT ON retry_users
          FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
      `)
      await db.query(
        `INSERT INTO retry_users (id, email, raw_user_meta_data)
         VALUES ($1::uuid, 'retry@test.invalid', '{"display_name":"כפילות"}'::jsonb)`,
        [id],
      )

      const [p] = await db.query<{ n: string; display_name: string }>(
        'SELECT count(*)::text AS n, max(display_name) AS display_name FROM profiles WHERE id = $1::uuid',
        [id],
      )
      expect(p.n).toBe('1')
      // The second run did not overwrite the first.
      expect(p.display_name).toBe('מקורי')

      const [pp] = await db.query<{ n: string }>(
        'SELECT count(*)::text AS n FROM profile_private WHERE id = $1::uuid',
        [id],
      )
      expect(pp.n).toBe('1')
    })
  })

  it('two signups from the same email local part still get distinct handles', async () => {
    await withRollback(async (db) => {
      await db.asOwner()
      const local = `twin${Date.now()}`
      const first = await signUp(db, `${local}@test.invalid`)
      const second = await signUp(db, `${local}@other.invalid`)

      const rows = await db.query<{ username: string }>(
        'SELECT username FROM profiles WHERE id = ANY($1::uuid[])',
        [[first, second]],
      )
      expect(rows).toHaveLength(2)
      // `username` is UNIQUE, and since m034 the placeholder is built from
      // the user's uuid rather than the email — so two people with the same
      // local part cannot collide, and neither signup can fail on it. Before
      // m034 this was the collision-counter path; it is now unreachable, and
      // the invariant worth holding is simply that both signups succeeded
      // with handles of their own.
      expect(rows[0].username).not.toBe(rows[1].username)
      for (const r of rows) expect(r.username).toMatch(/^user_[0-9a-f]{8}$/)
    })
  })
})
