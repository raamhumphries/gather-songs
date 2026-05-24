-- ============================================================
-- GATHER SONGS - STORAGE BUCKETS & POLICIES
-- Run AFTER creating buckets manually in Supabase Dashboard
-- ============================================================
-- 
-- STEP 1: Create these 4 buckets in Supabase Dashboard:
--   Storage → New bucket
--
--   Bucket name: avatars          | Public: YES
--   Bucket name: song-covers      | Public: YES
--   Bucket name: song-files       | Public: NO  (private)
--   Bucket name: suggestion-files | Public: NO  (private)
--
-- STEP 2: Run this SQL file in Supabase SQL Editor
-- ============================================================

-- ============================================================
-- BUCKET: avatars (PUBLIC)
-- Profile images — readable by everyone
-- Path format: {user_id}/{filename}
-- ============================================================

CREATE POLICY "avatars_select_public"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'avatars');

CREATE POLICY "avatars_insert_authenticated"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'avatars'
    AND auth.uid() IS NOT NULL
    AND (storage.foldername(name))[1] = auth.uid()::TEXT
  );

CREATE POLICY "avatars_update_own"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'avatars'
    AND auth.uid() IS NOT NULL
    AND (storage.foldername(name))[1] = auth.uid()::TEXT
  );

CREATE POLICY "avatars_delete_own"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'avatars'
    AND auth.uid() IS NOT NULL
    AND (storage.foldername(name))[1] = auth.uid()::TEXT
  );

-- ============================================================
-- BUCKET: song-covers (PUBLIC)
-- Cover images for songs — readable by everyone
-- Path format: {user_id}/{song_id}/{filename}
-- ============================================================

CREATE POLICY "song_covers_select_public"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'song-covers');

CREATE POLICY "song_covers_insert_authenticated"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'song-covers'
    AND auth.uid() IS NOT NULL
    AND (storage.foldername(name))[1] = auth.uid()::TEXT
  );

CREATE POLICY "song_covers_update_own"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'song-covers'
    AND auth.uid() IS NOT NULL
    AND (storage.foldername(name))[1] = auth.uid()::TEXT
  );

CREATE POLICY "song_covers_delete_own"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'song-covers'
    AND auth.uid() IS NOT NULL
    AND (storage.foldername(name))[1] = auth.uid()::TEXT
  );

-- ============================================================
-- BUCKET: song-files (PRIVATE)
-- Actual audio/video/text files — authenticated access only
-- Path format: {user_id}/{song_id}/{filename}
-- Access via signed URLs for sharing
-- ============================================================

CREATE POLICY "song_files_select_authenticated"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'song-files'
    AND auth.uid() IS NOT NULL
  );

CREATE POLICY "song_files_insert_authenticated"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'song-files'
    AND auth.uid() IS NOT NULL
    AND (storage.foldername(name))[1] = auth.uid()::TEXT
  );

CREATE POLICY "song_files_update_own"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'song-files'
    AND auth.uid() IS NOT NULL
    AND (storage.foldername(name))[1] = auth.uid()::TEXT
  );

CREATE POLICY "song_files_delete_own"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'song-files'
    AND auth.uid() IS NOT NULL
    AND (storage.foldername(name))[1] = auth.uid()::TEXT
  );

-- ============================================================
-- BUCKET: suggestion-files (PRIVATE)
-- Audio/video/text files attached to song suggestions
-- Path format: {user_id}/{suggestion_id}/{filename}
-- ============================================================

CREATE POLICY "suggestion_files_select_authenticated"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'suggestion-files'
    AND auth.uid() IS NOT NULL
  );

CREATE POLICY "suggestion_files_insert_authenticated"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'suggestion-files'
    AND auth.uid() IS NOT NULL
    AND (storage.foldername(name))[1] = auth.uid()::TEXT
  );

CREATE POLICY "suggestion_files_update_own"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'suggestion-files'
    AND auth.uid() IS NOT NULL
    AND (storage.foldername(name))[1] = auth.uid()::TEXT
  );

CREATE POLICY "suggestion_files_delete_own"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'suggestion-files'
    AND auth.uid() IS NOT NULL
    AND (storage.foldername(name))[1] = auth.uid()::TEXT
  );

-- ============================================================
-- END OF STORAGE POLICIES
-- ============================================================
