-- ============================================================
-- GATHER SONGS — Migration 035  (v0.11.147)
-- FIX: a suggestion's attachment is readable only by someone who can
--      see the suggestion itself (SEC-2).
-- ============================================================
--
-- WHY (found 2026-12-18 while reviewing the project for the course):
--   The read policy on the `suggestion-files` bucket (db/pol.sql) was
--
--     bucket_id = 'suggestion-files' AND auth.uid() IS NOT NULL
--
--   i.e. ANY signed-in member could read ANY attachment, and could LIST
--   the whole bucket with the anon key (`storage.from(...).list(...)`):
--     • attachments on PRIVATE songs — a song the owner has not
--       published yet, with someone's sung or played idea attached;
--     • attachments whose suggestion was deleted;
--     • files uploaded by a failed send (upload succeeded, the insert
--       didn't), which belong to nothing;
--     • and the file names — characters outside [A-Za-z0-9._-] become
--       `_` (generateStoragePath), so Hebrew names are lost but Latin
--       ones survive ("dana-vocal-take-3.m4a").
--   The app itself only ever asked for files it was allowed to show,
--   which is why nothing looked wrong. But the browser talks to
--   Supabase directly, so the database is the layer that has to say no
--   (Convention #32: a file is exactly as private as its row).
--
-- THE RULE NOW (mirrors the `song_suggestions_select` row policy):
--   A signed-in member may read an attachment when
--     (a) they uploaded it — the first folder of the path is their id
--         (paths are `{uploader}/{songId}/{file}`, see
--         generateStoragePath() in src/lib/utils.ts; the comment in
--         db/pol.sql that says `{suggestion_id}` is out of date), or
--     (b) it belongs to a suggestion that is not deleted, on a song
--         that is public or that they own — AND that suggestion's
--         author is the one who uploaded the file (first folder of the
--         path). `file_path` is written by the member (the insert policy
--         checks only author_id, and the author may update their row),
--         so without that last check anyone could point a suggestion of
--         their own at someone else's file and read it again after it
--         was hidden. Every real row meets it: SongSuggestions.tsx uses
--         the member's id for both the path and author_id.
--   Guests still read nothing: they see a suggestion's text and a
--   "sign in to open the attachment" note, exactly as before
--   (SongSuggestions.tsx). Upload, update and delete are unchanged —
--   they were already limited to the uploader's own folder.
--
-- WHAT THIS DOES (one transaction — all or nothing):
--   1. An index on song_suggestions.file_path, because the policy looks
--      a file up by its path for every row it checks.
--   2. Replaces the blanket read policy with the rule above.
--
-- SAFE TO RE-RUN: DROP ... IF EXISTS before each CREATE, CREATE INDEX
-- IF NOT EXISTS (checked by src/test/migration-idempotency.test.ts).
-- No data changes. Nothing in the app
-- depends on this running first: before it, the app works as today.
--
-- PRE-FLIGHT (read-only): the policy being replaced is there —
--   SELECT policyname, cmd FROM pg_policies
--    WHERE schemaname = 'storage' AND tablename = 'objects'
--      AND policyname LIKE 'suggestion_files%'
--    ORDER BY policyname;
--   Expected before: four rows, one of them
--   suggestion_files_select_authenticated.
--
-- REVERSIBLE: re-create the old policy from db/pol.sql and drop
--   suggestion_files_select_visible. Not recommended — it reopens SEC-2.
-- ============================================================

BEGIN;

CREATE INDEX IF NOT EXISTS idx_song_suggestions_file_path
  ON public.song_suggestions (file_path)
  WHERE file_path IS NOT NULL;

DROP POLICY IF EXISTS "suggestion_files_select_authenticated" ON storage.objects;
DROP POLICY IF EXISTS "suggestion_files_select_visible" ON storage.objects;

CREATE POLICY "suggestion_files_select_visible"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'suggestion-files'
    AND auth.uid() IS NOT NULL
    AND (
      (storage.foldername(objects.name))[1] = auth.uid()::TEXT
      OR EXISTS (
        SELECT 1
          FROM public.song_suggestions s
          JOIN public.songs so ON so.id = s.song_id
         WHERE s.file_path = objects.name
           AND (storage.foldername(objects.name))[1] = s.author_id::TEXT
           AND s.is_deleted = FALSE
           AND (so.is_public = TRUE OR so.owner_id = auth.uid())
      )
    )
  );

COMMIT;

-- ============================================================
-- VERIFICATION — the editor shows the result of this last query:
-- EVERY policy that lets someone read storage objects (SELECT or ALL),
-- not only the ones named suggestion_files_*: permissive policies are
-- OR'd, so any other one that reaches this bucket would keep it open.
--   PASS: exactly one row has for_this_bucket = true, and it is
--         suggestion_files_select_visible; no row has
--         no_bucket_filter = true.
--   Positive control: the avatars / song-covers / song-files read
--   policies are listed too (for_this_bucket = false). If the list is
--   empty, the query is wrong — not the database.
-- ============================================================
SELECT policyname,
       cmd,
       roles,
       COALESCE(qual, '') LIKE '%suggestion-files%' AS for_this_bucket,
       COALESCE(qual, '') NOT LIKE '%bucket_id%'    AS no_bucket_filter
FROM pg_policies
WHERE schemaname = 'storage'
  AND tablename = 'objects'
  AND cmd IN ('SELECT', 'ALL')
ORDER BY policyname;
