-- ============================================================
-- GATHER SONGS — Migration 023  (v0.11.95)
-- FEATURE: a song can be a musical version of another writer's lyrics
-- ============================================================
--
-- WHY (operator, v0.11.95):
--   "יש אנשים שהם כותבי שירים בלבד ויש אנשים שהם רק מפיקים או
--   מוזיקאים" — a producer / musician uploads their recording of lyrics
--   another member published, with a reference to the writer. The new
--   song points at the lyrics song; its page shows those lyrics with
--   the writer's credit, and the lyrics song lists the versions made
--   from it.
--
-- WHAT THIS DOES:
--   1. Adds 'new_lyrics_version' to `notification_type_enum` (outside
--      the transaction — Postgres requires that, same as m013).
--   2. `songs.lyrics_source_song_id` — NULL, or the song whose lyrics
--      this song uses. ON DELETE SET NULL: deleting the lyrics leaves the
--      version standing, just without the reference.
--   3. A CHECK that a song can't reference itself, and an index for
--      "versions made from these lyrics".
--   4. `check_song_lyrics_source()` trigger — the source must be public
--      or your own song (a private song's id can't be used even when
--      someone knows it). SECURITY DEFINER so it can see a private
--      source to refuse it (Convention #25).
--   5. `notify_lyrics_version()` trigger — tells the writer when a
--      public version of their lyrics is published by someone else.
--
-- WHEN TO RUN:
--   Once, in the Supabase SQL Editor, whenever convenient. Until it
--   runs the upload form simply doesn't offer "a version to someone's
--   lyrics" — everything else works. Guide: docs/operator-tasks/OT-10-run-m023.md
--
-- IDEMPOTENT: yes — IF NOT EXISTS, CREATE OR REPLACE, DROP … IF EXISTS.
-- ============================================================

-- ─── 1. Notification type (must be outside BEGIN) ────────────
ALTER TYPE notification_type_enum ADD VALUE IF NOT EXISTS 'new_lyrics_version';

BEGIN;

-- ─── 2. The column ───────────────────────────────────────────
ALTER TABLE public.songs
  ADD COLUMN IF NOT EXISTS lyrics_source_song_id UUID
    REFERENCES public.songs(id) ON DELETE SET NULL;

-- ─── 3. No self-reference + lookup index ─────────────────────
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'songs_lyrics_source_not_self'
  ) THEN
    ALTER TABLE public.songs
      ADD CONSTRAINT songs_lyrics_source_not_self CHECK (lyrics_source_song_id <> id);
  END IF;
END
$$;

CREATE INDEX IF NOT EXISTS idx_songs_lyrics_source
  ON public.songs(lyrics_source_song_id)
  WHERE lyrics_source_song_id IS NOT NULL;

-- ─── 4. The source must be public or your own ────────────────
CREATE OR REPLACE FUNCTION public.check_song_lyrics_source()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  src_owner  UUID;
  src_public BOOLEAN;
BEGIN
  IF NEW.lyrics_source_song_id IS NULL THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' AND NEW.lyrics_source_song_id IS NOT DISTINCT FROM OLD.lyrics_source_song_id THEN
    RETURN NEW;
  END IF;

  SELECT s.owner_id, s.is_public
    INTO src_owner, src_public
    FROM public.songs s
   WHERE s.id = NEW.lyrics_source_song_id;

  IF src_owner IS NULL OR (src_public IS NOT TRUE AND src_owner <> NEW.owner_id) THEN
    RAISE EXCEPTION 'lyrics source song is not available'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_songs_check_lyrics_source ON public.songs;
CREATE TRIGGER trg_songs_check_lyrics_source
  BEFORE INSERT OR UPDATE OF lyrics_source_song_id ON public.songs
  FOR EACH ROW EXECUTE FUNCTION public.check_song_lyrics_source();

-- ─── 5. Tell the writer ──────────────────────────────────────
CREATE OR REPLACE FUNCTION public.notify_lyrics_version()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  writer_id    UUID;
  lyrics_title TEXT;
  maker_name   TEXT;
BEGIN
  IF NEW.lyrics_source_song_id IS NULL OR NEW.is_public IS NOT TRUE THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE'
     AND NEW.lyrics_source_song_id IS NOT DISTINCT FROM OLD.lyrics_source_song_id
     AND OLD.is_public IS TRUE THEN
    RETURN NEW;
  END IF;

  SELECT s.owner_id, s.title
    INTO writer_id, lyrics_title
    FROM public.songs s
   WHERE s.id = NEW.lyrics_source_song_id;

  IF writer_id IS NULL OR writer_id = NEW.owner_id THEN
    RETURN NEW;
  END IF;

  SELECT COALESCE(NULLIF(TRIM(p.display_name), ''), p.username, 'משתמש')
    INTO maker_name
    FROM public.profiles p
   WHERE p.id = NEW.owner_id;

  INSERT INTO public.notifications (
    user_id, type, title, body, reference_id, reference_type, is_read
  ) VALUES (
    writer_id,
    'new_lyrics_version',
    'גרסה חדשה למילים שלך "' || COALESCE(NULLIF(TRIM(lyrics_title), ''), 'שיר ללא שם') || '"',
    COALESCE(maker_name, 'משתמש') || ' · ' || COALESCE(NULLIF(TRIM(NEW.title), ''), 'שיר ללא שם'),
    NEW.id,
    'song',
    FALSE
  );
  RETURN NEW;

EXCEPTION
  WHEN OTHERS THEN
    RAISE WARNING 'notify_lyrics_version() failed for song % : %', NEW.id, SQLERRM;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_songs_notify_lyrics_version ON public.songs;
CREATE TRIGGER trg_songs_notify_lyrics_version
  AFTER INSERT OR UPDATE OF lyrics_source_song_id, is_public ON public.songs
  FOR EACH ROW EXECUTE FUNCTION public.notify_lyrics_version();

COMMIT;

-- ─── Check (expect one row: lyrics_source_song_id | uuid | YES) ───
SELECT column_name, data_type, is_nullable
  FROM information_schema.columns
 WHERE table_schema = 'public' AND table_name = 'songs' AND column_name = 'lyrics_source_song_id';
