/**
 * src/test/helpers/db.ts  (v0.11.153 — D-6)
 *
 * Talking to the test Postgres that `db/test/apply.sh` built.
 *
 * Every test here runs inside a transaction that is ROLLED BACK, so the
 * database is the same before and after and the tests do not depend on
 * each other or on their order.
 *
 * `hasDb` is false when `DATABASE_URL` is unset, which is every run on
 * the owner's machine — the RLS files skip themselves there, so
 * `npm test` locally behaves exactly as it did before this existed.
 */
import { Client } from 'pg'

export const DATABASE_URL = process.env.DATABASE_URL ?? ''
export const hasDb = DATABASE_URL.length > 0

/** One member in the seeded world. */
export interface SeededUser {
  id: string
  email: string
}

export interface Seed {
  a: SeededUser
  b: SeededUser
  publicSongOfB: string
  privateSongOfB: string
}

/**
 * Runs `fn` inside a transaction and rolls it back afterwards, whatever
 * happens. The rollback is the isolation: no cleanup to forget.
 */
export async function withRollback<T>(
  fn: (db: Db) => Promise<T>,
): Promise<T> {
  const client = new Client({ connectionString: DATABASE_URL })
  await client.connect()
  try {
    await client.query('BEGIN')
    return await fn(new Db(client))
  } finally {
    await client.query('ROLLBACK').catch(() => {})
    await client.end().catch(() => {})
  }
}

export class Db {
  constructor(private readonly client: Client) {}

  async query<R = Record<string, unknown>>(
    sql: string,
    params: unknown[] = [],
  ): Promise<R[]> {
    const res = await this.client.query(sql, params)
    return res.rows as R[]
  }

  /** The error a statement raises, or null if it succeeded. */
  async errorOf(sql: string, params: unknown[] = []): Promise<string | null> {
    try {
      await this.client.query(sql, params)
      return null
    } catch (err) {
      return (err as { code?: string; message?: string }).code
        ?? (err as Error).message
    }
  }

  /** Act as this member — the role and the JWT claim a request carries. */
  asUser(id: string) {
    // The ::uuid cast is required, not decoration: without it Postgres
    // cannot infer the parameter's type through the function call and
    // raises 42P18, "could not determine data type of parameter".
    return this.client.query('SELECT test.as_user($1::uuid)', [id])
  }

  /** Act as a signed-out visitor. */
  asGuest() {
    return this.client.query('SELECT test.as_guest()')
  }

  /** Back to the owner, for seeding and for restoring a dropped policy. */
  asOwner() {
    return this.client.query('SELECT test.as_owner()')
  }

  /**
   * Two members and two songs, created as the owner.
   *
   * Users are inserted into `auth.users`, so the `on_auth_user_created`
   * trigger seeds `profiles` and `profile_private` — the same path a real
   * signup takes, which is what `profile-trigger.test.ts` then asserts.
   */
  async seed(): Promise<Seed> {
    await this.asOwner()
    const mk = async (tag: string): Promise<SeededUser> => {
      const email = `${tag}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@test.invalid`
      const [row] = await this.query<{ id: string }>(
        `INSERT INTO auth.users (email, raw_user_meta_data)
         VALUES ($1::text, jsonb_build_object('display_name', $2::text))
         RETURNING id`,
        [email, tag],
      )
      return { id: row.id, email }
    }
    const a = await mk('alice')
    const b = await mk('bob')

    const song = async (owner: string, isPublic: boolean, title: string) => {
      const [row] = await this.query<{ id: string }>(
        `INSERT INTO songs (owner_id, title, is_public)
         VALUES ($1, $2, $3) RETURNING id`,
        [owner, title, isPublic],
      )
      return row.id
    }

    return {
      a,
      b,
      publicSongOfB: await song(b.id, true, 'שיר ציבורי של בוב'),
      privateSongOfB: await song(b.id, false, 'שיר פרטי של בוב'),
    }
  }
}
