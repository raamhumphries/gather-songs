-- ============================================================
-- GATHER SONGS — Migration 006
-- FEATURE: enable Supabase Realtime on the `messages` table
-- ============================================================
--
-- WHY:
--   In 0.11.31 the inbox switched to a true two-way chat experience.
--   `MessagesClient.tsx` subscribes via
--       supabase.channel('inbox:<uid>')
--               .on('postgres_changes',
--                   { event: 'INSERT', schema: 'public', table: 'messages',
--                     filter: 'recipient_id=eq.<uid>' }, …)
--   so an incoming message appears in the open conversation immediately —
--   without the recipient having to refresh the page.
--
--   `postgres_changes` only emits events for tables that are members of the
--   Supabase realtime publication `supabase_realtime`. By default the
--   publication is created empty: each table the client wants to subscribe
--   to must be added explicitly. Without this migration the channel still
--   connects and `subscribe()` resolves with SUBSCRIBED — but no events
--   ever arrive, so the UI works on every refresh and looks "broken" only
--   for live updates. (RLS still applies; the subscription is safe.)
--
-- WHAT THIS DOES:
--   Adds `public.messages` to the `supabase_realtime` PUBLICATION if it
--   isn't already a member. Also ensures `REPLICA IDENTITY FULL` on the
--   table so the row payload streamed to clients includes the columns the
--   subscription filter needs.
--
-- WHEN TO RUN:
--   Once, in the Supabase SQL Editor, for every existing environment
--   (production + any staging). New environments will need it too —
--   `db/schema.sql` does NOT touch publications so this stays as a
--   migration rather than schema-level setup.
--
-- IDEMPOTENT: Yes. The DO block checks membership before adding.
-- REVERSIBLE: Yes — DROP TABLE FROM PUBLICATION removes the row.
-- ============================================================

BEGIN;

-- 1. Make sure realtime ships every column that filters/clients might need.
ALTER TABLE public.messages REPLICA IDENTITY FULL;

-- 2. Add the table to the realtime publication only if it isn't already
--    a member. ALTER PUBLICATION … ADD TABLE is NOT idempotent on its own —
--    it raises "already a member" — so we guard.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM   pg_publication_tables
    WHERE  pubname    = 'supabase_realtime'
      AND  schemaname = 'public'
      AND  tablename  = 'messages'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;
  END IF;
END
$$;

COMMIT;

-- ============================================================
-- VERIFICATION — run after the migration
-- ============================================================
-- (a) Confirm `messages` is now a member of supabase_realtime:
SELECT schemaname, tablename
FROM   pg_publication_tables
WHERE  pubname = 'supabase_realtime'
  AND  tablename = 'messages';
-- Expect exactly 1 row.

-- (b) Confirm replica identity is FULL on `messages`:
SELECT relname, relreplident
FROM   pg_class
WHERE  relname = 'messages'
  AND  relnamespace = 'public'::regnamespace;
-- Expect relreplident = 'f' (FULL).
