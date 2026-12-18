# Database Schema Summary

> **Extracted from `.ai-context.md` during v0.11.82 docs reorg.** For the authoritative schema, see `db/schema.sql` in the repo root. This file is the "what's in the database, at a glance" summary.

---

### Core Tables

| Table | Purpose | Key Fields |
|-------|---------|-----------|
| `profiles` | User profiles (extends auth.users) | id, username, display_name, bio, avatar_url, city, map_lat, map_lng |
| `songs` | Music content | id, owner_id, title, song_type, readiness, contract_type, genre, cover_url |
| `song_files` | Uploaded audio/video files | id, song_id, owner_id, file_path, file_type, is_primary |
| `song_tags` | Song metadata tags | id, song_id, tag |
| `song_ratings` | User ratings (1-5 stars) | id, song_id, rater_id, rating |
| `song_saves` | Favorites/bookmarks | id, song_id, user_id |
| `song_suggestions` | Reactions/feedback | id, song_id, author_id, suggestion_type, content, file_path |
| `messages` | Direct messages | id, sender_id, recipient_id, content, is_read |
| `notifications` | In-app notifications | id, user_id, type, title, body, reference_id |
| `rights_log` | v0.11.125 (m029) — the rights record: every change to a default / song contract type; append-only, SHA-256 chained, no FKs | id, created_at, kind, actor_id, profile_id, song_id, from_type, to_type, source, reason, note, prev_hash, row_hash, tsa_* |

`profiles.default_contract_type` (v0.11.125, m029) — the person's default contract type; new songs start from it.

`rights_log.tsa_provider` / `tsa_token` / `tsa_at` are filled once by `attach_rights_timestamp()` (v0.11.130, m030 / OT-17) — a free RFC 3161 timestamp of the row's `row_hash` (FreeTSA, DigiCert fallback), asked by `POST /api/rights/stamp` after each change.

### Enums

```sql
song_type_enum: 'complete_song' | 'lyrics_only' | 'melody_only'
readiness_enum: 'draft' | 'in_progress' | 'demo' | 'ready'
contract_type_enum: 'A' | 'B' | 'C' | 'D' | 'E'
suggestion_type_enum: 'text' | 'audio' | 'video' | 'link'
notification_type_enum: 'new_suggestion' | 'new_rating' | 'new_message' | 'song_saved' | 'new_follower'
```

### Storage Buckets

| Bucket | Type | Purpose | Path Format |
|--------|------|---------|-------------|
| `avatars` | Public | Profile images | `{user_id}/{filename}` |
| `song-covers` | Public | Song cover images | `{user_id}/{song_id}/{filename}` |
| `song-files` | Private | Audio/video source files | `{user_id}/{song_id}/{filename}` |
| `suggestion-files` | Private | Attached suggestion files — readable by the uploader, or by anyone who can see the suggestion (m035) | `{user_id}/{song_id}/{ts}_{filename}` |
