-- ============================================================
-- GATHER SONGS — Migration 011
-- FEATURE: auto-create a `notifications` row when someone posts a
--          comment/suggestion on a song you own.
-- ============================================================
--
-- WHY:
--   Until 0.11.42 the in-app notifications surface only fired on
--   incoming direct messages (m007). A user who received a comment on
--   one of their songs had no idea — they had to navigate into the song
--   page and visually compare the comment list with what they remembered.
--   Comments are at least as important as DMs (they're addressed to the
--   creator about a specific creative artifact), so they deserve the same
--   notification clarity: WHICH song the comment is about, WHAT kind of
--   content (text/audio/video/link/file) it carries, WHO wrote it, and a
--   direct link to the relevant song page.
--
-- WHAT THIS DOES:
--   1. Defines `public.create_suggestion_notification()` — a SECURITY
--      DEFINER function with explicit `search_path` (per project
--      convention — see m003 root cause). It joins `song_suggestions →
--      songs` to look up the SONG owner + title, then joins
--      `profiles` to look up the AUTHOR's display name. Build:
--        - title : 'תגובה חדשה על השיר "{song.title}"'
--        - body  : '{author_name} · {type_label} · {preview}'
--        - reference_id   = NEW.song_id  (so clicks land on the song page)
--        - reference_type = 'song'
--      Self-comments (owner posting on own song) are skipped — no
--      self-notify, same as m007's message-from-yourself guard pattern.
--   2. (Re)attaches an AFTER INSERT trigger on `public.song_suggestions`
--      that runs the function. Wrapped in EXCEPTION WHEN OTHERS so a
--      notification hiccup can NEVER block the suggestion itself — the
--      post must succeed even if the notification can't be written.
--
-- WHEN TO RUN:
--   Once, in Supabase → SQL Editor, for every existing environment.
--   New environments pick this up from db/schema.sql (also updated).
--
-- IDEMPOTENT: Yes. CREATE OR REPLACE FUNCTION + DROP TRIGGER IF EXISTS.
-- REVERSIBLE: Yes. `DROP TRIGGER on_suggestion_created ON public.song_suggestions;`
-- RLS NOTE:
--   The function runs as SECURITY DEFINER so it bypasses the
--   `notifications_insert` policy (which doesn't exist by design — see
--   .ai-context.md "Convention 9"). The function inserts exactly ONE
--   row whose `user_id` is the parent song's `owner_id` — there is no
--   abuse surface because the sender can't choose the recipient.
-- ============================================================

BEGIN;

CREATE OR REPLACE FUNCTION public.create_suggestion_notification()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  song_owner_id        UUID;
  song_title_text      TEXT;
  song_is_deleted      BOOLEAN;
  author_display_name  TEXT;
  type_label           TEXT;
  content_preview      TEXT;
  notification_body    TEXT;
BEGIN
  -- Look up the song's owner + title. We also accept a deleted check —
  -- a suggestion landing on a deleted/missing song still shouldn't
  -- notify anyone. (Songs hard-DELETE via CASCADE so a missing row
  -- means the song is gone; suggestions table also has ON DELETE
  -- CASCADE so this branch is mostly defensive.)
  SELECT s.owner_id, s.title
    INTO song_owner_id, song_title_text
    FROM public.songs s
   WHERE s.id = NEW.song_id;

  -- No row found OR self-comment → silently skip.
  IF song_owner_id IS NULL OR song_owner_id = NEW.author_id THEN
    RETURN NEW;
  END IF;

  -- Also skip if the suggestion itself was inserted as already-deleted
  -- (defensive — currently the app never does this, but the column exists).
  IF COALESCE(NEW.is_deleted, FALSE) = TRUE THEN
    RETURN NEW;
  END IF;

  -- Resolve the author's display name. COALESCE in the same order as m007.
  SELECT COALESCE(NULLIF(TRIM(p.display_name), ''), p.username, 'משתמש')
    INTO author_display_name
    FROM public.profiles p
   WHERE p.id = NEW.author_id;

  -- Human-readable Hebrew label per suggestion_type. Mirrors the labels
  -- in src/c/sng/SongSuggestions.tsx (TYPE_LABELS) but Hebrew, in past
  -- tense, so the body reads naturally as "X פרסם/ה תגובת אודיו".
  type_label := CASE NEW.suggestion_type
    WHEN 'text'  THEN 'תגובת טקסט'
    WHEN 'audio' THEN 'תגובת אודיו'
    WHEN 'video' THEN 'תגובת וידאו'
    WHEN 'link'  THEN 'קישור'
    WHEN 'file'  THEN 'קובץ מצורף'
    ELSE 'תגובה'
  END;

  -- A short preview for the body. Order of preference:
  --   1. Text content (truncated to 100 chars).
  --   2. File name (when the suggestion is a file/audio/video upload
  --      without accompanying text).
  --   3. NULL — the body still reads correctly without a preview.
  content_preview := CASE
    WHEN NEW.content IS NOT NULL AND LENGTH(TRIM(NEW.content)) > 0
      THEN LEFT(TRIM(NEW.content), 100)
    WHEN NEW.file_name IS NOT NULL
      THEN NEW.file_name
    ELSE NULL
  END;

  -- Compose the body: "{author} · {type_label}[ · {preview}]"
  notification_body := COALESCE(author_display_name, 'משתמש') || ' · ' || type_label;
  IF content_preview IS NOT NULL THEN
    notification_body := notification_body || ' · ' || content_preview;
  END IF;

  INSERT INTO public.notifications (
    user_id, type, title, body, reference_id, reference_type, is_read
  ) VALUES (
    song_owner_id,
    'new_suggestion',
    'תגובה חדשה על השיר "' || COALESCE(NULLIF(TRIM(song_title_text), ''), 'שיר ללא שם') || '"',
    notification_body,
    NEW.song_id,
    'song',
    FALSE
  );

  RETURN NEW;

EXCEPTION
  WHEN OTHERS THEN
    RAISE WARNING 'create_suggestion_notification() failed for suggestion % : %',
                  NEW.id, SQLERRM;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_suggestion_created ON public.song_suggestions;
CREATE TRIGGER on_suggestion_created
  AFTER INSERT ON public.song_suggestions
  FOR EACH ROW EXECUTE FUNCTION public.create_suggestion_notification();

COMMIT;

-- ============================================================
-- VERIFICATION — run after the migration
-- ============================================================
-- (a) Confirm the function exists with the proper search_path:
SELECT proname, prosecdef, proconfig
FROM   pg_proc
WHERE  proname = 'create_suggestion_notification';
-- Expect: prosecdef = true, proconfig contains 'search_path=public, pg_temp'.

-- (b) Confirm the trigger is attached:
SELECT tgname, tgrelid::regclass AS table_name, tgenabled
FROM   pg_trigger
WHERE  tgname = 'on_suggestion_created'
  AND  NOT tgisinternal;
-- Expect exactly 1 row: table_name = song_suggestions, tgenabled = 'O'.
