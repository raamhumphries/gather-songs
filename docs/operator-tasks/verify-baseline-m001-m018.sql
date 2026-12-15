-- Were m001..m018 ever applied? READ ONLY.
-- Expect every row 'YES'. They normally come from db/schema.sql, which is
-- the consolidated baseline — but this checks the objects themselves
-- instead of trusting that.
WITH
 col AS (SELECT table_name, column_name FROM information_schema.columns WHERE table_schema='public'),
 tbl AS (SELECT table_name FROM information_schema.tables WHERE table_schema='public'),
 fn  AS (SELECT p.proname FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public')
SELECT * FROM (
 SELECT 'm001 songs.spotify_url + youtube_url' AS item,
   CASE WHEN (SELECT count(*) FROM col WHERE table_name='songs'
               AND column_name IN ('spotify_url','youtube_url'))=2 THEN 'YES' ELSE 'MISSING' END AS applied
 -- m002's policy is on storage.objects (the song-files BUCKET), not on the
 -- public.song_files metadata table. Looking in `public` reports a false
 -- MISSING — which it did on 2026-12-15 before this was corrected.
 UNION ALL SELECT 'm002 storage policy song_files_select_public_or_owner',
   CASE WHEN EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='storage'
     AND tablename='objects' AND policyname='song_files_select_public_or_owner') THEN 'YES'
        WHEN EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='storage'
     AND tablename='objects' AND policyname='song_files_select_authenticated') THEN 'OLD POLICY STILL THERE - guests cannot listen'
        ELSE 'MISSING' END
 UNION ALL SELECT 'm003 handle_new_user  (superseded by m034 - not decisive)',
   CASE WHEN EXISTS (SELECT 1 FROM fn WHERE proname='handle_new_user') THEN 'present (m034 version)' ELSE 'MISSING' END
 UNION ALL SELECT 'm004 songs.lyrics',
   CASE WHEN EXISTS (SELECT 1 FROM col WHERE table_name='songs' AND column_name='lyrics') THEN 'YES' ELSE 'MISSING' END
 UNION ALL SELECT 'm005 suggestion_type_enum has ''file''',
   CASE WHEN EXISTS (SELECT 1 FROM pg_enum e JOIN pg_type t ON t.oid=e.enumtypid
     WHERE t.typname='suggestion_type_enum' AND e.enumlabel='file') THEN 'YES' ELSE 'MISSING' END
 UNION ALL SELECT 'm006 messages in realtime publication',
   CASE WHEN EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname='supabase_realtime'
     AND schemaname='public' AND tablename='messages') THEN 'YES' ELSE 'MISSING' END
 UNION ALL SELECT 'm007 create_message_notification()',
   CASE WHEN EXISTS (SELECT 1 FROM fn WHERE proname='create_message_notification') THEN 'YES' ELSE 'MISSING' END
 UNION ALL SELECT 'm008 notifications in realtime publication',
   CASE WHEN EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname='supabase_realtime'
     AND schemaname='public' AND tablename='notifications') THEN 'YES' ELSE 'MISSING' END
 UNION ALL SELECT 'm009 lock_song_immutable_fields()',
   CASE WHEN EXISTS (SELECT 1 FROM fn WHERE proname='lock_song_immutable_fields') THEN 'YES' ELSE 'MISSING' END
 UNION ALL SELECT 'm010 creator_teams + creator_team_members',
   CASE WHEN (SELECT count(*) FROM tbl WHERE table_name IN ('creator_teams','creator_team_members'))=2 THEN 'YES' ELSE 'MISSING' END
 UNION ALL SELECT 'm011 create_suggestion_notification()',
   CASE WHEN EXISTS (SELECT 1 FROM fn WHERE proname='create_suggestion_notification') THEN 'YES' ELSE 'MISSING' END
 UNION ALL SELECT 'm012 create_rating_notification()',
   CASE WHEN EXISTS (SELECT 1 FROM fn WHERE proname='create_rating_notification') THEN 'YES' ELSE 'MISSING' END
 UNION ALL SELECT 'm013 creator_reviews + profiles.average_review',
   CASE WHEN EXISTS (SELECT 1 FROM tbl WHERE table_name='creator_reviews')
    AND EXISTS (SELECT 1 FROM col WHERE table_name='profiles' AND column_name='average_review') THEN 'YES' ELSE 'MISSING' END
 UNION ALL SELECT 'm014 song_production_checklist + its enum',
   CASE WHEN EXISTS (SELECT 1 FROM tbl WHERE table_name='song_production_checklist')
    AND EXISTS (SELECT 1 FROM pg_type WHERE typname='checklist_status_enum') THEN 'YES' ELSE 'MISSING' END
 UNION ALL SELECT 'm015 songs.suno_url',
   CASE WHEN EXISTS (SELECT 1 FROM col WHERE table_name='songs' AND column_name='suno_url') THEN 'YES' ELSE 'MISSING' END
 UNION ALL SELECT 'm016 songs.suno_embed_url',
   CASE WHEN EXISTS (SELECT 1 FROM col WHERE table_name='songs' AND column_name='suno_embed_url') THEN 'YES' ELSE 'MISSING' END
 UNION ALL SELECT 'm017 songs.lyrics_lang',
   CASE WHEN EXISTS (SELECT 1 FROM col WHERE table_name='songs' AND column_name='lyrics_lang') THEN 'YES' ELSE 'MISSING' END
 UNION ALL SELECT 'm018 profile_private + update_my_map_location()',
   CASE WHEN EXISTS (SELECT 1 FROM tbl WHERE table_name='profile_private')
    AND EXISTS (SELECT 1 FROM fn WHERE proname='update_my_map_location') THEN 'YES' ELSE 'MISSING' END
) t ORDER BY item;
