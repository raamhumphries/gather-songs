-- ============================================================
-- GATHER SONGS — Migration 016
-- FEATURE: split the single `suno_url` into TWO columns —
--          the SONG-PAGE URL (link target) and the EMBED URL
--          (player iframe src).
-- ============================================================
--
-- WHY:
--   Reported by the maintainer in 0.11.49: pasting a Suno
--   "song page" URL (https://suno.com/song/{id}) into the
--   single `suno_url` field on /songs/new makes the "פתח ב-Suno"
--   link work but the in-page player NOT play. Pasting the
--   Suno "embed" URL (https://suno.com/embed/{id}, copied from
--   Suno's Share → Embed dialog) makes the in-page player WORK
--   but the "פתח ב-Suno" link drops the visitor on Suno's embed
--   chrome instead of the actual song page.
--
--   In other words, the same `suno_url` column cannot
--   simultaneously satisfy both UX needs — they require DIFFERENT
--   URLs from Suno even though they reference the same song.
--   The historic workaround (extract the song id from EITHER URL
--   and reconstruct `https://cdn1.suno.ai/{id}.mp3`, see 0.11.47)
--   regressed for some songs in 2026 — Suno's song-page URLs
--   started carrying additional path segments / slugs that the id
--   extractor parses incorrectly. The embed URL stays canonical.
--
--   Cleanest fix: store BOTH URLs as the user pastes them. Page
--   URL drives the link button; embed URL drives the iframe
--   player on the song page. Both are independently optional;
--   each one continues to work alone for backward-compatibility
--   with existing rows that only have one of them.
--
-- WHAT THIS DOES:
--   1. Adds a new nullable TEXT column `suno_embed_url` to
--      `public.songs`, sitting alongside the existing `suno_url`.
--      No new constraints beyond column type — URL shape is
--      validated client-side by `normalizeSunoEmbedInput()` and
--      stored as-is (so any iframe HTML wrapper the user pastes
--      from Suno's Share dialog is normalised to just the src).
--   2. Adds a column comment so future SQL Editor users see the
--      semantic split at a glance.
--   3. Leaves the existing `suno_url` column EXACTLY as is. Rows
--      with only the page URL (everything created before 0.11.50)
--      still render — the client-side `getSunoEmbedSrc()` helper
--      falls back to deriving an embed URL from the song id when
--      `suno_embed_url` is null.
--
-- WHEN TO RUN:
--   Once, in the Supabase SQL Editor, for every existing
--   environment upgrading from 0.11.49 (or any earlier 0.11.x
--   that already has m015). Fresh installs get the column from
--   db/schema.sql (also updated in this release).
--
-- IDEMPOTENT: Yes (ADD COLUMN IF NOT EXISTS).
-- REVERSIBLE: Yes — `ALTER TABLE songs DROP COLUMN suno_embed_url;`
--             (data loss; the column stores no information that
--             can be reconstructed from any other column).
--
-- INTERACTION WITH OTHER MIGRATIONS:
--   - m009 (immutable fields lock) — `suno_embed_url` is NOT
--     immutable. The trigger only locks `created_at` and
--     `owner_id`, so editing `suno_embed_url` via UPDATE works
--     exactly like editing the other URL columns.
--   - songs_update_own RLS — unchanged. The owner can update
--     `suno_embed_url` like any other column on their own song;
--     non-owners cannot UPDATE the row at all. No new policy
--     needed.
--   - m015 (`suno_url` column) — coexists. m015 still applies;
--     this migration is purely additive.
--   - Storage / buckets / realtime — unchanged. This is an
--     external URL, nothing hits Supabase Storage.
-- ============================================================

BEGIN;

ALTER TABLE public.songs
  ADD COLUMN IF NOT EXISTS suno_embed_url TEXT;

COMMENT ON COLUMN public.songs.suno_embed_url IS
  'Optional Suno embed/iframe URL (e.g. https://suno.com/embed/{id} as copied from Suno''s Share → Embed dialog). Drives the in-page player iframe on /songs/{id}. Kept separate from suno_url which drives the "פתח ב-Suno" link to Suno''s song page. Either or both may be null.';

COMMIT;

-- ============================================================
-- VERIFICATION
-- (run independently in the SQL Editor; safe to re-run)
-- ============================================================
SELECT column_name, data_type, is_nullable
FROM   information_schema.columns
WHERE  table_schema = 'public'
  AND  table_name   = 'songs'
  AND  column_name IN ('suno_url', 'suno_embed_url')
ORDER BY column_name;
-- Expect two rows:
--   suno_embed_url | text | YES
--   suno_url       | text | YES
