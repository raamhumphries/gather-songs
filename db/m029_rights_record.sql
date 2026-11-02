-- ============================================================
-- GATHER SONGS — Migration 029  (v0.11.125)
-- FEATURE: the rights record, stage R-1. A default contract type on
--          the profile, and a log of every change that nobody can edit
--          or delete.
-- ============================================================
--
-- WHY (operator, 2026-11-02; design: docs/design/rights-record.md):
--   _"שמשתמש יצהיר כוונות מראש בבחירת סוג חוזה […] באופן שאף משתמש לא_
--   _יוכל למחוק […] אם יש שינוי […] צריך שיהיה מתועד מה שונה ולמה […]_
--   _ההסכם צריך להיות ברמת שיר אבל עם ערך דיפולט ברמת המשתמש"_
--   The contract type is a declared intent, not a contract. Each person
--   has a default (public on the profile), each song has its own type
--   (copied from the default when the song is created), and the site
--   records every change: what, when, who and why.
--
-- WHAT THIS DOES (one transaction — all or nothing):
--   1. `profiles.default_contract_type` — the person's default (NULL =
--      not chosen yet). Only its owner can change it (existing policy).
--   2. `public.rights_log` — the record. One row per event:
--        default_set    a person changed their default
--        song_baseline  "what the song had when the record started"
--                       (one row per existing song, written below)
--        song_created   a new song and its type (from the default or
--                       chosen for it)
--        song_type_set  a song's type changed
--        song_deleted   a song was deleted (its last type is kept)
--      Each row keeps the names as they were (song title), a reason
--      code and an optional note (≤ 300), and two hashes: `prev_hash`
--      (the row before it) and `row_hash` (SHA-256 of this row + the
--      previous hash). Changing an old row breaks every hash after it.
--      Three empty columns wait for the external timestamp (R-2).
--   3. Nobody writes to it directly: no INSERT / UPDATE / DELETE grant
--      for anyone, and a trigger refuses UPDATE / DELETE / TRUNCATE
--      (the only allowed update: adding the external timestamp to a row
--      that has none — R-2). Rows are written only by the SECURITY
--      DEFINER functions below, inside the same transaction as the
--      change itself, so a change can't happen without its row.
--      No foreign keys: deleting a song or an account keeps its rows.
--   4. Triggers that write the rows: on `profiles` (default changed),
--      on `songs` (created / type changed / deleted).
--   5. Two RPCs the app calls to change a value WITH a reason:
--      `set_my_default_contract(type, reason, note)` and
--      `set_song_contract_type(song, type, reason, note)`. A direct
--      update (old app code, the dashboard) is still recorded — just
--      without a reason.
--   6. Reading: a person sees their own rows (their default, their
--      songs, what they did). Anyone may read a person's DEFAULT history
--      through `contract_default_history(profile)` — without the note,
--      which only its writer sees.
--   7. A starting row for every existing song (`song_baseline`), so the
--      record says what each song had on the day it began.
--   8. `rights_log_check()` — recomputes the whole chain; for the
--      operator in the SQL Editor (not callable from the site).
--
-- WHEN TO RUN:
--   Once, in the Supabase SQL Editor, whenever convenient. The app works
--   before it runs: the default and the history are simply not shown,
--   and songs save their type as before.
--   Guide: docs/operator-tasks/OT-16-run-m029.md
--
-- IDEMPOTENT: yes — IF NOT EXISTS, CREATE OR REPLACE, DROP … IF EXISTS
--   before every trigger / policy; the baseline only adds songs that
--   have no row yet.
-- ============================================================

BEGIN;

-- ─── 1. The default on the profile ───────────────────────────
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS default_contract_type contract_type_enum;

-- ─── 2. The record ───────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.rights_log (
  id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  created_at    TIMESTAMPTZ NOT NULL,
  kind          TEXT NOT NULL CHECK (kind IN (
                  'default_set', 'song_baseline', 'song_created', 'song_type_set', 'song_deleted')),
  actor_id      UUID,
  profile_id    UUID NOT NULL,
  song_id       UUID,
  song_title    TEXT CHECK (song_title IS NULL OR char_length(song_title) <= 300),
  from_type     TEXT CHECK (from_type IS NULL OR from_type IN ('A', 'B', 'C', 'D', 'E')),
  to_type       TEXT CHECK (to_type IS NULL OR to_type IN ('A', 'B', 'C', 'D', 'E')),
  source        TEXT CHECK (source IS NULL OR source IN ('default', 'chosen', 'baseline')),
  reason        TEXT CHECK (reason IS NULL OR reason IN (
                  'direction', 'song_changed', 'role_changed', 'agreed', 'mistake', 'other')),
  note          TEXT CHECK (note IS NULL OR char_length(note) <= 300),
  prev_hash     TEXT CHECK (prev_hash IS NULL OR prev_hash ~ '^[0-9a-f]{64}$'),
  row_hash      TEXT NOT NULL CHECK (row_hash ~ '^[0-9a-f]{64}$'),
  tsa_provider  TEXT CHECK (tsa_provider IS NULL OR char_length(tsa_provider) <= 60),
  tsa_token     TEXT CHECK (tsa_token IS NULL OR char_length(tsa_token) <= 20000),
  tsa_at        TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_rights_log_profile ON public.rights_log (profile_id, id DESC);
CREATE INDEX IF NOT EXISTS idx_rights_log_song ON public.rights_log (song_id, id DESC) WHERE song_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_rights_log_actor ON public.rights_log (actor_id) WHERE actor_id IS NOT NULL;

-- ─── 3a. Permissions: read only, and only through RLS ────────
REVOKE ALL ON public.rights_log FROM PUBLIC;
REVOKE ALL ON public.rights_log FROM anon;
REVOKE ALL ON public.rights_log FROM authenticated;
REVOKE ALL ON public.rights_log FROM service_role;
GRANT SELECT ON public.rights_log TO authenticated;
GRANT SELECT ON public.rights_log TO service_role;

ALTER TABLE public.rights_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "rights_log_select_own" ON public.rights_log;
CREATE POLICY "rights_log_select_own"
  ON public.rights_log FOR SELECT
  USING (profile_id = auth.uid() OR actor_id = auth.uid());

-- ─── 3b. Append-only ─────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.rights_log_guard()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF TG_OP = 'UPDATE'
     AND OLD.tsa_token IS NULL AND NEW.tsa_token IS NOT NULL
     AND (to_jsonb(NEW) - 'tsa_provider' - 'tsa_token' - 'tsa_at')
       = (to_jsonb(OLD) - 'tsa_provider' - 'tsa_token' - 'tsa_at') THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'rights_log is append-only (% refused)', TG_OP
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

DROP TRIGGER IF EXISTS trg_rights_log_guard ON public.rights_log;
CREATE TRIGGER trg_rights_log_guard
  BEFORE UPDATE OR DELETE ON public.rights_log
  FOR EACH ROW EXECUTE FUNCTION public.rights_log_guard();

DROP TRIGGER IF EXISTS trg_rights_log_guard_truncate ON public.rights_log;
CREATE TRIGGER trg_rights_log_guard_truncate
  BEFORE TRUNCATE ON public.rights_log
  FOR EACH STATEMENT EXECUTE FUNCTION public.rights_log_guard();

-- ─── 3c. The hash (mirrored in src/lib/rightsHash.ts) ────────
-- Every field is written as "<length>:<value>" ("-" for NULL), joined
-- with "|", after a version tag. The length prefix keeps a "|" inside a
-- title or note from shifting fields. Time: UTC, microseconds.
CREATE OR REPLACE FUNCTION public.rights_log_field(p TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
SET search_path = public, pg_temp
AS $$
  SELECT CASE WHEN p IS NULL THEN '-' ELSE char_length(p)::text || ':' || p END;
$$;

CREATE OR REPLACE FUNCTION public.rights_log_hash(
  p_prev TEXT, p_at TIMESTAMPTZ, p_kind TEXT, p_actor UUID, p_profile UUID, p_song UUID,
  p_title TEXT, p_from TEXT, p_to TEXT, p_source TEXT, p_reason TEXT, p_note TEXT
)
RETURNS TEXT
LANGUAGE sql
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT encode(sha256(convert_to(
    'gs-rights-v1'
    || '|' || public.rights_log_field(p_prev)
    || '|' || public.rights_log_field(to_char(p_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'))
    || '|' || public.rights_log_field(p_kind)
    || '|' || public.rights_log_field(p_actor::text)
    || '|' || public.rights_log_field(p_profile::text)
    || '|' || public.rights_log_field(p_song::text)
    || '|' || public.rights_log_field(p_title)
    || '|' || public.rights_log_field(p_from)
    || '|' || public.rights_log_field(p_to)
    || '|' || public.rights_log_field(p_source)
    || '|' || public.rights_log_field(p_reason)
    || '|' || public.rights_log_field(p_note),
    'UTF8')), 'hex');
$$;

-- ─── 3d. The only way in ─────────────────────────────────────
CREATE OR REPLACE FUNCTION public.rights_log_append(
  p_kind TEXT, p_actor UUID, p_profile UUID, p_song UUID, p_title TEXT,
  p_from TEXT, p_to TEXT, p_source TEXT, p_reason TEXT, p_note TEXT
)
RETURNS BIGINT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_prev  TEXT;
  v_at    TIMESTAMPTZ;
  v_title TEXT := left(p_title, 300);
  v_note  TEXT := NULLIF(left(btrim(p_note), 300), '');
  v_id    BIGINT;
BEGIN
  -- One writer at a time, so the chain never forks.
  PERFORM pg_advisory_xact_lock(hashtext('gs_rights_log'));
  SELECT row_hash INTO v_prev FROM public.rights_log ORDER BY id DESC LIMIT 1;
  v_at := date_trunc('microseconds', clock_timestamp());

  INSERT INTO public.rights_log (
    created_at, kind, actor_id, profile_id, song_id, song_title,
    from_type, to_type, source, reason, note, prev_hash, row_hash
  ) VALUES (
    v_at, p_kind, p_actor, p_profile, p_song, v_title,
    p_from, p_to, p_source, p_reason, v_note, v_prev,
    public.rights_log_hash(v_prev, v_at, p_kind, p_actor, p_profile, p_song,
                           v_title, p_from, p_to, p_source, p_reason, v_note)
  )
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;

-- Functions in `public` are callable through the Data API by default;
-- this one must never be.
REVOKE ALL ON FUNCTION public.rights_log_append(TEXT, UUID, UUID, UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.rights_log_append(TEXT, UUID, UUID, UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) FROM anon;
REVOKE ALL ON FUNCTION public.rights_log_append(TEXT, UUID, UUID, UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) FROM authenticated;

-- The reason and note an RPC below passes to the triggers (local to
-- the transaction). Empty → NULL.
CREATE OR REPLACE FUNCTION public.rights_log_setting(p_name TEXT)
RETURNS TEXT
LANGUAGE sql
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT NULLIF(current_setting('gs.rights_' || p_name, true), '');
$$;

-- ─── 4a. Profiles: the default changed ───────────────────────
CREATE OR REPLACE FUNCTION public.rights_log_profile_default()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  PERFORM public.rights_log_append(
    'default_set', auth.uid(), NEW.id, NULL, NULL,
    OLD.default_contract_type::text, NEW.default_contract_type::text, NULL,
    public.rights_log_setting('reason'), public.rights_log_setting('note'));
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_rights_default ON public.profiles;
CREATE TRIGGER trg_profiles_rights_default
  AFTER UPDATE OF default_contract_type ON public.profiles
  FOR EACH ROW
  WHEN (OLD.default_contract_type IS DISTINCT FROM NEW.default_contract_type)
  EXECUTE FUNCTION public.rights_log_profile_default();

-- ─── 4b. Songs: created / type changed / deleted ─────────────
CREATE OR REPLACE FUNCTION public.rights_log_song()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_default TEXT;
BEGIN
  IF TG_OP = 'INSERT' THEN
    SELECT p.default_contract_type::text INTO v_default
      FROM public.profiles p WHERE p.id = NEW.owner_id;
    PERFORM public.rights_log_append(
      'song_created', auth.uid(), NEW.owner_id, NEW.id, NEW.title,
      NULL, NEW.contract_type::text,
      CASE WHEN v_default = NEW.contract_type::text THEN 'default' ELSE 'chosen' END,
      NULL, NULL);
    RETURN NEW;
  ELSIF TG_OP = 'UPDATE' THEN
    PERFORM public.rights_log_append(
      'song_type_set', auth.uid(), NEW.owner_id, NEW.id, NEW.title,
      OLD.contract_type::text, NEW.contract_type::text, 'chosen',
      public.rights_log_setting('reason'), public.rights_log_setting('note'));
    RETURN NEW;
  ELSE
    PERFORM public.rights_log_append(
      'song_deleted', auth.uid(), OLD.owner_id, OLD.id, OLD.title,
      OLD.contract_type::text, NULL, NULL, NULL, NULL);
    RETURN OLD;
  END IF;
END;
$$;

DROP TRIGGER IF EXISTS trg_songs_rights_insert ON public.songs;
CREATE TRIGGER trg_songs_rights_insert
  AFTER INSERT ON public.songs
  FOR EACH ROW EXECUTE FUNCTION public.rights_log_song();

DROP TRIGGER IF EXISTS trg_songs_rights_type ON public.songs;
CREATE TRIGGER trg_songs_rights_type
  AFTER UPDATE OF contract_type ON public.songs
  FOR EACH ROW
  WHEN (OLD.contract_type IS DISTINCT FROM NEW.contract_type)
  EXECUTE FUNCTION public.rights_log_song();

DROP TRIGGER IF EXISTS trg_songs_rights_delete ON public.songs;
CREATE TRIGGER trg_songs_rights_delete
  AFTER DELETE ON public.songs
  FOR EACH ROW EXECUTE FUNCTION public.rights_log_song();

-- ─── 5. Changing a value with a reason ───────────────────────
CREATE OR REPLACE FUNCTION public.rights_check_reason(p_reason TEXT, p_note TEXT)
RETURNS VOID
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public, pg_temp
AS $$
BEGIN
  IF p_reason IS NOT NULL AND p_reason NOT IN
     ('direction', 'song_changed', 'role_changed', 'agreed', 'mistake', 'other') THEN
    RAISE EXCEPTION 'unknown reason: %', p_reason USING ERRCODE = 'check_violation';
  END IF;
  IF p_note IS NOT NULL AND char_length(btrim(p_note)) > 300 THEN
    RAISE EXCEPTION 'note longer than 300 characters' USING ERRCODE = 'check_violation';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.set_my_default_contract(
  p_type contract_type_enum, p_reason TEXT DEFAULT NULL, p_note TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'sign in first' USING ERRCODE = 'insufficient_privilege';
  END IF;
  PERFORM public.rights_check_reason(p_reason, p_note);
  PERFORM set_config('gs.rights_reason', COALESCE(p_reason, ''), true);
  PERFORM set_config('gs.rights_note', COALESCE(btrim(p_note), ''), true);
  UPDATE public.profiles SET default_contract_type = p_type WHERE id = auth.uid();
  PERFORM set_config('gs.rights_reason', '', true);
  PERFORM set_config('gs.rights_note', '', true);
END;
$$;

CREATE OR REPLACE FUNCTION public.set_song_contract_type(
  p_song UUID, p_type contract_type_enum, p_reason TEXT DEFAULT NULL, p_note TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'sign in first' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF p_type IS NULL THEN
    RAISE EXCEPTION 'a song always has a type' USING ERRCODE = 'check_violation';
  END IF;
  PERFORM public.rights_check_reason(p_reason, p_note);
  PERFORM set_config('gs.rights_reason', COALESCE(p_reason, ''), true);
  PERFORM set_config('gs.rights_note', COALESCE(btrim(p_note), ''), true);
  UPDATE public.songs SET contract_type = p_type WHERE id = p_song AND owner_id = auth.uid();
  IF NOT FOUND THEN
    RAISE EXCEPTION 'only the song''s owner can change its type' USING ERRCODE = 'insufficient_privilege';
  END IF;
  PERFORM set_config('gs.rights_reason', '', true);
  PERFORM set_config('gs.rights_note', '', true);
END;
$$;

REVOKE ALL ON FUNCTION public.set_my_default_contract(contract_type_enum, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.set_my_default_contract(contract_type_enum, TEXT, TEXT) FROM anon;
GRANT EXECUTE ON FUNCTION public.set_my_default_contract(contract_type_enum, TEXT, TEXT) TO authenticated;
REVOKE ALL ON FUNCTION public.set_song_contract_type(UUID, contract_type_enum, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.set_song_contract_type(UUID, contract_type_enum, TEXT, TEXT) FROM anon;
GRANT EXECUTE ON FUNCTION public.set_song_contract_type(UUID, contract_type_enum, TEXT, TEXT) TO authenticated;

-- ─── 6. Anyone: a person's default history (no notes) ────────
CREATE OR REPLACE FUNCTION public.contract_default_history(p_profile UUID)
RETURNS TABLE (id BIGINT, created_at TIMESTAMPTZ, from_type TEXT, to_type TEXT, reason TEXT, row_hash TEXT)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT l.id, l.created_at, l.from_type, l.to_type, l.reason, l.row_hash
    FROM public.rights_log l
   WHERE l.kind = 'default_set' AND l.profile_id = p_profile
   ORDER BY l.id DESC
   LIMIT 50;
$$;

GRANT EXECUTE ON FUNCTION public.contract_default_history(UUID) TO anon;
GRANT EXECUTE ON FUNCTION public.contract_default_history(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.contract_default_history(UUID) TO service_role;

-- ─── 7. Where the record starts: every existing song ─────────
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT s.id, s.owner_id, s.title, s.contract_type::text AS t
      FROM public.songs s
     WHERE NOT EXISTS (SELECT 1 FROM public.rights_log l WHERE l.song_id = s.id)
     ORDER BY s.created_at, s.id
  LOOP
    PERFORM public.rights_log_append(
      'song_baseline', NULL, r.owner_id, r.id, r.title, NULL, r.t, 'baseline', NULL, NULL);
  END LOOP;
END
$$;

-- ─── 8. Checking the chain (operator, SQL Editor) ────────────
CREATE OR REPLACE FUNCTION public.rights_log_check()
RETURNS TABLE (rows_checked BIGINT, first_broken_id BIGINT)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  r      RECORD;
  v_prev TEXT := NULL;
  v_n    BIGINT := 0;
BEGIN
  FOR r IN SELECT * FROM public.rights_log ORDER BY id LOOP
    v_n := v_n + 1;
    IF r.prev_hash IS DISTINCT FROM v_prev
       OR r.row_hash <> public.rights_log_hash(r.prev_hash, r.created_at, r.kind, r.actor_id,
            r.profile_id, r.song_id, r.song_title, r.from_type, r.to_type, r.source, r.reason, r.note) THEN
      rows_checked := v_n; first_broken_id := r.id;
      RETURN NEXT; RETURN;
    END IF;
    v_prev := r.row_hash;
  END LOOP;
  rows_checked := v_n; first_broken_id := NULL;
  RETURN NEXT;
END;
$$;

REVOKE ALL ON FUNCTION public.rights_log_check() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.rights_log_check() FROM anon;
REVOKE ALL ON FUNCTION public.rights_log_check() FROM authenticated;

COMMIT;

-- ============================================================
-- VERIFICATION — run after the migration (optional)
-- ============================================================
-- One row: rows_checked = the number of songs you have (or more),
-- first_broken_id empty (NULL) — the chain is whole.
--   SELECT * FROM public.rights_log_check();
