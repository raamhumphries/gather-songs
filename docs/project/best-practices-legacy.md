# Best Practices (Legacy)

> **Extracted from `.ai-context.md` during v0.11.82 docs reorg.**
>
> ⚠️ Legacy best-practices list. Current authoritative patterns are the numbered Conventions in [../conventions/](../conventions/). Preserved as history per Convention #22.

---

### When Adding New Features
1. Update database schema in `db/schema.sql`
2. Add RLS policies immediately
3. Update TypeScript types in `t/database.ts`
4. Add Hebrew labels to `lib/constants.ts`
5. Test with guest, authenticated, and owner roles
6. Verify mobile responsiveness
7. Update this `.ai-context.md`
8. Add entry to `CHANGELOG.md`

### When Debugging
1. Check browser console (F12)
2. Run `diagnostic.sql` in Supabase SQL Editor
3. Verify storage buckets exist and have policies
4. Check RLS policies: `SELECT * FROM pg_policies WHERE tablename = 'xxx';`
5. Test with incognito mode (no cached auth)

### When Deploying
1. Run `npm run build` locally
2. Fix all TypeScript errors
3. Test auth flow end-to-end
4. Verify environment variables in Vercel
5. Check Supabase logs for errors after deploy
