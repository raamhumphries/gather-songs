-- ============================================================
-- GATHER SONGS — Migration 019  (v0.11.89)
-- FIX: ratings never updated averages / counts (creators AND songs)
-- FEATURE: profile banner image column (profiles.cover_url)
-- ============================================================
--
-- WHY (the rating bug — status-board U-3, open-issue OT-6):
--   The two triggers that keep rating aggregates in sync —
--     public.update_song_rating_stats()     (schema.sql, AFTER INSERT/
--                                            UPDATE/DELETE on song_ratings)
--     public.update_creator_review_stats()  (m013, same on creator_reviews)
--   were created WITHOUT `SECURITY DEFINER`, so they run with the
--   privileges of the user who rated. Each one UPDATEs the row of
--   ANOTHER user (songs.average_rating / rating_count, or
--   profiles.average_review / review_count), and the owner-only UPDATE
--   policies (`songs_update_own`, `profiles_update_own`) filter that row
--   out. RLS filtering on UPDATE is silent — no error, zero rows
--   changed. Result: the rating row is stored, but the average and the
--   count never move. Reported by the operator in v0.11.88 ("ניסיתי
--   לדרג יוצר ולא הצלחתי").
--
--   Every other cross-user trigger in this project (m007, m011, m012,
--   m013's notification trigger, handle_new_user) is SECURITY DEFINER
--   with a pinned search_path; these two were the exceptions.
--
-- WHAT THIS DOES (one transaction — all or nothing):
--   1. CREATE OR REPLACE both functions, identical logic, now
--      `SECURITY DEFINER SET search_path = public, pg_temp`. The
--      existing triggers keep pointing at the same function names, so
--      no trigger is dropped or recreated.
--   2. Recomputes every song's and every profile's aggregates from
--      the rating rows already stored (all ratings given so far were
--      saved but never counted). Only rows whose numbers actually
--      change are touched, so re-running is a no-op.
--   3. Adds the nullable `profiles.cover_url TEXT` column for the
--      profile banner (status-board U-4). Public-by-design like
--      `avatar_url`; files go to the existing public `avatars` bucket.
--      Existing RLS (`profiles_update_own`) already lets the owner set it.
--
-- SIDE EFFECT (accepted):
--   The BEFORE UPDATE `updated_at` triggers on songs / profiles fire
--   when an aggregate changes, so a new rating bumps the rated row's
--   `updated_at`. A rating is a real change to what the page shows,
--   so this is the honest timestamp.
--
-- WHEN TO RUN:
--   Once, in the Supabase SQL Editor, after deploying v0.11.89 (the
--   app works before it runs: the profile page reads `cover_url` in a
--   separate, failure-tolerant query). Step-by-step guide:
--   docs/operator-tasks/OT-6-run-m019.md
--
-- IDEMPOTENT: yes — CREATE OR REPLACE, ADD COLUMN IF NOT EXISTS, and
--   the recompute only writes rows that differ.
-- ============================================================

BEGIN;

-- ─── 1a. Song rating aggregates ──────────────────────────────
CREATE OR REPLACE FUNCTION public.update_song_rating_stats()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  target_song_id UUID;
BEGIN
  target_song_id := COALESCE(NEW.song_id, OLD.song_id);

  UPDATE public.songs
  SET
    average_rating = (
      SELECT ROUND(AVG(rating)::NUMERIC, 2)
      FROM   public.song_ratings
      WHERE  song_id = target_song_id
    ),
    rating_count = (
      SELECT COUNT(*)
      FROM   public.song_ratings
      WHERE  song_id = target_song_id
    )
  WHERE id = target_song_id;

  RETURN COALESCE(NEW, OLD);
END;
$$;

-- ─── 1b. Creator review aggregates ───────────────────────────
CREATE OR REPLACE FUNCTION public.update_creator_review_stats()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  target_reviewee_id UUID;
BEGIN
  target_reviewee_id := COALESCE(NEW.reviewee_id, OLD.reviewee_id);

  UPDATE public.profiles
     SET average_review = (
           SELECT ROUND(AVG(rating)::NUMERIC, 2)
           FROM   public.creator_reviews
           WHERE  reviewee_id = target_reviewee_id
         ),
         review_count   = (
           SELECT COUNT(*)
           FROM   public.creator_reviews
           WHERE  reviewee_id = target_reviewee_id
         )
   WHERE id = target_reviewee_id;

  RETURN COALESCE(NEW, OLD);
END;
$$;

-- ─── 2a. Recompute song aggregates from stored ratings ───────
UPDATE public.songs AS s
SET    average_rating = r.avg_rating,
       rating_count   = r.cnt
FROM (
  SELECT so.id,
         ROUND(AVG(sr.rating)::NUMERIC, 2) AS avg_rating,
         COUNT(sr.id)                      AS cnt
  FROM   public.songs so
  LEFT JOIN public.song_ratings sr ON sr.song_id = so.id
  GROUP  BY so.id
) AS r
WHERE r.id = s.id
  AND (s.average_rating IS DISTINCT FROM r.avg_rating
       OR s.rating_count IS DISTINCT FROM r.cnt);

-- ─── 2b. Recompute creator aggregates from stored reviews ────
UPDATE public.profiles AS p
SET    average_review = r.avg_review,
       review_count   = r.cnt
FROM (
  SELECT pr.id,
         ROUND(AVG(cr.rating)::NUMERIC, 2) AS avg_review,
         COUNT(cr.id)                      AS cnt
  FROM   public.profiles pr
  LEFT JOIN public.creator_reviews cr ON cr.reviewee_id = pr.id
  GROUP  BY pr.id
) AS r
WHERE r.id = p.id
  AND (p.average_review IS DISTINCT FROM r.avg_review
       OR p.review_count IS DISTINCT FROM r.cnt);

-- ─── 3. Profile banner column ────────────────────────────────
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS cover_url TEXT;

COMMIT;

-- ============================================================
-- VERIFICATION (run separately; safe to re-run)
-- ============================================================

-- Both functions are now SECURITY DEFINER (expect two rows, prosecdef = true):
SELECT proname, prosecdef
FROM   pg_proc
WHERE  proname IN ('update_song_rating_stats', 'update_creator_review_stats');

-- Aggregates match the stored ratings (expect 0 and 0):
SELECT COUNT(*) AS songs_out_of_sync
FROM   public.songs s
WHERE  s.rating_count <> (SELECT COUNT(*) FROM public.song_ratings sr WHERE sr.song_id = s.id);

SELECT COUNT(*) AS profiles_out_of_sync
FROM   public.profiles p
WHERE  p.review_count <> (SELECT COUNT(*) FROM public.creator_reviews cr WHERE cr.reviewee_id = p.id);

-- The banner column exists (expect one row: cover_url | text | YES):
SELECT column_name, data_type, is_nullable
FROM   information_schema.columns
WHERE  table_schema = 'public' AND table_name = 'profiles' AND column_name = 'cover_url';
