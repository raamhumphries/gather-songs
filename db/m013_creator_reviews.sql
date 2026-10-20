-- ============================================================
-- GATHER SONGS — Migration 013
-- FEATURE: Creator Reviews & Ratings.
--          End users can rate (1–5 stars) and write a short text review
--          of any OTHER creator's profile. Reviews are public; the
--          aggregate average + count are cached on `profiles` for fast
--          rendering on profile cards and the discovery feed.
-- ============================================================
--
-- WHY:
--   The platform's social layer (map, partner search, inbox) already
--   lets creators find each other, but there was no signal of past
--   collaboration quality — a producer browsing the map had no way to
--   tell which songwriters were pleasant to work with vs. which had
--   ghosted other users. Creator reviews close that loop.
--
-- WHAT THIS DOES (atomic on a clean install, idempotent on rerun):
--   1. Adds 'new_creator_review' to `notification_type_enum`. NOTE
--      that `ALTER TYPE ADD VALUE` cannot run inside a transaction
--      block, so this statement lives BEFORE the BEGIN below.
--   2. Adds `average_review` (DECIMAL(3,2), nullable) and `review_count`
--      (INTEGER NOT NULL DEFAULT 0) to `profiles`.
--   3. Creates `creator_reviews` table (id, reviewee_id, reviewer_id,
--      rating CHECK 1–5, review_text CHECK ≤1000 chars, created_at,
--      updated_at; CHECK reviewer ≠ reviewee; UNIQUE (reviewee_id,
--      reviewer_id) so each reviewer has exactly ONE active review per
--      target creator — updates rewrite that single row).
--   4. Indexes: `(reviewee_id, created_at DESC)` for the profile-page
--      review list; `(reviewer_id)` for "reviews I've written".
--   5. Triggers:
--        - `trg_creator_reviews_updated_at` — bumps updated_at on UPDATE
--          using the project's existing `update_updated_at_column()`.
--        - `trg_creator_review_stats_*` (insert/update/delete) — keep
--          `profiles.average_review` + `profiles.review_count` in sync,
--          same pattern as `update_song_rating_stats` in schema.sql.
--        - `on_creator_review_created` — AFTER INSERT, writes a
--          `new_creator_review` notification to the reviewee with the
--          reviewer's name + star count + 100-char preview of the text.
--          SECURITY DEFINER + EXCEPTION-WHEN-OTHERS, same as m007/m011.
--   6. RLS:
--        - SELECT: public (anyone — guests included — can read reviews).
--        - INSERT: authenticated, reviewer_id = auth.uid(), AND
--          reviewer_id ≠ reviewee_id (CHECK constraint also enforces).
--        - UPDATE / DELETE: own review only (auth.uid() = reviewer_id).
--      The reviewee CANNOT edit or delete reviews of themselves — the
--      product principle is that reviews are a signal FROM peers,
--      moderated by the platform if abusive, not by the reviewee.
--   7. Realtime: adds `creator_reviews` to `supabase_realtime`
--      publication with `REPLICA IDENTITY FULL` so a reviewee viewing
--      their profile sees fresh reviews land live (also makes the
--      navbar notification badge accurate even before m008 fired).
--
-- WHEN TO RUN:
--   Once, in Supabase → SQL Editor, for every existing environment.
--   Run AFTER m011 + m012 (they're independent but the file numbering
--   is the canonical order). Fresh installs pick this up from schema.sql.
--
-- IDEMPOTENT: Yes — every CREATE uses IF NOT EXISTS / OR REPLACE; every
--   ALTER guards with EXISTS checks; ALTER TYPE uses IF NOT EXISTS.
-- REVERSIBLE: Yes — drop creator_reviews + the two added profiles columns
--   + the enum value (Postgres allows enum value removal only via
--   recreating the type; leave the value in place unless you really
--   need to clean up). Detailed steps in rollback section at end.
-- ============================================================

-- ─── (1) Enum value addition — MUST run outside a transaction block ───
ALTER TYPE notification_type_enum ADD VALUE IF NOT EXISTS 'new_creator_review';

BEGIN;

-- ─── (2) profiles cache columns ──────────────────────────────────────
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS average_review DECIMAL(3, 2),
  ADD COLUMN IF NOT EXISTS review_count   INTEGER NOT NULL DEFAULT 0;

-- ─── (3) creator_reviews table ───────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.creator_reviews (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reviewee_id  UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reviewer_id  UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  rating       INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  review_text  TEXT CHECK (review_text IS NULL OR char_length(review_text) <= 1000),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT creator_reviews_no_self_review CHECK (reviewer_id <> reviewee_id),
  CONSTRAINT creator_reviews_unique_per_reviewer UNIQUE (reviewee_id, reviewer_id)
);

-- ─── (4) Indexes ─────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_creator_reviews_reviewee
  ON public.creator_reviews (reviewee_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_creator_reviews_reviewer
  ON public.creator_reviews (reviewer_id);

-- ─── (5a) updated_at bump trigger ────────────────────────────────────
-- update_updated_at_column() is defined in schema.sql and shared across
-- profiles/songs/etc. — reusing it keeps a single source of truth.
DROP TRIGGER IF EXISTS trg_creator_reviews_updated_at ON public.creator_reviews;
CREATE TRIGGER trg_creator_reviews_updated_at
  BEFORE UPDATE ON public.creator_reviews
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ─── (5b) stats aggregation trigger ──────────────────────────────────
CREATE OR REPLACE FUNCTION public.update_creator_review_stats()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  target_reviewee_id UUID;
BEGIN
  -- COALESCE so the same function handles INSERT (NEW set, OLD null)
  -- and DELETE (OLD set, NEW null). UPDATE has both — use NEW.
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

DROP TRIGGER IF EXISTS trg_creator_review_stats_insert ON public.creator_reviews;
CREATE TRIGGER trg_creator_review_stats_insert
  AFTER INSERT ON public.creator_reviews
  FOR EACH ROW EXECUTE FUNCTION public.update_creator_review_stats();

DROP TRIGGER IF EXISTS trg_creator_review_stats_update ON public.creator_reviews;
CREATE TRIGGER trg_creator_review_stats_update
  AFTER UPDATE OF rating ON public.creator_reviews
  FOR EACH ROW EXECUTE FUNCTION public.update_creator_review_stats();

DROP TRIGGER IF EXISTS trg_creator_review_stats_delete ON public.creator_reviews;
CREATE TRIGGER trg_creator_review_stats_delete
  AFTER DELETE ON public.creator_reviews
  FOR EACH ROW EXECUTE FUNCTION public.update_creator_review_stats();

-- ─── (5c) notification trigger ───────────────────────────────────────
CREATE OR REPLACE FUNCTION public.create_creator_review_notification()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  reviewer_display_name TEXT;
  review_preview        TEXT;
  notification_body     TEXT;
BEGIN
  IF NEW.reviewer_id = NEW.reviewee_id THEN
    RETURN NEW; -- defensive; CHECK constraint also blocks this
  END IF;

  SELECT COALESCE(NULLIF(TRIM(p.display_name), ''), p.username, 'משתמש')
    INTO reviewer_display_name
    FROM public.profiles p
   WHERE p.id = NEW.reviewer_id;

  review_preview := CASE
    WHEN NEW.review_text IS NOT NULL AND LENGTH(TRIM(NEW.review_text)) > 0
      THEN LEFT(TRIM(NEW.review_text), 100)
    ELSE NULL
  END;

  notification_body :=
    COALESCE(reviewer_display_name, 'משתמש')
    || ' נתן/ה לך '
    || NEW.rating::TEXT
    || ' מתוך 5 כוכבים';
  IF review_preview IS NOT NULL THEN
    notification_body := notification_body || ' · ' || review_preview;
  END IF;

  INSERT INTO public.notifications (
    user_id, type, title, body, reference_id, reference_type, is_read
  ) VALUES (
    NEW.reviewee_id,
    'new_creator_review',
    'ביקורת חדשה על הפרופיל שלך',
    notification_body,
    NEW.reviewer_id,  -- reference points to the reviewer's profile
    'creator_review',
    FALSE
  );

  RETURN NEW;

EXCEPTION
  WHEN OTHERS THEN
    RAISE WARNING 'create_creator_review_notification() failed for review % : %',
                  NEW.id, SQLERRM;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_creator_review_created ON public.creator_reviews;
CREATE TRIGGER on_creator_review_created
  AFTER INSERT ON public.creator_reviews
  FOR EACH ROW EXECUTE FUNCTION public.create_creator_review_notification();

-- ─── (6) RLS ─────────────────────────────────────────────────────────
ALTER TABLE public.creator_reviews ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "creator_reviews_select_public" ON public.creator_reviews;
CREATE POLICY "creator_reviews_select_public"
  ON public.creator_reviews FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "creator_reviews_insert_own" ON public.creator_reviews;
CREATE POLICY "creator_reviews_insert_own"
  ON public.creator_reviews FOR INSERT
  WITH CHECK (
    auth.uid() IS NOT NULL
    AND auth.uid() = reviewer_id
    AND reviewer_id <> reviewee_id
  );

DROP POLICY IF EXISTS "creator_reviews_update_own" ON public.creator_reviews;
CREATE POLICY "creator_reviews_update_own"
  ON public.creator_reviews FOR UPDATE
  USING (auth.uid() = reviewer_id)
  WITH CHECK (auth.uid() = reviewer_id);

DROP POLICY IF EXISTS "creator_reviews_delete_own" ON public.creator_reviews;
CREATE POLICY "creator_reviews_delete_own"
  ON public.creator_reviews FOR DELETE
  USING (auth.uid() = reviewer_id);

-- ─── (7) Realtime publication membership ─────────────────────────────
ALTER TABLE public.creator_reviews REPLICA IDENTITY FULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM   pg_publication_tables
    WHERE  pubname    = 'supabase_realtime'
      AND  schemaname = 'public'
      AND  tablename  = 'creator_reviews'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.creator_reviews;
  END IF;
END
$$;

-- ─── Data API grants (v0.11.100) ─────────────────────────────
-- From 2026-10-30 Supabase no longer grants API access to NEW tables
-- in "public" by itself: without these lines supabase-js gets
-- "permission denied" on a table this file creates. RLS still
-- decides which rows each user can see or change. GRANT is idempotent.
GRANT SELECT ON public.creator_reviews TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.creator_reviews TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.creator_reviews TO service_role;

COMMIT;

-- ============================================================
-- VERIFICATION — run after the migration
-- ============================================================
-- (a) Enum value:
SELECT enumlabel
FROM   pg_enum
WHERE  enumtypid = 'notification_type_enum'::regtype
ORDER  BY enumsortorder;
-- Expect 'new_creator_review' present.

-- (b) Table + columns:
SELECT column_name, data_type, is_nullable
FROM   information_schema.columns
WHERE  table_schema = 'public' AND table_name = 'creator_reviews'
ORDER  BY ordinal_position;

-- (c) Triggers attached:
SELECT tgname, tgrelid::regclass AS table_name
FROM   pg_trigger
WHERE  tgrelid = 'public.creator_reviews'::regclass
  AND  NOT tgisinternal;
-- Expect 5 rows (updated_at + 3 stats + notification).

-- (d) RLS policies:
SELECT policyname, cmd FROM pg_policies
WHERE schemaname='public' AND tablename='creator_reviews';
-- Expect 4 rows.

-- (e) Realtime membership:
SELECT 1 FROM pg_publication_tables
WHERE  pubname = 'supabase_realtime'
  AND  tablename = 'creator_reviews';
-- Expect 1 row.

-- ============================================================
-- ROLLBACK (if ever needed — keep here for documentation)
-- ============================================================
-- BEGIN;
--   DROP TRIGGER IF EXISTS on_creator_review_created       ON public.creator_reviews;
--   DROP TRIGGER IF EXISTS trg_creator_review_stats_insert ON public.creator_reviews;
--   DROP TRIGGER IF EXISTS trg_creator_review_stats_update ON public.creator_reviews;
--   DROP TRIGGER IF EXISTS trg_creator_review_stats_delete ON public.creator_reviews;
--   DROP TRIGGER IF EXISTS trg_creator_reviews_updated_at  ON public.creator_reviews;
--   DROP FUNCTION IF EXISTS public.create_creator_review_notification();
--   DROP FUNCTION IF EXISTS public.update_creator_review_stats();
--   ALTER PUBLICATION supabase_realtime DROP TABLE public.creator_reviews;
--   DROP TABLE IF EXISTS public.creator_reviews;
--   ALTER TABLE public.profiles
--     DROP COLUMN IF EXISTS average_review,
--     DROP COLUMN IF EXISTS review_count;
--   -- Removing the enum VALUE requires recreating the type; leave it.
-- COMMIT;
