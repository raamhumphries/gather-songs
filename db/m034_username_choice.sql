-- ============================================================
-- GATHER SONGS — Migration 034  (v0.11.143)
-- FEATURE: the member chooses their own @handle (U-9), and the
--          handle stops being derived from their email address.
-- ============================================================
--
-- WHY (operator request, 2026-12-13):
--   A member asked to be anonymous and found that her @handle was the
--   local-part of her email address. She was right to be bothered:
--     • `handle_new_user()` seeded `username` from the email
--       (`dana.levi@gmail.com` -> `dana_levi`);
--     • that string is the profile's ADDRESS (`/pro/<handle>`), so it
--       is also the canonical tag, the sitemap entry and the share
--       card — i.e. half an email address, published and indexed,
--       chosen by nobody;
--     • and nothing in the app could change it.
--
--   Two further holes found while reading the schema, both closed here
--   because they are the same root cause — `authenticated` holds a
--   blanket UPDATE on `profiles`, and the policy only checks WHOSE row
--   it is, never WHICH column:
--     (a) `username` had no CHECK and no length limit, so a member
--         could already set it to `admin`, to mixed case (which breaks
--         the exact-match lookups), or to a megabyte of text, straight
--         from the browser with the anon key;
--     (b) `average_review` / `review_count` are cached aggregates
--         maintained by a trigger — and a member could write their own
--         five-star average with one PostgREST call.
--   (b) is the more damaging of the two on a site where people pick
--   collaborators by rating.
--
-- WHAT THIS DOES (one transaction — all or nothing):
--   1. `profiles.username_chosen`     — FALSE until the member picks.
--      `profiles.username_changed_at` — NULL until the first change.
--   2. `public.username_reserved` — handles nobody may choose
--      (authority, brand, route-adjacent). A table, not a hard-coded
--      list, so the operator can add one without a migration. Mirrors
--      RESERVED_USERNAMES in src/lib/username.ts.
--   3. `public.username_history` — a released handle. Two jobs:
--        • the old address keeps working (`redirect = TRUE`);
--        • the handle is quarantined for 90 days so nobody can pick up
--          an abandoned identity and be mistaken for its owner.
--      When the member asks NOT to forward the old address (the
--      privacy case), `profile_id` is stored as NULL: the row still
--      quarantines the handle but holds no link back to the person.
--      That is the whole point — a public redirect from the
--      email-derived handle to the new one would preserve exactly the
--      connection she asked to break.
--   4. A CHECK on the column + column-level UPDATE grants, which is
--      what actually closes (a) and (b).
--   5. `change_my_username()` — the only way to change a handle.
--      Re-runs every rule server-side, writes the history row and the
--      new handle in one transaction.
--      `resolve_username()`  — old handle -> current handle, for the
--      redirect; returns one string and never exposes the table.
--      `username_available()` — the live "is it free" check.
--      `username_skeleton()` — the look-alike comparison form.
--
-- THE CHECK IS DELIBERATELY LOOSER THAN THE APP RULE.
--   The app asks for 2-30 characters. The constraint allows 1-64.
--   Reason: a CHECK is re-evaluated on EVERY later UPDATE of a row,
--   including one that does not touch `username`. A constraint tighter
--   than the data would leave any member holding a 1-character or
--   40-character legacy handle unable to save their profile at all --
--   and the only way out would be renaming them, which changes their
--   public address. So the constraint enforces what stops ABUSE (lower
--   case, safe characters, bounded length) and `change_my_username()`
--   enforces the nice rule on new choices. It is added NOT VALID for
--   the same reason: it binds every future write immediately without
--   judging a single existing row.
--
-- PRE-FLIGHT (read-only, run it first and read the output):
--   SELECT id, username, char_length(username) AS len
--     FROM public.profiles
--    WHERE username !~ '^[a-z0-9_.-]{1,64}$'
--    ORDER BY len DESC;
--   Expected: no rows. Anything listed was set through hole (a) and
--   should be looked at WITH that member before this runs -- do not
--   rename anyone to make a constraint pass.
--
-- WHEN TO RUN:
--   Once, in the Supabase SQL Editor, after v0.11.143 is deployed.
--   Before it runs the app behaves exactly as today: no @ field, no
--   prompt (`usernameSupported` is false while these objects are
--   missing). Guide: docs/operator-tasks/OT-23-run-m034.md
--
-- IDEMPOTENT: yes — ADD COLUMN / CREATE TABLE / CREATE INDEX IF NOT
--   EXISTS, CREATE OR REPLACE FUNCTION, DROP POLICY IF EXISTS before
--   every policy, ON CONFLICT on every seed row, and the constraint
--   and grants are both guarded by a catalog check.
--
-- REVERSIBLE: yes —
--   ALTER TABLE public.profiles DROP CONSTRAINT username_format;
--   GRANT UPDATE ON public.profiles TO authenticated;   -- back to blanket
--   DROP FUNCTION public.change_my_username(TEXT, BOOLEAN);
--   DROP FUNCTION public.resolve_username(TEXT);
--   DROP FUNCTION public.username_available(TEXT);
--   DROP TABLE public.username_history;
--   DROP TABLE public.username_reserved;
--   DROP INDEX IF EXISTS idx_profiles_username_skeleton;
--   DROP FUNCTION public.username_skeleton(TEXT);
--   ALTER TABLE public.profiles
--     DROP COLUMN username_chosen, DROP COLUMN username_changed_at;
--   (Dropping username_history loses the old-address redirects.)
--
-- MAINTENANCE NOTE — READ BEFORE ADDING A COLUMN TO `profiles`:
--   Step 6 grants UPDATE on a LIST of columns instead of the table. A
--   new member-editable column is therefore NOT writable until it is
--   granted. Step 6 derives the list from information_schema at run
--   time, so re-running this file after a later migration is enough.
-- ============================================================

BEGIN;

-- ─── 1. Two columns on profiles ──────────────────────────────
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS username_chosen     BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS username_changed_at TIMESTAMPTZ;

COMMENT ON COLUMN public.profiles.username_chosen IS
  'FALSE while the handle is still the seeded placeholder. Drives the one-time "choose your @" prompt on the dashboard. Every row existing before m034 starts FALSE on purpose: those handles were derived from email addresses and their owners never chose them.';
COMMENT ON COLUMN public.profiles.username_changed_at IS
  'When the handle was last changed through change_my_username(). NULL = never, which is what makes the FIRST choice exempt from the 30-day cooldown.';

-- ─── 2. Reserved handles ─────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.username_reserved (
  name  TEXT PRIMARY KEY,
  note  TEXT
);

COMMENT ON TABLE public.username_reserved IS
  'Handles nobody may choose. Mirrors RESERVED_USERNAMES in src/lib/username.ts — keep the two in step. Checked only when CHOOSING: a member who already holds one of these keeps it until they pick another, because renaming someone would change their public address.';

INSERT INTO public.username_reserved (name, note) VALUES
  ('admin', 'authority'), ('administrator', 'authority'), ('root', 'authority'),
  ('superuser', 'authority'), ('sysadmin', 'authority'), ('system', 'authority'),
  ('support', 'authority'), ('help', 'authority'), ('helpdesk', 'authority'),
  ('staff', 'authority'), ('team', 'authority'), ('moderator', 'authority'),
  ('mod', 'authority'), ('official', 'authority'), ('security', 'authority'),
  ('billing', 'authority'), ('legal', 'authority'), ('privacy', 'authority'),
  ('abuse', 'authority'), ('noreply', 'authority'), ('no_reply', 'authority'),
  ('postmaster', 'authority'), ('webmaster', 'authority'),
  ('gather', 'brand'), ('gathersongs', 'brand'),
  ('gather_songs', 'brand'), ('gather-songs', 'brand'),
  -- A static segment under /pro/ would win over [username] in the App
  -- Router and make that member unreachable.
  ('u', 'route'), ('pro', 'route'), ('api', 'route'), ('edit', 'route'),
  ('new', 'route'), ('me', 'route'), ('you', 'route'), ('self', 'route'),
  ('static', 'route'), ('assets', 'route'), ('public', 'route'),
  ('auth', 'route'), ('login', 'route'), ('logout', 'route'),
  ('signin', 'route'), ('signup', 'route'), ('profile', 'route'),
  ('profiles', 'route'), ('user', 'route'), ('users', 'route'),
  ('account', 'route'), ('settings', 'route'),
  ('anonymous', 'reads as no one'), ('anon', 'reads as no one'),
  ('deleted', 'reads as no one'), ('unknown', 'reads as no one'),
  ('none', 'reads as no one'), ('null', 'reads as no one'),
  ('undefined', 'reads as no one'), ('test', 'reads as no one'),
  ('example', 'reads as no one')
ON CONFLICT (name) DO NOTHING;

-- ─── 3. The look-alike comparison form ───────────────────────
-- IMMUTABLE so it can back an index. Mirrors usernameSkeleton() in
-- src/lib/username.ts: separators dropped, digits that read as letters
-- mapped. Conservative on purpose — letter pairs (rn->m, vv->w) are
-- NOT mapped, because those refuse real names (bjorn, savvy) and the
-- cost of a wrong refusal is a member who cannot use their own name.
CREATE OR REPLACE FUNCTION public.username_skeleton(p_username TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
AS $$
  SELECT translate(
           regexp_replace(lower(COALESCE(p_username, '')), '[._-]', '', 'g'),
           '0134578', 'olesatb'
         );
$$;

CREATE INDEX IF NOT EXISTS idx_profiles_username_skeleton
  ON public.profiles (public.username_skeleton(username));

-- ─── 4. Released handles ─────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.username_history (
  username     TEXT PRIMARY KEY,
  -- NULL on purpose when the member asked not to forward the old
  -- address: the row still quarantines the handle, but holds no link
  -- back to the person. See the WHY block.
  profile_id   UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  released_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  redirect     BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE INDEX IF NOT EXISTS idx_username_history_profile
  ON public.username_history (profile_id) WHERE profile_id IS NOT NULL;

COMMENT ON TABLE public.username_history IS
  'A handle its owner gave up. NOT publicly readable: a public row saying "dana_levi is now anon_7f3" would re-create exactly the link a member changing her handle for privacy asked to break. The old-address redirect goes through resolve_username(), which returns one string and never exposes this table.';

ALTER TABLE public.username_history ENABLE ROW LEVEL SECURITY;

-- Owner-only read. No INSERT / UPDATE / DELETE policy for anyone:
-- rows are written exclusively by change_my_username() (SECURITY
-- DEFINER), the same shape as rights_log in m029.
DROP POLICY IF EXISTS username_history_select_own ON public.username_history;
CREATE POLICY username_history_select_own
  ON public.username_history
  FOR SELECT
  USING (auth.uid() = profile_id);

-- Data API grants (v0.11.100 — Supabase no longer grants new public
-- tables by itself). Deliberately narrow: `authenticated` gets SELECT
-- only, and RLS above narrows that to the member's own rows. Nothing is
-- granted to `anon` — the whole point of this table is that it is not
-- public — and no member may write it, because the only legitimate
-- writer is change_my_username().
REVOKE ALL ON public.username_history FROM PUBLIC;
REVOKE ALL ON public.username_history FROM anon;
REVOKE ALL ON public.username_history FROM authenticated;
GRANT SELECT ON public.username_history TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.username_history TO service_role;

-- The reserved list is read by the SECURITY DEFINER functions, which do
-- not need a grant; SELECT is handed to members anyway because the same
-- list already ships to the browser in src/lib/username.ts, so hiding it
-- would protect nothing and a UI that wants to explain a refusal can
-- read it. Writing it stays with the operator (service_role).
ALTER TABLE public.username_reserved ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS username_reserved_select_all ON public.username_reserved;
CREATE POLICY username_reserved_select_all
  ON public.username_reserved
  FOR SELECT
  USING (true);

REVOKE ALL ON public.username_reserved FROM PUBLIC;
REVOKE ALL ON public.username_reserved FROM anon;
REVOKE ALL ON public.username_reserved FROM authenticated;
GRANT SELECT ON public.username_reserved TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.username_reserved TO service_role;

-- ─── 5. The column constraint ────────────────────────────────
-- NOT VALID: binds every future INSERT/UPDATE at once, judges no
-- existing row, and takes no table scan. See the header for why the
-- bounds are wider than the app's own rule.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'username_format'
       AND conrelid = 'public.profiles'::regclass
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT username_format
      CHECK (username ~ '^[a-z0-9_.-]{1,64}$') NOT VALID;
  END IF;
END
$$;

-- ─── 6. Column-level UPDATE grants ───────────────────────────
-- This is the step that actually closes both holes. `username` and the
-- two cached review aggregates leave the writable set; everything a
-- member legitimately edits stays. The list is derived from the
-- catalog so this file does not need to know which earlier migrations
-- the operator has run, and so re-running it after a later migration
-- picks up that migration's new columns.
DO $$
DECLARE
  v_cols TEXT;
BEGIN
  SELECT string_agg(quote_ident(column_name), ', ' ORDER BY column_name)
    INTO v_cols
    FROM information_schema.columns
   WHERE table_schema = 'public'
     AND table_name   = 'profiles'
     AND column_name NOT IN (
           'id',                  -- the identity itself
           'username',            -- only change_my_username() may write it
           'username_chosen',     -- set by that function
           'username_changed_at', -- set by that function
           'average_review',      -- trigger-maintained aggregate
           'review_count',        -- trigger-maintained aggregate
           'created_at',
           'updated_at'           -- trigger-maintained
         );

  IF v_cols IS NULL THEN
    RAISE EXCEPTION 'profiles has no updatable columns — refusing to revoke';
  END IF;

  REVOKE UPDATE ON public.profiles FROM authenticated;
  EXECUTE format('GRANT UPDATE (%s) ON public.profiles TO authenticated', v_cols);
  RAISE NOTICE 'profiles UPDATE granted on: %', v_cols;
END
$$;

-- ─── 7. Is this handle free? ─────────────────────────────────
-- 'ok' | 'taken' | 'reserved' | 'lookalike'. Format is judged in the
-- browser (src/lib/username.ts) and again in change_my_username();
-- this answers only the questions that need the table. Reveals no
-- more than the public SELECT on profiles already does.
CREATE OR REPLACE FUNCTION public.username_available(p_username TEXT)
RETURNS TEXT
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid  UUID := auth.uid();
  v_name TEXT := lower(btrim(regexp_replace(COALESCE(p_username, ''), '^@+', '')));
  v_skel TEXT;
BEGIN
  IF v_name = '' THEN RETURN 'taken'; END IF;

  IF EXISTS (SELECT 1 FROM public.profiles
              WHERE username = v_name AND (v_uid IS NULL OR id <> v_uid)) THEN
    RETURN 'taken';
  END IF;

  IF EXISTS (SELECT 1 FROM public.username_reserved WHERE name = v_name) THEN
    RETURN 'reserved';
  END IF;

  -- Quarantine: someone else's released handle is not free yet.
  IF EXISTS (SELECT 1 FROM public.username_history
              WHERE username = v_name
                AND released_at > NOW() - INTERVAL '90 days'
                AND (profile_id IS NULL OR v_uid IS NULL OR profile_id <> v_uid)) THEN
    RETURN 'taken';
  END IF;

  v_skel := public.username_skeleton(v_name);
  IF v_skel <> '' AND EXISTS (
       SELECT 1 FROM public.profiles
        WHERE public.username_skeleton(username) = v_skel
          AND (v_uid IS NULL OR id <> v_uid)) THEN
    RETURN 'lookalike';
  END IF;

  RETURN 'ok';
END
$$;

GRANT EXECUTE ON FUNCTION public.username_available(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.username_available(TEXT) TO service_role;

-- ─── 8. Change my handle ─────────────────────────────────────
-- The only writer of profiles.username. Every rule from
-- src/lib/username.ts is re-applied here, because the browser copy can
-- be bypassed and this one cannot.
--
-- p_keep_redirect = TRUE  -> the old address forwards to the new one
--                            (someone renaming themselves keeps the
--                            links they have already shared).
-- p_keep_redirect = FALSE -> the old address stops resolving and the
--                            history row keeps no link to the member
--                            (someone who wants the old handle not to
--                            lead to them any more).
CREATE OR REPLACE FUNCTION public.change_my_username(
  p_username      TEXT,
  p_keep_redirect BOOLEAN DEFAULT TRUE
)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid     UUID := auth.uid();
  v_new     TEXT;
  v_old     TEXT;
  v_changed TIMESTAMPTZ;
  v_skel    TEXT;
  v_keep    BOOLEAN := COALESCE(p_keep_redirect, TRUE);
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'sign in first' USING ERRCODE = 'insufficient_privilege';
  END IF;

  v_new := lower(btrim(regexp_replace(COALESCE(p_username, ''), '^@+', '')));

  -- Format — the app's rule, not the looser column constraint.
  IF v_new = '' THEN
    RAISE EXCEPTION 'username_empty' USING ERRCODE = 'check_violation';
  END IF;
  IF char_length(v_new) < 2 THEN
    RAISE EXCEPTION 'username_too_short' USING ERRCODE = 'check_violation';
  END IF;
  IF char_length(v_new) > 30 THEN
    RAISE EXCEPTION 'username_too_long' USING ERRCODE = 'check_violation';
  END IF;
  IF v_new !~ '^[a-z0-9_.-]+$' THEN
    RAISE EXCEPTION 'username_invalid_chars' USING ERRCODE = 'check_violation';
  END IF;
  -- `user_` stays with the seeded placeholders, so that "never chosen"
  -- remains recognisable and cannot be worn by someone else.
  IF v_new LIKE 'user\_%' THEN
    RAISE EXCEPTION 'username_placeholder_shape' USING ERRCODE = 'check_violation';
  END IF;
  IF EXISTS (SELECT 1 FROM public.username_reserved WHERE name = v_new) THEN
    RAISE EXCEPTION 'username_reserved' USING ERRCODE = 'check_violation';
  END IF;

  SELECT username, username_changed_at
    INTO v_old, v_changed
    FROM public.profiles
   WHERE id = v_uid
     FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'no profile for this account' USING ERRCODE = 'no_data_found';
  END IF;

  -- Saving the same handle again is not a change and must not start a
  -- cooldown or release anything.
  IF v_old = v_new THEN
    UPDATE public.profiles SET username_chosen = TRUE WHERE id = v_uid;
    RETURN v_new;
  END IF;

  -- Cooldown. The FIRST choice is free (username_changed_at IS NULL),
  -- so nobody is locked out of fixing an email-derived handle.
  IF v_changed IS NOT NULL AND v_changed > NOW() - INTERVAL '30 days' THEN
    RAISE EXCEPTION 'username_cooldown %', to_char(v_changed + INTERVAL '30 days', 'YYYY-MM-DD')
      USING ERRCODE = 'check_violation';
  END IF;

  IF EXISTS (SELECT 1 FROM public.profiles WHERE username = v_new AND id <> v_uid) THEN
    RAISE EXCEPTION 'username_taken' USING ERRCODE = 'unique_violation';
  END IF;

  -- Quarantine — an abandoned identity is not up for grabs for 90 days.
  IF EXISTS (SELECT 1 FROM public.username_history
              WHERE username = v_new
                AND released_at > NOW() - INTERVAL '90 days'
                AND (profile_id IS NULL OR profile_id <> v_uid)) THEN
    RAISE EXCEPTION 'username_taken' USING ERRCODE = 'unique_violation';
  END IF;

  -- Look-alike of a handle somebody else holds. This matters more here
  -- than on most sites: the @ is how a person is tagged in a version's
  -- credits, and those credits feed the signed rights log (m029).
  v_skel := public.username_skeleton(v_new);
  IF v_skel <> '' AND EXISTS (
       SELECT 1 FROM public.profiles
        WHERE public.username_skeleton(username) = v_skel AND id <> v_uid) THEN
    RAISE EXCEPTION 'username_lookalike' USING ERRCODE = 'unique_violation';
  END IF;

  -- Release the old handle. profile_id stays NULL when the member asked
  -- not to forward it: quarantined, but not traceable back to them.
  INSERT INTO public.username_history (username, profile_id, released_at, redirect)
  VALUES (v_old, CASE WHEN v_keep THEN v_uid ELSE NULL END, NOW(), v_keep)
  ON CONFLICT (username) DO UPDATE
    SET profile_id  = EXCLUDED.profile_id,
        released_at = EXCLUDED.released_at,
        redirect    = EXCLUDED.redirect;

  UPDATE public.profiles
     SET username            = v_new,
         username_chosen     = TRUE,
         username_changed_at = NOW()
   WHERE id = v_uid;

  -- Re-claiming a handle of one's own: it is in use again, so it is no
  -- longer a released handle.
  DELETE FROM public.username_history
   WHERE username = v_new AND profile_id = v_uid;

  RETURN v_new;
END
$$;

GRANT EXECUTE ON FUNCTION public.change_my_username(TEXT, BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION public.change_my_username(TEXT, BOOLEAN) TO service_role;

-- ─── 9. Old address -> current address ───────────────────────
-- Used by /pro/[username] when no profile matches, in place of a 404.
-- Returns a single handle; the table itself stays unreadable. A handle
-- somebody else has taken since is NOT forwarded, and a handle whose
-- owner asked not to forward it (redirect = FALSE, profile_id NULL) is
-- not forwarded either.
CREATE OR REPLACE FUNCTION public.resolve_username(p_username TEXT)
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT p.username
    FROM public.username_history h
    JOIN public.profiles p ON p.id = h.profile_id
   WHERE h.username = lower(btrim(regexp_replace(COALESCE(p_username, ''), '^@+', '')))
     AND h.redirect
     AND NOT EXISTS (
       SELECT 1 FROM public.profiles x WHERE x.username = h.username
     )
   LIMIT 1;
$$;

GRANT EXECUTE ON FUNCTION public.resolve_username(TEXT) TO anon;
GRANT EXECUTE ON FUNCTION public.resolve_username(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.resolve_username(TEXT) TO service_role;

-- ─── 10. Stop seeding the handle from the email ──────────────
--
-- ⚠️ CORRECTION, added 2026-12-21 (v0.11.155, D-8). THE PARAGRAPH BELOW
--    IS NOT ACCURATE, and the SQL in this file has NOT been changed —
--    this migration has already run on production, so only this note is
--    added.
--
--    It says "Everything else in the function … is unchanged from m018".
--    It is not: **the `EXCEPTION WHEN OTHERS` handler that m003 added is
--    missing from the body below.** m003 added it after a real outage in
--    which every signup failed ("Database error saving new user"), so
--    that a failed profile insert could never again roll back the
--    `auth.users` INSERT. m018 kept it; this migration lost it.
--
--    The other half of m003's fix — `SET search_path = public, pg_temp`
--    — IS still here, so the original failure mode stayed closed.
--
--    Restored by `db/m038_restore_signup_guard.sql`. If you are reading
--    this to learn what the function looks like, read m038 instead; it
--    is the current definition.
--
--    ⚠️ **IF YOU RUN THIS MIGRATION AGAIN, RUN m038 AFTER IT.** The
--    CREATE OR REPLACE below is unconditional, so a re-run of m034 —
--    which the operator does whenever a new `profiles` column needs its
--    grants rebuilt — silently removes the guard a second time.
--
-- The only change to handle_new_user(): `username` becomes a neutral
-- placeholder for everyone, email or Google alike. The member is asked
-- to choose on their first visit to the dashboard. Everything else in
-- the function (display_name, the profile_private seed) is unchanged
-- from m018.
--
-- NOTE on display_name: for a Google sign-up it is still
-- `raw_user_meta_data->>'full_name'`, i.e. the member's real name as
-- Google supplies it. That is visible and editable in the profile
-- editor, and it is NOT touched here -- renaming people's display name
-- behind their back would be its own surprise. It is worth telling a
-- member who asks to be anonymous that this field exists.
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
  -- v0.11.143 — was LOWER(REGEXP_REPLACE(SPLIT_PART(user_email,'@',1), …)),
  -- which published half of every member's email address. The handle is
  -- now chosen by the member; this is only a placeholder that holds the
  -- NOT NULL column until they do.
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

  INSERT INTO public.profile_private (id)
  VALUES (NEW.id)
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END
$$;

COMMIT;

-- ============================================================
-- VERIFY (run after COMMIT; each should answer as noted)
-- ============================================================
-- (a) The two columns exist, everyone starts "not chosen":
--     SELECT COUNT(*) FILTER (WHERE NOT username_chosen) AS to_prompt,
--            COUNT(*) AS total
--       FROM public.profiles;
--
-- (b) username is NO LONGER writable by a member, the editable
--     columns still are (expect username absent, display_name present):
--     SELECT column_name FROM information_schema.column_privileges
--      WHERE table_name = 'profiles' AND grantee = 'authenticated'
--        AND privilege_type = 'UPDATE'
--      ORDER BY column_name;
--
-- (c) The aggregates are protected too (expect 0 rows):
--     SELECT column_name FROM information_schema.column_privileges
--      WHERE table_name = 'profiles' AND grantee = 'authenticated'
--        AND privilege_type = 'UPDATE'
--        AND column_name IN ('average_review', 'review_count');
--
-- (d) The constraint is attached but not validated (expect t, f):
--     SELECT conname, convalidated FROM pg_constraint
--      WHERE conname = 'username_format';
--
-- (e) The look-alike form works (expect danalevi four times):
--     SELECT public.username_skeleton(v)
--       FROM unnest(ARRAY['dana_levi','dana.levi','dana-levi','dana1evi']) v;
--
-- (f) Four functions exist and are SECURITY DEFINER where expected:
--     SELECT proname, prosecdef FROM pg_proc
--      WHERE proname IN ('change_my_username','resolve_username',
--                        'username_available','username_skeleton')
--      ORDER BY proname;
--
-- LATER, once the pre-flight query returns no rows, the constraint can
-- be promoted (SHARE UPDATE EXCLUSIVE — reads and writes keep working):
--     ALTER TABLE public.profiles VALIDATE CONSTRAINT username_format;
-- ============================================================
