# Storage Bucket Access Matrix

> **Extracted from `.ai-context.md` during v0.11.82 docs reorg.** This is the full CRUD matrix. For the "which bucket exists and what does it hold" glance, see [storage-buckets-current.md](./storage-buckets-current.md).

---

| Bucket | Public? | Read (anon) | Read (auth) | Write |
|---|---|---|---|---|
| `avatars` | YES | anyone | anyone | own folder only |
| `song-covers` | YES | anyone | anyone | own folder only |
| **`song-files`** | **NO** | **public songs only** ⭐ | own files + public songs | own folder only |
| `suggestion-files` | NO | none | uploader (own folder), or anyone who can see the suggestion row — not deleted, song public or owned (m035, v0.11.147; was: any authenticated) | own folder only |

⭐ **`song-files` semantics changed in 0.11.27** — see migration `db/m002_public_song_files_select.sql`. The policy joins `storage.objects` → `song_files` → `songs` and allows SELECT when `songs.is_public = true`. This means `createSignedUrl()` works for anon users on public songs, which is what enables the in-app player for guests.

If you change the `songs.is_public` semantics, remember this policy depends on it.
