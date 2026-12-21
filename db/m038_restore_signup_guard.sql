-- ============================================================
-- GATHER SONGS — Migration 038  (v0.11.155)
-- FIX: restore the guard that keeps a signup alive when the profile
--      insert fails (D-8).
-- ============================================================
--
-- WHY
--   `m003_fix_handle_new_user.sql` exists because of a real outage: EVERY
--   new signup failed with "Database error saving new user". The root
--   cause was a missing `SET search_path` on a SECURITY DEFINER function,
--   so `INSERT INTO profiles` could not resolve, the trigger raised, and
--   because it is an AFTER INSERT trigger in the same transaction, the
--   whole `auth.users` INSERT was rolled back.
--
--   m003 fixed it two ways, and the second one is the point of this file:
--     1. `SET search_path = public, pg_temp`  — the cause.
--     2. an `EXCEPTION WHEN OTHERS` handler that logs a WARNING and
--        returns NEW — so that a failed profile insert can never again
--        take the account with it. m003's own words: "A failed profile
--        insert must never block auth user creation."
--
--   `m018` kept both. **`m034` (U-9, v0.11.143) rewrote the function with
--   only the first**, while its header says "Everything else in the
--   function … is unchanged from m018". It was not deliberate — the
--   migration changed one line about the username and lost the handler on
--   the way past.
--
--   So since v0.11.143 the net has been gone. The cause m003 found stays
--   closed (`SET search_path` is still there), and nothing reachable is
--   known to raise today — the `user_<hex8>` placeholder cannot fail the
--   username CHECK, the UNIQUE loop handles collisions, and `profiles`
--   has no length constraints to trip. But "nothing reachable TODAY" is
--   exactly what was true before the m003 outage as well, and the cost of
--   being wrong is that people cannot create accounts at all.
--
--   Found 2026-12-21 while writing the D-6 RLS tests: a comment in the
--   test helper justified a guard by citing that EXCEPTION block, and
--   checking which version actually runs showed it was not there.
--   Written up as D-8 in docs/operational/deferred-work.md.
--
-- WHAT THIS DOES (one transaction — all or nothing)
--   Replaces `public.handle_new_user()` with m034's body, UNCHANGED, plus
--   the EXCEPTION handler back at the end. Nothing else about the
--   function moves: same signature, same SECURITY DEFINER, same
--   search_path, same placeholder handle, same display_name fallbacks,
--   same ON CONFLICT DO NOTHING on both inserts.
--
--   The trigger itself (`on_auth_user_created`) is NOT touched — it
--   already points at this function by name, so replacing the function is
--   the whole change.
--
-- WHAT IT DOES NOT DO
--   It does not change what a successful signup produces. A member who
--   signs up before and after this runs gets exactly the same two rows.
--   The only difference is what happens when something goes wrong: before,
--   the account was not created; after, the account is created and the
--   profile is missing, with a WARNING in the Postgres log.
--
--   That trade is deliberate and is m003's, but be accurate about it: a
--   member with no `profiles` row is NOT having a normal experience. The
--   Navbar renders the signed-out state (`src/c/lay/Navbar.tsx` gates on
--   `user && profile`), and the dashboard shows no name and skips the
--   "choose your @" prompt. The one self-heal is
--   `src/c/sng/upload/useUploadSong.ts`, which seeds a missing profile
--   when they upload a song.
--
--   The point is recoverability, not comfort: an account that EXISTS can
--   be given a profile row in two minutes (OT-29 has the query). An
--   account that was never created is a person who saw an error and left.
--
-- SAFE TO RE-RUN: it is a single CREATE OR REPLACE FUNCTION. Running it
-- twice leaves the same function. Checked by
-- src/test/migration-idempotency.test.ts, and the behaviour is asserted
-- by src/test/profile-trigger.test.ts against a real Postgres in CI.
--
-- SAFE BEFORE IT RUNS: the app does not call this function; Postgres does,
-- on signup. Nothing in `src/` changes in this release.
--
-- ⚠️ ORDER — THE ONE THING TO REMEMBER ABOUT THIS FILE
--   `m034` section 10 contains an unconditional CREATE OR REPLACE of this
--   same function, WITHOUT the handler. It is left that way on purpose
--   (a migration that has run is not edited). So **every time m034 runs,
--   it silently removes this guard again** — no error, no warning.
--
--   Therefore: **m038 must run AFTER m034, every time.** That is step 17
--   of docs/operator-tasks/RUN-ORDER.md today, and it stays true for any
--   future re-run of m034 (which happens whenever a new `profiles`
--   column needs its grants rebuilt).
--
--   `docs/operator-tasks/verify-all-done.sql` checks for the handler, so
--   the end-of-sequence verification catches it if the order slips.
--
-- ROLLBACK: re-apply the function body from m034 — the CREATE OR REPLACE
-- in its section 10, down to the `$$;` that closes it. Do NOT copy the
-- `COMMIT;` that follows it there (no transaction is open; it warns).
-- Deliberately not quoting line numbers: adding the correction note to
-- m034 moved them once already. Nothing else to undo — and note that
-- rolling back removes the guard again.
-- ============================================================

BEGIN;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  user_email     TEXT := COALESCE(NEW.email, '');
  base_username  TEXT;
  final_username TEXT;
  counter        INT := 0;
BEGIN
  -- v0.11.143 (m034) — was LOWER(REGEXP_REPLACE(SPLIT_PART(user_email,'@',1), …)),
  -- which published half of every member's email address. The handle is
  -- now chosen by the member; this is only a placeholder that holds the
  -- NOT NULL column until they do. The `user_` prefix is also how m034's
  -- CHECK recognises a handle nobody has chosen yet — do not change its
  -- shape here.
  base_username := 'user_' || SUBSTRING(NEW.id::TEXT, 1, 8);
  final_username := base_username;

  WHILE EXISTS (SELECT 1 FROM public.profiles WHERE username = final_username) LOOP
    counter := counter + 1;
    final_username := base_username || counter::TEXT;
  END LOOP;

  INSERT INTO public.profiles (id, username, display_name)
  VALUES (
    NEW.id,
    final_username,
    COALESCE(
      NEW.raw_user_meta_data->>'display_name',
      NEW.raw_user_meta_data->>'full_name',
      NEW.raw_user_meta_data->>'name',
      NULLIF(SPLIT_PART(user_email, '@', 1), ''),
      'משתמש'
    )
  )
  ON CONFLICT (id) DO NOTHING;

  -- v0.11.74 (m018) — the owner-only mirror row, so later updates can
  -- UPDATE in place. Empty defaults are safe.
  INSERT INTO public.profile_private (id)
  VALUES (NEW.id)
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;

-- ─── THE POINT OF THIS MIGRATION (m003, lost in m034, restored here) ───
-- This trigger is AFTER INSERT on auth.users and runs in the same
-- transaction, so anything that raises here rolls back the account
-- itself. A missing profile row is recoverable; a signup that fails is
-- a person who leaves. Never remove this block without replacing the
-- protection some other way.
EXCEPTION
  WHEN OTHERS THEN
    RAISE WARNING 'handle_new_user() failed for user % : %', NEW.id, SQLERRM;
    RETURN NEW;
END
$$;

COMMENT ON FUNCTION public.handle_new_user() IS
  'Seeds profiles + profile_private when an auth.users row is created. '
  'SECURITY DEFINER with a fixed search_path (m003) and an EXCEPTION '
  'handler so a failed profile insert never rolls back the signup (m003, '
  'lost in m034, restored in m038). The username is a neutral placeholder '
  'the member replaces (m034).';

COMMIT;

-- ============================================================
-- VERIFY (paste into the SQL editor after running this file)
-- ============================================================
--
-- 1. The handler is back — expects `t`:
--
--      SELECT pg_get_functiondef('public.handle_new_user'::regproc)
--             ~ 'EXCEPTION\s+WHEN\s+OTHERS' AS guard_restored;
--
--    (The regex matches the CODE. `LIKE '%EXCEPTION%'` would also match
--    the comment inside the body, and would answer `true` even after the
--    handler was removed — Convention #31.)
--
-- 2. The search_path is still set — expects `{search_path=public, pg_temp}`:
--
--      SELECT proconfig FROM pg_proc
--       WHERE oid = 'public.handle_new_user'::regproc;
--
-- 3. The trigger still points at it — expects one row:
--
--      SELECT tgname FROM pg_trigger
--       WHERE tgrelid = 'auth.users'::regclass
--         AND NOT tgisinternal;
--
-- 4. Signups still work — the real check, and the only one that matters:
--    create an account on the site and confirm the profile appears.
-- ============================================================
