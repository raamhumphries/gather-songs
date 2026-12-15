-- Which of the pending SQL files are already in? READ ONLY.
-- "YES" = already applied, skip it.  "no" = still to run.
WITH col AS (SELECT table_name, column_name FROM information_schema.columns WHERE table_schema='public'),
     tbl AS (SELECT table_name FROM information_schema.tables WHERE table_schema='public'),
     fn  AS (SELECT p.proname FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public')
SELECT * FROM (
  SELECT 'OT-06 m019 ratings fix + banner' AS task,
         CASE WHEN EXISTS (SELECT 1 FROM col WHERE table_name='profiles' AND column_name='cover_url') THEN 'YES' ELSE 'no' END AS applied
  UNION ALL SELECT 'OT-07 m020 play counter',
         CASE WHEN EXISTS (SELECT 1 FROM fn WHERE proname='record_song_play') THEN 'YES' ELSE 'no' END
  UNION ALL SELECT 'OT-08 m021 song versions',
         CASE WHEN EXISTS (SELECT 1 FROM tbl WHERE table_name='song_versions') THEN 'YES' ELSE 'no' END
  -- m022 is data-only, so there is no object to detect. The previous version
  -- of this row was NOT a reliable answer: it checked one of the four tables
  -- m022 touches, using short forms from hebrew-copy.test.ts rather than the
  -- real tag values. Use check-m022-needed.sql instead.
  UNION ALL SELECT 'OT-09 m022 role spellings (optional)',
         'see check-m022-needed.sql'
  UNION ALL SELECT 'OT-10 m023 writer lyrics versions',
         CASE WHEN EXISTS (SELECT 1 FROM col WHERE table_name='songs' AND column_name='lyrics_source_song_id') THEN 'YES' ELSE 'no' END
  UNION ALL SELECT 'OT-11 m024 tagline + open to collab',
         CASE WHEN EXISTS (SELECT 1 FROM col WHERE table_name='profiles' AND column_name='tagline') THEN 'YES' ELSE 'no' END
  UNION ALL SELECT 'OT-12 m025 open call',
         CASE WHEN EXISTS (SELECT 1 FROM col WHERE table_name='songs' AND column_name='open_call_roles') THEN 'YES' ELSE 'no' END
  UNION ALL SELECT 'OT-13 m026 song agreement',
         CASE WHEN EXISTS (SELECT 1 FROM col WHERE table_name='songs' AND column_name='agreement') THEN 'YES' ELSE 'no' END
  UNION ALL SELECT 'OT-14 m027 agreement approval',
         CASE WHEN EXISTS (SELECT 1 FROM tbl WHERE table_name='song_agreement_responses') THEN 'YES' ELSE 'no' END
  UNION ALL SELECT 'OT-15 m028 role details + services',
         CASE WHEN EXISTS (SELECT 1 FROM col WHERE table_name='profiles' AND column_name='primary_role') THEN 'YES' ELSE 'no' END
  UNION ALL SELECT 'OT-16 m029 rights record',
         CASE WHEN EXISTS (SELECT 1 FROM tbl WHERE table_name='rights_log') THEN 'YES' ELSE 'no' END
  UNION ALL SELECT 'OT-17 m030 rights timestamps',
         CASE WHEN EXISTS (SELECT 1 FROM fn WHERE proname='attach_rights_timestamp') THEN 'YES' ELSE 'no' END
  UNION ALL SELECT 'OT-18 m031 song cover choice',
         CASE WHEN EXISTS (SELECT 1 FROM col WHERE table_name='songs' AND column_name='cover_style') THEN 'YES' ELSE 'no' END
  UNION ALL SELECT 'OT-19 m032 storage capacity',
         CASE WHEN EXISTS (SELECT 1 FROM tbl WHERE table_name='site_capacity') THEN 'YES' ELSE 'no' END
  UNION ALL SELECT 'OT-22 m033 behind the song',
         CASE WHEN EXISTS (SELECT 1 FROM tbl WHERE table_name='song_story') THEN 'YES' ELSE 'no' END
  -- Not SQL, so there is nothing in the database to detect. Listed only so
  -- the output is obviously complete: OT-1 email delivery (verified done from
  -- auth.users, see where-are-we.sql), OT-2 Google OAuth publishing, OT-3 a
  -- test Supabase project, OT-4 domain reputation, OT-20 the Cloudflare WAF
  -- rule, OT-21 the R2 buckets. There is no OT-5.
  -- m001..m018 are not listed either: db/schema.sql is the consolidated
  -- baseline and already contains them (creator_teams, creator_reviews,
  -- song_production_checklist, profile_private, notifications ...).
  UNION ALL SELECT 'OT-23 m034 the @handle  <-- you just ran this',
         CASE WHEN EXISTS (SELECT 1 FROM tbl WHERE table_name='username_history') THEN 'YES' ELSE 'no' END
) t ORDER BY task;
