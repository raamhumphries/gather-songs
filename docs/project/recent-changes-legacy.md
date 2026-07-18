# Recent Changes (Legacy Snapshot: v0.11.17 → v0.11.23)

> **Extracted from `.ai-context.md` during v0.11.82 docs reorg.**
>
> ⚠️ This is a legacy table from an early version. Current release history lives in [../changelog/INDEX.md](../changelog/INDEX.md). Preserved as history per Convention #22.

---

### v0.11.23 (2025-05-25) — Song Page 404 Fix
- Fixed 404 error when viewing uploaded song
- Changed .single() to .maybeSingle() in getSong query
- Added proper error handling and logging
- Songs now display correctly after upload

### v0.11.21 (2025-05-25) — RLS Policy Fix for Profile INSERT
- Added missing INSERT policy on profiles table
- Changed insert to upsert for better RLS compatibility
- Users can now create their own profiles
- Fixes "row violates row-level security policy" error

### v0.11.20 (2025-05-25) — Auto Profile Creation Fallback
- Added automatic profile creation if not exists (Google OAuth fix)
- Prevents foreign key constraint error on song upload
- Works even if trigger wasn't installed
- Seamless experience for new users

### v0.11.19 (2025-05-25) — Error Type Narrowing Fix
- Fixed "Property 'message' does not exist on type '{}'" errors
- Added safe error message extraction with type narrowing
- Applied to uploadError, songError, and audioError handlers
- Build passes successfully with proper type safety

### v0.11.18 (2025-05-25) — Type Assertion Fix for song.id
- Fixed "Property 'id' does not exist on type 'never'" error
- Added type assertion to Supabase query result
- Build passes successfully with proper TypeScript types

### v0.11.18 (2025-05-25) — Type Assertion Fix for song.id
- Fixed "Property 'id' does not exist on type 'never'" error
- Added type assertion to Supabase query result
- Build passes successfully with proper TypeScript types

### v0.11.17 (2025-05-25) — TypeScript Build Fix
- Fixed Netlify build error caused by missing `as never` type assertions
- Added type assertions to songs, song_files, and song_tags inserts
- Build now passes successfully without TypeScript errors
- Added detailed console logging
- Added pre-upload file validation
- Created `DEBUG_GUIDE.md` troubleshooting guide
- Created `diagnostic.sql` health check script
- Added Google sign-in button to AuthModal
- Configured OAuth flow with redirect handling
- Visual: Google logo + divider
