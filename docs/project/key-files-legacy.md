# Key Files Reference (Legacy Snapshot)

> **Extracted from `.ai-context.md` during v0.11.82 docs reorg.**
>
> ⚠️ This snapshot is from an earlier version; the current authoritative file map is [../operational/component-map.md](../operational/component-map.md). Preserved as history per Convention #22.

---

| File | Purpose | Critical Sections |
|------|---------|-------------------|
| `db/schema.sql` | Database setup | Enums, tables, indexes, RLS policies, triggers |
| `db/pol.sql` | Storage policies | Bucket-level access control |
| `src/lib/sb/client.ts` | Supabase browser client | Used in client components |
| `src/lib/sb/server.ts` | Supabase server client | Used in server components/actions |
| `src/lib/constants.ts` | App constants | Genres, labels, expertise/looking-for tags |
| `src/c/sng/UploadSongForm.tsx` | Song upload | Multi-step form, file validation, error handling |
| `src/c/auth/AuthModal.tsx` | Authentication UI | Login/register/forgot password, Google OAuth |
