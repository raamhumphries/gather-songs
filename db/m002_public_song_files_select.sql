-- ============================================================
-- MIGRATION 0.11.27 — Allow anonymous read of public songs
-- ============================================================
--
-- WHY:
--   Up to v0.11.26 the song-files storage bucket only let authenticated
--   users read its objects. Combined with createSignedUrl, this meant
--   anonymous visitors could see a song's metadata but the audio player
--   came up empty — they got no signed URL.
--
--   The product requirement is: anyone (including guests) can LISTEN to
--   public songs. Only DOWNLOAD, messaging and finding collaborators are
--   restricted to registered users.
--
-- WHAT THIS DOES:
--   Replaces "song_files_select_authenticated" with a new policy that
--   authorises reads when EITHER:
--     • the caller is the owner of the file (path prefix matches uid), OR
--     • the file is attached to a song where is_public = true.
--
-- WHEN TO RUN:
--   Run this SQL once in the Supabase SQL Editor for any existing
--   environment that was set up with v0.11.26 or earlier.
--   New environments will pick up the change from db/pol.sql directly.
--
-- IDEMPOTENT:
--   Yes. DROP POLICY IF EXISTS is used so re-running is safe.
-- ============================================================

DROP POLICY IF EXISTS "song_files_select_authenticated" ON storage.objects;
DROP POLICY IF EXISTS "song_files_select_public_or_owner" ON storage.objects;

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

-- ============================================================
-- VERIFY (read-only):
--   After running, this query should return one row.
--
--   SELECT policyname FROM pg_policies
--   WHERE schemaname='storage' AND tablename='objects'
--     AND policyname='song_files_select_public_or_owner';
-- ============================================================
