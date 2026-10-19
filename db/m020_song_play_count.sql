-- ============================================================
-- GATHER SONGS — Migration 020  (v0.11.91)
-- FEATURE: song play counter actually counts (songs.play_count)
-- ============================================================
--
-- WHY (status-board U-5, operator task OT-7):
--   `songs.play_count` has existed since schema.sql ("auto-updated by
--   triggers") but nothing ever wrote to it — every song shows 0. A
--   listener cannot UPDATE someone else's song (owner-only RLS policy
--   `songs_update_own`), so the counter has to move through a
--   SECURITY DEFINER function, the same pattern as m019 (Convention #25).
--
-- WHAT THIS DOES (one transaction — all or nothing):
--   1. `public.record_song_play(p_song_id UUID)` — adds 1 to the song's
--      play_count. Callable by guests and signed-in users. It counts
--      only public songs, and never the owner's own plays. It marks the
--      transaction (`gs.recording_play`) so the two triggers below know
--      this write came from the counter.
--   2. `lock_song_immutable_fields()` now also restores `play_count`
--      unless the write came from record_song_play — an owner can no
--      longer set their own counter with a direct PATCH. Same silent
--      "restore, don't raise" behaviour as created_at / owner_id (m009).
--   3. `trg_songs_updated_at` now calls `touch_song_updated_at()`,
--      which skips the bump for a counter write — a play is not an edit,
--      and `updated_at` drives the sitemap's lastmod.
--
-- ABUSE (accepted): the function is public, so someone could call it
--   in a loop to inflate a song's number. It is a vanity counter, the
--   app de-duplicates per browser session, and the function only ever
--   adds 1 to `play_count` — no other column, no other table.
--
-- WHEN TO RUN:
--   Once, in the Supabase SQL Editor, whenever convenient. The app works
--   before it runs: the player's call fails quietly and the counter
--   stays hidden while it is 0. Guide: docs/operator-tasks/OT-7-run-m020.md
--
-- IDEMPOTENT: yes — CREATE OR REPLACE + DROP TRIGGER IF EXISTS.
-- ============================================================

BEGIN;

-- ─── 1. The counter ──────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.record_song_play(p_song_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  PERFORM set_config('gs.recording_play', 'on', true);

  UPDATE public.songs
  SET play_count = play_count + 1
  WHERE id = p_song_id
    AND is_public = TRUE
    AND owner_id IS DISTINCT FROM auth.uid();

  PERFORM set_config('gs.recording_play', 'off', true);
END;
$$;

COMMENT ON FUNCTION public.record_song_play(UUID) IS
  'Adds 1 to songs.play_count for a public song, ignoring the owner''s own plays. SECURITY DEFINER because listeners cannot UPDATE other users'' songs (m020).';

REVOKE EXECUTE ON FUNCTION public.record_song_play(UUID) FROM PUBLIC;
GRANT  EXECUTE ON FUNCTION public.record_song_play(UUID) TO anon, authenticated;

-- ─── 2. play_count joins the locked columns ──────────────────
CREATE OR REPLACE FUNCTION public.lock_song_immutable_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE NOTICE 'songs.created_at is immutable; ignoring change attempt for song %', OLD.id;
    NEW.created_at := OLD.created_at;
  END IF;
  IF NEW.owner_id IS DISTINCT FROM OLD.owner_id THEN
    RAISE NOTICE 'songs.owner_id is immutable; ignoring change attempt for song %', OLD.id;
    NEW.owner_id := OLD.owner_id;
  END IF;
  IF NEW.play_count IS DISTINCT FROM OLD.play_count
     AND COALESCE(current_setting('gs.recording_play', true), 'off') <> 'on' THEN
    RAISE NOTICE 'songs.play_count only changes through record_song_play(); ignoring change for song %', OLD.id;
    NEW.play_count := OLD.play_count;
  END IF;
  RETURN NEW;
END;
$$;

-- ─── 3. A play does not bump updated_at ──────────────────────
CREATE OR REPLACE FUNCTION public.touch_song_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF COALESCE(current_setting('gs.recording_play', true), 'off') = 'on' THEN
    RETURN NEW;
  END IF;
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_songs_updated_at ON public.songs;
CREATE TRIGGER trg_songs_updated_at
  BEFORE UPDATE ON public.songs
  FOR EACH ROW EXECUTE FUNCTION public.touch_song_updated_at();

COMMIT;

-- ============================================================
-- VERIFICATION — run after the migration (optional)
-- ============================================================
-- (a) The function exists and is SECURITY DEFINER (expect one row, t):
--   SELECT proname, prosecdef FROM pg_proc WHERE proname = 'record_song_play';
--
-- (b) Count a play on any public song you do NOT own (replace the UUID),
--     then read it back — play_count went up by 1, updated_at did not move:
--   SELECT id, play_count, updated_at FROM songs WHERE id = '<uuid>';
--   SELECT public.record_song_play('<uuid>');
--   SELECT id, play_count, updated_at FROM songs WHERE id = '<uuid>';
--   (In the SQL Editor auth.uid() is NULL, so even your own song counts.)
