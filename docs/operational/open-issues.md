# Open Issues (Not Code Bugs)

> **Extracted from `.ai-context.md` during v0.11.82 docs reorg.** These are blockers, missing prerequisites, or operational tasks that require the maintainer to act — not bugs in the code. Track additions here whenever a code path needs an external dependency (a Supabase project, an OAuth config, an env var from a third-party service).

---

### Vitest stubs need a `gather-songs-test` Supabase project (v0.11.77)
`src/test/profile-trigger.test.ts` and `src/test/rls-isolation.test.ts` are stubs with all `it.skip`. They document the invariants we want to enforce (handle_new_user trigger seeds both `profiles` AND `profile_private`; cross-user RLS isolation across profile_private / songs / messages / profiles) but can't run without a real Supabase. Action required: provision a dedicated Supabase project (or Supabase Local Dev container), apply `db/m*.sql` to it, wire `TEST_SUPABASE_URL` + `TEST_SUPABASE_SERVICE_KEY` via `.env.test` (gitignored), then un-skip the tests in dependency order — `profile-trigger` first (since RLS tests rely on the trigger having seeded the rows). The two stub files contain commented prerequisites for whoever does this.

### Google OAuth login works only for the project owner
Most likely cause: Google Cloud OAuth Consent Screen is in **Testing** mode (whitelists test users only). Action required in Google Cloud Console + Supabase Auth Redirect URLs — see `INSTALL_GUIDE_v0.11.35.md` for the exact steps.

This is **not** in code — `AuthModal.tsx` uses the standard Supabase OAuth flow and works correctly.
