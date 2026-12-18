-- ============================================================
-- GATHER SONGS — Migration 036  (v0.11.148)
-- FEATURE: a member follows another member (CRS-1).
-- ============================================================
--
-- WHY:
--   The fullstack course asks for "follow users", and the operator
--   approved the plan in docs/design/follow.md (2026-12-18): a member
--   follows a creator or a professional and sees their new songs without
--   searching for them. One-directional, between two people — it creates
--   no group and changes no ownership or credit (specs/product.md §6).
--
-- THE OPERATOR'S TWO DECISIONS (docs/design/follow.md §2):
--   F-A  The NUMBERS are public, the LISTS are private: a member sees who
--        they follow and who follows them, and nobody else's lists. A
--        member once asked to be anonymous (U-9); a public list would show
--        who someone is thinking of working with.
--   F-B  No notification to followers when someone publishes a song. The
--        songs show up in /songs?following=1 and on /dash instead.
--
-- WHAT THIS DOES:
--   0. (Outside the transaction — ALTER TYPE ... ADD VALUE cannot run
--      inside one.) Makes sure `new_follower` is in
--      notification_type_enum. schema.sql already has it; this is a no-op
--      there and a fix anywhere it is missing.
--   Then one transaction — all or nothing:
--   1. `public.user_follows (follower_id, followee_id, created_at)`.
--      Primary key on the pair (no double follow), CHECK no self-follow,
--      both ON DELETE CASCADE. Two indexes for the two lists.
--   2. RLS — insert and delete only as yourself; read only rows you are
--      in (F-A). No UPDATE: there is nothing to change in a follow.
--   3. Grants (Convention #26). Nothing for anon: guests read the numbers
--      through the function, never the rows.
--   4. `follow_stats(p_profile)` — SECURITY DEFINER, fixed search_path:
--      the two NUMBERS and whether I follow, nothing else. The numbers
--      are not columns on `profiles` on purpose: since m034 `profiles` is
--      writable per column, and re-running m034 rebuilds that list from
--      every column — a counter column would become writable from the
--      browser (Convention #29).
--   5. `notify_new_follower()` — SECURITY DEFINER trigger (Convention #25)
--      writes `new_follower` to the person being followed, with
--      reference_id = the follower (reference_type 'profile'). At most one
--      per pair in 7 days: follow, unfollow, follow again sends one.
--
-- SAFE TO RE-RUN: IF NOT EXISTS / DROP ... IF EXISTS before every CREATE,
-- CREATE OR REPLACE FUNCTION, GRANT is idempotent (checked by
-- src/test/migration-idempotency.test.ts). No existing data changes.
-- The app works before this runs: it asks `follow_stats` first, and
-- without it there is no button, no counts, no toggle, no card.
--
-- NEEDS NO m034 RE-RUN: it adds nothing to `profiles`.
--
-- PRE-FLIGHT (read-only): nothing to check — the table is new. Optional:
--   SELECT enumlabel FROM pg_enum
--    WHERE enumtypid = 'notification_type_enum'::regtype
--    ORDER BY enumsortorder;
--   (new_follower is usually already there.)
--
-- REVERSIBLE:
--   DROP TRIGGER IF EXISTS trg_user_follows_notify ON public.user_follows;
--   DROP FUNCTION IF EXISTS public.notify_new_follower();
--   DROP FUNCTION IF EXISTS public.follow_stats(UUID);
--   DROP TABLE IF EXISTS public.user_follows;
--   (The enum value stays — Postgres cannot drop one, and it is unused.)
-- ============================================================

-- ─── 0. The notification type (outside the transaction) ─────
ALTER TYPE public.notification_type_enum ADD VALUE IF NOT EXISTS 'new_follower';

BEGIN;

-- ─── 1. The table ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.user_follows (
  follower_id  UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  followee_id  UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (follower_id, followee_id),
  CONSTRAINT user_follows_not_self CHECK (follower_id <> followee_id)
);

-- "Who follows me", newest first. ("Who I follow" uses the primary key's
-- leading column plus this second index for the order.)
CREATE INDEX IF NOT EXISTS idx_user_follows_followee
  ON public.user_follows (followee_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_user_follows_follower_created
  ON public.user_follows (follower_id, created_at DESC);

-- ─── 2. RLS ──────────────────────────────────────────────────
ALTER TABLE public.user_follows ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "user_follows_select_own" ON public.user_follows;
CREATE POLICY "user_follows_select_own"
  ON public.user_follows FOR SELECT
  TO authenticated
  USING (follower_id = auth.uid() OR followee_id = auth.uid());

DROP POLICY IF EXISTS "user_follows_insert_own" ON public.user_follows;
CREATE POLICY "user_follows_insert_own"
  ON public.user_follows FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() IS NOT NULL AND follower_id = auth.uid());

DROP POLICY IF EXISTS "user_follows_delete_own" ON public.user_follows;
CREATE POLICY "user_follows_delete_own"
  ON public.user_follows FOR DELETE
  TO authenticated
  USING (follower_id = auth.uid());

-- ─── 3. Grants (Convention #26) ──────────────────────────────
GRANT SELECT, INSERT, DELETE ON public.user_follows TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_follows TO service_role;

-- ─── 4. The numbers ──────────────────────────────────────────
-- Column names avoid FOLLOWING (a window-frame keyword) — Convention #31.
CREATE OR REPLACE FUNCTION public.follow_stats(p_profile UUID)
RETURNS TABLE (followers_count INTEGER, following_count INTEGER, i_follow BOOLEAN)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT
    (SELECT COUNT(*)::INTEGER FROM public.user_follows f WHERE f.followee_id = p_profile),
    (SELECT COUNT(*)::INTEGER FROM public.user_follows f WHERE f.follower_id = p_profile),
    COALESCE(
      auth.uid() IS NOT NULL AND EXISTS (
        SELECT 1 FROM public.user_follows f
         WHERE f.follower_id = auth.uid() AND f.followee_id = p_profile
      ),
      FALSE
    );
$$;

REVOKE ALL ON FUNCTION public.follow_stats(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.follow_stats(UUID) TO anon;
GRANT EXECUTE ON FUNCTION public.follow_stats(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.follow_stats(UUID) TO service_role;

-- ─── 5. Tell the person being followed ───────────────────────
CREATE OR REPLACE FUNCTION public.notify_new_follower()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  follower_name TEXT;
BEGIN
  -- One per pair in 7 days: follow → unfollow → follow does not repeat it.
  IF EXISTS (
    SELECT 1 FROM public.notifications n
     WHERE n.user_id = NEW.followee_id
       AND n.type = 'new_follower'
       AND n.reference_id = NEW.follower_id
       AND n.created_at > NOW() - INTERVAL '7 days'
  ) THEN
    RETURN NEW;
  END IF;

  SELECT COALESCE(NULLIF(TRIM(p.display_name), ''), p.username, 'משתמש')
    INTO follower_name
    FROM public.profiles p
   WHERE p.id = NEW.follower_id;

  INSERT INTO public.notifications (
    user_id, type, title, body, reference_id, reference_type, is_read
  ) VALUES (
    NEW.followee_id,
    'new_follower',
    COALESCE(follower_name, 'משתמש') || ' התחיל/ה לעקוב אחריך',
    NULL,
    NEW.follower_id,
    'profile',
    FALSE
  );
  RETURN NEW;

EXCEPTION
  WHEN OTHERS THEN
    -- A failed notification must never undo the follow itself.
    RAISE WARNING 'notify_new_follower() failed for % -> % : %', NEW.follower_id, NEW.followee_id, SQLERRM;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_user_follows_notify ON public.user_follows;
CREATE TRIGGER trg_user_follows_notify
  AFTER INSERT ON public.user_follows
  FOR EACH ROW EXECUTE FUNCTION public.notify_new_follower();

COMMIT;

-- ============================================================
-- VERIFICATION — the editor shows the result of this last query:
--   user_follows   | true   (RLS is on)
--   policies       | 3
--   follow_stats   | true   (SECURITY DEFINER)
--   notify_trigger | 1
--   new_follower   | 1      (the enum value exists)
-- Every row must have a value. An empty result means the query is
-- wrong, not the database.
-- ============================================================
SELECT 'user_follows' AS item,
       (SELECT rowsecurity::TEXT FROM pg_tables
         WHERE schemaname = 'public' AND tablename = 'user_follows') AS result
UNION ALL
SELECT 'policies',
       (SELECT COUNT(*)::TEXT FROM pg_policies
         WHERE schemaname = 'public' AND tablename = 'user_follows')
UNION ALL
SELECT 'follow_stats',
       (SELECT bool_or(prosecdef)::TEXT FROM pg_proc WHERE proname = 'follow_stats')
UNION ALL
SELECT 'notify_trigger',
       (SELECT COUNT(*)::TEXT FROM pg_trigger WHERE tgname = 'trg_user_follows_notify')
UNION ALL
SELECT 'new_follower',
       (SELECT COUNT(*)::TEXT FROM pg_enum
         WHERE enumtypid = 'public.notification_type_enum'::regtype
           AND enumlabel = 'new_follower');
