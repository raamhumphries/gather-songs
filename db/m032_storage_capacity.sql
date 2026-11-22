-- ============================================================
-- GATHER SONGS — Migration 032  (v0.11.135)
-- FEATURE: storage capacity — tell the operator before the file space
--          runs out, and tell a member only when their file won't fit
-- ============================================================
--
-- WHY (operator, 2026-11-22): _"תוסיף אזהרה למשתמשים והודעה נפרדת ושונה לי
-- כשאין מקום יותר … עדיף שאקבל הודעה לפני שהמקום נגמר ועדיף שמשתמשים לא
-- יקבלו הודעה כל עוד יש מקום למה שהם מעלים"_.
--   Supabase's free plan has 1 GB of file storage (Storage Size on the
--   Usage page). Past it the project may be restricted. Nothing in the
--   site watched it.
--
-- WHAT THIS DOES:
--   1. A notification type 'storage_warning' (outside the transaction —
--      Postgres requires that, same as m013 / m023 / m027).
--   2. `site_capacity` — ONE row (id = 1): the storage limit, a small
--      reserve kept free, who the operator is, and the last alert sent.
--      RLS on and no policies: nobody reads or writes it through the API;
--      only the function below (and the SQL Editor) touches it.
--   3. `storage_room(p_bytes)` — called by the site right before a member
--      uploads files of `p_bytes` bytes in total. It answers only
--      TRUE (there is room) / FALSE (no room), never the numbers:
--        room  ⇔  used + p_bytes ≤ limit − reserve.
--      On the way it tells the operator (an in-app notification):
--        level 1 — 70% of the limit would be used   ("getting full")
--        level 2 — 90%                               ("add space soon")
--        level 3 — a member was refused               ("full — add space")
--      A higher level is sent at once; the same level again only after
--      3 days (and only while uploads keep happening). Once usage is back
--      under 70% (files deleted / limit raised) the alerts start over.
--      SECURITY DEFINER (it reads storage.objects and writes a
--      notification for another user), pinned search_path. Any failure
--      inside answers TRUE — this check must never block an upload by
--      mistake.
--   4. Grants: the table to authenticated / service_role (Convention #26;
--      RLS without policies still shows nothing), the function to
--      authenticated only — guests never upload.
--
-- AFTER RUNNING (the guide has both lines):
--   - who gets the alerts:
--       UPDATE public.site_capacity
--          SET operator_id = (SELECT id FROM public.profiles WHERE username = '<username>')
--        WHERE id = 1;
--   - after adding space (a paid plan, or audio moved to R2 — SC-11):
--       UPDATE public.site_capacity SET limit_bytes = <new limit in bytes> WHERE id = 1;
--
-- WHEN TO RUN:
--   Once, in the Supabase SQL Editor. Before it runs, the site uploads
--   exactly as in v0.11.134 (the check answers "room" when the function
--   is missing). Guide: docs/operator-tasks/OT-19-run-m032.md
--
-- IDEMPOTENT: yes — IF NOT EXISTS, ON CONFLICT DO NOTHING,
-- CREATE OR REPLACE. Running it again keeps the operator and the limit.
-- ============================================================

-- ─── 1. Notification type (must be outside BEGIN) ────────────
ALTER TYPE notification_type_enum ADD VALUE IF NOT EXISTS 'storage_warning';

BEGIN;

-- ─── 2. The settings row ─────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.site_capacity (
  id             SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  limit_bytes    BIGINT NOT NULL DEFAULT 1073741824 CHECK (limit_bytes > 0),   -- 1 GB
  reserve_bytes  BIGINT NOT NULL DEFAULT 10485760 CHECK (reserve_bytes >= 0),  -- 10 MB
  operator_id    UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  alert_level    SMALLINT NOT NULL DEFAULT 0 CHECK (alert_level BETWEEN 0 AND 3),
  alert_at       TIMESTAMPTZ
);

INSERT INTO public.site_capacity (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.site_capacity ENABLE ROW LEVEL SECURITY;

-- ─── 4a. Grants (Convention #26) — no policies, so no rows show ─
GRANT SELECT ON public.site_capacity TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.site_capacity TO service_role;

-- ─── 3. Is there room for this upload? ───────────────────────
CREATE OR REPLACE FUNCTION public.storage_room(p_bytes BIGINT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  cfg        public.site_capacity%ROWTYPE;
  used       BIGINT;
  projected  BIGINT;
  has_room   BOOLEAN;
  lvl        SMALLINT;
  used_mb    TEXT;
  limit_mb   TEXT;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN TRUE;
  END IF;

  -- One caller at a time decides about alerts (no double notifications).
  SELECT * INTO cfg FROM public.site_capacity WHERE id = 1 FOR UPDATE;
  IF NOT FOUND THEN
    RETURN TRUE;
  END IF;

  SELECT COALESCE(SUM((o.metadata->>'size')::BIGINT), 0)
    INTO used
    FROM storage.objects o;

  projected := used + GREATEST(COALESCE(p_bytes, 0), 0);
  has_room  := projected <= cfg.limit_bytes - cfg.reserve_bytes;
  lvl := CASE
    WHEN NOT has_room                         THEN 3
    WHEN projected * 10 >= cfg.limit_bytes * 9 THEN 2
    WHEN projected * 10 >= cfg.limit_bytes * 7 THEN 1
    ELSE 0
  END;

  IF lvl = 0 THEN
    IF cfg.alert_level <> 0 THEN
      UPDATE public.site_capacity SET alert_level = 0, alert_at = NULL WHERE id = 1;
    END IF;
    RETURN has_room;
  END IF;

  IF cfg.operator_id IS NOT NULL
     AND (lvl > cfg.alert_level
          OR cfg.alert_at IS NULL
          OR cfg.alert_at < NOW() - INTERVAL '3 days') THEN
    used_mb  := ROUND(used / 1048576.0)::TEXT;
    limit_mb := ROUND(cfg.limit_bytes / 1048576.0)::TEXT;

    INSERT INTO public.notifications (
      user_id, type, title, body, reference_id, reference_type, is_read
    ) VALUES (
      cfg.operator_id,
      'storage_warning',
      CASE lvl
        WHEN 3 THEN 'נגמר המקום לקבצים באתר — צריך להוסיף מקום'
        WHEN 2 THEN 'נשאר מעט מקום לקבצים באתר (90%)'
        ELSE        'המקום לקבצים באתר מתמלא (70%)'
      END,
      CASE lvl
        WHEN 3 THEN 'משתמש ניסה להעלות קובץ ולא היה לו מקום. בשימוש ' || used_mb || ' MB מתוך ' || limit_mb
                    || ' MB. צריך להוסיף מקום עכשיו — ההוראות ב־OT-19.'
        WHEN 2 THEN 'בשימוש ' || used_mb || ' MB מתוך ' || limit_mb
                    || ' MB. צריך להוסיף מקום בקרוב, אחרת משתמשים לא יוכלו להעלות קבצים — ההוראות ב־OT-19.'
        ELSE        'בשימוש ' || used_mb || ' MB מתוך ' || limit_mb
                    || ' MB. עוד אין צורך לעשות כלום, אבל כדאי לתכנן הוספת מקום — ההוראות ב־OT-19.'
      END,
      NULL,
      NULL,
      FALSE
    );

    UPDATE public.site_capacity
       SET alert_level = GREATEST(lvl, cfg.alert_level),
           alert_at = NOW()
     WHERE id = 1;
  END IF;

  RETURN has_room;

EXCEPTION
  WHEN OTHERS THEN
    RAISE WARNING 'storage_room() failed: %', SQLERRM;
    RETURN TRUE;
END;
$$;

-- ─── 4b. Who may call it ─────────────────────────────────────
REVOKE ALL ON FUNCTION public.storage_room(BIGINT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.storage_room(BIGINT) FROM anon;
GRANT EXECUTE ON FUNCTION public.storage_room(BIGINT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.storage_room(BIGINT) TO service_role;

COMMIT;

-- ============================================================
-- VERIFICATION — run after the migration (optional)
-- ============================================================
-- One row: the limit (1073741824 = 1 GB), the reserve, the operator:
--   SELECT limit_bytes, reserve_bytes, operator_id, alert_level FROM public.site_capacity;
-- How much storage is used now, in MB:
--   SELECT ROUND(SUM((metadata->>'size')::BIGINT) / 1048576.0) AS used_mb FROM storage.objects;
