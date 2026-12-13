-- Which of the pending SQL files are already in? READ ONLY.
-- "YES" = already applied, skip it.  "no" = still to run.
WITH col AS (SELECT table_name, column_name FROM information_schema.columns WHERE table_schema='public'),
     tbl AS (SELECT table_name FROM information_schema.tables WHERE table_schema='public'),
     fn  AS (SELECT p.proname FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public')
SELECT * FROM (
  SELECT 'OT-6  m019 ratings fix + banner' AS task,
         CASE WHEN EXISTS (SELECT 1 FROM col WHERE table_name='profiles' AND column_name='cover_url') THEN 'YES' ELSE 'no' END AS applied
  UNION ALL SELECT 'OT-7  m020 play counter',
         CASE WHEN EXISTS (SELECT 1 FROM fn WHERE proname='record_song_play') THEN 'YES' ELSE 'no' END
  UNION ALL SELECT 'OT-8  m021 song versions',
         CASE WHEN EXISTS (SELECT 1 FROM tbl WHERE table_name='song_versions') THEN 'YES' ELSE 'no' END
  UNION ALL SELECT 'OT-9  m022 role spellings (optional)',
         CASE WHEN NOT EXISTS (SELECT 1 FROM public.profile_expertise_tags WHERE tag IN ('תופף/ת','שותפ/ה','מנגן/ית','בוקר/ת','ערכאי')) THEN 'YES (or nothing to fix)' ELSE 'no' END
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
  UNION ALL SELECT 'OT-23 m034 the @handle  <-- you just ran this',
         CASE WHEN EXISTS (SELECT 1 FROM tbl WHERE table_name='username_history') THEN 'YES' ELSE 'no' END
) t ORDER BY task;
