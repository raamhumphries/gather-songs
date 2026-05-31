-- ============================================================
-- GATHER SONGS — Migration 015
-- FEATURE: store a Suno external URL alongside YouTube + Spotify
-- ============================================================
--
-- WHY:
--   The upload-creations flow already supports two external link
--   options on a song (YouTube, Spotify) — the user can paste a URL
--   in lieu of (or in addition to) uploading a local audio file.
--   Suno (suno.com) is now a major source of AI-assisted music that
--   creators on this platform also publish to, and the product spec
--   in this project lists Suno explicitly as a supported external
--   content source. There was no column to hold a Suno URL, so the
--   field had to be added before the form fields and the player
--   embed could go anywhere.
--
-- WHAT THIS DOES:
--   Adds a nullable TEXT column `suno_url` to public.songs, sitting
--   right next to youtube_url + spotify_url. No constraints beyond
--   the column type itself — URL shape is validated client-side and
--   on read by getSunoEmbedUrl() (any non-matching string just won't
--   produce an embed). Idempotent.
--
-- WHEN TO RUN:
--   Once, in the Supabase SQL Editor, for every existing environment
--   upgrading from 0.11.44 or earlier. New environments get the
--   column from db/schema.sql (also updated in this release).
--
-- IDEMPOTENT: Yes (ADD COLUMN IF NOT EXISTS).
-- REVERSIBLE: Yes — `ALTER TABLE songs DROP COLUMN suno_url;` (data loss).
--
-- INTERACTION WITH OTHER MIGRATIONS:
--   - m009 (lock immutable fields) — suno_url is NOT immutable; the
--     trigger only locks created_at + owner_id, so editing suno_url
--     via UPDATE works exactly like editing youtube_url + spotify_url.
--   - RLS on songs (songs_update_own) — unchanged. The owner can
--     update suno_url like any other column on their own song; non-
--     owners cannot UPDATE the row at all. No new policy needed.
--   - No new storage bucket (this is an external URL — nothing
--     hits Supabase Storage).
-- ============================================================

BEGIN;

ALTER TABLE public.songs
  ADD COLUMN IF NOT EXISTS suno_url TEXT;

COMMENT ON COLUMN public.songs.suno_url IS
  'Optional external URL on suno.com. Stored as plain text; client-side getSunoEmbedUrl() parses out the song id and renders an embed iframe on the song page.';

COMMIT;

-- VERIFICATION
-- (run independently in the SQL Editor; safe to re-run)
SELECT column_name, data_type, is_nullable
FROM   information_schema.columns
WHERE  table_schema = 'public'
  AND  table_name   = 'songs'
  AND  column_name  = 'suno_url';
-- Expect one row: suno_url | text | YES
