# מדריך התקנה והפעלה — Gather Songs v0.11.24

## 🎉 מה חדש בגרסה זו?

### מפת יוצרים משופרת
גרסה 0.11.24 מביאה שיפור משמעותי למפת היוצרים עם:
- ✅ סינון מתקדם לפי תגיות מומחיות ו"מחפש/ת"
- ✅ חיפוש ערים וכתובות ישראליות
- ✅ קביעת מיקום עם click על המפה
- ✅ markers צבעוניים לפי קטגוריית מומחיות
- ✅ popups משופרים עם כל הפרטים
- ✅ הגבלת יצירת קשר למשתמשים מחוברים בלבד

---

## 📦 התקנה

### דרישות מקדימות
- Node.js 18+ 
- npm או yarn
- חשבון Supabase (ראה הוראות למטה)

### שלב 1: שכפול הפרויקט
```bash
# אם זה פרויקט חדש
git clone <repository-url>
cd gather-songs-v0.11.24

# או: אם אתה מעדכן מגרסה קודמת
# פשוט תחליף את התיקייה הקיימת בתוכן של v0.11.24
```

### שלב 2: התקנת תלויות
```bash
npm install
```

### שלב 3: הגדרת משתני סביבה

צור קובץ `.env.local` בשורש הפרויקט:

```bash
# Supabase Configuration
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=

# (Optional) Service Role Key - רק לשימוש server-side
SUPABASE_SERVICE_ROLE_KEY=
```

**איך למצוא את הערכים:**
1. היכנס ל-Supabase Dashboard שלך
2. בחר את הפרויקט
3. לך ל-Settings → API
4. העתק:
   - `Project URL` → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon public` → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role` → `SUPABASE_SERVICE_ROLE_KEY` (אופציונלי)

⚠️ **אזהרה:** אל תשתף את ה-service_role key בקוד client-side!

### שלב 4: הגדרת Database

אם זו התקנה ראשונה, הרץ את סקריפטי ה-SQL הבאים ב-Supabase SQL Editor:

```bash
db/schema.sql      # טבלאות, enums, RLS policies
db/m001.sql        # טריגר ליצירת profile אוטומטי
db/pol.sql         # Storage bucket policies
```

**סדר הרצה:**
1. `schema.sql` — יוצר את כל הטבלאות
2. `m001.sql` — מוסיף טריגר
3. `pol.sql` — מגדיר storage policies

### שלב 5: יצירת Storage Buckets

צור 4 buckets ב-Supabase Storage:

| Bucket Name | Public/Private |
|-------------|----------------|
| `avatars` | Public |
| `song-covers` | Public |
| `song-files` | Private |
| `suggestion-files` | Private |

**איך ליצור bucket:**
1. Supabase Dashboard → Storage
2. לחץ "New bucket"
3. הזן את השם
4. בחר Public/Private
5. לחץ "Create bucket"

### שלב 6: הרצת הפרויקט

```bash
# Development mode
npm run dev

# פתח דפדפן ב
http://localhost:3000
```

---

## 🗺️ שימוש במפת היוצרים

### כמשתמש רגיל (Guest)
1. גלוש ל-`/map`
2. צפה במפה עם כל היוצרים
3. לחץ על "סינון יוצרים" כדי לסנן לפי תגיות
4. השתמש בתיבת החיפוש כדי למצוא עיר ספציפית
5. לחץ על marker כדי לראות פרטי יוצר
6. **הגבלה:** לא ניתן לשלוח הודעות ללא התחברות

### כמשתמש מחובר
1. כל הפיצ'רים של Guest
2. **שלח הודעה:** לחץ על "שלח הודעה" בpopup
3. **קבע מיקום:** לחץ בכל מקום על המפה
   - נפתח modal לאישור
   - המערכת מציגה כתובת משוערת
   - ערוך את התיאור אם רצונך
   - לחץ "שמור מיקום"
4. **הופע במפה:** אחרי קביעת מיקום, אתה מופיע אוטומטית

---

## 🔧 פתרון בעיות נפוצות

### המפה לא נטענת
```bash
# בדוק שהתקנת את leaflet
npm list leaflet
# אם לא מותקן:
npm install leaflet @types/leaflet
```

### שגיאת "Cannot read property 'lat' of undefined"
- וודא ש-`map_lat` ו-`map_lng` לא null בפרופיל
- בדוק ש-query במפה כולל `.not('map_lat', 'is', null)`

### Markers לא מופיעים
1. בדוק שיש יוצרים עם:
   - `map_lat` ו-`map_lng` לא null
   - `show_on_map = true`
2. פתח Developer Console (F12) לשגיאות

### חיפוש מיקום לא עובד
- וודא חיבור לאינטרנט (Nominatim API חיצוני)
- בדוק שאין חסימה של CORS
- נסה לחפש "תל אביב" או "ירושלים" כבדיקה

### לא ניתן לשמור מיקום
1. וודא שאתה מחובר
2. בדוק RLS policies על טבלת `profiles`:
```sql
-- הרץ ב-SQL Editor
SELECT * FROM pg_policies WHERE tablename = 'profiles';
```
3. וודא שיש לך policy לUPDATE:
```sql
CREATE POLICY "profiles_update_own"
  ON profiles FOR UPDATE
  USING (auth.uid() = id);
```

---

## 🎨 התאמה אישית

### שינוי צבעי Markers
ערוך את הפונקציה `getMarkerColor` ב-`src/c/map/CreatorMap.tsx`:

```typescript
function getMarkerColor(tags: string[]): string {
  // הוסף קטגוריות משלך
  const categories = {
    myCategory: ['תגית1', 'תגית2'],
  }
  
  if (tags.some((t) => categories.myCategory.some((c) => t.includes(c))))
    return 'linear-gradient(135deg, #FF0000, #00FF00)' // הצבע שלך
  
  // ...
}
```

### שינוי תוכן Popup
ערוך את `popupContent` ב-`CreatorMap.tsx`:

```typescript
const popupContent = `
  <div>
    // הוסף תוכן משלך כאן
  </div>
`
```

### שינוי מיקום ברירת המחדל
ערוך ב-`CreatorMap.tsx`:

```typescript
const map = L.map(mapRef.current!, {
  center: [32.0853, 34.7818], // תל אביב
  zoom: 12, // zoom יותר קרוב
})
```

---

## 📊 APIs בשימוש

### Nominatim (OpenStreetMap)
- **Search:** `https://nominatim.openstreetmap.org/search`
- **Reverse:** `https://nominatim.openstreetmap.org/reverse`
- **Rate Limit:** 1 request/second (debounced ב-300ms)
- **חינמי:** אין צורך ב-API key

**Usage Policy:**
- מוקד ישראל: `countrycodes=il`
- תוצאות בעברית: `Accept-Language: he`
- נימוס: Debouncing למניעת spam

---

## 🚀 Deploy ל-Production

### Vercel (מומלץ)
```bash
# התחבר ל-Vercel
npm install -g vercel
vercel login

# Deploy
vercel

# הגדר Environment Variables ב-Vercel Dashboard:
# Settings → Environment Variables
# הוסף:
# - NEXT_PUBLIC_SUPABASE_URL
# - NEXT_PUBLIC_SUPABASE_ANON_KEY
```

### Netlify
```bash
# התקן Netlify CLI
npm install -g netlify-cli
netlify login

# Deploy
netlify deploy --prod

# הגדר Environment Variables ב-Netlify Dashboard
```

---

## 📞 תמיכה

### בעיות ידועות
ראה `CHANGELOG.md` לרשימה מלאה של תיקונים והבעיות הידועות.

### דיווח על באג
1. פתח Developer Console (F12)
2. העתק את הודעת השגיאה
3. צור Issue ב-GitHub עם:
   - תיאור הבעיה
   - צעדים לשחזור
   - הודעת שגיאה מה-console
   - דפדפן ו-OS

### תכונות חדשות
רעיונות לעתיד:
- Clustering של markers
- Heat map לפי תגיות
- Custom marker icons
- GPS location sharing
- Search by radius
- Saved favorites on map

---

## 📚 מסמכים נוספים

- `CHANGELOG.md` — היסטוריית שינויים
- `.ai-context.md` — זיכרון פרויקט למערכות AI
- `DEBUG_GUIDE_HE.md` — מדריך אבחון מפורט
- `db/schema.sql` — מבנה מסד הנתונים

---

**גרסה:** 0.11.24  
**תאריך עדכון:** 2025-05-25  
**מתחזק:** Gather Songs Team
