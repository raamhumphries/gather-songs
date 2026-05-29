-- ============================================================
-- GATHER SONGS — Migration 008
-- FEATURE: enable Supabase Realtime on the `notifications` table
-- ============================================================
--
-- WHY:
--   v0.11.32 introduces:
--     • An unread-notification badge in the navbar (`src/c/lay/Navbar.tsx`)
--     • A live notifications panel on the dashboard (`DashboardClient.tsx`)
--
--   Both subscribe to `postgres_changes` on `public.notifications`. Same
--   constraint as m006: `postgres_changes` only emits for tables that are
--   members of the `supabase_realtime` publication. Without this migration
--   the subscription connects, reports SUBSCRIBED, and never fires — so
--   the dashboard list and the navbar dot would only refresh on full
--   navigation. (Triggers fire fine; the rows ARE inserted; they just
--   don't get streamed.)
--
--   This is a paired migration with m007 (which inserts the rows in the
--   first place). m007 alone gives you correct counts on every page load;
--   m008 makes them appear instantly. Both should be applied together.
--
-- WHAT THIS DOES:
--   1. Sets `REPLICA IDENTITY FULL` on `public.notifications` so the
--      payload streamed to subscribers includes the columns the navbar
--      and dashboard filters need (`user_id`).
--   2. Adds `public.notifications` to the `supabase_realtime` PUBLICATION
--      iff it isn't already a member.
--
-- WHEN TO RUN:
--   Once, in the Supabase SQL Editor, for every existing environment.
--   Apply alongside m007 — both belong to the v0.11.32 notification feature.
--
-- IDEMPOTENT: Yes. The DO block checks membership before adding.
-- REVERSIBLE: Yes — `ALTER PUBLICATION supabase_realtime DROP TABLE …`.
-- ============================================================

BEGIN;

ALTER TABLE public.notifications REPLICA IDENTITY FULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM   pg_publication_tables
    WHERE  pubname    = 'supabase_realtime'
      AND  schemaname = 'public'
      AND  tablename  = 'notifications'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
  END IF;
END
$$;

COMMIT;

-- ============================================================
-- VERIFICATION — run after the migration
-- ============================================================
-- (a) Confirm `notifications` is now a member of supabase_realtime:
SELECT schemaname, tablename
FROM   pg_publication_tables
WHERE  pubname = 'supabase_realtime'
  AND  tablename = 'notifications';
-- Expect exactly 1 row.

-- (b) Confirm replica identity is FULL on `notifications`:
SELECT relname, relreplident
FROM   pg_class
WHERE  relname = 'notifications'
  AND  relnamespace = 'public'::regnamespace;
-- Expect relreplident = 'f' (FULL).
