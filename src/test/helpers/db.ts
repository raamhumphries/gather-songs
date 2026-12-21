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
  /** Alice — the member most tests act as. */
  a: SeededUser
  /** Bob — owns the songs, and is the other end of the conversation. */
  b: SeededUser
  /** Carol — a third member, party to nothing. The outsider every
   *  "cannot read" test needs: without her, "A cannot see B's thing"
   *  can be satisfied by A simply being the wrong one of two. */
  c: SeededUser
  publicSongOfB: string
  privateSongOfB: string
  /** A message from A to B — neither sender nor recipient is Carol. */
  messageAtoB: string
  /** A suggestion by A on B's PRIVATE song, carrying a file. The SEC-2
   *  shape: the file is as private as the row it belongs to. */
  suggestionOfA: { id: string; filePath: string }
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
    try {
      const res = await this.client.query(sql, params)
      return res.rows as R[]
    } catch (err) {
      // vitest serialises a pg error without its message, which cost two
      // CI rounds of guessing. Re-throw something readable.
      const e = err as { code?: string; message?: string }
      throw new Error(
        `${e.code ?? 'error'}: ${e.message ?? String(err)}\n  in: ${sql.trim().slice(0, 160)}`,
      )
    }
  }

  /**
   * The error a statement raises, or null if it succeeded.
   *
   * Wrapped in a SAVEPOINT, which is not optional: in Postgres a raised
   * statement aborts the whole transaction, so without this the FIRST
   * expected error would make every later statement in the test return
   * 25P02 "current transaction is aborted" — reading as a mystery
   * failure rather than as the result the test was asking for. Release 2
   * leans on this for the WITH CHECK cases (an RLS-blocked INSERT raises
   * 42501; a blocked SELECT or UPDATE just returns nothing).
   */
  async errorOf(sql: string, params: unknown[] = []): Promise<string | null> {
    await this.client.query('SAVEPOINT errorof')
    try {
      await this.client.query(sql, params)
      await this.client.query('RELEASE SAVEPOINT errorof')
      return null
    } catch (err) {
      await this.client.query('ROLLBACK TO SAVEPOINT errorof')
      return (err as { code?: string; message?: string }).code
        ?? (err as Error).message
    }
  }

  /**
   * Switching role is done HERE, from the client, not in a SQL helper.
   *
   * The connection's session user is the database owner, and only the
   * session user may switch to an arbitrary role. Once a test has become
   * `authenticated`, that role cannot SET ROLE anon — so every switch
   * RESETs first. A SECURITY DEFINER helper looked tidier and cost two CI
   * rounds: role changes inside one do not behave the way they read.
   */
  private async becomeRole(role: string | null, claims: string) {
    await this.client.query('RESET ROLE')
    await this.client.query('SELECT set_config($1, $2, true)', [
      'request.jwt.claims',
      claims,
    ])
    if (role) await this.client.query(`SET LOCAL ROLE ${role}`)
  }

  /** Act as this member — the role and the JWT claim a request carries. */
  asUser(id: string) {
    return this.becomeRole(
      'authenticated',
      JSON.stringify({ sub: id, role: 'authenticated' }),
    )
  }

  /** Act as a signed-out visitor: the anon role, no claims. */
  asGuest() {
    return this.becomeRole('anon', '')
  }

  /** Back to the owner, for seeding and for dropping a policy. */
  asOwner() {
    return this.becomeRole(null, '')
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
    const c = await mk('carol')

    const song = async (owner: string, isPublic: boolean, title: string) => {
      const [row] = await this.query<{ id: string }>(
        `INSERT INTO songs (owner_id, title, is_public)
         VALUES ($1, $2, $3) RETURNING id`,
        [owner, title, isPublic],
      )
      return row.id
    }

    // Prove the signup trigger produced what every test here builds on.
    //
    // The reason this guard was first written is itself a cautionary tale:
    // "handle_new_user() ends in EXCEPTION WHEN OTHERS → RAISE WARNING, so a
    // broken trigger leaves auth.users populated and profiles empty". True of
    // the version in db/schema.sql, m003 and m018 — and NOT of m034's, which
    // is the one that runs and has no EXCEPTION block at all (that is D-8 in
    // deferred-work). Today a trigger failure aborts the INSERT and the seed
    // throws by itself. The guard stays because it is cheap, it keeps working
    // whichever way D-8 is decided, and a seed that silently produces nothing
    // would make every assertion below meaningless.
    const seeded = await this.query<{ n: string }>(
      'SELECT count(*)::text AS n FROM profiles WHERE id = ANY($1::uuid[])',
      [[a.id, b.id, c.id]],
    )
    if (seeded[0].n !== '3') {
      throw new Error(
        `seed: the signup trigger seeded ${seeded[0].n} of 3 profiles — ` +
          'handle_new_user() swallowed an error, so every test here would ' +
          'be asserting against an empty database',
      )
    }

    const publicSongOfB = await song(b.id, true, 'שיר ציבורי של בוב')
    const privateSongOfB = await song(b.id, false, 'שיר פרטי של בוב')

    const [msg] = await this.query<{ id: string }>(
      `INSERT INTO messages (sender_id, recipient_id, content)
       VALUES ($1::uuid, $2::uuid, $3::text) RETURNING id`,
      [a.id, b.id, 'הי בוב, יש לי רעיון לשיר'],
    )

    // The file path follows the real convention the storage policies read:
    // the FIRST folder is the uploader's id, which is what
    // `(storage.foldername(name))[1] = auth.uid()::TEXT` matches.
    const filePath = `${a.id}/${privateSongOfB}/demo.mp3`
    const [sug] = await this.query<{ id: string }>(
      `INSERT INTO song_suggestions (song_id, author_id, suggestion_type, content, file_path)
       VALUES ($1::uuid, $2::uuid, 'file', $3::text, $4::text) RETURNING id`,
      [privateSongOfB, a.id, 'הקלטתי גרסה', filePath],
    )
    await this.query(
      `INSERT INTO storage.objects (bucket_id, name, owner)
       VALUES ('suggestion-files', $1::text, $2::uuid)`,
      [filePath, a.id],
    )

    return {
      a,
      b,
      c,
      publicSongOfB,
      privateSongOfB,
      messageAtoB: msg.id,
      suggestionOfA: { id: sug.id, filePath },
    }
  }
}
