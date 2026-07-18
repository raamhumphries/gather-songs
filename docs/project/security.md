# Security & RLS

> **Extracted from `.ai-context.md` during v0.11.82 docs reorg.** Complements [../operational/permission-model.md](../operational/permission-model.md) (which explains the tier system) and `db/pol.sql` (the storage policies). This file is the "what RLS looks like across the tables" summary.

---

- **Row Level Security (RLS)** enabled on all tables
- **Ownership checks:** Users can only edit/delete their own content
- **Privacy controls:** Email/phone hidden by default
- **Storage policies:** Path-based access control
- **Copyright protection:** Immutable timestamps for proof of creation

### Critical RLS Policies

```sql
-- Songs: Public songs visible to all, private only to owner
CREATE POLICY "songs_select"
  ON songs FOR SELECT
  USING (is_public = true OR auth.uid() = owner_id);

-- Song Files: Authenticated users can read files of accessible songs
CREATE POLICY "song_files_select"
  ON song_files FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM songs
      WHERE songs.id = song_files.song_id
        AND (songs.is_public = true OR songs.owner_id = auth.uid())
    )
  );
```
