-- ============================================================
-- GATHER SONGS — Migration 021  (v0.11.93)
-- FEATURE: versions of a song (demo / acoustic / full / remix …),
--          each with its own way to listen, notes and credits.
-- ============================================================
--
-- WHY (song page redesign S-2 — docs/design/song-page.md; operator
-- task OT-8):
--   The operator asked for a song page where "on one side you can play
--   different versions, and on the other there are links to the team
--   that made the version and a few words about the song or the
--   specific version". v0.11.92 shipped the layout with what existed:
--   one song = one set of media fields. This adds real versions.
--
-- WHAT THIS DOES (one transaction — all or nothing):
--   1. `song_version_kind` enum: demo, acoustic, full, live, remix,
--      instrumental, cover, other. CREATE TYPE has no IF NOT EXISTS,
--      so it sits in a `DO $$` block that checks pg_type first (m014).
--   2. `public.song_versions` — one row per version: title, kind,
--      optional recording date, a short "about", where to listen (an
--      uploaded file — a row in the EXISTING `song_files` table, so
--      the existing storage policies already cover reading it — and/or
--      YouTube / Spotify / Suno links), and a position for ordering.
--   3. `public.song_version_credits` — who made each version: a
--      platform profile or a free-text name, plus a role. `song_id`
--      is repeated on the row so RLS needs only one join.
--   4. Indexes for the song page's ordered reads.
--   5. `updated_at` trigger on versions (the shared function only
--      edits NEW — no cross-user write, so Convention #25 doesn't
--      apply).
--   6. RLS, mirroring the production checklist (m014):
--        - SELECT — whoever can see the song (public → everyone,
--          private → owner).
--        - INSERT / UPDATE / DELETE — only the song's owner. A version
--          may only point at a file of the SAME song, and a credit
--          only at a version of the same song.
--
-- WHEN TO RUN:
--   Once, in the Supabase SQL Editor, whenever convenient after
--   v0.11.93 is deployed. Before it runs, song pages work exactly as in
--   v0.11.92 and the owner's "Versions" page explains this step.
--   Guide: docs/operator-tasks/OT-8-run-m021.md
--
-- IDEMPOTENT: yes — guarded CREATE TYPE, CREATE TABLE / INDEX IF NOT
--   EXISTS, DROP … IF EXISTS before every trigger and policy.
--
-- REVERSIBLE: DROP TABLE public.song_version_credits,
--   public.song_versions CASCADE; DROP TYPE song_version_kind;
--   (uploaded files stay in song_files / storage).
-- ============================================================

BEGIN;

-- ─── 1. Kind ─────────────────────────────────────────────────
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'song_version_kind') THEN
    CREATE TYPE song_version_kind AS ENUM (
      'demo', 'acoustic', 'full', 'live', 'remix', 'instrumental', 'cover', 'other'
    );
  END IF;
END
$$;

-- ─── 2. Versions ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.song_versions (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  song_id         UUID NOT NULL REFERENCES public.songs(id) ON DELETE CASCADE,
  title           TEXT NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 80),
  kind            song_version_kind NOT NULL DEFAULT 'other',
  recorded_on     DATE,
  about           TEXT CHECK (about IS NULL OR char_length(about) <= 1000),
  file_id         UUID REFERENCES public.song_files(id) ON DELETE SET NULL,
  youtube_url     TEXT CHECK (youtube_url IS NULL OR char_length(youtube_url) <= 500),
  spotify_url     TEXT CHECK (spotify_url IS NULL OR char_length(spotify_url) <= 500),
  suno_url        TEXT CHECK (suno_url IS NULL OR char_length(suno_url) <= 500),
  suno_embed_url  TEXT CHECK (suno_embed_url IS NULL OR char_length(suno_embed_url) <= 500),
  position        INTEGER NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── 3. Credits ──────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.song_version_credits (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  version_id  UUID NOT NULL REFERENCES public.song_versions(id) ON DELETE CASCADE,
  song_id     UUID NOT NULL REFERENCES public.songs(id) ON DELETE CASCADE,
  profile_id  UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  name        TEXT CHECK (name IS NULL OR char_length(name) <= 80),
  role        TEXT CHECK (role IS NULL OR char_length(role) <= 60),
  position    INTEGER NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT song_version_credits_someone CHECK (
    profile_id IS NOT NULL OR char_length(btrim(COALESCE(name, ''))) > 0
  )
);

-- ─── 4. Indexes ──────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_song_versions_song_position
  ON public.song_versions(song_id, position);
CREATE INDEX IF NOT EXISTS idx_song_version_credits_version_position
  ON public.song_version_credits(version_id, position);
CREATE INDEX IF NOT EXISTS idx_song_version_credits_song
  ON public.song_version_credits(song_id);
CREATE INDEX IF NOT EXISTS idx_song_version_credits_profile
  ON public.song_version_credits(profile_id);

-- ─── 5. updated_at ───────────────────────────────────────────
DROP TRIGGER IF EXISTS trg_song_versions_updated_at ON public.song_versions;
CREATE TRIGGER trg_song_versions_updated_at
  BEFORE UPDATE ON public.song_versions
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ─── 6. RLS ──────────────────────────────────────────────────
-- ─── Data API grants (v0.11.100) ─────────────────────────────
-- From 2026-10-30 Supabase no longer grants API access to NEW tables
-- in "public" by itself: without these lines supabase-js gets
-- "permission denied" on a table this file creates. RLS above still
-- decides which rows each user can see or change. GRANT is idempotent.
GRANT SELECT ON public.song_versions TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.song_versions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.song_versions TO service_role;
GRANT SELECT ON public.song_version_credits TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.song_version_credits TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.song_version_credits TO service_role;

ALTER TABLE public.song_versions        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.song_version_credits ENABLE ROW LEVEL SECURITY;

-- Versions: read with the song.
DROP POLICY IF EXISTS "song_versions_select" ON public.song_versions;
CREATE POLICY "song_versions_select"
  ON public.song_versions FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.songs s
      WHERE s.id = song_versions.song_id
        AND (s.is_public = TRUE OR s.owner_id = auth.uid())
    )
  );

-- Versions: the song's owner writes; a file must belong to the same song.
DROP POLICY IF EXISTS "song_versions_insert_own" ON public.song_versions;
CREATE POLICY "song_versions_insert_own"
  ON public.song_versions FOR INSERT
  WITH CHECK (
    auth.uid() IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM public.songs s
      WHERE s.id = song_versions.song_id AND s.owner_id = auth.uid()
    )
    AND (
      song_versions.file_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.song_files f
        WHERE f.id = song_versions.file_id AND f.song_id = song_versions.song_id
      )
    )
  );

DROP POLICY IF EXISTS "song_versions_update_own" ON public.song_versions;
CREATE POLICY "song_versions_update_own"
  ON public.song_versions FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.songs s
      WHERE s.id = song_versions.song_id AND s.owner_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.songs s
      WHERE s.id = song_versions.song_id AND s.owner_id = auth.uid()
    )
    AND (
      song_versions.file_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.song_files f
        WHERE f.id = song_versions.file_id AND f.song_id = song_versions.song_id
      )
    )
  );

DROP POLICY IF EXISTS "song_versions_delete_own" ON public.song_versions;
CREATE POLICY "song_versions_delete_own"
  ON public.song_versions FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.songs s
      WHERE s.id = song_versions.song_id AND s.owner_id = auth.uid()
    )
  );

-- Credits: read with the song.
DROP POLICY IF EXISTS "song_version_credits_select" ON public.song_version_credits;
CREATE POLICY "song_version_credits_select"
  ON public.song_version_credits FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.songs s
      WHERE s.id = song_version_credits.song_id
        AND (s.is_public = TRUE OR s.owner_id = auth.uid())
    )
  );

-- Credits: the song's owner writes, and only on a version of that song.
DROP POLICY IF EXISTS "song_version_credits_insert_own" ON public.song_version_credits;
CREATE POLICY "song_version_credits_insert_own"
  ON public.song_version_credits FOR INSERT
  WITH CHECK (
    auth.uid() IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM public.songs s
      WHERE s.id = song_version_credits.song_id AND s.owner_id = auth.uid()
    )
    AND EXISTS (
      SELECT 1 FROM public.song_versions v
      WHERE v.id = song_version_credits.version_id AND v.song_id = song_version_credits.song_id
    )
  );

DROP POLICY IF EXISTS "song_version_credits_update_own" ON public.song_version_credits;
CREATE POLICY "song_version_credits_update_own"
  ON public.song_version_credits FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.songs s
      WHERE s.id = song_version_credits.song_id AND s.owner_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.songs s
      WHERE s.id = song_version_credits.song_id AND s.owner_id = auth.uid()
    )
    AND EXISTS (
      SELECT 1 FROM public.song_versions v
      WHERE v.id = song_version_credits.version_id AND v.song_id = song_version_credits.song_id
    )
  );

DROP POLICY IF EXISTS "song_version_credits_delete_own" ON public.song_version_credits;
CREATE POLICY "song_version_credits_delete_own"
  ON public.song_version_credits FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.songs s
      WHERE s.id = song_version_credits.song_id AND s.owner_id = auth.uid()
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
  AND tablename IN ('song_versions', 'song_version_credits')
ORDER BY tablename;
