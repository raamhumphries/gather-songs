-- ============================================================
-- GATHER SONGS — Migration 026  (v0.11.120)
-- FEATURE: the agreement saved on the song (contract builder K-2)
-- ============================================================
--
-- WHY (operator's pick #8, 2026-10-21; design:
-- docs/design/contract-builder.md §4–§5):
--   The contract builder (K-1, /deals) keeps its draft in the browser
--   only. K-2 saves it on the song, so the song page shows the agreement
--   the owner built (type, clauses, notes, their own terms). Approval by
--   the partner is K-3 (a later migration).
--
-- WHAT THIS DOES (one transaction — all or nothing):
--   1. `songs.agreement` JSONB — the builder's draft: answers (switches
--      and visible choices), notes, a general note and the owner's own
--      terms. NULL = no saved agreement. Must be a JSON object, at most
--      ~100 KB (the builder caps notes, terms and their length well below).
--   2. `songs.agreement_updated_at` TIMESTAMPTZ — when it was last saved
--      (K-3 will use it: an edit cancels earlier approvals).
--
-- PERMISSIONS: nothing new. The columns sit on `songs`: who sees them
--   follows the song (public → everyone, private → the owner), and only
--   the owner can update a song (policy "songs_update_own") — exactly the
--   design's rule for K-2 (§4). The table-level grants cover new columns.
--
-- WHEN TO RUN:
--   Once, in the Supabase SQL Editor, whenever convenient. The app works
--   before it runs: saving on the song is simply not offered yet.
--   Guide: docs/operator-tasks/OT-13-run-m026.md
--
-- IDEMPOTENT: yes — ADD COLUMN IF NOT EXISTS (the check rides on the
--   column).
-- ============================================================

BEGIN;

ALTER TABLE public.songs
  ADD COLUMN IF NOT EXISTS agreement JSONB
    CHECK (agreement IS NULL OR (jsonb_typeof(agreement) = 'object' AND pg_column_size(agreement) <= 100000));

ALTER TABLE public.songs
  ADD COLUMN IF NOT EXISTS agreement_updated_at TIMESTAMPTZ;

COMMIT;

-- ============================================================
-- VERIFICATION — run after the migration (optional)
-- ============================================================
-- Two rows: agreement | jsonb, agreement_updated_at | timestamp with time zone
--   SELECT column_name, data_type
--   FROM information_schema.columns
--   WHERE table_schema = 'public' AND table_name = 'songs'
--     AND column_name LIKE 'agreement%'
--   ORDER BY column_name;
