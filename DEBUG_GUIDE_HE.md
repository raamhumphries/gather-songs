# 🔍 איתור ותיקון בעיות העלאת שירים

## הבעיה שדיווחת
קיבלת הודעת שגיאה כללית: **"אירעה שגיאה, נסה שוב"**

## הסיבות האפשריות

### 1. ❌ Storage Buckets לא קיימים או לא מוגדרים כראוי
הפרויקט דורש 4 buckets ב-Supabase Storage:

| שם Bucket | סוג | תיאור |
|-----------|-----|-------|
| `avatars` | Public | תמונות פרופיל |
| `song-covers` | Public | תמונות כיסוי לשירים |
| `song-files` | Private | קבצי אודיו/וידאו מקוריים |
| `suggestion-files` | Private | קבצים מצורפים להצעות |

**בדיקה:**
1. היכנס ל-Supabase Dashboard
2. לך ל-Storage
3. ודא שכל 4 ה-buckets קיימים
4. ודא שה-buckets המסומנים כ-Public אכן מוגדרים כ-Public

**תיקון:**
אם חסר bucket או שהגדרה לא נכונה:
1. Storage → New bucket
2. צור את החסרים
3. הגדר Public/Private לפי הטבלה למעלה

---

### 2. ❌ RLS Policies על Storage לא הורצו
הקובץ `db/pol.sql` מכיל policies נדרשים לגישה ל-Storage.

**בדיקה:**
1. Supabase Dashboard → SQL Editor
2. הפעל Query: 
```sql
SELECT policyname, cmd 
FROM pg_policies 
WHERE schemaname = 'storage' 
  AND tablename = 'objects';
```

3. ודא שרואה policies בשם:
   - `avatars_select_public`
   - `avatars_insert_authenticated`
   - `song_covers_select_public`
   - `song_covers_insert_authenticated`
   - `song_files_select_authenticated`
   - `song_files_insert_authenticated`
   - `suggestion_files_insert_authenticated`

**תיקון:**
אם חסרים policies:
1. פתח את הקובץ `db/pol.sql`
2. העתק את כל התוכן
3. Supabase → SQL Editor → New query
4. הדבק והרץ

---

### 3. ❌ RLS Policies על טבלאות לא הורצו
הקובץ `db/schema.sql` מכיל את הטבלאות וה-RLS policies.

**בדיקה:**
1. Supabase Dashboard → SQL Editor
2. הפעל Query:
```sql
SELECT schemaname, tablename, policyname 
FROM pg_policies 
WHERE schemaname = 'public' 
  AND tablename IN ('songs', 'song_files', 'song_tags', 'profiles');
```

3. ודא שרואה policies כמו:
   - `songs_insert_own`
   - `songs_select`
   - `song_files_insert_own`

**תיקון:**
אם חסרים policies:
1. פתח את `db/schema.sql`
2. העתק **רק** את החלק של RLS Policies (מתחיל בשורה 416)
3. הדבק והרץ ב-SQL Editor

---

### 4. ❌ Profile לא קיים במערכת
המשתמש צריך profile בטבלת `profiles` כדי ליצור שירים.

**בדיקה:**
1. SQL Editor
2. הרץ:
```sql
SELECT id, username FROM profiles WHERE id = auth.uid();
```

3. אם מחזיר שורה ריקה = אין profile

**תיקון:**
הרץ:
```sql
INSERT INTO profiles (id, username) 
VALUES (auth.uid(), 'user_' || substr(auth.uid()::text, 1, 8))
ON CONFLICT (id) DO NOTHING;
```

---

### 5. ❌ משתנים סביבתיים חסרים או שגויים

**בדיקה:**
פתח `.env.local` וודא שיש:
```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

**תיקון:**
1. Supabase Dashboard → Settings → API
2. העתק:
   - Project URL → `NEXT_PUBLIC_SUPABASE_URL`
   - anon/public key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
3. הדבק ב-`.env.local`
4. הפעל מחדש את השרת: `npm run dev`

---

### 6. ❌ בעיית גודל קובץ או פורמט

הגבלות נוכחיות:
- תמונות: עד 5MB
- אודיו: עד 50MB

**בדיקה:**
נסה להעלות קובץ קטן יותר או פורמט שונה.

---

## 🛠️ הקובץ המתוקן

העליתי קובץ משופר: `UploadSongForm_FIXED.tsx`

**שיפורים:**
1. ✅ Error messages מפורטות ומדויקות
2. ✅ Console logging לכל שלב
3. ✅ Validation של גודל וסוג קובץ
4. ✅ הודעות שגיאה ספציפיות לכל בעיה
5. ✅ המשך תהליך גם אם העלאת אודיו נכשלה (לאחר יצירת השיר)

**איך להתקין:**
1. גבה את הקובץ הנוכחי:
```bash
cp src/c/sng/UploadSongForm.tsx src/c/sng/UploadSongForm.tsx.backup
```

2. העתק את הקובץ המתוקן:
```bash
cp UploadSongForm_FIXED.tsx src/c/sng/UploadSongForm.tsx
```

3. הפעל מחדש את השרת

---

## 🔬 איך לאתר את הבעיה האמיתית

1. **פתח את Developer Tools בדפדפן:**
   - Chrome/Edge: F12
   - Firefox: F12
   - Safari: Cmd+Option+I (Mac)

2. **לך לטאב Console**

3. **נסה להעלות שיר**

4. **צפה בהודעות:**
   - אם רואה "Cover upload error" → בעיה ב-Storage bucket
   - אם רואה "Song creation error" → בעיה ב-RLS או בטבלה
   - אם רואה "Audio upload error" → בעיה ב-Storage bucket
   - אם רואה "Tags creation error" → בעיה ב-RLS על song_tags

5. **העתק את השגיאה המלאה ושלח לי**

---

## 📋 Checklist לבדיקה מהירה

- [ ] כל 4 ה-Storage buckets קיימים
- [ ] Public/Private מוגדר נכון לכל bucket
- [ ] RLS Policies על Storage הורצו (`db/pol.sql`)
- [ ] RLS Policies על טבלאות הורצו (`db/schema.sql`)
- [ ] יש לי profile בטבלת profiles
- [ ] משתני הסביבה ב-`.env.local` נכונים
- [ ] השרת הופעל מחדש לאחר שינויים
- [ ] Console בדפדפן פתוח לבדיקת שגיאות

---

## 🎯 הפתרון המהיר ביותר

אם אתה רוצה פתרון מהיר:

1. **הרץ את כל הסכמה מחדש:**
```bash
# ב-Supabase SQL Editor:
# 1. פתח את db/schema.sql
# 2. העתק והדבק את כל התוכן
# 3. הרץ

# 4. פתח את db/pol.sql  
# 5. העתק והדבק את כל התוכן
# 6. הרץ
```

2. **ודא שיש לך profile:**
```sql
INSERT INTO profiles (id, username) 
VALUES (auth.uid(), 'my_username')
ON CONFLICT (id) DO NOTHING;
```

3. **החלף את הקובץ המתוקן:**
```bash
cp UploadSongForm_FIXED.tsx src/c/sng/UploadSongForm.tsx
```

4. **הפעל מחדש:**
```bash
npm run dev
```

5. **נסה שוב והסתכל ב-Console**

---

## 💡 אם עדיין לא עובד

שלח לי:
1. צילום מסך של השגיאה מה-Console (F12 → Console)
2. צילום מסך מ-Supabase Storage (רשימת buckets)
3. התוצאה של Query זה:
```sql
SELECT tablename, policyname 
FROM pg_policies 
WHERE schemaname = 'public' 
  AND tablename = 'songs';
```

ואני אעזור לך לאתר את הבעיה המדויקת! 🚀
