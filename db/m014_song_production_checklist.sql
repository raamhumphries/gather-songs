-- ============================================================
-- GATHER SONGS — Migration 014
-- FEATURE: Song Production Checklist.
--          An owner-managed, per-song checklist of the
--          professionals and production steps required to turn
--          the song into a release-ready, finished product —
--          covering not only creation (writing/recording/mixing)
--          but also finishing and promotion (video editing,
--          graphic design, marketing, sales, distribution, etc).
-- ============================================================
--
-- WHY (product need / root cause):
--   Until 0.11.42 the platform's song page surfaced metadata
--   (title, genre, readiness, contract, tags), media (player,
--   files), social signals (ratings, suggestions), and creator
--   info — but it had NO place for the owner to track the
--   actual *work* required to ship the song. In the real Israeli
--   music industry, turning a raw recording into a released
--   single involves a long sequence of specialists: mix engineer,
--   mastering engineer, cover designer, music-video director,
--   video editor, social-media manager, PR, distributor, etc.
--   Owners were resorting to external tools (Notion / WhatsApp /
--   shared docs) to track all this — fragmenting the
--   collaboration loop the platform was designed for.
--
--   This migration introduces `song_production_checklist`: a
--   strict OWNER-MANAGED list of named tasks, each with an
--   optional role hint, an optional assignee (free-text OR
--   linked to a platform profile), an optional due date, a
--   status (pending / in_progress / done), and a position so
--   the owner controls the visible order.
--
-- WHAT THIS DOES (atomic on a clean install, idempotent on rerun):
--   1. Creates `checklist_status_enum` ('pending', 'in_progress',
--      'done'). CREATE TYPE has no IF NOT EXISTS in Postgres, so
--      we wrap in a `DO $$` block that checks `pg_type` first.
--   2. Creates `public.song_production_checklist` with all the
--      columns described above. CHECKs cap free-text lengths so
--      no individual cell can balloon the row.
--   3. Indexes:
--        - `(song_id, position)` — drives the ordered fetch on
--          the song page.
--        - `(assignee_profile_id)` — for the future "tasks
--          assigned to me" dashboard view (cheap to set up now).
--        - `(status)` partial on NOT done — for the future
--          "what's still pending" dashboard view.
--   4. Triggers:
--        - `trg_song_production_checklist_updated_at` — reuses
--          the shared `update_updated_at_column()` function.
--   5. RLS:
--        - SELECT — gated through the parent song: the row is
--          visible iff the parent song is selectable to the
--          current viewer (public song → everyone; private song
--          → owner only). The checklist intentionally INHERITS
--          the parent song's visibility — a private song's
--          checklist stays private, a public song's checklist
--          is publicly visible (transparency signal: other
--          creators can see which roles are still open and
--          message the owner offering to help).
--        - INSERT / UPDATE / DELETE — strictly the OWNER of the
--          parent song. JOIN through to `songs.owner_id` =
--          auth.uid(). Same pattern as `song_tags_*_own` and
--          `creator_team_members_*_own` (m010).
--   6. Realtime is NOT enabled for this table in v0.11.43. The
--      owner is the only writer, so cross-tab realtime is a
--      nice-to-have, not a blocker. Adding it later is a single
--      `ALTER PUBLICATION supabase_realtime ADD TABLE …`.
--
-- WHEN TO RUN:
--   Once, in Supabase → SQL Editor, for every existing
--   environment, BEFORE deploying v0.11.43. Fresh installs pick
--   the table + indexes + triggers + RLS up from db/schema.sql
--   directly (this migration's contents have also been merged
--   into schema.sql so fresh installs don't need a separate
--   step).
--
-- IDEMPOTENT: Yes. The enum guard, CREATE TABLE IF NOT EXISTS,
--   CREATE INDEX IF NOT EXISTS, CREATE OR REPLACE FUNCTION,
--   and DROP POLICY IF EXISTS + CREATE POLICY all make the file
--   safe to re-run on an environment where some or all of this
--   already exists.
--
-- REVERSIBLE: Yes. To revert (run in a fresh transaction):
--     DROP TABLE IF EXISTS public.song_production_checklist
--       CASCADE;
--     DROP TYPE IF EXISTS checklist_status_enum;
--   The CASCADE drops attached policies + the updated_at
--   trigger. The shared update_updated_at_column function is
--   NOT dropped — it's used by other tables.
-- ============================================================

BEGIN;

-- ─── (1) Enum ────────────────────────────────────────────────────────
-- Postgres has no `CREATE TYPE IF NOT EXISTS`, so we manually guard.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_type WHERE typname = 'checklist_status_enum'
  ) THEN
    CREATE TYPE checklist_status_enum AS ENUM (
      'pending',
      'in_progress',
      'done'
    );
  END IF;
END
$$;

-- ─── (2) Table ───────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.song_production_checklist (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  song_id               UUID NOT NULL REFERENCES public.songs(id) ON DELETE CASCADE,

  -- Free-text title — short label that appears in the checkbox row.
  title                 TEXT NOT NULL
                        CHECK (char_length(title) BETWEEN 1 AND 200),

  -- Optional longer note describing the task in detail.
  description           TEXT
                        CHECK (description IS NULL
                               OR char_length(description) <= 500),

  -- Role hint — free-text, but the UI suggests from
  -- CHECKLIST_ROLE_SUGGESTIONS (Hebrew). NULL = no role assigned.
  role                  TEXT
                        CHECK (role IS NULL
                               OR char_length(role) <= 80),

  status                checklist_status_enum NOT NULL DEFAULT 'pending',

  -- Assignee can be a free-text name (someone off-platform) AND/OR
  -- a link to an actual platform profile. Either can be NULL; both
  -- can coexist (the profile link is the canonical identity, the
  -- name is a display hint that survives if the profile is deleted).
  assignee_name         TEXT
                        CHECK (assignee_name IS NULL
                               OR char_length(assignee_name) <= 100),
  assignee_profile_id   UUID REFERENCES public.profiles(id)
                        ON DELETE SET NULL,

  due_date              DATE,

  -- Client-controlled stable sort key. New items get
  -- MAX(position)+1 by convention; reordering is a position swap.
  position              INTEGER NOT NULL DEFAULT 0,

  notes                 TEXT
                        CHECK (notes IS NULL
                               OR char_length(notes) <= 500),

  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── (3) Indexes ─────────────────────────────────────────────────────
-- Primary access pattern: "load this song's checklist, ordered".
CREATE INDEX IF NOT EXISTS idx_song_production_checklist_song_position
  ON public.song_production_checklist (song_id, position);

-- "Tasks assigned to me" — future dashboard surface; the column is
-- nullable so a partial index keeps the structure tight.
CREATE INDEX IF NOT EXISTS idx_song_production_checklist_assignee
  ON public.song_production_checklist (assignee_profile_id)
  WHERE assignee_profile_id IS NOT NULL;

-- "Still-open tasks" — partial index excluding done, fast for
-- future open-task queries on the owner's dashboard.
CREATE INDEX IF NOT EXISTS idx_song_production_checklist_open
  ON public.song_production_checklist (song_id, status)
  WHERE status <> 'done';

-- ─── (4) updated_at trigger ──────────────────────────────────────────
DROP TRIGGER IF EXISTS trg_song_production_checklist_updated_at
  ON public.song_production_checklist;
CREATE TRIGGER trg_song_production_checklist_updated_at
  BEFORE UPDATE ON public.song_production_checklist
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ─── (5) RLS ─────────────────────────────────────────────────────────
ALTER TABLE public.song_production_checklist
  ENABLE ROW LEVEL SECURITY;

-- SELECT: visible iff the parent song is visible.
DROP POLICY IF EXISTS "song_production_checklist_select"
  ON public.song_production_checklist;
CREATE POLICY "song_production_checklist_select"
  ON public.song_production_checklist FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.songs s
      WHERE s.id = song_production_checklist.song_id
        AND (s.is_public = TRUE OR s.owner_id = auth.uid())
    )
  );

-- INSERT: only the owner of the parent song.
DROP POLICY IF EXISTS "song_production_checklist_insert_own"
  ON public.song_production_checklist;
CREATE POLICY "song_production_checklist_insert_own"
  ON public.song_production_checklist FOR INSERT
  WITH CHECK (
    auth.uid() IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM public.songs s
      WHERE s.id = song_production_checklist.song_id
        AND s.owner_id = auth.uid()
    )
  );

-- UPDATE: only the owner of the parent song. WITH CHECK repeats
-- the USING predicate to block ownership transfer attempts via
-- changing the row's song_id to a song the current user doesn't
-- own. (Note: song_id is also effectively immutable by convention;
-- a future hardening pass could add a BEFORE UPDATE trigger to
-- silently restore song_id, same pattern as m009/m010.)
DROP POLICY IF EXISTS "song_production_checklist_update_own"
  ON public.song_production_checklist;
CREATE POLICY "song_production_checklist_update_own"
  ON public.song_production_checklist FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.songs s
      WHERE s.id = song_production_checklist.song_id
        AND s.owner_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.songs s
      WHERE s.id = song_production_checklist.song_id
        AND s.owner_id = auth.uid()
    )
  );

-- DELETE: only the owner of the parent song.
DROP POLICY IF EXISTS "song_production_checklist_delete_own"
  ON public.song_production_checklist;
CREATE POLICY "song_production_checklist_delete_own"
  ON public.song_production_checklist FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.songs s
      WHERE s.id = song_production_checklist.song_id
        AND s.owner_id = auth.uid()
    )
  );

-- ─── Data API grants (v0.11.100) ─────────────────────────────
-- From 2026-10-30 Supabase no longer grants API access to NEW tables
-- in "public" by itself: without these lines supabase-js gets
-- "permission denied" on a table this file creates. RLS still
-- decides which rows each user can see or change. GRANT is idempotent.
GRANT SELECT ON public.song_production_checklist TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.song_production_checklist TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.song_production_checklist TO service_role;

COMMIT;

-- ============================================================
-- VERIFICATION — run after the migration
-- ============================================================
-- (a) Enum exists with expected values:
SELECT enumlabel
FROM   pg_enum
WHERE  enumtypid = 'checklist_status_enum'::regtype
ORDER  BY enumsortorder;
-- Expect: pending, in_progress, done.

-- (b) Table + columns:
SELECT column_name, data_type, is_nullable
FROM   information_schema.columns
WHERE  table_schema = 'public'
  AND  table_name   = 'song_production_checklist'
ORDER  BY ordinal_position;

-- (c) RLS enabled:
SELECT relname, relrowsecurity
FROM   pg_class
WHERE  relnamespace = 'public'::regnamespace
  AND  relname = 'song_production_checklist';
-- Expect: relrowsecurity = true.

-- (d) Policies attached (4):
SELECT policyname, cmd
FROM   pg_policies
WHERE  schemaname = 'public'
  AND  tablename  = 'song_production_checklist'
ORDER  BY cmd, policyname;
-- Expect 4 rows: SELECT, INSERT, UPDATE, DELETE.

-- (e) Indexes attached (3 + PK):
SELECT indexname
FROM   pg_indexes
WHERE  schemaname = 'public'
  AND  tablename  = 'song_production_checklist'
ORDER  BY indexname;
-- Expect 4 rows including pkey + the three named indexes above.

-- (f) updated_at trigger attached:
SELECT tgname
FROM   pg_trigger
WHERE  tgrelid = 'public.song_production_checklist'::regclass
  AND  NOT tgisinternal;
-- Expect: trg_song_production_checklist_updated_at.

-- ============================================================
-- FUNCTIONAL SMOKE TEST — run as an authenticated user who owns
-- at least one song. Replace <song_id> with a real song id.
-- ============================================================
-- INSERT INTO song_production_checklist (song_id, title, role)
--   VALUES ('<song_id>', 'מאסטרינג סופי', 'מאסטרינג')
--   RETURNING id;
-- SELECT id, title, status, position
--   FROM song_production_checklist
--   WHERE song_id = '<song_id>'
--   ORDER BY position;
-- UPDATE song_production_checklist
--   SET status = 'done'
--   WHERE id = '<row_id>';
-- DELETE FROM song_production_checklist WHERE id = '<row_id>';
-- ============================================================
