/**
 * src/test/rls-isolation.test.ts  (v0.11.153 — D-6; stub since v0.11.77)
 *
 * RLS isolation between members, against a REAL Postgres.
 *
 * Why this matters more here than it would elsewhere: the browser talks
 * to Supabase with the anon key, so **RLS is the authorisation layer**
 * (`specs/product.md`, `CLAUDE.md`). 98 policies are the only thing
 * between one member's data and another's — and SEC-2 (v0.11.147) showed
 * what a hole in that layer looks like.
 *
 * These assertions were written as `it.skip` in v0.11.77 because they
 * need a database. They now have one: `db/test/apply.sh` builds it in CI
 * from `db/schema.sql` and every migration, unchanged, on a `postgres:16`
 * service container. The plan, and what this does NOT prove, are in
 * `docs/design/rls-tests.md`.
 *
 * COMPLETE since v0.11.154: all of them run. v0.11.153 built the harness
 * and the first three (one isolation, one view, the negative control);
 * v0.11.154 filled in the rest.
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
   * seed silently created nothing, if `asUser` never took effect, or if
   * the query was wrong — a suite that asserts emptiness looks exactly
   * like a suite that works. v0.11.152 found that failure mode in the
   * documented link check: a check that could not fail, quoted as proof.
   *
   * So this proves the hiding comes from RLS, and from the policy's
   * CONDITION, by making the row appear twice over:
   *
   *   1. turn RLS off on the table  → the row appears
   *   2. turn it back on, replace the policy with `USING (true)`
   *                                 → the row appears again
   *
   * The first attempt at this test dropped the policy instead, and was
   * wrong: with RLS enabled and no policy left, Postgres denies
   * everything, so the row stayed hidden and the control "passed" for
   * the opposite of the intended reason. That is exactly the trap this
   * test exists to catch, and it caught itself.
   *
   * If this ever fails, do not "fix" it — it means the tests above
   * stopped measuring the policies.
   */
  it('the private song IS visible once RLS, and then the policy condition, is taken away', async () => {
    await withRollback(async (db) => {
      const { a, b, privateSongOfB } = await db.seed()

      const aSees = async () => {
        await db.asUser(a.id)
        return db.query<{ id: string }>('SELECT id FROM songs WHERE id = $1', [
          privateSongOfB,
        ])
      }

      // As it ships: hidden.
      expect(await aSees()).toHaveLength(0)

      // 1. RLS off — if the row still does not appear, the test above was
      //    passing for some reason other than row-level security.
      //    NOTE: this takes an ACCESS EXCLUSIVE lock on `songs` until the
      //    rollback, and since v0.11.154 a second DB file (profile-trigger)
      //    does run in a parallel worker. Checked: that file never touches
      //    `songs`, so nothing contends. A future DB test file that reads
      //    `songs` would wait out the job timeout — give this job
      //    `fileParallelism: false` then.
      await db.asOwner()
      await db.query('ALTER TABLE songs DISABLE ROW LEVEL SECURITY')
      expect(await aSees()).toHaveLength(1)

      // 2. RLS back on, and a policy that allows everything. Now it is the
      //    CONDITION being tested, not merely whether RLS is enabled.
      await db.asOwner()
      await db.query('ALTER TABLE songs ENABLE ROW LEVEL SECURITY')
      expect(await aSees()).toHaveLength(0)

      await db.asOwner()
      const policies = await db.query<{ policyname: string }>(
        `SELECT policyname FROM pg_policies
         WHERE schemaname = 'public' AND tablename = 'songs' AND cmd IN ('SELECT','ALL')`,
      )
      expect(policies.length).toBeGreaterThan(0)
      for (const p of policies) {
        await db.query(`DROP POLICY "${p.policyname}" ON songs`)
      }
      await db.query(
        'CREATE POLICY "negative_control_allow_all" ON songs FOR SELECT USING (true)',
      )
      expect(await aSees()).toHaveLength(1)

      // And the role switch itself is real: a guest is nobody, A is A.
      await db.asGuest()
      expect(
        (await db.query<{ uid: string | null }>('SELECT auth.uid() AS uid'))[0].uid,
      ).toBeNull()
      await db.asUser(b.id)
      expect(
        (await db.query<{ uid: string }>('SELECT auth.uid() AS uid'))[0].uid,
      ).toBe(b.id)
    })
  })

  // ────────────────────────────────────────────────────────────
  // Release 2 of 2 — the remaining invariants.
  //
  // Every DENY test below has Carol in it, or a positive half beside it.
  // "A cannot see B's thing" is weak on its own: it is satisfied by A
  // simply being the wrong one of two, by an empty seed, or by a grant
  // the harness got wrong. The negative control above guards the shape;
  // these guard themselves.
  // ────────────────────────────────────────────────────────────

  describe("profile_private — the v0.11.74 hardening", () => {
    it('a member reads only their own private row, and an outsider reads none', async () => {
      await withRollback(async (db) => {
        const { a, b, c } = await db.seed()
        await db.asOwner()
        await db.query(
          "UPDATE profile_private SET phone = '050-0000000' WHERE id = $1::uuid",
          [b.id],
        )

        await db.asUser(b.id)
        const own = await db.query<{ phone: string | null }>(
          'SELECT phone FROM profile_private WHERE id = $1::uuid',
          [b.id],
        )
        expect(own).toHaveLength(1)
        expect(own[0].phone).toBe('050-0000000')

        for (const other of [a, c]) {
          await db.asUser(other.id)
          expect(
            await db.query('SELECT id FROM profile_private WHERE id = $1::uuid', [b.id]),
          ).toHaveLength(0)
        }

        await db.asGuest()
        expect(await db.query('SELECT id FROM profile_private')).toHaveLength(0)
      })
    })

    it("a member cannot UPDATE another member's private row", async () => {
      await withRollback(async (db) => {
        const { a, b } = await db.seed()

        await db.asUser(a.id)
        // RLS does not raise on a blocked UPDATE — it matches no rows.
        // Asserting the error would pass for the wrong reason.
        await db.query(
          "UPDATE profile_private SET phone = '050-9999999' WHERE id = $1::uuid",
          [b.id],
        )

        await db.asOwner()
        const [row] = await db.query<{ phone: string | null }>(
          'SELECT phone FROM profile_private WHERE id = $1::uuid',
          [b.id],
        )
        expect(row.phone).toBeNull()

        // And the same statement DOES work on one's own row, so the test
        // above is not passing because the UPDATE was broken.
        await db.asUser(b.id)
        await db.query(
          "UPDATE profile_private SET phone = '050-1111111' WHERE id = $1::uuid",
          [b.id],
        )
        await db.asOwner()
        expect(
          (
            await db.query<{ phone: string }>(
              'SELECT phone FROM profile_private WHERE id = $1::uuid',
              [b.id],
            )
          )[0].phone,
        ).toBe('050-1111111')
      })
    })
  })

  describe('profiles', () => {
    it('a guest CAN read every profile — the public-by-design half', async () => {
      await withRollback(async (db) => {
        const { a, b, c } = await db.seed()
        await db.asGuest()
        // Reads real columns, not just `id`: a column-level SELECT revoke
        // (m034 did exactly that for UPDATE) would otherwise slip past.
        const rows = await db.query<{ id: string; username: string; display_name: string }>(
          'SELECT id, username, display_name FROM profiles WHERE id = ANY($1::uuid[])',
          [[a.id, b.id, c.id]],
        )
        expect(rows.map((r) => r.id).sort()).toEqual([a.id, b.id, c.id].sort())
        for (const r of rows) expect(r.username).toMatch(/^user_/)
      })
    })

    it('a member cannot INSERT a profile row under another id', async () => {
      await withRollback(async (db) => {
        const { a } = await db.seed()
        await db.asUser(a.id)
        // A WITH CHECK violation DOES raise — 42501.
        expect(
          await db.errorOf(
            `INSERT INTO profiles (id, username, display_name)
             VALUES (gen_random_uuid(), 'stolen', 'מתחזה')`,
          ),
        ).toBe('42501')

        // 42501 is also what a MISSING `profiles_insert_own` would give,
        // so prove the policy exists and admits the right row: A's own id
        // is accepted (the ON CONFLICT makes it a no-op, since the signup
        // trigger already seeded it).
        expect(
          await db.errorOf(
            `INSERT INTO profiles (id, username, display_name)
             VALUES ($1::uuid, 'alice_again', 'אליס')
             ON CONFLICT (id) DO NOTHING`,
            [a.id],
          ),
        ).toBeNull()
      })
    })

    it("a member cannot UPDATE another member's profile — but CAN their own", async () => {
      await withRollback(async (db) => {
        const { a, b } = await db.seed()
        const nameOf = async (id: string) => {
          await db.asGuest()
          return (
            await db.query<{ display_name: string }>(
              'SELECT display_name FROM profiles WHERE id = $1::uuid',
              [id],
            )
          )[0].display_name
        }

        await db.asUser(a.id)
        await db.query(
          "UPDATE profiles SET display_name = 'נחטף' WHERE id = $1::uuid",
          [b.id],
        )
        expect(await nameOf(b.id)).not.toBe('נחטף')

        // The own-row half is not decoration. Without it, deleting
        // `profiles_update_own` outright — which breaks the whole profile
        // editor — leaves this test green, and nothing else in the suite
        // mentions that policy.
        await db.asUser(b.id)
        await db.query(
          "UPDATE profiles SET display_name = 'בוב החדש' WHERE id = $1::uuid",
          [b.id],
        )
        expect(await nameOf(b.id)).toBe('בוב החדש')
      })
    })
  })

  describe('songs', () => {
    it("a member cannot UPDATE or DELETE another member's song", async () => {
      await withRollback(async (db) => {
        const { a, publicSongOfB } = await db.seed()

        await db.asUser(a.id)
        await db.query("UPDATE songs SET title = 'נגנב' WHERE id = $1::uuid", [
          publicSongOfB,
        ])
        await db.query('DELETE FROM songs WHERE id = $1::uuid', [publicSongOfB])

        await db.asOwner()
        const rows = await db.query<{ title: string }>(
          'SELECT title FROM songs WHERE id = $1::uuid',
          [publicSongOfB],
        )
        expect(rows).toHaveLength(1)
        expect(rows[0].title).not.toBe('נגנב')
      })
    })

    it('the immutable columns hold even against the owner (m009)', async () => {
      await withRollback(async (db) => {
        const { a, b, publicSongOfB } = await db.seed()

        // m009's trigger RESTORES silently rather than raising, so the
        // assertion is on the value, not on an error. Asserting a throw
        // here would fail against a working lock.
        await db.asUser(b.id)
        await db.query(
          `UPDATE songs
              SET owner_id = $1::uuid,
                  created_at = NOW() - INTERVAL '10 years',
                  title = 'שם חדש מותר'
            WHERE id = $2::uuid`,
          [a.id, publicSongOfB],
        )

        await db.asOwner()
        const [row] = await db.query<{ owner_id: string; created_at: Date; title: string }>(
          'SELECT owner_id, created_at, title FROM songs WHERE id = $1::uuid',
          [publicSongOfB],
        )
        expect(row.owner_id).toBe(b.id)
        expect(new Date(row.created_at).getFullYear()).toBeGreaterThan(2020)
        // The mutable column in the SAME statement did change — so the
        // test is not passing because the UPDATE never ran.
        expect(row.title).toBe('שם חדש מותר')
      })
    })
  })

  describe('song_suggestions', () => {
    it("a member cannot UPDATE another member's suggestion", async () => {
      await withRollback(async (db) => {
        const { c, suggestionOfA } = await db.seed()

        await db.asUser(c.id)
        await db.query(
          "UPDATE song_suggestions SET content = 'נחטף' WHERE id = $1::uuid",
          [suggestionOfA.id],
        )

        await db.asOwner()
        expect(
          (
            await db.query<{ content: string }>(
              'SELECT content FROM song_suggestions WHERE id = $1::uuid',
              [suggestionOfA.id],
            )
          )[0].content,
        ).not.toBe('נחטף')
      })
    })
  })

  describe('messages', () => {
    it('both parties read the conversation; an outsider reads nothing', async () => {
      await withRollback(async (db) => {
        const { a, b, c, messageAtoB } = await db.seed()

        // The ALLOW half first: if this breaks, the chat is broken.
        for (const party of [a, b]) {
          await db.asUser(party.id)
          expect(
            await db.query('SELECT id FROM messages WHERE id = $1::uuid', [messageAtoB]),
          ).toHaveLength(1)
        }

        // Carol is neither sender nor recipient.
        await db.asUser(c.id)
        expect(await db.query('SELECT id FROM messages')).toHaveLength(0)

        await db.asGuest()
        expect(await db.query('SELECT id FROM messages')).toHaveLength(0)
      })
    })
  })

  describe('suggestion files — the SEC-2 regression (m035)', () => {
    it('the author and the song owner reach the file; another member does not', async () => {
      await withRollback(async (db) => {
        const { a, b, c, suggestionOfA } = await db.seed()
        const reach = async (id: string) => {
          await db.asUser(id)
          return db.query<{ name: string }>(
            "SELECT name FROM storage.objects WHERE bucket_id = 'suggestion-files'",
          )
        }

        // The author uploaded it; the owner of the song it is attached to
        // must be able to hear it. Both halves are the feature.
        expect(await reach(a.id)).toHaveLength(1)
        expect((await reach(b.id))[0].name).toBe(suggestionOfA.filePath)

        // Carol is a signed-in member with no relationship to either.
        // Before m035 the policy was `auth.uid() IS NOT NULL` and she
        // could read — and list — every attachment on the site.
        expect(await reach(c.id)).toHaveLength(0)

        await db.asGuest()
        expect(
          await db.query("SELECT name FROM storage.objects WHERE bucket_id = 'suggestion-files'"),
        ).toHaveLength(0)
      })
    })

    it('soft-deleting the suggestion takes the file with it', async () => {
      await withRollback(async (db) => {
        const { a, b, suggestionOfA } = await db.seed()

        await db.asUser(b.id)
        expect(
          await db.query("SELECT name FROM storage.objects WHERE bucket_id = 'suggestion-files'"),
        ).toHaveLength(1)

        // THE FINDING, ASSERTED. A is the author, and cannot soft-delete
        // their own suggestion: the UPDATE matches no rows. Documenting it
        // only in prose would let the policy drift back without any test
        // noticing, and the deferred-work entry would quietly become false.
        await db.asUser(a.id)
        expect(
          await db.query(
            'UPDATE song_suggestions SET is_deleted = TRUE WHERE id = $1::uuid RETURNING id',
            [suggestionOfA.id],
          ),
        ).toHaveLength(0)

        // Soft-deleted as the OWNER, not as the author, and that is not a
        // shortcut — it is the finding above.
        //
        // `song_suggestions_select` is `is_deleted = false AND EXISTS (the
        // song is public OR mine)`. It has no `author_id = auth.uid()`
        // branch, so once a song goes private the person who wrote a
        // suggestion on it can no longer SELECT their own row — and an
        // UPDATE whose WHERE reads the row therefore matches nothing. A
        // cannot soft-delete their own suggestion here. That is reachable
        // in the product (B unpublishes a song after A commented), and it
        // is recorded in `deferred-work.md` for the owner to decide on.
        //
        // This test is about the STORAGE policy, so it does the soft-delete
        // the way that works today and leaves the row question to that
        // decision.
        await db.asOwner()
        await db.query(
          'UPDATE song_suggestions SET is_deleted = TRUE WHERE id = $1::uuid',
          [suggestionOfA.id],
        )

        // Prove the soft-delete actually landed before asserting what it
        // caused. Without this the failure could equally have meant "the
        // storage policy ignores is_deleted" or "the UPDATE matched no
        // rows" — two very different bugs, and it was the second.
        await db.asOwner()
        const [row] = await db.query<{ is_deleted: boolean }>(
          'SELECT is_deleted FROM song_suggestions WHERE id = $1::uuid',
          [suggestionOfA.id],
        )
        expect(row.is_deleted).toBe(true)

        await db.asUser(b.id)
        expect(
          await db.query("SELECT name FROM storage.objects WHERE bucket_id = 'suggestion-files'"),
        ).toHaveLength(0)

        // But NOT from the uploader: m035's first branch is "the file is in
        // my own folder", which is deliberate — you do not lose your own
        // upload because someone else's row changed. The headline "takes
        // the file with it" is true of everyone but the person who put it
        // there.
        await db.asUser(a.id)
        expect(
          await db.query("SELECT name FROM storage.objects WHERE bucket_id = 'suggestion-files'"),
        ).toHaveLength(1)
      })
    })
  })
})

/**
 * THE D-6 CONTRACT — what this suite promises to hold, and where.
 *
 * Every item is covered as of v0.11.154. Kept as the list because it is the
 * contract, not a to-do: an invariant that stops being asserted should be
 * struck from here deliberately, with a reason. (The first draft of
 * v0.11.153 dropped four of these silently; the code review caught it —
 * Convention #30.)
 *
 * Isolation, the DENY half:
 *   1. A cannot SELECT B's `profile_private`          → "reads only their own"
 *   2. A cannot UPDATE B's `profile_private`          → "cannot UPDATE another"
 *   3. A cannot UPDATE B's profile / song / suggestion
 *                      → "cannot UPDATE another member's profile", "cannot
 *                         UPDATE or DELETE another member's song", and
 *                         "cannot UPDATE another member's suggestion"
 *   4. A cannot DELETE B's songs                      → same songs test
 *   5. A cannot SELECT messages it is not party to    → "an outsider reads nothing"
 *   6. A cannot INSERT a `profiles` row under another id → "under another id"
 *   7. immutable columns reject UPDATE even by the owner → "hold even against the owner"
 *
 * The ALLOW half — a policy written too tightly is as much a bug as one
 * written too loosely, and these are what stop the deny tests passing by
 * accident:
 *   8. A CAN read messages it is party to             → same messages test
 *   9. an anon caller CAN read every profile          → "a guest CAN read"
 *
 * The signup trigger (`profile-trigger.test.ts`):
 *  10. a signup seeds `profiles` AND `profile_private`
 *  11. the two rows share an id (the 1:1 FK)
 *  12. the trigger is idempotent
 *
 * Storage — the SEC-2 regression:
 *  13. a member cannot read another's `suggestion-files` object
 *                      → "the author and the song owner reach the file"
 *
 * Beyond the contract, added while writing it: the soft-delete test (and the
 * finding it pinned, D-7 in deferred-work), and a fourth trigger test on two
 * signups sharing an email local part.
 */
