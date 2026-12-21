-- Final check after running m019..m034. READ ONLY — changes nothing.
-- Every row should show got = expected. Anything else, stop and ask.
WITH
 col AS (SELECT table_name, column_name FROM information_schema.columns WHERE table_schema='public'),
 tbl AS (SELECT table_name FROM information_schema.tables WHERE table_schema='public'),
 fn  AS (SELECT p.proname FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public'),
 oldtags AS (SELECT unnest(ARRAY['ערכאי/ת','תופף/ת','שותפ/ה לכתיבה','מצלם/ת קליפ','בוקר/ת הופעות','מנגן/ית תווים']) AS tag)
SELECT * FROM (
 -- ── A. every migration's own objects ───────────────────────────────
 SELECT 'A m019 profiles.cover_url' AS item, '1' AS expected,
        (SELECT count(*)::text FROM col WHERE table_name='profiles' AND column_name='cover_url') AS got
 UNION ALL SELECT 'A m020 record_song_play()', '1',
        (SELECT count(*)::text FROM fn WHERE proname='record_song_play')
 UNION ALL SELECT 'A m021 song_versions + song_version_credits', '2',
        (SELECT count(*)::text FROM tbl WHERE table_name IN ('song_versions','song_version_credits'))
 UNION ALL SELECT 'A m022 legacy role spellings left', '0',
        ((SELECT count(*) FROM public.profile_expertise_tags WHERE tag IN (SELECT tag FROM oldtags))
       + (SELECT count(*) FROM public.profile_looking_for_tags WHERE tag IN (SELECT tag FROM oldtags))
       + (SELECT count(*) FROM public.song_production_checklist WHERE role IN (SELECT tag FROM oldtags))
       + (SELECT count(*) FROM public.song_version_credits WHERE role IN (SELECT tag FROM oldtags)))::text
 UNION ALL SELECT 'A m023 songs.lyrics_source_song_id', '1',
        (SELECT count(*)::text FROM col WHERE table_name='songs' AND column_name='lyrics_source_song_id')
 UNION ALL SELECT 'A m024 tagline + open_to_collab', '2',
        (SELECT count(*)::text FROM col WHERE table_name='profiles' AND column_name IN ('tagline','open_to_collab'))
 UNION ALL SELECT 'A m025 songs open_call x3', '3',
        (SELECT count(*)::text FROM col WHERE table_name='songs' AND column_name IN ('open_call_roles','open_call_note','open_call_at'))
 UNION ALL SELECT 'A m026 songs.agreement + updated_at', '2',
        (SELECT count(*)::text FROM col WHERE table_name='songs' AND column_name IN ('agreement','agreement_updated_at'))
 UNION ALL SELECT 'A m027 song_agreement_responses + partner_id', '2',
        ((SELECT count(*) FROM tbl WHERE table_name='song_agreement_responses')
       + (SELECT count(*) FROM col WHERE table_name='songs' AND column_name='agreement_partner_id'))::text
 UNION ALL SELECT 'A m028 primary_role + role_details + services', '3',
        (SELECT count(*)::text FROM col WHERE table_name='profiles' AND column_name IN ('primary_role','role_details','services'))
 UNION ALL SELECT 'A m029 rights_log + default_contract_type', '2',
        ((SELECT count(*) FROM tbl WHERE table_name='rights_log')
       + (SELECT count(*) FROM col WHERE table_name='profiles' AND column_name='default_contract_type'))::text
 UNION ALL SELECT 'A m030 attach_rights_timestamp() + tsa cols', '4',
        ((SELECT count(*) FROM fn WHERE proname='attach_rights_timestamp')
       + (SELECT count(*) FROM col WHERE table_name='rights_log' AND column_name IN ('tsa_provider','tsa_token','tsa_at')))::text
 UNION ALL SELECT 'A m031 songs cover_style + cover_variant', '2',
        (SELECT count(*)::text FROM col WHERE table_name='songs' AND column_name IN ('cover_style','cover_variant'))
 UNION ALL SELECT 'A m032 site_capacity + storage_room()', '2',
        ((SELECT count(*) FROM tbl WHERE table_name='site_capacity')
       + (SELECT count(*) FROM fn WHERE proname='storage_room'))::text
 UNION ALL SELECT 'A m033 song_story + song_line_notes', '2',
        (SELECT count(*)::text FROM tbl WHERE table_name IN ('song_story','song_line_notes'))
 UNION ALL SELECT 'A m034 tables + its 4 functions', '6',
        ((SELECT count(*) FROM tbl WHERE table_name IN ('username_history','username_reserved'))
       + (SELECT count(*) FROM fn WHERE proname IN
           ('change_my_username','resolve_username','username_available','username_skeleton')))::text

 -- ── B. the m034 guard, AFTER the re-run ────────────────────────────
 UNION ALL SELECT 'B profiles columns in total', '25',
        (SELECT count(*)::text FROM col WHERE table_name='profiles')
 UNION ALL SELECT 'B editable cols writable  <- the re-run worked', '17',
        (SELECT count(*)::text FROM information_schema.column_privileges
          WHERE table_schema='public' AND table_name='profiles' AND grantee='authenticated'
            AND privilege_type='UPDATE')
 UNION ALL SELECT 'B protected cols writable (MUST be 0)', '0',
        (SELECT count(*)::text FROM information_schema.column_privileges
          WHERE table_schema='public' AND table_name='profiles' AND grantee='authenticated'
            AND privilege_type='UPDATE' AND column_name IN ('username','average_review','review_count'))
 -- The four columns the later files added must now be writable, or the
 -- profile editor is still broken. This is the row that proves the re-run.
 UNION ALL SELECT 'B the 4 late columns are writable', '4',
        (SELECT count(*)::text FROM information_schema.column_privileges
          WHERE table_schema='public' AND table_name='profiles' AND grantee='authenticated'
            AND privilege_type='UPDATE'
            AND column_name IN ('cover_url','tagline','primary_role','default_contract_type'))

 -- ── C. the things these files were supposed to FIX ─────────────────
 UNION ALL SELECT 'C m019 ratings are counted now', 'yes',
        CASE WHEN EXISTS (SELECT 1 FROM public.profiles WHERE review_count > 0)
             THEN 'yes' ELSE 'no reviews counted - check if any exist' END
 UNION ALL SELECT 'C m029 rights_log chain intact', 'none',
        COALESCE((SELECT first_broken_id::text FROM public.rights_log_check()), 'none')
 UNION ALL SELECT 'C m032 storage alerts have a recipient', 'set',
        COALESCE((SELECT CASE WHEN operator_id IS NOT NULL THEN 'set' ELSE 'NOT SET - run the manual UPDATE' END
                    FROM public.site_capacity WHERE id=1), 'no row')
 UNION ALL SELECT 'C m034 reserved handles seeded', '58',
        (SELECT count(*)::text FROM public.username_reserved)
 UNION ALL SELECT 'C m034 look-alike form works', 'danalevi/danalevi',
        public.username_skeleton('dana.levi') || '/' || public.username_skeleton('dana1evi')
 UNION ALL SELECT 'C handles violating the CHECK', '0',
        (SELECT count(*)::text FROM public.profiles WHERE username !~ '^[a-z0-9_.-]{1,64}$')
 UNION ALL SELECT 'C CHECK validated (optional, see below)', 'false or true',
        (SELECT COALESCE(convalidated::text,'MISSING') FROM pg_constraint WHERE conname='username_format')
 -- m038 (OT-29): the signup guard. m034 removes it every time it runs, so
 -- this row is how you catch an m034 re-run that was not followed by m038.
 UNION ALL SELECT 'C m038 signup guard present', 'true',
        (SELECT (pg_get_functiondef(oid) ~ 'EXCEPTION\s+WHEN\s+OTHERS')::text
           FROM pg_proc WHERE oid = 'public.handle_new_user'::regproc)
) t ORDER BY item;

-- If every row matches, the whole sequence is in.
-- Still optional, and safe once "handles violating the CHECK" is 0:
--   ALTER TABLE public.profiles VALIDATE CONSTRAINT username_format;
