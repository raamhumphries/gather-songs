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
-- Actual audio/video/text files
-- Path format: {user_id}/{song_id}/{filename}
--
-- READ ACCESS MODEL (v0.11.27+):
--   • PUBLIC songs   → anyone (incl. anon visitors) can read the files
--                       via signed URLs. This lets unregistered users LISTEN
--                       to public songs in the in-app player.
--   • PRIVATE songs  → only the song owner can read.
--   • Download (creating a signed URL outside the player) is gated in the
--     application layer — anon users see the UI prompt but can't trigger it.
--
-- WRITE ACCESS:  unchanged — only authenticated users can insert/update/delete
--                their own files (path prefix must match auth.uid()).
-- ============================================================

CREATE POLICY "song_files_select_public_or_owner"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'song-files'
    AND (
      -- Owner can always read their own files
      (storage.foldername(name))[1] = auth.uid()::TEXT
      OR
      -- Anyone (incl. anon) can read files of PUBLIC songs
      EXISTS (
        SELECT 1
        FROM public.song_files sf
        JOIN public.songs s ON s.id = sf.song_id
        WHERE sf.file_path = storage.objects.name
          AND s.is_public = true
      )
    )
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
-- Path format: {user_id}/{song_id}/{ts}_{filename}  (generateStoragePath)
-- v0.11.147: the SELECT policy below is REPLACED by m035
-- (suggestion_files_select_visible) — it let any signed-in member read
-- every attachment (§0.11.147-A).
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
