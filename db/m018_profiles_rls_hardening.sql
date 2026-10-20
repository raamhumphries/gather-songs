-- ============================================================
-- m018_profiles_rls_hardening.sql  (v0.11.74)
-- ============================================================
--
-- WHY:
--   The original RLS policy on `profiles` was:
--       CREATE POLICY profiles_select_public ON profiles
--         FOR SELECT USING (true);
--   That allows ANY caller with the anon key to SELECT every
--   column of every row — including `phone`, `map_lat`,
--   `map_lng`, `email_public`, `phone_public`, and
--   `map_location_label`. The app layer's `WHERE show_on_map = true`
--   filter on `/map` is application-side only; it is NOT enforced
--   by the DB. A direct PostgREST query without that WHERE clause
--   returns lat/lng for users who chose NOT to appear on the map,
--   plus everyone's phone, plus address labels that may include
--   street-level information.
--   This is a privacy regression that v0.11.74 closes.
--
-- WHAT:
--   Splits the privacy-sensitive columns out of `profiles` into a
--   new `profile_private` table with strict owner-only RLS.
--   • Columns moved: phone, email_public, phone_public,
--     map_lat, map_lng, map_location_label.
--   • `profiles_select_public USING (true)` is KEPT — but the
--     table now only holds non-sensitive data (display_name,
--     username, avatar_url, bio, city, social URLs, show_on_map
--     opt-in flag, review aggregates, timestamps). The flag stays
--     because it's the public OPT-IN signal that callers need.
--   • A SECURITY-DEFINER VIEW `public_map_creators` joins both
--     tables and exposes the lat/lng only for rows where the
--     opt-in flag is true. anon + authenticated have SELECT.
--   • An RPC function `update_my_map_location()` is added so the
--     three call sites that update both tables together
--     (ProfileEditForm geocoding, SetLocationModal, CreatorMap
--     remove-self) get atomic two-table updates via a single
--     PL/pgSQL function. If the second update fails, the first
--     is rolled back automatically.
--   • The `handle_new_user()` trigger also inserts a row into
--     `profile_private` with default values so future updates
--     can UPDATE instead of upsert from a missing row.
--
-- WHEN:
--   Run ONCE per environment (Supabase SQL Editor, paste the
--   entire file). The script wraps every statement in a single
--   transaction (BEGIN ... COMMIT) so a failure at any step
--   rolls everything back. After a clean run, the columns are
--   gone from `profiles` and `profile_private` is fully populated.
--   Running it a second time is a safe no-op (idempotent): IF
--   NOT EXISTS / ON CONFLICT / DROP COLUMN IF EXISTS make every
--   step re-runnable.
--
-- REVERSIBLE:
--   PARTIALLY. The CREATE TABLE, CREATE VIEW, CREATE FUNCTION
--   pieces can be undone with DROP TABLE / DROP VIEW / DROP
--   FUNCTION. The DROP COLUMN on `profiles` is REVERSIBLE
--   schema-wise (ALTER TABLE ADD COLUMN) but NOT data-wise —
--   the column data lives in `profile_private`, so to "undo"
--   you would re-add the columns AND backfill from
--   `profile_private`. The migration is designed to be a one-way
--   architectural improvement; rollback is a manual recovery
--   path, not a routine operation.
--
-- BACKUP RECOMMENDATION:
--   Take a Supabase DB backup ("Database → Backups → Create
--   backup") immediately before running this. The script is
--   atomic so it cannot leave the DB half-migrated, but a backup
--   is cheap insurance for any data-moving migration.
-- ============================================================

BEGIN;

-- ============================================================
-- STEP 1: Create profile_private table (idempotent)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.profile_private (
  id                  UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  -- Personal contact
  phone               TEXT,
  email_public        BOOLEAN NOT NULL DEFAULT FALSE,
  phone_public        BOOLEAN NOT NULL DEFAULT FALSE,
  -- Map opt-in coordinates (only meaningful when profiles.show_on_map = true)
  map_lat             DECIMAL(10, 8),
  map_lng             DECIMAL(11, 8),
  map_location_label  TEXT,
  -- Timestamps
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.profile_private IS
  'Owner-only mirror table for sensitive profile columns. Each row is 1:1 with profiles.id (cascade-deleted). RLS restricts every operation to auth.uid() = id. Reading these columns from anywhere else (e.g. the public map) must go through SECURITY-DEFINER views like public_map_creators.';

-- ============================================================
-- STEP 2: Enable RLS + policies (idempotent — DROP IF EXISTS)
-- ============================================================
ALTER TABLE public.profile_private ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS profile_private_select_own ON public.profile_private;
CREATE POLICY profile_private_select_own
  ON public.profile_private
  FOR SELECT
  USING (auth.uid() = id);

DROP POLICY IF EXISTS profile_private_insert_own ON public.profile_private;
CREATE POLICY profile_private_insert_own
  ON public.profile_private
  FOR INSERT
  WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS profile_private_update_own ON public.profile_private;
CREATE POLICY profile_private_update_own
  ON public.profile_private
  FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS profile_private_delete_own ON public.profile_private;
CREATE POLICY profile_private_delete_own
  ON public.profile_private
  FOR DELETE
  USING (auth.uid() = id);

-- ============================================================
-- STEP 3: updated_at trigger (reuses existing helper from schema.sql)
-- ============================================================
DROP TRIGGER IF EXISTS trg_profile_private_updated_at ON public.profile_private;
CREATE TRIGGER trg_profile_private_updated_at
  BEFORE UPDATE ON public.profile_private
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============================================================
-- STEP 4: Backfill from profiles → profile_private
-- ============================================================
-- ON CONFLICT (id) DO UPDATE makes this idempotent: a second
-- run will sync any new data that was inserted into profiles
-- after the first run (e.g. if the migration was paused).
-- Each profile gets exactly one matching profile_private row.
--
-- We read each sensitive column conditionally via a CASE that
-- checks information_schema.columns — so this still works AFTER
-- the columns have been DROPPED (i.e. on a second run). On the
-- first run, all six columns still exist, so the CASE evaluates
-- to the actual column value; on a second run, the columns are
-- gone, so the CASE evaluates to NULL (no overwrite of existing
-- profile_private data).
DO $migration$
DECLARE
  has_phone               BOOLEAN;
  has_email_public        BOOLEAN;
  has_phone_public        BOOLEAN;
  has_map_lat             BOOLEAN;
  has_map_lng             BOOLEAN;
  has_map_location_label  BOOLEAN;
BEGIN
  SELECT EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'phone')
    INTO has_phone;
  SELECT EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'email_public')
    INTO has_email_public;
  SELECT EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'phone_public')
    INTO has_phone_public;
  SELECT EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'map_lat')
    INTO has_map_lat;
  SELECT EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'map_lng')
    INTO has_map_lng;
  SELECT EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'map_location_label')
    INTO has_map_location_label;

  -- Only do the backfill if at least one of the source columns
  -- still exists. On a second run after a successful first run,
  -- all six are gone and we just ensure every profile has a
  -- matching empty profile_private row.
  IF has_phone OR has_email_public OR has_phone_public
     OR has_map_lat OR has_map_lng OR has_map_location_label THEN
    -- Backfill with data from existing columns. Dynamic SQL is
    -- the only way to reference columns that may or may not exist.
    EXECUTE format($f$
      INSERT INTO public.profile_private (
        id,
        phone, email_public, phone_public,
        map_lat, map_lng, map_location_label
      )
      SELECT
        p.id,
        %s AS phone,
        %s AS email_public,
        %s AS phone_public,
        %s AS map_lat,
        %s AS map_lng,
        %s AS map_location_label
      FROM public.profiles p
      ON CONFLICT (id) DO UPDATE SET
        phone              = COALESCE(EXCLUDED.phone,              profile_private.phone),
        email_public       = COALESCE(EXCLUDED.email_public,       profile_private.email_public),
        phone_public       = COALESCE(EXCLUDED.phone_public,       profile_private.phone_public),
        map_lat            = COALESCE(EXCLUDED.map_lat,            profile_private.map_lat),
        map_lng            = COALESCE(EXCLUDED.map_lng,            profile_private.map_lng),
        map_location_label = COALESCE(EXCLUDED.map_location_label, profile_private.map_location_label)
    $f$,
      CASE WHEN has_phone              THEN 'p.phone'              ELSE 'NULL::TEXT' END,
      CASE WHEN has_email_public       THEN 'p.email_public'       ELSE 'NULL::BOOLEAN' END,
      CASE WHEN has_phone_public       THEN 'p.phone_public'       ELSE 'NULL::BOOLEAN' END,
      CASE WHEN has_map_lat            THEN 'p.map_lat'            ELSE 'NULL::DECIMAL(10,8)' END,
      CASE WHEN has_map_lng            THEN 'p.map_lng'            ELSE 'NULL::DECIMAL(11,8)' END,
      CASE WHEN has_map_location_label THEN 'p.map_location_label' ELSE 'NULL::TEXT' END
    );
  ELSE
    -- All sensitive columns already dropped — just ensure
    -- every profile has a matching profile_private row.
    INSERT INTO public.profile_private (id)
    SELECT p.id FROM public.profiles p
    ON CONFLICT (id) DO NOTHING;
  END IF;
END
$migration$;

-- ============================================================
-- STEP 5: Verification — row counts must match
-- ============================================================
-- If profile_private has fewer rows than profiles, the backfill
-- did not cover everyone, which would leave a future
-- update_my_map_location() RPC unable to upsert. Fail loudly
-- inside the transaction so COMMIT never runs.
DO $verify$
DECLARE
  profile_count   BIGINT;
  private_count   BIGINT;
BEGIN
  SELECT COUNT(*) FROM public.profiles         INTO profile_count;
  SELECT COUNT(*) FROM public.profile_private  INTO private_count;

  IF private_count < profile_count THEN
    RAISE EXCEPTION
      'Backfill verification failed: profiles=% but profile_private=%. Aborting migration to prevent data loss.',
      profile_count, private_count
      USING HINT = 'Check INSERT permissions and any custom RLS that might block service_role.';
  END IF;
END
$verify$;

-- ============================================================
-- STEP 6: Drop the now-redundant columns from profiles
-- ============================================================
-- DROP COLUMN IF EXISTS makes this idempotent. After this step,
-- the application's public profiles_select_public USING(true)
-- policy is once again safe because the table no longer carries
-- any sensitive columns.
ALTER TABLE public.profiles DROP COLUMN IF EXISTS phone;
ALTER TABLE public.profiles DROP COLUMN IF EXISTS email_public;
ALTER TABLE public.profiles DROP COLUMN IF EXISTS phone_public;
ALTER TABLE public.profiles DROP COLUMN IF EXISTS map_lat;
ALTER TABLE public.profiles DROP COLUMN IF EXISTS map_lng;
ALTER TABLE public.profiles DROP COLUMN IF EXISTS map_location_label;

-- ============================================================
-- STEP 7: Update handle_new_user() to seed profile_private too
-- ============================================================
-- The trigger now creates BOTH the profiles row AND the matching
-- profile_private row in the same transaction. If either insert
-- fails, the outer auth.users insert is not affected (we keep
-- the existing EXCEPTION WHEN OTHERS handler).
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
  -- Generate username from email prefix ('i' flag preserves letters)
  base_username := LOWER(
    REGEXP_REPLACE(SPLIT_PART(user_email, '@', 1), '[^a-z0-9_]', '_', 'gi')
  );

  -- Fallback when the local-part yielded nothing usable
  IF base_username IS NULL OR LENGTH(base_username) = 0 THEN
    base_username := 'user_' || SUBSTRING(NEW.id::TEXT, 1, 8);
  END IF;

  final_username := base_username;

  -- Ensure uniqueness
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

  -- v0.11.74 — also seed the owner-only mirror row so future
  -- updates can UPDATE in place. Empty defaults are safe; the
  -- user fills phone / map_* via the editor once signed in.
  INSERT INTO public.profile_private (id)
  VALUES (NEW.id)
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;

EXCEPTION
  WHEN OTHERS THEN
    -- A failed profile insert must never block auth user creation.
    RAISE WARNING 'handle_new_user() failed for user % : %', NEW.id, SQLERRM;
    RETURN NEW;
END;
$$;

-- ============================================================
-- STEP 8: Public-map view (security-definer-equivalent)
-- ============================================================
-- This view JOINs profiles and profile_private and exposes the
-- lat/lng ONLY for users who opted in via show_on_map=true AND
-- have non-null coords. anon and authenticated both have SELECT
-- via the GRANT below.
--
-- WITH (security_invoker = false) is the default but stated
-- explicitly so a future maintainer doesn't accidentally flip
-- it. With security_invoker=false the view runs with the rights
-- of the view OWNER (postgres super-user under Supabase), which
-- bypasses the profile_private SELECT-own RLS. This is exactly
-- what we want: the view itself enforces the privacy gate via
-- its WHERE clause (show_on_map = true), so we don't need RLS
-- to do it.
--
-- aggregate tag arrays are inlined so callers get everything
-- in one round-trip. The existing PostgREST `profile_expertise_tags(tag)`
-- embed pattern doesn't work on views (no FK constraint), so the
-- arrays are returned as TEXT[] columns directly.
CREATE OR REPLACE VIEW public.public_map_creators
WITH (security_invoker = false) AS
SELECT
  p.id,
  p.username,
  p.display_name,
  p.avatar_url,
  p.bio,
  p.city,
  pp.map_lat,
  pp.map_lng,
  pp.map_location_label,
  COALESCE(
    (SELECT array_agg(tag ORDER BY tag)
       FROM public.profile_expertise_tags
       WHERE profile_id = p.id),
    ARRAY[]::TEXT[]
  ) AS expertise_tags,
  COALESCE(
    (SELECT array_agg(tag ORDER BY tag)
       FROM public.profile_looking_for_tags
       WHERE profile_id = p.id),
    ARRAY[]::TEXT[]
  ) AS looking_for_tags
FROM public.profiles p
JOIN public.profile_private pp ON pp.id = p.id
WHERE p.show_on_map = TRUE
  AND pp.map_lat   IS NOT NULL
  AND pp.map_lng   IS NOT NULL;

COMMENT ON VIEW public.public_map_creators IS
  'Public read surface for the /map page. Joins profiles + profile_private and exposes lat/lng ONLY for opt-in users. Replaces the old "from(\"profiles\").select(map_lat, map_lng).eq(\"show_on_map\", true)" pattern which relied on application-side filtering and could be bypassed by anon callers.';

GRANT SELECT ON public.public_map_creators TO anon;
GRANT SELECT ON public.public_map_creators TO authenticated;

-- ============================================================
-- STEP 9: RPC update_my_map_location() — atomic two-table UPDATE
-- ============================================================
-- The three client call sites that change map data (geocode-on-
-- save in ProfileEditForm, SetLocationModal, CreatorMap remove-
-- self) need to update profiles.show_on_map AND
-- profile_private.map_lat/lng/label together. A failed second
-- UPDATE would leave the user's data inconsistent if the client
-- did two .update() calls. PL/pgSQL functions execute inside an
-- implicit transaction, so either both UPDATEs commit or both
-- roll back.
--
-- SECURITY INVOKER (not DEFINER): the caller's RLS still applies
-- to every statement inside the function. The function cannot
-- be abused to update someone else's row because the UPDATE/
-- INSERT statements use auth.uid() as the target.
CREATE OR REPLACE FUNCTION public.update_my_map_location(
  p_show_on_map         BOOLEAN,
  p_map_lat             NUMERIC,
  p_map_lng             NUMERIC,
  p_map_location_label  TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
DECLARE
  my_id UUID := auth.uid();
BEGIN
  IF my_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '42501';
  END IF;

  -- Sanity check: lat and lng must travel together — either
  -- both NULL (clearing the pin) or both set (placing a pin).
  IF (p_map_lat IS NULL) <> (p_map_lng IS NULL) THEN
    RAISE EXCEPTION 'map_lat and map_lng must both be set or both be null'
      USING ERRCODE = '22023';
  END IF;

  -- Israel bounding-box guard (matches SetLocationModal client-side
  -- check). Out-of-Israel coordinates are rejected even if the
  -- client tries to bypass its own bbox check.
  IF p_map_lat IS NOT NULL THEN
    IF p_map_lat < 29.4 OR p_map_lat > 33.4
       OR p_map_lng < 34.2 OR p_map_lng > 35.95 THEN
      RAISE EXCEPTION 'Coordinates outside Israel bounding box: lat=%, lng=%',
        p_map_lat, p_map_lng
        USING ERRCODE = '22023';
    END IF;
  END IF;

  -- Cap location label length to prevent abuse (matches the
  -- ~300-char results Nominatim returns; anything beyond that
  -- is suspect).
  IF p_map_location_label IS NOT NULL AND LENGTH(p_map_location_label) > 500 THEN
    RAISE EXCEPTION 'map_location_label too long (max 500 chars)'
      USING ERRCODE = '22001';
  END IF;

  -- UPDATE 1: show_on_map flag in profiles (passes profiles
  -- update_own RLS because id = auth.uid()).
  UPDATE public.profiles
  SET show_on_map = p_show_on_map,
      updated_at  = NOW()
  WHERE id = my_id;

  -- UPDATE 2: lat/lng/label in profile_private (passes
  -- profile_private update_own RLS). We use upsert because the
  -- profile_private row should always exist after the m018
  -- backfill + the updated handle_new_user(), but a defensive
  -- INSERT ON CONFLICT handles the legacy case of a profile that
  -- predates this migration and somehow missed the backfill.
  INSERT INTO public.profile_private (id, map_lat, map_lng, map_location_label)
  VALUES (my_id, p_map_lat, p_map_lng, p_map_location_label)
  ON CONFLICT (id) DO UPDATE
    SET map_lat            = EXCLUDED.map_lat,
        map_lng            = EXCLUDED.map_lng,
        map_location_label = EXCLUDED.map_location_label;
END;
$$;

COMMENT ON FUNCTION public.update_my_map_location(BOOLEAN, NUMERIC, NUMERIC, TEXT) IS
  'Atomic two-table update of the caller''s map opt-in state and coordinates. Updates profiles.show_on_map AND profile_private.map_* together; PL/pgSQL implicit transaction ensures either both commit or both roll back. SECURITY INVOKER means the caller''s RLS still applies; the function cannot touch another user''s row.';

-- anon callers cannot use this — they're already blocked by the
-- auth.uid() IS NULL check inside, but the GRANT below makes it
-- explicit in the permission catalog.
REVOKE EXECUTE ON FUNCTION public.update_my_map_location(BOOLEAN, NUMERIC, NUMERIC, TEXT) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.update_my_map_location(BOOLEAN, NUMERIC, NUMERIC, TEXT) FROM anon;
GRANT  EXECUTE ON FUNCTION public.update_my_map_location(BOOLEAN, NUMERIC, NUMERIC, TEXT) TO authenticated;

-- ─── Data API grants (v0.11.100) ─────────────────────────────
-- From 2026-10-30 Supabase no longer grants API access to NEW tables
-- in "public" by itself: without these lines supabase-js gets
-- "permission denied" on a table this file creates. RLS still
-- decides which rows each user can see or change. GRANT is idempotent.
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profile_private TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profile_private TO service_role;

COMMIT;

-- ============================================================
-- POST-COMMIT verification queries (run manually if desired)
-- ============================================================
-- 1) profile_private row count matches profiles:
--    SELECT (SELECT COUNT(*) FROM public.profiles)         AS profiles_count,
--           (SELECT COUNT(*) FROM public.profile_private)  AS private_count;
--
-- 2) The sensitive columns are gone from profiles:
--    SELECT column_name FROM information_schema.columns
--      WHERE table_schema = 'public' AND table_name = 'profiles'
--      ORDER BY ordinal_position;
--    -- expect: id, username, display_name, bio, avatar_url, city,
--    --         website_url, youtube_url, spotify_url, instagram_url,
--    --         soundcloud_url, show_on_map, average_review, review_count,
--    --         created_at, updated_at
--
-- 3) The view is queryable from anon:
--    SET ROLE anon;
--    SELECT count(*) FROM public.public_map_creators;
--    RESET ROLE;
--
-- 4) RLS denies anon SELECT on profile_private:
--    SET ROLE anon;
--    SELECT count(*) FROM public.profile_private;  -- should return 0
--    RESET ROLE;
-- ============================================================
