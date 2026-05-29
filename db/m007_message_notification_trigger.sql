-- ============================================================
-- GATHER SONGS — Migration 007
-- FEATURE: auto-create a `notifications` row when a message arrives
-- ============================================================
--
-- WHY:
--   The `notifications` table has existed in the schema since v0.4 but
--   nothing was writing to it. As a result the user had no way to know
--   that a new direct message had arrived unless they happened to open
--   the inbox while the realtime channel was active.
--
--   v0.11.32 introduces an "Inbox & Notifications" panel on the dashboard
--   and an unread-count badge in the navbar. Both read from
--   `public.notifications` (alongside `public.messages` for the unread
--   message count). This trigger makes those surfaces correct out of the
--   box: every direct message between two users automatically produces a
--   `new_message` notification for the recipient with a short preview.
--
-- WHAT THIS DOES:
--   1. Defines `public.create_message_notification()` — a SECURITY DEFINER
--      function with an explicit `search_path` (per project convention —
--      see m003 root-cause). It looks up the sender's display_name and
--      inserts a `new_message` notification for the recipient. The body
--      is a 100-char preview of the message content.
--   2. (Re)attaches an AFTER INSERT trigger to `public.messages` that
--      runs the function. Wrapped in EXCEPTION WHEN OTHERS so a
--      notification hiccup can NEVER block the message itself — the
--      send must succeed even if the notification can't be written
--      (RLS rejection, table missing, etc.).
--
-- WHEN TO RUN:
--   Once, in Supabase → SQL Editor, for every existing environment.
--   New environments get the same behaviour from db/schema.sql going
--   forward (this migration is the canonical source until schema.sql
--   is regenerated).
--
-- IDEMPOTENT: Yes. CREATE OR REPLACE FUNCTION, DROP TRIGGER IF EXISTS.
-- REVERSIBLE: Yes. DROP TRIGGER on_message_created ON public.messages.
-- RLS NOTE:
--   The function runs as SECURITY DEFINER (i.e. as the table owner) so
--   it bypasses the `notifications_insert` RLS that would otherwise
--   demand `auth.uid() = user_id`. This is required because the
--   notification is FOR THE RECIPIENT — the SENDER making the insert
--   couldn't satisfy `auth.uid() = recipient_id`. The function is
--   tightly scoped: it inserts exactly one notification row whose
--   user_id is taken straight from NEW.recipient_id, so there's no
--   abuse surface.
-- ============================================================

BEGIN;

CREATE OR REPLACE FUNCTION public.create_message_notification()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  sender_display_name TEXT;
  message_preview     TEXT;
BEGIN
  -- Look up a readable name for the sender. COALESCE so the title is
  -- always informative even if the sender has no display_name set yet.
  SELECT COALESCE(NULLIF(TRIM(p.display_name), ''), p.username, 'משתמש')
    INTO sender_display_name
    FROM public.profiles p
   WHERE p.id = NEW.sender_id;

  -- A short preview of the message body. We truncate aggressively so
  -- notification rows stay light and dashboard lists render fast.
  message_preview := LEFT(NEW.content, 100);

  INSERT INTO public.notifications (
    user_id, type, title, body, reference_id, reference_type, is_read
  ) VALUES (
    NEW.recipient_id,
    'new_message',
    'הודעה חדשה מ-' || COALESCE(sender_display_name, 'משתמש'),
    message_preview,
    NEW.id,
    'message',
    FALSE
  );

  RETURN NEW;

EXCEPTION
  WHEN OTHERS THEN
    -- Safety net: the message INSERT must NEVER fail because of the
    -- downstream notification. Log the reason and let the parent
    -- transaction commit normally.
    RAISE WARNING 'create_message_notification() failed for message % : %',
                  NEW.id, SQLERRM;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_message_created ON public.messages;
CREATE TRIGGER on_message_created
  AFTER INSERT ON public.messages
  FOR EACH ROW EXECUTE FUNCTION public.create_message_notification();

COMMIT;

-- ============================================================
-- VERIFICATION — run after the migration
-- ============================================================
-- (a) Confirm the function exists with the proper search_path:
SELECT proname, prosecdef, proconfig
FROM   pg_proc
WHERE  proname = 'create_message_notification';
-- Expect: prosecdef = true, proconfig contains 'search_path=public, pg_temp'.

-- (b) Confirm the trigger is attached:
SELECT tgname, tgrelid::regclass AS table_name, tgenabled
FROM   pg_trigger
WHERE  tgname = 'on_message_created'
  AND  NOT tgisinternal;
-- Expect exactly 1 row: tgname=on_message_created, table_name=messages, tgenabled='O'.
