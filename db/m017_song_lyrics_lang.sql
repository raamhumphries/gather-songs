-- ============================================================
-- GATHER SONGS — Migration 017
-- FEATURE: store the language of a song's lyrics (BCP-47 tag)
-- ============================================================
--
-- WHY:
--   `<SongLyrics>` (added in v0.11.62) renders the lyric body as
--   `<pre dir="auto" …>`. `dir="auto"` solved VISUAL direction
--   (an English-lyric song on the Hebrew UI now reads LTR instead
--   of being force-RTL by inheritance) — but the BLOCK STILL
--   INHERITS `<html lang>` for pronunciation. So a Hebrew screen
--   reader voice (NVDA Hebrew, VoiceOver Hebrew) mispronounces
--   the English lyrics of an English-language song uploaded to
--   the Hebrew UI: it reads each English word with Hebrew
--   phoneme rules and produces unintelligible audio.
--
--   The fix is to carry the lyric's own language as data and
--   apply it via `lang={song.lyrics_lang}` on the `<pre>`. SRs
--   then switch voice/voice-rules to match.
--
-- WHAT THIS DOES:
--   Adds a nullable TEXT column `lyrics_lang` to public.songs.
--   The value is a BCP-47 language tag (e.g. 'he', 'en', 'ar',
--   'ru', 'es') — same shape browsers and AT understand on the
--   HTML `lang` attribute.
--
--   A length CHECK caps the value at 16 characters. Real BCP-47
--   tags top out around 12 chars (e.g. 'zh-Hant-CN', 'sr-Cyrl-RS')
--   so 16 is a comfortable ceiling that still rejects garbage.
--   The CHECK is added as NOT VALID then validated, so existing
--   rows (all NULL initially) are accepted without a table-rewrite
--   scan; new inserts/updates are validated normally.
--
--   No CHECK on the *vocabulary* of accepted tags — that's a
--   client-side concern (the upload/edit forms expose a curated
--   select of supported languages; the column itself accepts any
--   valid-length string so we can add languages later without a
--   migration).
--
-- WHEN TO RUN:
--   Once, in the Supabase SQL Editor, for every existing
--   environment upgrading from 0.11.62 or earlier. Fresh installs
--   get the column from db/schema.sql (also updated in this
--   release).
--
-- IDEMPOTENT: Yes.
--   - ADD COLUMN IF NOT EXISTS handles re-runs of the column add.
--   - The CHECK constraint is wrapped in a DO block that skips if
--     a constraint with the same name already exists. Running the
--     migration twice does NOT error.
--
-- REVERSIBLE: Yes —
--     ALTER TABLE songs DROP CONSTRAINT IF EXISTS songs_lyrics_lang_len_chk;
--     ALTER TABLE songs DROP COLUMN IF EXISTS lyrics_lang;
--   (data loss on the dropped column; the rest of the row is
--   untouched).
--
-- INTERACTION WITH OTHER MIGRATIONS:
--   - m009 (lock immutable fields) — lyrics_lang is NOT immutable.
--     The trigger only locks `created_at` + `owner_id`, so editing
--     `lyrics_lang` via UPDATE works exactly like editing `lyrics`
--     or any other regular column.
--   - RLS on songs (songs_update_own) — unchanged. The owner can
--     update lyrics_lang like any other column on their own song;
--     non-owners cannot UPDATE the row at all. No new policy.
--   - No new storage bucket. The column is plain text on the row.
--   - No new realtime publication entry. `songs` is already
--     published (added in earlier releases); adding a column to
--     a published table does NOT require a re-publish.
-- ============================================================

BEGIN;

ALTER TABLE public.songs
  ADD COLUMN IF NOT EXISTS lyrics_lang TEXT;

COMMENT ON COLUMN public.songs.lyrics_lang IS
  'BCP-47 language tag for the lyrics body (e.g. ''he'', ''en'', ''ar''). Applied to the lyrics <pre lang="…"> attribute so screen readers pronounce the lyric in the correct language. NULL = unknown, falls back to <html lang> inheritance.';

-- Length CHECK. Added in a DO block so a re-run does not fail
-- with `constraint "…" already exists` (Postgres has no
-- "ADD CONSTRAINT IF NOT EXISTS" shorthand).
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM   pg_constraint
    WHERE  conname = 'songs_lyrics_lang_len_chk'
      AND  conrelid = 'public.songs'::regclass
  ) THEN
    ALTER TABLE public.songs
      ADD CONSTRAINT songs_lyrics_lang_len_chk
      CHECK (lyrics_lang IS NULL OR length(lyrics_lang) BETWEEN 2 AND 16);
  END IF;
END
$$;

COMMIT;

-- VERIFICATION
-- (run independently in the SQL Editor; safe to re-run)
SELECT column_name, data_type, is_nullable
FROM   information_schema.columns
WHERE  table_schema = 'public'
  AND  table_name   = 'songs'
  AND  column_name  = 'lyrics_lang';
-- Expect one row: lyrics_lang | text | YES

SELECT conname, pg_get_constraintdef(oid) AS def
FROM   pg_constraint
WHERE  conrelid = 'public.songs'::regclass
  AND  conname  = 'songs_lyrics_lang_len_chk';
-- Expect one row with a CHECK on length(lyrics_lang).
