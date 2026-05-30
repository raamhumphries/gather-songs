-- ============================================================
-- GATHER SONGS — Migration 009
-- Lock songs.created_at and songs.owner_id against tampering
-- ============================================================
--
-- WHY (root cause / product need):
--   The product requires that EVERY song's upload date is system-generated
--   and CANNOT be edited or changed by any user — it is part of the
--   copyright-proof record for that song. Today:
--     • The column defaults to NOW() on INSERT (good).
--     • The TypeScript Update type excludes `created_at` (good for the
--       typed write path).
--   BUT:
--     • RLS policy `songs_update_own` lets the owner UPDATE any column on
--       their own song.
--     • The project-wide `as never` cast convention (see
--       SUPABASE WRITE-CALL CONVENTION in the project rules) explicitly
--       opts out of compile-time field-level checks.
--   In combination, a buggy or malicious client could PATCH `created_at`
--   on the songs table and rewrite history. There is currently no DB-level
--   guard against this.
--
--   The same exposure exists for `owner_id`: the ownership of a song
--   must never be silently transferred — moving it to a different user is
--   a deletion+reinsertion operation, never an UPDATE.
--
-- WHAT THIS DOES:
--   Adds a single BEFORE UPDATE trigger on public.songs whose function
--   silently restores `created_at` and `owner_id` from the OLD row before
--   the update lands. This is intentionally NON-FAILING — a generic
--   "update everything" call won't error; the immutable columns simply
--   refuse to change. This pairs well with the existing
--   `trg_songs_updated_at` BEFORE UPDATE trigger (both BEFORE triggers run
--   in alphabetical order; the lock_immutable trigger runs after the
--   updated_at trigger, but neither touches the other's column).
--
-- WHEN TO RUN:
--   Run ONCE in the Supabase SQL Editor for every existing environment
--   (production + any staging) BEFORE deploying v0.11.40. New environments
--   pick the trigger up from db/schema.sql directly.
--
-- IDEMPOTENT:
--   Yes. CREATE OR REPLACE FUNCTION + DROP TRIGGER IF EXISTS make this
--   safe to run multiple times.
--
-- REVERSIBLE:
--   Yes — purely additive, no data is rewritten by the migration itself.
--   To revert:
--     DROP TRIGGER IF EXISTS trg_songs_lock_immutable ON public.songs;
--     DROP FUNCTION IF EXISTS public.lock_song_immutable_fields();
-- ============================================================

BEGIN;

-- ------------------------------------------------------------
-- 1. Trigger function — restores immutable fields silently.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.lock_song_immutable_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  -- created_at: the copyright-proof upload date. Once set, never change.
  -- We restore silently rather than RAISE EXCEPTION so existing legitimate
  -- full-row updates (e.g., the `as never`-cast UPDATE in EditSongForm)
  -- keep working — only the protected column refuses to move.
  IF NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE NOTICE 'songs.created_at is immutable; ignoring change attempt for song %', OLD.id;
    NEW.created_at := OLD.created_at;
  END IF;

  -- owner_id: ownership cannot be silently transferred via UPDATE.
  -- A legitimate ownership transfer (if ever needed) must be modelled as
  -- an explicit operation that bypasses this trigger (e.g., a SECURITY
  -- DEFINER function), not a regular client-side UPDATE.
  IF NEW.owner_id IS DISTINCT FROM OLD.owner_id THEN
    RAISE NOTICE 'songs.owner_id is immutable; ignoring change attempt for song %', OLD.id;
    NEW.owner_id := OLD.owner_id;
  END IF;

  RETURN NEW;
END;
$$;

-- ------------------------------------------------------------
-- 2. (Re)attach the trigger.
-- ------------------------------------------------------------
DROP TRIGGER IF EXISTS trg_songs_lock_immutable ON public.songs;
CREATE TRIGGER trg_songs_lock_immutable
  BEFORE UPDATE ON public.songs
  FOR EACH ROW EXECUTE FUNCTION public.lock_song_immutable_fields();

COMMIT;

-- ============================================================
-- VERIFICATION — run after the migration
-- ============================================================
-- (a) Confirm the trigger is attached:
SELECT tgname, tgenabled, tgtype, pg_get_triggerdef(oid)
FROM pg_trigger
WHERE tgrelid = 'public.songs'::regclass
  AND tgname = 'trg_songs_lock_immutable';
-- Expect ONE row, tgenabled = 'O' (enabled).

-- (b) Functional test — pick any song you own; try to rewrite created_at.
--     The UPDATE should report "1 row updated" but the timestamp should
--     remain unchanged afterwards.
-- Example (replace the UUID):
--   SELECT id, title, created_at FROM songs LIMIT 1;
--   UPDATE songs SET created_at = '2000-01-01T00:00:00Z' WHERE id = '<that uuid>';
--   SELECT id, title, created_at FROM songs WHERE id = '<that uuid>';
-- Expect: created_at unchanged from step 1; a NOTICE in the query log.

-- (c) Same test for owner_id (using a different real user uuid):
--   UPDATE songs SET owner_id = '<some other uuid>' WHERE id = '<that uuid>';
--   SELECT id, owner_id FROM songs WHERE id = '<that uuid>';
-- Expect: owner_id unchanged; a NOTICE in the query log.
