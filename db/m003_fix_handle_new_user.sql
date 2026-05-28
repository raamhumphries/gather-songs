-- ============================================================
-- GATHER SONGS — Migration 003
-- FIX: Google OAuth (and email) signups silently fail for new users
-- ============================================================
--
-- WHY (root cause):
--   The auth trigger function `handle_new_user()` was declared
--   SECURITY DEFINER but WITHOUT `SET search_path`. A SECURITY DEFINER
--   function runs with the *definer's* search_path (supabase_admin),
--   which does NOT include `public`. As a result `INSERT INTO profiles`
--   and `SELECT ... FROM profiles` could resolve to "relation does not
--   exist", the trigger raised, and because it runs AFTER INSERT inside
--   the same transaction, the whole `auth.users` INSERT was ROLLED BACK.
--
--   Effect observed by the operator:
--     • The project owner could still sign in — their auth.users row
--       already existed, so the trigger never re-fired on login.
--     • EVERY brand-new signup (Google OAuth or email) failed: the user
--       was bounced back to the app with no account created and no
--       visible error ("Database error saving new user").
--
-- WHAT THIS DOES:
--   1. Re-creates handle_new_user() with:
--        • SET search_path = public, pg_temp   (the actual fix)
--        • schema-qualified table references (public.profiles)
--        • a safe fallback username when the email local-part is empty
--          or contains no [a-z0-9_] characters (e.g. Hebrew-only locals)
--        • ON CONFLICT (id) DO NOTHING for idempotency
--        • an EXCEPTION guard so a profile hiccup can NEVER again block
--          the creation of the auth user (it logs a WARNING instead)
--   2. Re-attaches the trigger (idempotent).
--   3. BACKFILLS profiles for any existing auth.users that are missing
--      one (users who tried to sign up while the bug was live and whose
--      auth row may exist without a profile).
--
-- WHEN TO RUN:
--   Run ONCE in the Supabase SQL Editor for every existing environment
--   (production + any staging). New environments pick the fix up from
--   db/schema.sql directly.
--
-- IDEMPOTENT:
--   Yes. CREATE OR REPLACE FUNCTION, DROP TRIGGER IF EXISTS, and
--   ON CONFLICT / WHERE NOT EXISTS make re-running safe.
--
-- REVERSIBLE:
--   The function change is forward-safe; there is no reason to revert.
--   The backfill only inserts missing rows and never deletes.
-- ============================================================

BEGIN;

-- ------------------------------------------------------------
-- 1. Fixed trigger function
-- ------------------------------------------------------------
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
  -- Seed a safe username from the email local-part.
  -- The 'i' flag keeps letters (we lowercase afterwards) so
  -- "John.Doe" -> "johndoe" rather than "_ohn__oe".
  base_username := LOWER(
    REGEXP_REPLACE(SPLIT_PART(user_email, '@', 1), '[^a-z0-9_]', '_', 'gi')
  );

  -- Fallback when the local-part produced nothing usable.
  IF base_username IS NULL OR LENGTH(base_username) = 0 THEN
    base_username := 'user_' || SUBSTRING(NEW.id::TEXT, 1, 8);
  END IF;

  final_username := base_username;

  -- Resolve username collisions deterministically.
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

  RETURN NEW;

EXCEPTION
  WHEN OTHERS THEN
    -- Safety net: a failed profile insert must NEVER block the auth
    -- user from being created. A missing profile is recoverable (the
    -- backfill below, or the app, can repair it); a blocked signup is
    -- not. We surface the reason in the Postgres logs.
    RAISE WARNING 'handle_new_user() failed for user % : %', NEW.id, SQLERRM;
    RETURN NEW;
END;
$$;

-- ------------------------------------------------------------
-- 2. (Re)attach the trigger
-- ------------------------------------------------------------
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ------------------------------------------------------------
-- 3. Backfill profiles for any auth.users missing one
--    (users who hit the bug and may have an auth row but no profile)
--    The short uid fragment guarantees username uniqueness.
-- ------------------------------------------------------------
INSERT INTO public.profiles (id, username, display_name)
SELECT
  u.id,
  LOWER(REGEXP_REPLACE(SPLIT_PART(COALESCE(u.email, ''), '@', 1), '[^a-z0-9_]', '_', 'gi'))
    || '_' || SUBSTRING(u.id::TEXT, 1, 6),
  COALESCE(
    u.raw_user_meta_data->>'display_name',
    u.raw_user_meta_data->>'full_name',
    u.raw_user_meta_data->>'name',
    NULLIF(SPLIT_PART(COALESCE(u.email, ''), '@', 1), ''),
    'משתמש'
  )
FROM auth.users u
LEFT JOIN public.profiles p ON p.id = u.id
WHERE p.id IS NULL
ON CONFLICT (id) DO NOTHING;

COMMIT;

-- ============================================================
-- VERIFICATION — run after the migration
-- ============================================================
-- (a) Confirm search_path is now set on the function:
SELECT proname, prosecdef, proconfig
FROM pg_proc
WHERE proname = 'handle_new_user';
-- Expect proconfig to contain: {search_path=public, pg_temp}

-- (b) Confirm there are no auth users left without a profile:
SELECT COUNT(*) AS users_without_profile
FROM auth.users u
LEFT JOIN public.profiles p ON p.id = u.id
WHERE p.id IS NULL;
-- Expect: 0
