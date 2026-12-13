-- m034 full verification — READ ONLY, changes nothing.
-- Every row should show got = expected.
SELECT 'A. columns added' AS check,
       (SELECT count(*)::text FROM information_schema.columns
         WHERE table_schema='public' AND table_name='profiles'
           AND column_name IN ('username_chosen','username_changed_at')) AS got,
       '2' AS expected
UNION ALL SELECT 'B. tables created',
       (SELECT count(*)::text FROM information_schema.tables
         WHERE table_schema='public'
           AND table_name IN ('username_history','username_reserved')), '2'
UNION ALL SELECT 'C. functions created',
       (SELECT count(*)::text FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
         WHERE n.nspname='public' AND p.proname IN
           ('change_my_username','resolve_username','username_available','username_skeleton')), '4'
UNION ALL SELECT 'D. reserved handles seeded',
       (SELECT count(*)::text FROM public.username_reserved), '58'
UNION ALL SELECT 'E. CHECK attached, not yet validated',
       (SELECT convalidated::text FROM pg_constraint WHERE conname='username_format'), 'false'
UNION ALL SELECT 'F. look-alike form works',
       public.username_skeleton('dana.levi') || '/' || public.username_skeleton('dana1evi'),
       'danalevi/danalevi'
-- G and H together: H proves the view returns anything at all, so that G
-- being empty is real protection and not an empty view.
UNION ALL SELECT 'G. protected cols writable (MUST be 0)',
       (SELECT count(*)::text FROM information_schema.column_privileges
         WHERE table_schema='public' AND table_name='profiles' AND grantee='authenticated'
           AND privilege_type='UPDATE'
           AND column_name IN ('username','average_review','review_count')), '0'
UNION ALL SELECT 'H. editable cols still writable',
       (SELECT count(*)::text FROM information_schema.column_privileges
         WHERE table_schema='public' AND table_name='profiles' AND grantee='authenticated'
           AND privilege_type='UPDATE'), '15 or so, NOT 0'
UNION ALL SELECT 'I. handles that violate the CHECK',
       (SELECT count(*)::text FROM public.profiles
         WHERE username !~ '^[a-z0-9_.-]{1,64}$'), '0'
UNION ALL SELECT 'J. members who never chose a handle',
       (SELECT count(*)::text FROM public.profiles WHERE NOT username_chosen),
       'everyone, for now'
ORDER BY 1;
