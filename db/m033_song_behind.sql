-- ============================================================
-- GATHER SONGS — Migration 033  (v0.11.141)
-- FEATURE: "Behind the song" — the story of a song and
--          explanations of its lines (BH-1).
-- ============================================================
--
-- WHY (docs/design/song-behind.md; operator task OT-22):
--   The operator asked for a way to explain a song — "the line of
--   thought, the images, going over the song line by line" — without
--   making it mandatory. Two optional layers:
--     1. the story: three free-text parts (how the song was born, the
--        line of thought, images and symbols);
--     2. line notes: an explanation attached to one line or a run of
--        consecutive lines of the lyrics.
--
-- WHAT THIS DOES (one transaction — all or nothing):
--   1. `public.song_story` — at most one row per song (song_id is the
--      key), three optional texts.
--   2. `public.song_line_notes` — one row per explanation. A note is
--      tied to the TEXT of its lines (`anchor` = the lines, trimmed,
--      joined with a newline) plus `occurrence` (1 = the first time
--      those lines appear, 2 = the second — a repeated chorus). Not to
--      a line number: when the owner edits the lyrics, notes whose
--      lines are still there stay attached; the others are shown to the
--      owner as "the line changed" and hidden from listeners until the
--      owner re-attaches or deletes them. Nothing is lost.
--   3. Indexes, `updated_at` triggers (the shared function only edits
--      NEW — no cross-user write, so Convention #25 doesn't apply).
--   4. RLS, mirroring the versions (m021):
--        - SELECT — whoever can see the song (public → everyone,
--          private → owner).
--        - INSERT / UPDATE / DELETE — only the song's owner.
--   5. Data API grants (v0.11.100).
--
-- WHEN TO RUN:
--   Once, in the Supabase SQL Editor, whenever convenient after
--   v0.11.141 is deployed. Before it runs, song pages work exactly as
--   before (no "Behind the song" tab) and the owner's page explains
--   this step. Guide: docs/operator-tasks/OT-22-run-m033.md
--
-- IDEMPOTENT: yes — CREATE TABLE / INDEX IF NOT EXISTS, DROP … IF
--   EXISTS before every trigger and policy, GRANT is idempotent.
-- REVERSIBLE: yes —
--   DROP TABLE public.song_line_notes; DROP TABLE public.song_story;
--   (deletes what owners wrote).
-- ============================================================

BEGIN;

-- ─── 1. The story ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.song_story (
  song_id     UUID PRIMARY KEY REFERENCES public.songs(id) ON DELETE CASCADE,
  origin      TEXT CHECK (origin  IS NULL OR char_length(origin)  <= 4000),
  meaning     TEXT CHECK (meaning IS NULL OR char_length(meaning) <= 4000),
  images      TEXT CHECK (images  IS NULL OR char_length(images)  <= 2000),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── 2. Line notes ───────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.song_line_notes (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  song_id     UUID NOT NULL REFERENCES public.songs(id) ON DELETE CASCADE,
  anchor      TEXT NOT NULL CHECK (char_length(btrim(anchor)) BETWEEN 1 AND 3000),
  occurrence  INTEGER NOT NULL DEFAULT 1 CHECK (occurrence BETWEEN 1 AND 100),
  title       TEXT CHECK (title IS NULL OR char_length(title) <= 80),
  body        TEXT NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 2000),
  position    INTEGER NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── 3. Indexes + updated_at ─────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_song_line_notes_song_position
  ON public.song_line_notes(song_id, position);

DROP TRIGGER IF EXISTS trg_song_story_updated_at ON public.song_story;
CREATE TRIGGER trg_song_story_updated_at
  BEFORE UPDATE ON public.song_story
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS trg_song_line_notes_updated_at ON public.song_line_notes;
CREATE TRIGGER trg_song_line_notes_updated_at
  BEFORE UPDATE ON public.song_line_notes
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ─── Data API grants (v0.11.100) ─────────────────────────────
-- From 2026-10-30 Supabase no longer grants API access to NEW tables
-- in "public" by itself. RLS below still decides which rows each user
-- can see or change. GRANT is idempotent.
GRANT SELECT ON public.song_story TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.song_story TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.song_story TO service_role;
GRANT SELECT ON public.song_line_notes TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.song_line_notes TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.song_line_notes TO service_role;

-- ─── 4. RLS ──────────────────────────────────────────────────
ALTER TABLE public.song_story      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.song_line_notes ENABLE ROW LEVEL SECURITY;

-- Story: read with the song.
DROP POLICY IF EXISTS "song_story_select" ON public.song_story;
CREATE POLICY "song_story_select"
  ON public.song_story FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.songs s
      WHERE s.id = song_story.song_id
        AND (s.is_public = TRUE OR s.owner_id = auth.uid())
    )
  );

-- Story: only the song's owner writes.
DROP POLICY IF EXISTS "song_story_insert_own" ON public.song_story;
CREATE POLICY "song_story_insert_own"
  ON public.song_story FOR INSERT
  WITH CHECK (
    auth.uid() IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM public.songs s
      WHERE s.id = song_story.song_id AND s.owner_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "song_story_update_own" ON public.song_story;
CREATE POLICY "song_story_update_own"
  ON public.song_story FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.songs s
      WHERE s.id = song_story.song_id AND s.owner_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.songs s
      WHERE s.id = song_story.song_id AND s.owner_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "song_story_delete_own" ON public.song_story;
CREATE POLICY "song_story_delete_own"
  ON public.song_story FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.songs s
      WHERE s.id = song_story.song_id AND s.owner_id = auth.uid()
    )
  );

-- Line notes: read with the song.
DROP POLICY IF EXISTS "song_line_notes_select" ON public.song_line_notes;
CREATE POLICY "song_line_notes_select"
  ON public.song_line_notes FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.songs s
      WHERE s.id = song_line_notes.song_id
        AND (s.is_public = TRUE OR s.owner_id = auth.uid())
    )
  );

-- Line notes: only the song's owner writes.
DROP POLICY IF EXISTS "song_line_notes_insert_own" ON public.song_line_notes;
CREATE POLICY "song_line_notes_insert_own"
  ON public.song_line_notes FOR INSERT
  WITH CHECK (
    auth.uid() IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM public.songs s
      WHERE s.id = song_line_notes.song_id AND s.owner_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "song_line_notes_update_own" ON public.song_line_notes;
CREATE POLICY "song_line_notes_update_own"
  ON public.song_line_notes FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.songs s
      WHERE s.id = song_line_notes.song_id AND s.owner_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.songs s
      WHERE s.id = song_line_notes.song_id AND s.owner_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "song_line_notes_delete_own" ON public.song_line_notes;
CREATE POLICY "song_line_notes_delete_own"
  ON public.song_line_notes FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.songs s
      WHERE s.id = song_line_notes.song_id AND s.owner_id = auth.uid()
    )
  );

COMMIT;

-- ============================================================
-- VERIFICATION — the editor shows the result of this last query:
-- two rows, both with rowsecurity = true.
-- ============================================================
SELECT tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
  AND tablename IN ('song_line_notes', 'song_story')
ORDER BY tablename;
