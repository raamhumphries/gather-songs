# Storage Bucket Matrix (Current)

> **Extracted from `.ai-context.md` during v0.11.82 docs reorg.** This is the "quick glance" matrix. The full access matrix (SELECT/INSERT/UPDATE/DELETE per role) lives in [storage-buckets.md](./storage-buckets.md).

---

| Bucket | Public? | SELECT (read) | INSERT/UPDATE/DELETE | Used by |
|---|---|---|---|---|
| `avatars` | YES | anyone | owner (path prefix = uid) | profile avatars (`{uid}/avatar_*`) and, since v0.11.89, profile banners (`{uid}/cover_*`) — same folder rule, no policy change |
| `song-covers` | YES | anyone | owner | song cover images |
| `song-files` | NO | owner OR file's song `is_public=true` | owner | song audio (signed URLs). **0.11.46 — Listening Mode** on `/songs` consumes this for the entire queue via `createSignedUrl(path, 3600)` per track; the existing m002 policy already permits the anon path for guests on public songs, no policy change. |
| `suggestion-files` | NO | **after m035 (v0.11.147)**: the uploader, or anyone who can see the suggestion row (not deleted; song public or owned). Before m035: any authenticated user (§0.11.147-A) | owner (path prefix = uid) | **suggestion attachments (0.11.29): audio/video/docs**. Path: `{uid}/{songId}/{ts}_{name}`. Guests see text but a locked-attachment note; signed URL fetch requires auth. |
