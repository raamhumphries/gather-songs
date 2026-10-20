-- ============================================================
-- GATHER SONGS — Migration 010
-- Creator Teams — user-owned collections of map creators
-- ============================================================
--
-- WHY (root cause / product need):
--   The /map page is where Israeli music creators discover each other.
--   Once a user has identified a few collaborators they're interested in
--   (a singer here, a producer there, a guitarist somewhere else), the
--   only way to keep them straight today is "remember it in your head"
--   or "open another tab per profile" — both terrible for actual project
--   planning.
--
--   This migration introduces a lightweight "Team" concept: a private,
--   user-owned collection of map creators that the user is considering
--   for a project (a band, a single song, a tour, a writers' room, etc.).
--   The user picks creators from the map and parks them in one or more
--   named team cards on the same page; the data persists across sessions
--   and devices.
--
--   The feature is intentionally PRIVATE per user — these are personal
--   shortlists, NOT collaborations or invitations. The listed creators
--   are NOT notified that someone added them to a team, and other users
--   CANNOT see anyone else's teams. (A future "invite to team" flow can
--   be layered on top with its own table, but is explicitly out of
--   scope here.)
--
-- WHAT THIS DOES:
--   1. Creates `public.creator_teams` (id, owner_id, name, color,
--      position, created_at, updated_at).
--      - owner_id FKs auth.users with ON DELETE CASCADE (so deleting
--        the user wipes their teams cleanly).
--      - color is an OPTIONAL accent name from a fixed palette
--        (cyan / violet / lime / amber / pink) — kept as TEXT (not an
--        enum) so the palette can grow without a migration. NULL means
--        "use default cyan".
--      - position is a stable client-controlled sort key so the user's
--        ordering of their own teams survives across reloads.
--      - updated_at is set by the shared `update_updated_at_column`
--        trigger (already defined in schema.sql).
--      - A BEFORE UPDATE lock trigger silently restores owner_id from
--        the OLD row — same pattern as `lock_song_immutable_fields`
--        (see m009): ownership is never silently transferred via UPDATE.
--
--   2. Creates `public.creator_team_members` (team_id, creator_id,
--      added_at, note) with a composite PRIMARY KEY so the same creator
--      can't be added to the same team twice. The `note` column is a
--      short free-text the team owner can use as a per-member reminder
--      ("met at the festival", "available Q3", etc.).
--
--   3. Adds indexes for the queries the app actually issues:
--      - `idx_creator_teams_owner` — "give me my teams ordered by
--        position" (the / map page bootstrap query).
--      - `idx_creator_team_members_team` — "give me members of this
--        team" (the team card render).
--      - `idx_creator_team_members_creator` — "is this creator in any
--        of my teams?" (for the ✓ marker on AddToTeamMenu options, and
--        for the future "X people have added you to a team" stat — NOT
--        implemented yet but cheap to set up the index now).
--
--   4. Enables RLS on both tables and defines OWNER-ONLY policies:
--      - creator_teams: SELECT / INSERT / UPDATE / DELETE all gated on
--        auth.uid() = owner_id.
--      - creator_team_members: SELECT / INSERT / UPDATE / DELETE all
--        JOIN through creator_teams and require the joined team's
--        owner_id = auth.uid(). This is the canonical pattern for
--        "child rows owned via parent ownership".
--      - There is NO public SELECT — no one (not even the creator who
--        was added to a team) can see anyone else's teams. The only
--        way data leaves a team owner's account is if THEY share it
--        elsewhere (e.g. send a message saying "I added you to my
--        team").
--
-- WHEN TO RUN:
--   Run ONCE in the Supabase SQL Editor for every existing environment
--   (production + any staging) BEFORE deploying v0.11.41. New
--   environments pick the tables + triggers + RLS up from db/schema.sql
--   directly (this migration's contents have also been merged into
--   schema.sql so fresh installs don't need a separate step).
--
-- IDEMPOTENT:
--   Yes. CREATE TABLE IF NOT EXISTS, CREATE INDEX IF NOT EXISTS,
--   CREATE OR REPLACE FUNCTION, DROP POLICY IF EXISTS + CREATE POLICY,
--   DROP TRIGGER IF EXISTS + CREATE TRIGGER make the whole file safe
--   to re-run.
--
-- REVERSIBLE:
--   Yes. To revert:
--     DROP TABLE IF EXISTS public.creator_team_members CASCADE;
--     DROP TABLE IF EXISTS public.creator_teams CASCADE;
--     DROP FUNCTION IF EXISTS public.lock_creator_team_owner();
--   (Cascade drops the FK rows + the lock_owner trigger. The shared
--   update_updated_at_column function is NOT dropped — it's used by
--   other tables.)
-- ============================================================

BEGIN;

-- ------------------------------------------------------------
-- 1. Tables
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.creator_teams (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id    UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name        TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 60),
  color       TEXT CHECK (color IS NULL OR color IN ('cyan', 'violet', 'lime', 'amber', 'pink')),
  position    INTEGER NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.creator_team_members (
  team_id     UUID NOT NULL REFERENCES public.creator_teams(id) ON DELETE CASCADE,
  creator_id  UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  added_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  note        TEXT CHECK (note IS NULL OR char_length(note) <= 200),
  PRIMARY KEY (team_id, creator_id)
);

-- ------------------------------------------------------------
-- 2. Indexes
-- ------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_creator_teams_owner
  ON public.creator_teams(owner_id, position);

CREATE INDEX IF NOT EXISTS idx_creator_team_members_team
  ON public.creator_team_members(team_id);

CREATE INDEX IF NOT EXISTS idx_creator_team_members_creator
  ON public.creator_team_members(creator_id);

-- ------------------------------------------------------------
-- 3. Triggers — updated_at + owner_id lock
-- ------------------------------------------------------------
-- updated_at: reuse the shared function from schema.sql.
DROP TRIGGER IF EXISTS trg_creator_teams_updated_at ON public.creator_teams;
CREATE TRIGGER trg_creator_teams_updated_at
  BEFORE UPDATE ON public.creator_teams
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Lock owner_id — the same pattern as lock_song_immutable_fields (m009).
-- Silently restore the OLD value rather than RAISE EXCEPTION so generic
-- full-row updates from the app keep working; only owner_id refuses to
-- move. A NOTICE is logged for visibility.
CREATE OR REPLACE FUNCTION public.lock_creator_team_owner()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.owner_id IS DISTINCT FROM OLD.owner_id THEN
    RAISE NOTICE 'creator_teams.owner_id is immutable; ignoring change attempt for team %', OLD.id;
    NEW.owner_id := OLD.owner_id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_creator_teams_lock_owner ON public.creator_teams;
CREATE TRIGGER trg_creator_teams_lock_owner
  BEFORE UPDATE ON public.creator_teams
  FOR EACH ROW EXECUTE FUNCTION public.lock_creator_team_owner();

-- ------------------------------------------------------------
-- 4. RLS — owner-only for both tables
-- ------------------------------------------------------------
ALTER TABLE public.creator_teams         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.creator_team_members  ENABLE ROW LEVEL SECURITY;

-- creator_teams ----------------------------------------------
DROP POLICY IF EXISTS "creator_teams_select_own" ON public.creator_teams;
CREATE POLICY "creator_teams_select_own"
  ON public.creator_teams FOR SELECT
  USING (auth.uid() = owner_id);

DROP POLICY IF EXISTS "creator_teams_insert_own" ON public.creator_teams;
CREATE POLICY "creator_teams_insert_own"
  ON public.creator_teams FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL AND auth.uid() = owner_id);

DROP POLICY IF EXISTS "creator_teams_update_own" ON public.creator_teams;
CREATE POLICY "creator_teams_update_own"
  ON public.creator_teams FOR UPDATE
  USING (auth.uid() = owner_id)
  WITH CHECK (auth.uid() = owner_id);

DROP POLICY IF EXISTS "creator_teams_delete_own" ON public.creator_teams;
CREATE POLICY "creator_teams_delete_own"
  ON public.creator_teams FOR DELETE
  USING (auth.uid() = owner_id);

-- creator_team_members ---------------------------------------
DROP POLICY IF EXISTS "creator_team_members_select_own" ON public.creator_team_members;
CREATE POLICY "creator_team_members_select_own"
  ON public.creator_team_members FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.creator_teams t
      WHERE t.id = creator_team_members.team_id
        AND t.owner_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "creator_team_members_insert_own" ON public.creator_team_members;
CREATE POLICY "creator_team_members_insert_own"
  ON public.creator_team_members FOR INSERT
  WITH CHECK (
    auth.uid() IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM public.creator_teams t
      WHERE t.id = creator_team_members.team_id
        AND t.owner_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "creator_team_members_update_own" ON public.creator_team_members;
CREATE POLICY "creator_team_members_update_own"
  ON public.creator_team_members FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.creator_teams t
      WHERE t.id = creator_team_members.team_id
        AND t.owner_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.creator_teams t
      WHERE t.id = creator_team_members.team_id
        AND t.owner_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "creator_team_members_delete_own" ON public.creator_team_members;
CREATE POLICY "creator_team_members_delete_own"
  ON public.creator_team_members FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.creator_teams t
      WHERE t.id = creator_team_members.team_id
        AND t.owner_id = auth.uid()
    )
  );

-- ─── Data API grants (v0.11.100) ─────────────────────────────
-- From 2026-10-30 Supabase no longer grants API access to NEW tables
-- in "public" by itself: without these lines supabase-js gets
-- "permission denied" on a table this file creates. RLS still
-- decides which rows each user can see or change. GRANT is idempotent.
GRANT SELECT ON public.creator_teams TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.creator_teams TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.creator_teams TO service_role;
GRANT SELECT ON public.creator_team_members TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.creator_team_members TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.creator_team_members TO service_role;

COMMIT;

-- ============================================================
-- VERIFICATION — run after the migration
-- ============================================================
-- (a) Confirm the tables exist:
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public'
  AND table_name IN ('creator_teams', 'creator_team_members')
ORDER BY table_name;
-- Expect TWO rows.

-- (b) Confirm RLS is enabled on both:
SELECT relname, relrowsecurity
FROM pg_class
WHERE relnamespace = 'public'::regnamespace
  AND relname IN ('creator_teams', 'creator_team_members');
-- Expect both rows with relrowsecurity = true.

-- (c) Confirm the policies are attached (8 in total):
SELECT schemaname, tablename, policyname, cmd
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename IN ('creator_teams', 'creator_team_members')
ORDER BY tablename, cmd, policyname;
-- Expect 4 policies on creator_teams (SELECT/INSERT/UPDATE/DELETE) and
-- 4 policies on creator_team_members (SELECT/INSERT/UPDATE/DELETE).

-- (d) Confirm the triggers are attached:
SELECT tgname FROM pg_trigger
WHERE tgrelid = 'public.creator_teams'::regclass
  AND tgname IN ('trg_creator_teams_updated_at', 'trg_creator_teams_lock_owner')
ORDER BY tgname;
-- Expect TWO rows.

-- (e) Functional smoke test (run as a real authenticated user; replace
-- the uuids with real ones from your own DB):
--   -- create a team
--   INSERT INTO creator_teams (owner_id, name, color)
--     VALUES (auth.uid(), 'הצוות שלי', 'cyan')
--     RETURNING id;
--   -- add a member (use a real creator UUID from profiles)
--   INSERT INTO creator_team_members (team_id, creator_id)
--     VALUES ('<that team id>', '<some profile id>');
--   -- read it back — should return 1 row for the owner, 0 for any other user
--   SELECT t.name, m.creator_id
--     FROM creator_teams t
--     LEFT JOIN creator_team_members m ON m.team_id = t.id
--    WHERE t.id = '<that team id>';
