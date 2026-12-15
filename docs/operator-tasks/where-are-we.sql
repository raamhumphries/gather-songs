-- "Where exactly are we" — READ ONLY. Changes nothing.
-- Returns counts and dates only: no email addresses, no user ids.
WITH
 col AS (SELECT table_name, column_name FROM information_schema.columns WHERE table_schema='public'),
 tbl AS (SELECT table_name FROM information_schema.tables WHERE table_schema='public'),
 fn  AS (SELECT p.proname FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public'),
 u   AS (SELECT email_confirmed_at, confirmation_sent_at, created_at, last_sign_in_at FROM auth.users)
SELECT * FROM (
 -- ── 1. EMAIL / SIGN-UP ─────────────────────────────────────────────
 SELECT '1 email' AS area, 'accounts in auth.users' AS check,
        (SELECT count(*)::text FROM u) AS value
 UNION ALL SELECT '1 email', 'of them, email confirmed',
        (SELECT count(*)::text FROM u WHERE email_confirmed_at IS NOT NULL)
 UNION ALL SELECT '1 email', 'of them, NOT confirmed (stuck at Tier 1)',
        (SELECT count(*)::text FROM u WHERE email_confirmed_at IS NULL)
 UNION ALL SELECT '1 email', 'ever had a confirmation mail SENT',
        (SELECT count(*)::text FROM u WHERE confirmation_sent_at IS NOT NULL)
 -- The decisive one: a real gap between "sent" and "confirmed" means a
 -- human opened a delivered email and clicked its link. Under ~2s means
 -- the account was auto-confirmed (the "Confirm email" setting is OFF).
 UNION ALL SELECT '1 email', 'clicked a real link (gap > 2s) -> delivery works',
        (SELECT count(*)::text FROM u
          WHERE email_confirmed_at IS NOT NULL AND confirmation_sent_at IS NOT NULL
            AND email_confirmed_at - confirmation_sent_at > interval '2 seconds')
 UNION ALL SELECT '1 email', 'auto-confirmed, no link needed (gap <= 2s)',
        (SELECT count(*)::text FROM u
          WHERE email_confirmed_at IS NOT NULL AND confirmation_sent_at IS NOT NULL
            AND email_confirmed_at - confirmation_sent_at <= interval '2 seconds')
 UNION ALL SELECT '1 email', 'confirmed but no mail was ever sent',
        (SELECT count(*)::text FROM u WHERE email_confirmed_at IS NOT NULL AND confirmation_sent_at IS NULL)
 UNION ALL SELECT '1 email', 'newest sign-up',
        (SELECT COALESCE(to_char(max(created_at),'YYYY-MM-DD HH24:MI'),'-') FROM u)
 UNION ALL SELECT '1 email', 'newest sign-up was confirmed',
        COALESCE((SELECT (email_confirmed_at IS NOT NULL)::text FROM u ORDER BY created_at DESC LIMIT 1),'-')
 UNION ALL SELECT '1 email', 'longest gap sent -> confirmed',
        (SELECT COALESCE(max(email_confirmed_at - confirmation_sent_at)::text,'-') FROM u
          WHERE email_confirmed_at IS NOT NULL AND confirmation_sent_at IS NOT NULL)
 UNION ALL SELECT '1 email', 'signed in at least once',
        (SELECT count(*)::text FROM u WHERE last_sign_in_at IS NOT NULL)

 -- ── 2. SQL FILES STILL TO RUN ──────────────────────────────────────
 UNION ALL SELECT '2 sql', 'OT-6  m019 ratings fix + banner',
        CASE WHEN EXISTS (SELECT 1 FROM col WHERE table_name='profiles' AND column_name='cover_url') THEN 'YES' ELSE 'no' END
 UNION ALL SELECT '2 sql', 'OT-7  m020 play counter',
        CASE WHEN EXISTS (SELECT 1 FROM fn WHERE proname='record_song_play') THEN 'YES' ELSE 'no' END
 UNION ALL SELECT '2 sql', 'OT-8  m021 song versions',
        CASE WHEN EXISTS (SELECT 1 FROM tbl WHERE table_name='song_versions') THEN 'YES' ELSE 'no' END
 UNION ALL SELECT '2 sql', 'OT-10 m023 writer lyrics versions',
        CASE WHEN EXISTS (SELECT 1 FROM col WHERE table_name='songs' AND column_name='lyrics_source_song_id') THEN 'YES' ELSE 'no' END
 UNION ALL SELECT '2 sql', 'OT-11 m024 tagline + open to collab',
        CASE WHEN EXISTS (SELECT 1 FROM col WHERE table_name='profiles' AND column_name='tagline') THEN 'YES' ELSE 'no' END
 UNION ALL SELECT '2 sql', 'OT-12 m025 open call',
        CASE WHEN EXISTS (SELECT 1 FROM col WHERE table_name='songs' AND column_name='open_call_roles') THEN 'YES' ELSE 'no' END
 UNION ALL SELECT '2 sql', 'OT-13 m026 song agreement',
        CASE WHEN EXISTS (SELECT 1 FROM col WHERE table_name='songs' AND column_name='agreement') THEN 'YES' ELSE 'no' END
 UNION ALL SELECT '2 sql', 'OT-14 m027 agreement approval',
        CASE WHEN EXISTS (SELECT 1 FROM tbl WHERE table_name='song_agreement_responses') THEN 'YES' ELSE 'no' END
 UNION ALL SELECT '2 sql', 'OT-15 m028 role details + services',
        CASE WHEN EXISTS (SELECT 1 FROM col WHERE table_name='profiles' AND column_name='primary_role') THEN 'YES' ELSE 'no' END
 UNION ALL SELECT '2 sql', 'OT-16 m029 rights record',
        CASE WHEN EXISTS (SELECT 1 FROM tbl WHERE table_name='rights_log') THEN 'YES' ELSE 'no' END
 UNION ALL SELECT '2 sql', 'OT-17 m030 rights timestamps',
        CASE WHEN EXISTS (SELECT 1 FROM fn WHERE proname='attach_rights_timestamp') THEN 'YES' ELSE 'no' END
 UNION ALL SELECT '2 sql', 'OT-18 m031 song cover choice',
        CASE WHEN EXISTS (SELECT 1 FROM col WHERE table_name='songs' AND column_name='cover_style') THEN 'YES' ELSE 'no' END
 UNION ALL SELECT '2 sql', 'OT-19 m032 storage capacity',
        CASE WHEN EXISTS (SELECT 1 FROM tbl WHERE table_name='site_capacity') THEN 'YES' ELSE 'no' END
 UNION ALL SELECT '2 sql', 'OT-22 m033 behind the song',
        CASE WHEN EXISTS (SELECT 1 FROM tbl WHERE table_name='song_story') THEN 'YES' ELSE 'no' END
 UNION ALL SELECT '2 sql', 'OT-23 m034 the @handle',
        CASE WHEN EXISTS (SELECT 1 FROM tbl WHERE table_name='username_history') THEN 'YES' ELSE 'no' END

 -- ── 3. THE m034 GUARD (G must stay 0, H must not be 0) ─────────────
 UNION ALL SELECT '3 guard', 'protected cols writable (MUST be 0)',
        (SELECT count(*)::text FROM information_schema.column_privileges
          WHERE table_schema='public' AND table_name='profiles' AND grantee='authenticated'
            AND privilege_type='UPDATE' AND column_name IN ('username','average_review','review_count'))
 UNION ALL SELECT '3 guard', 'editable cols writable (must NOT be 0)',
        (SELECT count(*)::text FROM information_schema.column_privileges
          WHERE table_schema='public' AND table_name='profiles' AND grantee='authenticated'
            AND privilege_type='UPDATE')
 UNION ALL SELECT '3 guard', 'columns on profiles in total',
        (SELECT count(*)::text FROM col WHERE table_name='profiles')
 UNION ALL SELECT '3 guard', 'handles violating the CHECK',
        (SELECT count(*)::text FROM public.profiles WHERE username !~ '^[a-z0-9_.-]{1,64}$')
 UNION ALL SELECT '3 guard', 'CHECK validated yet',
        (SELECT COALESCE(convalidated::text,'-') FROM pg_constraint WHERE conname='username_format')

 -- ── 4. THE SITE ITSELF ─────────────────────────────────────────────
 UNION ALL SELECT '4 site', 'members',       (SELECT count(*)::text FROM public.profiles)
 UNION ALL SELECT '4 site', 'who never chose a handle',
        (SELECT count(*)::text FROM public.profiles WHERE NOT username_chosen)
 UNION ALL SELECT '4 site', 'songs',         (SELECT count(*)::text FROM public.songs)
 UNION ALL SELECT '4 site', 'public songs',  (SELECT count(*)::text FROM public.songs WHERE is_public)
 UNION ALL SELECT '4 site', 'creator reviews', (SELECT count(*)::text FROM public.creator_reviews)
 UNION ALL SELECT '4 site', 'members shown on the map', (SELECT count(*)::text FROM public.profiles WHERE show_on_map)
) t ORDER BY area, check;
