# 🔍 Song Upload Troubleshooting Guide

## The Problem You Reported
You received a generic error message: **"An error occurred, please try again"**

## Possible Causes

### 1. ❌ Storage Buckets Don't Exist or Are Not Configured Correctly
The project requires 4 buckets in Supabase Storage:

| Bucket Name | Type | Description |
|-----------|-----|-------|
| `avatars` | Public | Profile images |
| `song-covers` | Public | Song cover images |
| `song-files` | Private | Original audio/video files |
| `suggestion-files` | Private | Files attached to suggestions |

**Check:**
1. Go to the Supabase Dashboard
2. Go to Storage
3. Verify all 4 buckets exist
4. Verify that the buckets marked as Public are actually set to Public

**Fix:**
If a bucket is missing or configured incorrectly:
1. Storage → New bucket
2. Create the missing ones
3. Set Public/Private according to the table above

---

### 2. ❌ RLS Policies on Storage Were Not Run
The `db/pol.sql` file contains required policies for Storage access.

**Check:**
1. Supabase Dashboard → SQL Editor
2. Run this query:
```sql
SELECT policyname, cmd 
FROM pg_policies 
WHERE schemaname = 'storage' 
  AND tablename = 'objects';
```

3. Verify you see policies named:
   - `avatars_select_public`
   - `avatars_insert_authenticated`
   - `song_covers_select_public`
   - `song_covers_insert_authenticated`
   - `song_files_select_authenticated`
   - `song_files_insert_authenticated`
   - `suggestion_files_insert_authenticated`

**Fix:**
If policies are missing:
1. Open the `db/pol.sql` file
2. Copy all its content
3. Supabase → SQL Editor → New query
4. Paste and run

---

### 3. ❌ RLS Policies on Tables Were Not Run
The `db/schema.sql` file contains the tables and RLS policies.

**Check:**
1. Supabase Dashboard → SQL Editor
2. Run this query:
```sql
SELECT schemaname, tablename, policyname 
FROM pg_policies 
WHERE schemaname = 'public' 
  AND tablename IN ('songs', 'song_files', 'song_tags', 'profiles');
```

3. Verify you see policies such as:
   - `songs_insert_own`
   - `songs_select`
   - `song_files_insert_own`

**Fix:**
If policies are missing:
1. Open `db/schema.sql`
2. Copy **only** the RLS Policies section (starts at line 416)
3. Paste and run in SQL Editor

---

### 4. ❌ Profile Does Not Exist in the System
The user needs a profile in the `profiles` table to create songs.

**Check:**
1. SQL Editor
2. Run:
```sql
SELECT id, username FROM profiles WHERE id = auth.uid();
```

3. If it returns an empty row = no profile

**Fix:**
Run:
```sql
INSERT INTO profiles (id, username) 
VALUES (auth.uid(), 'user_' || substr(auth.uid()::text, 1, 8))
ON CONFLICT (id) DO NOTHING;
```

---

### 5. ❌ Environment Variables Missing or Incorrect

**Check:**
Open `.env.local` and verify it contains:
```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

**Fix:**
1. Supabase Dashboard → Settings → API
2. Copy:
   - Project URL → `NEXT_PUBLIC_SUPABASE_URL`
   - anon/public key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
3. Paste in `.env.local`
4. Restart the server: `npm run dev`

---

### 6. ❌ File Size or Format Issue

Current limits:
- Images: up to 5MB
- Audio: up to 20MB

**Check:**
Try uploading a smaller file or a different format.

---

## 🛠️ The Fixed Component

An improved file is available: `UploadSongForm_FIXED.tsx`

**Improvements:**
1. ✅ Detailed and precise error messages
2. ✅ Console logging for every step
3. ✅ File size and type validation
4. ✅ Specific error messages per problem
5. ✅ Process continues even if audio upload failed (after song creation)

**How to install:**
1. Back up the current file:
```bash
cp src/c/sng/UploadSongForm.tsx src/c/sng/UploadSongForm.tsx.backup
```

2. Copy the fixed file:
```bash
cp UploadSongForm_FIXED.tsx src/c/sng/UploadSongForm.tsx
```

3. Restart the server

---

## 🔬 How to Find the Real Problem

1. **Open Developer Tools in the browser:**
   - Chrome/Edge: F12
   - Firefox: F12
   - Safari: Cmd+Option+I (Mac)

2. **Go to the Console tab**

3. **Try uploading a song**

4. **Look at the messages:**
   - If you see "Cover upload error" → Storage bucket issue
   - If you see "Song creation error" → RLS or table issue
   - If you see "Audio upload error" → Storage bucket issue
   - If you see "Tags creation error" → RLS on song_tags issue

5. **Copy the full error and share it**

---

## 📋 Quick Check Checklist

- [ ] All 4 Storage buckets exist
- [ ] Public/Private is correctly set for each bucket
- [ ] RLS Policies on Storage were run (`db/pol.sql`)
- [ ] RLS Policies on tables were run (`db/schema.sql`)
- [ ] I have a profile in the profiles table
- [ ] Environment variables in `.env.local` are correct
- [ ] Server was restarted after changes
- [ ] Console in browser is open for error checking

---

## 🎯 The Fastest Solution

If you want a quick fix:

1. **Re-run all the schema:**
```bash
# In Supabase SQL Editor:
# 1. Open db/schema.sql
# 2. Copy and paste all the content
# 3. Run

# 4. Open db/pol.sql
# 5. Copy and paste all the content
# 6. Run
```

2. **Verify you have a profile:**
```sql
INSERT INTO profiles (id, username) 
VALUES (auth.uid(), 'my_username')
ON CONFLICT (id) DO NOTHING;
```

3. **Replace with the fixed file:**
```bash
cp UploadSongForm_FIXED.tsx src/c/sng/UploadSongForm.tsx
```

4. **Restart:**
```bash
npm run dev
```

5. **Try again and watch the Console**

---

## 💡 If It Still Doesn't Work

Send:
1. Screenshot of the error from Console (F12 → Console)
2. Screenshot from Supabase Storage (bucket list)
3. Result of this query:
```sql
SELECT tablename, policyname 
FROM pg_policies 
WHERE schemaname = 'public' 
  AND tablename = 'songs';
```

And I'll help you find the exact problem! 🚀
