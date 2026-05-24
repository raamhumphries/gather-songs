-- ============================================================
-- GATHER SONGS — Migration 001
-- שינויים בטבלת songs בלבד
-- הרץ בSQL Editor של Supabase
-- ============================================================
-- מה הסקריפט עושה:
--   1. מוסיף עמודות youtube_url ו-spotify_url
--   2. משנה שם cover_image_url → cover_url
--   3. מוחק עמודה external_url
--   4. מוחק עמודה upload_source
--   5. מוחק את הטיפוס upload_source_enum
-- ============================================================

BEGIN;

-- שלב 1: הוספת עמודות URL נפרדות
ALTER TABLE songs ADD COLUMN IF NOT EXISTS youtube_url TEXT;
ALTER TABLE songs ADD COLUMN IF NOT EXISTS spotify_url TEXT;

-- שלב 2: העברת נתונים קיימים מ-external_url ל-youtube_url
-- (אם יש נתונים ב-external_url שמכילים youtube — הם יועברו)
UPDATE songs
SET youtube_url = external_url
WHERE external_url IS NOT NULL
  AND external_url ILIKE '%youtube%';

UPDATE songs
SET spotify_url = external_url
WHERE external_url IS NOT NULL
  AND external_url ILIKE '%spotify%';

-- שלב 3: שינוי שם cover_image_url → cover_url
ALTER TABLE songs RENAME COLUMN cover_image_url TO cover_url;

-- שלב 4: מחיקת העמודות הישנות
ALTER TABLE songs DROP COLUMN IF EXISTS external_url;
ALTER TABLE songs DROP COLUMN IF EXISTS upload_source;

-- שלב 5: מחיקת הטיפוס שאינו בשימוש
DROP TYPE IF EXISTS upload_source_enum;

COMMIT;

-- ============================================================
-- בדיקת תקינות — הרץ אחרי ה-migration כדי לאמת
-- ============================================================
SELECT column_name, data_type
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'songs'
ORDER BY ordinal_position;
