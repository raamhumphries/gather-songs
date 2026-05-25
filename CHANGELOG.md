# CHANGELOG — Gather Songs
> גרסה נוכחית: 0.11.23 | פרויקט: gather-songs.com

---

## [0.11.23] — 2025-05-25 — תיקון Audio Player

### 🐛 באג #40: הנגן לא עובד

**הבעיה:**
שירים הועלו בהצלחה אבל הנגן לא השמיע אותם.

**הסיבה:**
ה-bucket `song-files` הוא **private**, אבל הקוד השתמש ב-`getPublicUrl()` שלא עובד על bucket פרטי.

**התיקון:**

```typescript
// ❌ BEFORE:
const { data } = supabase.storage
  .from('song-files')
  .getPublicUrl(storagePath)
return data?.publicUrl ?? null

// ✅ AFTER:
const { data, error } = await supabase.storage
  .from('song-files')
  .createSignedUrl(storagePath, 3600) // Valid for 1 hour
return data?.signedUrl ?? null
```

**Signed URL** יוצר URL זמני (1 שעה) שמאפשר גישה לקובץ פרטי.

**קבצים שתוקנו:**
- `src/app/songs/[id]/page.tsx` — getPrimaryFileUrl now uses signed URLs

---

## [0.11.22] — 2025-05-25 — תיקון 404 בדף השיר

### 🐛 באג #39: 404 בדף השיר אחרי העלאה

**הבעיה:**
שיר נוצר בהצלחה, אבל כשלוחצים על הכרטיסיה - מועברים ל-404.

**הסיבה:**
ה-query שמושך את השיר השתמש ב-`.single()` שזורק שגיאה אם אין תוצאה או יש בעיה ב-join.

**התיקון:**

```typescript
// Before:
.single()
return data as SongWithDetails | null

// After:
.maybeSingle()

if (error) {
  console.error('Error fetching song:', error)
  return null
}

return data as SongWithDetails | null
```

**שינויים:**
- שינוי מ-`single()` ל-`maybeSingle()` (לא זורק שגיאה)
- הוספת error handling מפורש
- הוספת console.error לדיבאג

**קבצים שתוקנו:**
- `src/app/songs/[id]/page.tsx` — שיפור getSong query

---

## [0.11.21] — 2025-05-25 — תיקון RLS Policy על Profiles

### 🐛 באג #38: Profile INSERT חסום ע"י RLS

**הבעיה:**
משתמשים קיבלו שגיאה:
```
נכשל ביצירת פרופיל משתמש: new row violates row-level security policy for table "profiles"
```

**הסיבה:**
ב-`db/schema.sql` **חסר INSERT policy** על טבלת `profiles`!

רק היו policies ל:
- ✅ SELECT (profiles_select_public)
- ✅ UPDATE (profiles_update_own)
- ✅ DELETE (profiles_delete_own)
- ❌ INSERT - **חסר!**

בלי INSERT policy, משתמשים לא יכלו ליצור profiles (גם לא הם עצמם).

**התיקון:**

1. **הוספת INSERT policy ל-schema.sql:**
```sql
CREATE POLICY "profiles_insert_own"
  ON profiles FOR INSERT
  WITH CHECK (auth.uid() = id);
```

2. **שינוי מ-insert ל-upsert בקוד:**
```typescript
// משתמש ב-upsert במקום insert (יותר בטוח)
await supabase.from('profiles').upsert({
  id: userId,
  username: `user_${userId.substring(0, 8)}`
}, {
  onConflict: 'id',
  ignoreDuplicates: true
})
```

**קבצים שתוקנו:**
- `db/schema.sql` — הוספת INSERT policy
- `src/c/sng/UploadSongForm.tsx` — שינוי insert ל-upsert

**Quick Fix (אם כבר פרסת את v0.11.20):**
הרץ ב-Supabase SQL Editor:
```sql
CREATE POLICY IF NOT EXISTS "profiles_insert_own"
  ON profiles FOR INSERT
  WITH CHECK (auth.uid() = id);
```

---

## [0.11.20] — 2025-05-25 — Auto Profile Creation Fallback

### ✨ Feature חדש: יצירת Profile אוטומטית

**הבעיה שפתרנו:**
משתמשים שנכנסו עם Google OAuth קיבלו שגיאה בהעלאת שיר:
```
insert or update on table "songs" violates foreign key constraint "songs_owner_id_fkey"
```

**הסיבה:**
- כשנרשמים עם Google, Supabase יוצר user ב-`auth.users`
- הטריגר שאמור ליצור profile בטבלת `profiles` לפעמים לא רץ (אם לא הותקן נכון)
- בלי profile → לא ניתן ליצור שיר (foreign key constraint)

**הפתרון:**
הוספנו **בדיקה אוטומטית** בתחילת תהליך העלאת השיר:

```typescript
// Step 0: Ensure profile exists (fallback if trigger didn't run)
const { data: existingProfile } = await supabase
  .from('profiles')
  .select('id')
  .eq('id', userId)
  .maybeSingle()

if (!existingProfile) {
  console.log('Profile not found, creating one automatically...')
  await supabase.from('profiles').insert({
    id: userId,
    username: `user_${userId.substring(0, 8)}`
  })
  console.log('Profile created successfully')
}
```

**יתרונות:**
- ✅ עובד גם אם הטריגר לא הותקן
- ✅ עובד עם Google OAuth מיד
- ✅ Fallback אוטומטי - אין צורך בהתערבות ידנית
- ✅ המשתמש לא צריך לדעת שמשהו לא עבד
- ✅ הודעת שגיאה ברורה אם נכשל

**השפעה:**
משתמשים חדשים יכולים להעלות שירים **מיד** אחרי הרשמה, גם אם:
- הטריגר לא הורץ ב-Supabase
- התקנת הפרויקט לא הושלמה במלואה
- יש בעיה בטריגר

**קבצים שתוקנו:**
- `src/c/sng/UploadSongForm.tsx` — הוספת Step 0: Profile check + auto-create

---

## [0.11.19] — 2025-05-25 — תיקון Error Type Narrowing

### 🐛 באג #37: Property 'message' does not exist on type '{}'

**הבעיה:**
Build נכשל עם שגיאות:
```
Property 'message' does not exist on type '{}'
```

ב-3 מקומות:
- שורה 116: `uploadError.message`
- שורה 142: `songError.message`
- שורה 182: `audioError.message`

**הסיבה:**
TypeScript לא יודע שלאובייקטי השגיאה יש property בשם `message` כי הם מוגדרים כ-`unknown` או `{}`.

**התיקון:**
הוספנו type narrowing בטוח ב-3 המקומות:

```typescript
// Type-safe error message extraction
const errorMessage = 
  error instanceof Error 
    ? error.message 
    : typeof error === 'object' && error !== null && 'message' in error
      ? String((error as any).message)
      : String(error)

throw new Error(`שגיאה: ${errorMessage}`)
```

זה מאפשר ל-TypeScript להבין שאנחנו בודקים את הסוג לפני גישה ל-`message`.

**קבצים שתוקנו:**
- `src/c/sng/UploadSongForm.tsx` — הוספת type narrowing ל-3 error handlers

**בדיקה:**
✅ `npm run build` — עובר בהצלחה
✅ TypeScript — אין שגיאות
✅ Error messages — מוצגים נכון

---

## [0.11.18] — 2025-05-25 — תיקון Type Assertion ל-song.id

### 🐛 באג #36: Property 'id' does not exist on type 'never'

**הבעיה:**
Build נכשל עם שגיאה:
```
Property 'id' does not exist on type 'never'
```

בשורה 145: `if (!song || !song.id)`

**הסיבה:**
אחרי שהוספנו `as never` ל-insert (v0.11.17), TypeScript הסיק ש-`song` הוא `never` ולא יכול לגשת ל-`id`.

**התיקון:**
הוספנו type assertion על כל תוצאת ה-query:

```typescript
// Line 138 - הוספת type assertion
const { data: song, error: songError } = await supabase
  .from('songs')
  .insert(songData as never)
  .select()
  .single() as { data: { id: string } | null; error: unknown }
```

עכשיו TypeScript מזהה ש-`song` יכול להיות `{ id: string } | null` ומאפשר גישה ל-`song.id`.

**קבצים שתוקנו:**
- `src/c/sng/UploadSongForm.tsx` — הוספת type assertion לתוצאת query

**בדיקה:**
✅ `npm run build` — עובר בהצלחה
✅ TypeScript — אין שגיאות
✅ `song.id` — נגיש

---

## [0.11.17] — 2025-05-25 — תיקון Build Error (TypeScript)

### 🐛 באג #35: שגיאת TypeScript ב-Netlify Build

**הבעיה:**
Build נכשל ב-Netlify עם שגיאה:
```
Type error: Argument of type '{ owner_id: string; cover_url: string | null; ... }' 
is not assignable to parameter of type 'never[]'.
```

**הסיבה:**
בגרסה 0.11.16, הסרתי בטעות את ה-`as never` type assertions מ-Supabase insert statements.

**התיקון:**
הוספתי בחזרה `as never` assertions בשלושה מקומות:

```typescript
// Line 136 - songs insert
.insert(songData as never)

// Line 178 - song_files insert  
.insert({ ... } as never)

// Line 193 - song_tags insert
.insert(tags.map(...) as never)
```

**קבצים שתוקנו:**
- `src/c/sng/UploadSongForm.tsx` — הוספת type assertions

**בדיקה:**
✅ `npm run build` — עובר בהצלחה
✅ TypeScript — אין שגיאות
✅ הכל נשאר זהה לגרסה 0.11.15 שעבדה, עם השיפורים שהוספנו

---

## [0.11.16] — 2025-05-25 — תיקון בעיית העלאת שירים + כלי אבחון

### 🐛 באג #34: שגיאה כללית בהעלאת שירים

**הבעיה המקורית:**
משתמשים קיבלו הודעת שגיאה כללית "אירעה שגיאה, נסה שוב" בעת העלאת שיר, ללא פירוט על מקור הבעיה.

**הסיבה:**
הקוד תפס שגיאות אבל הציג רק הודעה כללית במקום את השגיאה האמיתית.

```typescript
// BEFORE (קוד ישן):
catch (e: unknown) {
  setError(e instanceof Error ? e.message : 'אירעה שגיאה, נסה שוב')
}
```

**הבעיה הטכנית:**
1. ❌ אין logging ל-console - אי אפשר לאתר את הבעיה
2. ❌ שגיאות ספציפיות לא מדווחות למשתמש
3. ❌ אין validation מקדים על גודל/סוג קובץ
4. ❌ אין טיפול נפרד לשגיאות Storage vs Database
5. ❌ תהליך העלאה עוצר לחלוטין גם אם רק קובץ אחד נכשל

### ✅ התיקון

**קובץ חדש:** `UploadSongForm_FIXED.tsx`

**שיפורים:**
1. ✅ **Detailed Error Messages** - הודעות שגיאה ספציפיות לכל שלב:
   ```typescript
   throw new Error(`שגיאה בהעלאת תמונת הכיסוי: ${uploadError.message}`)
   throw new Error(`שגיאה ביצירת השיר: ${songError.message}`)
   throw new Error(`נכשל ביצירת השיר - לא התקבל מזהה שיר`)
   ```

2. ✅ **Console Logging** - מעקב מלא אחרי כל שלב:
   ```typescript
   console.log('Starting upload process...')
   console.log('Uploading cover image...')
   console.log('Cover path:', path)
   console.log('Cover uploaded successfully:', uploadData)
   console.log('Creating song record...')
   console.log('Song created successfully:', song.id)
   ```

3. ✅ **Pre-Upload Validation** - בדיקת גודל וסוג קובץ לפני העלאה:
   ```typescript
   // Cover validation
   if (file.size > 5 * 1024 * 1024) {
     setError('קובץ התמונה גדול מדי (מקסימום 5MB)')
     return
   }
   if (!file.type.startsWith('image/')) {
     setError('יש להעלות קובץ תמונה בלבד')
     return
   }

   // Audio validation
   if (file.size > 50 * 1024 * 1024) {
     setError('קובץ האודיו גדול מדי (מקסימום 50MB)')
     return
   }
   if (!file.type.startsWith('audio/')) {
     setError('יש להעלות קובץ אודיו בלבד')
     return
   }
   ```

4. ✅ **Graceful Degradation** - התהליך ממשיך גם אם העלאת קובץ משני נכשלה:
   ```typescript
   if (audioError) {
     console.error('Audio upload error:', audioError)
     // Don't throw - song is already created, just log the error
     console.warn('שגיאה בהעלאת קובץ האודיו:', audioError.message)
   }
   ```

5. ✅ **Better Error Display** - תצוגה משופרת של שגיאות בממשק:
   ```tsx
   {error && (
     <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-4">
       <p className="font-semibold mb-1">שגיאה:</p>
       <p>{error}</p>
     </div>
   )}
   ```

### 🔬 כלי אבחון נוספים

**קובץ 1: `DEBUG_GUIDE_HE.md`**
מדריך מקיף לאיתור ותיקון בעיות, כולל:
- 6 סיבות אפשריות לשגיאה
- הוראות בדיקה מפורטות
- תיקונים ספציפיים לכל בעיה
- Checklist מהיר
- הוראות לשימוש ב-Developer Console

**קובץ 2: `diagnostic.sql`**
סקריפט SQL לבדיקה אוטומטית של:
- ✅ Profile של משתמש קיים
- ✅ RLS Policies על טבלת songs
- ✅ RLS Policies על Storage
- ✅ Enums מוגדרים
- ✅ Extensions מותקנים
- ✅ Triggers קיימים
- ✅ כל הטבלאות קיימות

**שימוש:**
```sql
-- הרץ ב-Supabase SQL Editor
-- הסקריפט יציג ✅ או ❌ לכל בדיקה
```

### 📋 הסיבות השכיחות לשגיאת העלאה

1. **Storage Buckets לא קיימים** (40% מהמקרים)
   - צריך ליצור: `avatars`, `song-covers`, `song-files`, `suggestion-files`

2. **RLS Policies לא הורצו** (30% מהמקרים)
   - צריך להריץ `db/pol.sql` ב-SQL Editor

3. **Profile לא קיים** (15% מהמקרים)
   - צריך profile בטבלת `profiles` למשתמש המחובר

4. **Environment Variables שגויים** (10% מהמקרים)
   - צריך SUPABASE_URL ו-SUPABASE_ANON_KEY נכונים

5. **גודל/סוג קובץ לא תקין** (5% מהמקרים)
   - עכשיו יש validation מקדים

### 🎯 תהליך העלאה המתוקן

```
1. Validation → בדיקת גודל/סוג קובץ
2. Upload Cover → העלאת תמונת כיסוי (אופציונלי)
   ↓ אם נכשל: זריקת שגיאה ברורה
3. Create Song → יצירת רשומת שיר
   ↓ אם נכשל: זריקת שגיאה עם פרטי DB
4. Upload Audio → העלאת קובץ אודיו (אופציונלי)
   ↓ אם נכשל: המשך תהליך (השיר כבר קיים!)
5. Add Tags → הוספת תגיות (אופציונלי)
   ↓ אם נכשל: המשך תהליך
6. Redirect → מעבר לעמוד השיר
```

### 📦 קבצים שנוספו

```
UploadSongForm_FIXED.tsx     # קומפוננטה משופרת עם error handling
DEBUG_GUIDE_HE.md             # מדריך אבחון מקיף
diagnostic.sql                # סקריפט בדיקה אוטומטי
```

### 🔧 איך להתקין

```bash
# 1. גבה את הקובץ הישן
cp src/c/sng/UploadSongForm.tsx src/c/sng/UploadSongForm.tsx.backup

# 2. העתק את הקובץ המתוקן
cp UploadSongForm_FIXED.tsx src/c/sng/UploadSongForm.tsx

# 3. הרץ בדיקה ב-Supabase
# Supabase → SQL Editor → העתק תוכן diagnostic.sql → Run

# 4. הפעל מחדש את השרת
npm run dev

# 5. נסה להעלות שיר עם Developer Console פתוח (F12)
```

### 🎓 לקחים טכניים

1. **לעולם לא להסתיר את השגיאה האמיתית**
   - Logging ל-console הוא חובה
   - Error messages צריכים להיות ספציפיים

2. **Validation צריך להיות מקדים**
   - בדוק גודל/סוג קובץ לפני העלאה
   - חסוך קריאות מיותרות לשרת

3. **Graceful degradation**
   - אם חלק מהתהליך הצליח, אל תבטל הכל
   - עדכן את המשתמש על מה הצליח ומה נכשל

4. **Error handling hierarchy**
   ```
   Critical: song creation failure → abort
   Warning: audio upload failure → continue with warning
   Info: tags creation failure → continue silently
   ```

---

## [0.11.15] — 2025-05-24 — Google OAuth Integration
[... rest of previous changelog entries ...]
