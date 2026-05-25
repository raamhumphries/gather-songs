-- ============================================================
-- GATHER SONGS - DIAGNOSTIC SCRIPT
-- הרץ את הסקריפט הזה ב-Supabase SQL Editor לבדיקה מהירה
-- ============================================================

-- 1️⃣ בדיקת Profile של המשתמש המחובר
-- ========================================
SELECT 
  'ℹ️ Profile Check' as test_name,
  CASE 
    WHEN EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid()) 
    THEN '✅ Profile קיים'
    ELSE '❌ Profile לא קיים - צריך ליצור!'
  END as status,
  auth.uid() as current_user_id;

-- 2️⃣ בדיקת RLS Policies על טבלת songs
-- ========================================
SELECT 
  '🔒 Songs RLS Policies' as test_name,
  COUNT(*) as policy_count,
  CASE 
    WHEN COUNT(*) >= 4 THEN '✅ Policies קיימים'
    ELSE '❌ חסרים Policies!'
  END as status
FROM pg_policies 
WHERE schemaname = 'public' 
  AND tablename = 'songs';

-- 3️⃣ רשימת כל Policies על songs (לפירוט)
-- ========================================
SELECT 
  '📋 Songs Policies Detail' as test_name,
  policyname,
  cmd as operation
FROM pg_policies 
WHERE schemaname = 'public' 
  AND tablename = 'songs'
ORDER BY cmd;

-- 4️⃣ בדיקת RLS Policies על Storage
-- ========================================
SELECT 
  '📦 Storage RLS Policies' as test_name,
  COUNT(*) as policy_count,
  CASE 
    WHEN COUNT(*) >= 12 THEN '✅ Storage Policies קיימים'
    ELSE '❌ חסרים Storage Policies!'
  END as status
FROM pg_policies 
WHERE schemaname = 'storage' 
  AND tablename = 'objects';

-- 5️⃣ רשימת Storage Policies (לפירוט)
-- ========================================
SELECT 
  '📦 Storage Policies Detail' as test_name,
  policyname,
  cmd as operation
FROM pg_policies 
WHERE schemaname = 'storage' 
  AND tablename = 'objects'
ORDER BY policyname;

-- 6️⃣ בדיקת RLS Policies על טבלאות נוספות
-- ========================================
SELECT 
  '🔒 Other Tables RLS' as test_name,
  tablename,
  COUNT(*) as policy_count,
  CASE 
    WHEN COUNT(*) > 0 THEN '✅'
    ELSE '❌'
  END as status
FROM pg_policies 
WHERE schemaname = 'public' 
  AND tablename IN ('song_files', 'song_tags', 'song_ratings', 'song_saves', 'song_suggestions')
GROUP BY tablename
ORDER BY tablename;

-- 7️⃣ בדיקת Enums
-- ========================================
SELECT 
  '🎨 Enums Check' as test_name,
  typname as enum_name,
  '✅ קיים' as status
FROM pg_type 
WHERE typtype = 'e' 
  AND typname IN (
    'song_type_enum', 
    'readiness_enum', 
    'contract_type_enum', 
    'suggestion_type_enum',
    'notification_type_enum'
  )
ORDER BY typname;

-- 8️⃣ בדיקת Extensions
-- ========================================
SELECT 
  '🧩 Extensions Check' as test_name,
  extname as extension_name,
  '✅ מותקן' as status
FROM pg_extension 
WHERE extname IN ('uuid-ossp', 'pgcrypto')
ORDER BY extname;

-- 9️⃣ בדיקת טבלאות קיימות
-- ========================================
SELECT 
  '📊 Tables Check' as test_name,
  tablename as table_name,
  '✅ קיימת' as status
FROM pg_tables 
WHERE schemaname = 'public' 
  AND tablename IN (
    'profiles',
    'profile_expertise_tags',
    'profile_looking_for_tags',
    'songs',
    'song_files',
    'song_tags',
    'song_ratings',
    'song_saves',
    'song_suggestions',
    'messages',
    'notifications'
  )
ORDER BY tablename;

-- 🔟 בדיקת Triggers
-- ========================================
SELECT 
  '⚡ Triggers Check' as test_name,
  trigger_name,
  event_object_table as table_name,
  '✅ קיים' as status
FROM information_schema.triggers
WHERE trigger_schema = 'public'
  AND event_object_table IN ('profiles', 'songs', 'song_ratings')
ORDER BY event_object_table, trigger_name;

-- ============================================================
-- סיכום בדיקות
-- ============================================================
-- אם רואה ❌ באחד הבדיקות - יש בעיה שצריך לתקן
-- אם הכל ✅ - הבעיה היא כנראה ב-Storage Buckets או ב-Environment Variables
-- ============================================================

-- תיקון מהיר: יצירת Profile אם לא קיים
-- ========================================
-- הסר את ה-- מהשורה הבאה כדי ליצור profile:
-- INSERT INTO profiles (id, username) VALUES (auth.uid(), 'user_' || substr(auth.uid()::text, 1, 8)) ON CONFLICT (id) DO NOTHING;
