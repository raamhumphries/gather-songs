-- ============================================================
-- GATHER SONGS — Migration 012
-- FEATURE: auto-create a `notifications` row when someone rates one of
--          your songs (1–5 stars).
-- ============================================================
--
-- WHY:
--   Same gap as m011 (comments on songs) but for ratings. The
--   `notification_type_enum` already includes 'new_rating' since the
--   original v0.4 schema, and `DashboardClient.tsx` already renders it
--   with a Star icon — but nothing was writing rows of that type, so
--   the dashboard panel never showed ratings as interactions. After
--   m012, every fresh rating produces a notification with the rater's
--   name, the song title, and the star count.
--
--   We only fire on INSERT, NOT on UPDATE: the rating control upserts
--   into `(song_id, rater_id)` so changing a star count goes through
--   the UPDATE path. Notifying every time someone twiddles their stars
--   would create noise; the first rating is the meaningful event.
--
-- WHAT THIS DOES:
--   1. Defines `public.create_rating_notification()` — SECURITY DEFINER
--      with explicit search_path. Same shape as m007/m011.
--   2. AFTER INSERT trigger on `public.song_ratings`.
--   3. Skips self-ratings (the `song_ratings_insert` policy already
--      blocks them in the schema, but the guard makes the trigger
--      robust against future schema drift).
--
-- WHEN TO RUN:
--   Once, in Supabase → SQL Editor, for every existing environment.
--
-- IDEMPOTENT: Yes.
-- REVERSIBLE: Yes — `DROP TRIGGER on_rating_created ON public.song_ratings;`
-- ============================================================

BEGIN;

CREATE OR REPLACE FUNCTION public.create_rating_notification()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  song_owner_id      UUID;
  song_title_text    TEXT;
  rater_display_name TEXT;
BEGIN
  SELECT s.owner_id, s.title
    INTO song_owner_id, song_title_text
    FROM public.songs s
   WHERE s.id = NEW.song_id;

  -- Skip self-rating (defensive — DB also enforces).
  IF song_owner_id IS NULL OR song_owner_id = NEW.rater_id THEN
    RETURN NEW;
  END IF;

  SELECT COALESCE(NULLIF(TRIM(p.display_name), ''), p.username, 'משתמש')
    INTO rater_display_name
    FROM public.profiles p
   WHERE p.id = NEW.rater_id;

  INSERT INTO public.notifications (
    user_id, type, title, body, reference_id, reference_type, is_read
  ) VALUES (
    song_owner_id,
    'new_rating',
    'דירוג חדש על השיר "' || COALESCE(NULLIF(TRIM(song_title_text), ''), 'שיר ללא שם') || '"',
    COALESCE(rater_display_name, 'משתמש') || ' דירג/ה את השיר ב-' || NEW.rating::TEXT || ' מתוך 5 כוכבים',
    NEW.song_id,
    'song',
    FALSE
  );

  RETURN NEW;

EXCEPTION
  WHEN OTHERS THEN
    RAISE WARNING 'create_rating_notification() failed for rating % : %', NEW.id, SQLERRM;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_rating_created ON public.song_ratings;
CREATE TRIGGER on_rating_created
  AFTER INSERT ON public.song_ratings
  FOR EACH ROW EXECUTE FUNCTION public.create_rating_notification();

COMMIT;

-- ============================================================
-- VERIFICATION
-- ============================================================
SELECT proname, prosecdef, proconfig
FROM   pg_proc
WHERE  proname = 'create_rating_notification';

SELECT tgname, tgrelid::regclass AS table_name, tgenabled
FROM   pg_trigger
WHERE  tgname = 'on_rating_created'
  AND  NOT tgisinternal;
