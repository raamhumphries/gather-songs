-- ============================================================
-- GATHER SONGS — Migration 027  (v0.11.121)
-- FEATURE: the partner approves the agreement (contract builder K-3)
-- ============================================================
--
-- WHY (operator's pick #8, second half; design:
-- docs/design/contract-builder.md §4 — "the owner edits; the partner
-- doesn't edit — only approves or leaves a comment. Every edit by the
-- owner cancels earlier approvals"):
--   K-2 (m026) saves the agreement on the song. K-3 lets the owner name
--   one partner (first stage: two sides), who approves it or comments.
--
-- WHAT THIS DOES:
--   1. Two notification types (outside the transaction — Postgres
--      requires that, same as m013 / m023):
--        'agreement_request'  → the partner: "please look at the agreement"
--        'agreement_response' → the owner: the partner approved / commented
--   2. `songs.agreement_partner_id` — the one partner (a profile), set by
--      the owner (the existing "songs_update_own" policy). ON DELETE SET
--      NULL. NOTE: this is the second link from `songs` to `profiles`;
--      every embed in the app names its column (`profiles:owner_id (…)`),
--      which stays unambiguous — keep doing that.
--   3. `song_agreement_responses` — one row per (song, partner):
--        status 'approved' | 'comment', an optional comment (≤ 500),
--        and `agreement_at` = the agreement's `agreement_updated_at` the
--        partner answered. An approval counts only while it equals the
--        song's current `agreement_updated_at`, so an edit by the owner
--        cancels it without deleting anything.
--   4. RLS on the new table:
--        read   — the partner (their own row) and the song's owner;
--        write  — only the current partner of that song, for its current
--                 saved agreement, never the owner;
--        delete — the partner (withdraw).
--      Nobody else — not even signed-in visitors — sees responses.
--   5. Grants (Convention #26 — the Data API needs them explicitly).
--   6. Two SECURITY DEFINER notification triggers (like m023): the
--      partner is told when named / when the agreement changes; the owner
--      is told when the partner answers. A failure only warns.
--
-- WHEN TO RUN:
--   Once, in the Supabase SQL Editor, AFTER m026 (OT-13). The app works
--   before it runs: naming a partner is simply not offered yet.
--   Guide: docs/operator-tasks/OT-14-run-m027.md
--
-- IDEMPOTENT: yes — IF NOT EXISTS, CREATE OR REPLACE, DROP … IF EXISTS.
-- ============================================================

-- ─── 1. Notification types (must be outside BEGIN) ───────────
ALTER TYPE notification_type_enum ADD VALUE IF NOT EXISTS 'agreement_request';
ALTER TYPE notification_type_enum ADD VALUE IF NOT EXISTS 'agreement_response';

BEGIN;

-- ─── 2. The partner ──────────────────────────────────────────
ALTER TABLE public.songs
  ADD COLUMN IF NOT EXISTS agreement_partner_id UUID
    REFERENCES public.profiles(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_songs_agreement_partner
  ON public.songs (agreement_partner_id) WHERE agreement_partner_id IS NOT NULL;

-- ─── 3. The partner's answer ─────────────────────────────────
CREATE TABLE IF NOT EXISTS public.song_agreement_responses (
  song_id       UUID NOT NULL REFERENCES public.songs(id) ON DELETE CASCADE,
  user_id       UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status        TEXT NOT NULL CHECK (status IN ('approved', 'comment')),
  comment       TEXT CHECK (comment IS NULL OR char_length(comment) <= 500),
  agreement_at  TIMESTAMPTZ NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (song_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_song_agreement_responses_user
  ON public.song_agreement_responses (user_id);

DROP TRIGGER IF EXISTS trg_song_agreement_responses_updated_at ON public.song_agreement_responses;
CREATE TRIGGER trg_song_agreement_responses_updated_at
  BEFORE UPDATE ON public.song_agreement_responses
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ─── 4. RLS ──────────────────────────────────────────────────
ALTER TABLE public.song_agreement_responses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "song_agreement_responses_select" ON public.song_agreement_responses;
CREATE POLICY "song_agreement_responses_select"
  ON public.song_agreement_responses FOR SELECT
  USING (
    user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.songs s
      WHERE s.id = song_agreement_responses.song_id AND s.owner_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "song_agreement_responses_insert_partner" ON public.song_agreement_responses;
CREATE POLICY "song_agreement_responses_insert_partner"
  ON public.song_agreement_responses FOR INSERT
  WITH CHECK (
    auth.uid() IS NOT NULL
    AND user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.songs s
      WHERE s.id = song_agreement_responses.song_id
        AND s.agreement_partner_id = auth.uid()
        AND s.owner_id <> auth.uid()
        AND s.agreement IS NOT NULL
        AND s.agreement_updated_at = song_agreement_responses.agreement_at
    )
  );

DROP POLICY IF EXISTS "song_agreement_responses_update_partner" ON public.song_agreement_responses;
CREATE POLICY "song_agreement_responses_update_partner"
  ON public.song_agreement_responses FOR UPDATE
  USING (user_id = auth.uid())
  WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.songs s
      WHERE s.id = song_agreement_responses.song_id
        AND s.agreement_partner_id = auth.uid()
        AND s.owner_id <> auth.uid()
        AND s.agreement IS NOT NULL
        AND s.agreement_updated_at = song_agreement_responses.agreement_at
    )
  );

DROP POLICY IF EXISTS "song_agreement_responses_delete_own" ON public.song_agreement_responses;
CREATE POLICY "song_agreement_responses_delete_own"
  ON public.song_agreement_responses FOR DELETE
  USING (user_id = auth.uid());

-- ─── 5. Grants (Convention #26) ──────────────────────────────
GRANT SELECT, INSERT, UPDATE, DELETE ON public.song_agreement_responses TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.song_agreement_responses TO service_role;

-- ─── 6a. Tell the partner ────────────────────────────────────
CREATE OR REPLACE FUNCTION public.notify_agreement_request()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  owner_name TEXT;
BEGIN
  IF NEW.agreement_partner_id IS NULL OR NEW.agreement IS NULL
     OR NEW.agreement_partner_id = NEW.owner_id THEN
    RETURN NEW;
  END IF;
  IF NEW.agreement_partner_id IS NOT DISTINCT FROM OLD.agreement_partner_id
     AND NEW.agreement_updated_at IS NOT DISTINCT FROM OLD.agreement_updated_at THEN
    RETURN NEW;
  END IF;

  SELECT COALESCE(NULLIF(TRIM(p.display_name), ''), p.username, 'משתמש')
    INTO owner_name
    FROM public.profiles p
   WHERE p.id = NEW.owner_id;

  INSERT INTO public.notifications (
    user_id, type, title, body, reference_id, reference_type, is_read
  ) VALUES (
    NEW.agreement_partner_id,
    'agreement_request',
    'בקשה לאשר הסכם על "' || COALESCE(NULLIF(TRIM(NEW.title), ''), 'שיר ללא שם') || '"',
    COALESCE(owner_name, 'משתמש'),
    NEW.id,
    'song',
    FALSE
  );
  RETURN NEW;

EXCEPTION
  WHEN OTHERS THEN
    RAISE WARNING 'notify_agreement_request() failed for song % : %', NEW.id, SQLERRM;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_songs_notify_agreement_request ON public.songs;
CREATE TRIGGER trg_songs_notify_agreement_request
  AFTER UPDATE OF agreement_partner_id, agreement_updated_at ON public.songs
  FOR EACH ROW EXECUTE FUNCTION public.notify_agreement_request();

-- ─── 6b. Tell the owner ──────────────────────────────────────
CREATE OR REPLACE FUNCTION public.notify_agreement_response()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  song_owner   UUID;
  song_title   TEXT;
  partner_name TEXT;
BEGIN
  IF TG_OP = 'UPDATE'
     AND NEW.status IS NOT DISTINCT FROM OLD.status
     AND NEW.comment IS NOT DISTINCT FROM OLD.comment
     AND NEW.agreement_at IS NOT DISTINCT FROM OLD.agreement_at THEN
    RETURN NEW;
  END IF;

  SELECT s.owner_id, s.title INTO song_owner, song_title
    FROM public.songs s WHERE s.id = NEW.song_id;
  IF song_owner IS NULL OR song_owner = NEW.user_id THEN
    RETURN NEW;
  END IF;

  SELECT COALESCE(NULLIF(TRIM(p.display_name), ''), p.username, 'משתמש')
    INTO partner_name
    FROM public.profiles p
   WHERE p.id = NEW.user_id;

  INSERT INTO public.notifications (
    user_id, type, title, body, reference_id, reference_type, is_read
  ) VALUES (
    song_owner,
    'agreement_response',
    CASE WHEN NEW.status = 'approved'
      THEN 'ההסכם על "' || COALESCE(NULLIF(TRIM(song_title), ''), 'שיר ללא שם') || '" אושר'
      ELSE 'הערה על ההסכם על "' || COALESCE(NULLIF(TRIM(song_title), ''), 'שיר ללא שם') || '"'
    END,
    COALESCE(partner_name, 'משתמש'),
    NEW.song_id,
    'song',
    FALSE
  );
  RETURN NEW;

EXCEPTION
  WHEN OTHERS THEN
    RAISE WARNING 'notify_agreement_response() failed for song % : %', NEW.song_id, SQLERRM;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_song_agreement_responses_notify ON public.song_agreement_responses;
CREATE TRIGGER trg_song_agreement_responses_notify
  AFTER INSERT OR UPDATE ON public.song_agreement_responses
  FOR EACH ROW EXECUTE FUNCTION public.notify_agreement_response();

COMMIT;

-- ============================================================
-- VERIFICATION — run after the migration (optional)
-- ============================================================
-- One row: agreement_partner_id | uuid
--   SELECT column_name, data_type FROM information_schema.columns
--   WHERE table_schema = 'public' AND table_name = 'songs'
--     AND column_name = 'agreement_partner_id';
-- One row: song_agreement_responses | true (RLS on)
--   SELECT relname, relrowsecurity FROM pg_class
--   WHERE relname = 'song_agreement_responses';
