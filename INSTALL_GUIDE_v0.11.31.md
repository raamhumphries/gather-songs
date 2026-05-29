# מדריך התקנה והפעלה — Gather Songs v0.11.31

## 🚨 פעולה ידנית חובה אחרי פריסת הגרסה הזו

> **גרסה 0.11.31 כוללת מיגרציה אחת חדשה** — `db/m006_messages_realtime.sql`.
> בלעדיה הצ'אט יעבוד אחרי refresh, אבל הודעות נכנסות לא יופיעו "חי" אצל הצד השני.
> זוהי **המיגרציה היחידה** הנדרשת אם אתה משדרג מ-0.11.30. אם אתה משדרג
> מגרסה ישנה יותר, ודא קודם שהרצת את כל המיגרציות הקודמות (m003/m004/m005).

לאחר שהפרויקט מתפרס בהצלחה, יש מיגרציות שחייבים להריץ ידנית ב-Supabase SQL Editor.

### ⭐ גרסה 0.11.31 — הודעות עובדות + קלסטרינג + סימבולוגיה

#### צעד יחיד שדורש פעולה ב-Supabase

1. כנסי ל-Supabase Dashboard ← הפרויקט שלך
2. **SQL Editor → New query**
3. פתחי את `db/m006_messages_realtime.sql` במחשב, העתיקי את כל התוכן והדביקי
4. לחצי **Run**
5. בתחתית מסך התוצאות יופיעו שתי שורות verification:
   - שורה ראשונה: `schemaname=public, tablename=messages` — סימן שהטבלה
     צורפה ל-`supabase_realtime`
   - שורה שנייה: `relreplident=f` — סימן ש-REPLICA IDENTITY FULL הוגדר

הקובץ idempotent — בטוח להריץ אותו פעמיים.

**בלי השלב הזה:** האפליקציה תעלה, שליחת הודעות תעבוד, רשימת השיחות תעבוד —
אבל מי שמקבל הודעה חדשה לא יראה אותה עד שירענן את הדף. שדרוג ה-frontend
לבדו מספיק לתיקון הבאג של "שלח הודעה" ולתיקון הודעת ה-guest UX — ה-realtime
הוא רק שיפור חוויה.

#### למה צריך את זה

`MessagesClient.tsx` רשום עכשיו ל-`postgres_changes` על טבלת `messages`.
Supabase Realtime שולח אירועים רק על טבלאות שחברות ב-publication
`supabase_realtime` — והפצה זו ריקה כברירת מחדל. המיגרציה גם מגדירה
`REPLICA IDENTITY FULL` כדי שעמודת ה-filter (`recipient_id`) תועבר
ב-payload של ה-event.

### ⭐ גרסה 0.11.30 — מילות שיר + קבצים בתגובות (היסטורי)

אם אתה במעבר מ-0.11.29 או ישן יותר, הרץ קודם:

1. **`db/m004_song_lyrics.sql`** — עמודת `lyrics`. כולל `BEGIN/COMMIT`.
2. **`db/m005_suggestion_file_enum.sql`** — ערך `'file'` ב-enum.
   ⚠️ **הרץ קובץ זה לבדו, בלי לעטוף בטרנזקציה** — `ALTER TYPE ADD VALUE`
   לא יכול לרוץ בתוך `BEGIN/COMMIT`. הקובץ כבר כתוב כך.

שתי המיגרציות idempotent.

> אם זו סביבה חדשה לגמרי שמריצה את `db/schema.sql` מאפס — הוא כבר כולל את
> `lyrics` ואת הערך `'file'`, כך שאפשר לדלג על m004/m005.

### ⭐ גרסה 0.11.28 — תיקון הרשמה עם Google (אם עוד לא הורץ)

אם לא הרצת את התיקון מגרסה קודמת, הרץ קודם את `db/m003_fix_handle_new_user.sql`.

### הרצת migration `m002` ב-Supabase (התקנות ישנות)

1. כנסי ל-Supabase Dashboard ← הפרויקט שלך
2. **SQL Editor** ← **New query**
3. פתחי את הקובץ `db/m002_public_song_files_select.sql` במחשב שלך, העתיקי את כל התוכן והדביקי ב-SQL Editor
4. לחצי **Run**
5. וודאי שלא היו שגיאות — אם הצליח, תוצאת ה-query תהיה ריקה

הקובץ idempotent — אם הריצי אותו פעמיים, אין נזק.

**בלי השלב הזה:** ה-build יעבור, האפליקציה תעלה, אבל אורחים ינסו להאזין לשיר ויקבלו נגן ריק (האודיו לא ייטען). משתמשים רשומים לא יושפעו.

---

## 🎯 מה חדש בגרסה 0.11.31

### ✅ בעיות שתוקנו

**1. "שלח הודעה" במפה ובחיפוש שותפים לא הצליח להתחיל שיחה חדשה.**  
ה-popup קישר ל-`/inbox?to=<id>` אבל דף ה-inbox לא קרא את הפרמטר ו-
MessagesClient לא ידע לפתוח שיחה ללא הודעות קיימות. כעת הינבוקס שולף את
הפרופיל, פותח אותו כ"שיחה טיוטה" בסיידבר, ומאפשר שליחה ראשונה ישירות.

**2. אורח שלוחץ "התחבר/י ליצירת קשר" לא ראה הסבר עברי.**  
ה-`reason=contact` בכתובת התעלם כאשר לא היה גם `error=`. נוסף mapping של
`reason` → טקסט עברי, ובאנר ציאן אינפורמטיבי מעל טופס ההתחברות.

**3. סמני המפה היו מובחנים רק בצבע.**  
הוספנו צורות שונות לכל קטגוריה (עיגול / משושה / ריבוע מעוגל / מעוין /
מחומש) ואייקון SVG פנימי — צבע + צורה ביחד = נגישות לעיוורון צבעים.

### 🆕 פיצ'רים חדשים

- **Supabase Realtime על הודעות** — הצד המקבל רואה את ההודעה החדשה בלי
  refresh. דורש את המיגרציה `m006`.
- **קלסטרינג של סמני המפה** דרך `leaflet.markercluster` — אזורים צפופים
  (גוש דן, ירושלים) מתאחדים לעיגול אחד עם מספר; מתפצלים בהגדלה.
- **`zoomToShowLayer`** — לחיצה על יוצר ברשימת הצד מזיזה את המפה ופותחת
  את הקלאסטר שמכיל אותו אוטומטית.
- **תווית "לא נקרא" עם ספירה** בסיידבר של ההודעות; סימון "נקרא" אוטומטי
  בפתיחת thread.
- **מובייל**: רכיב ההודעות עכשיו עם 2-pane (רשימה/שיחה) במקום צד-בצד דחוס.

### 🔧 שינויי תלות

- **חדש**: `leaflet.markercluster@^1.5.3` + `@types/leaflet.markercluster@^1.5.5`
- ה-deploy הבא ב-Vercel/Netlify יריץ `npm install` ויביא אוטומטית.
- בסביבה מקומית: הרץ `npm install` אחרי משיכת הקוד החדש.

---

### 📋 הרשאות לפי סוג משתמש

| פעולה | אורח | משתמש רשום |
|---|---|---|
| צפייה בכל התוכן הפומבי | ✅ | ✅ |
| **האזנה לשירים (כולל קבצים)** | ✅ | ✅ |
| צפייה במפה ובפרופילים | ✅ | ✅ |
| דירוג שיר | ❌ אזהרה | ✅ |
| הוספת תגובה/הצעה | ❌ אזהרה | ✅ |
| **הורדת קובץ** | ❌ אזהרה | ✅ |
| שמירה למשמורים | ❌ אזהרה | ✅ |
| שליחת הודעה | ❌ אזהרה | ✅ |
| הופעה על המפה | ❌ אזהרה | ✅ |
| העלאת שיר | ❌ redirect | ✅ |

---

## 🩹 תיקונים מגרסאות קודמות (כלולים גם בגרסה זו)

### 🐛 תוקן (0.11.26): שגיאת type ב-`SetLocationModal.tsx`
הוספת `as never` לפיילוד של `.update()`, בעקבות תבנית הפרויקט הקיימת. כל 13 הקריאות לכתיבה בפרויקט עכשיו עקביות.

### 🐛 תוקן (0.11.25): שגיאת `useRef` ב-`MapSearch.tsx`
שונה ל-`useRef<NodeJS.Timeout | null>(null)` עבור תאימות עם `@types/react@19`.

### ⚠️ בעיית תצורה ידועה: התחברות Google
התחברות עם Google עובדת רק עבור בעל הפרויקט. **זו אינה בעיה בקוד** — זו בעיית תצורה ב-Google Cloud Console + Supabase Auth. ראה סעיף "פתרון בעיית Google OAuth" בסוף המדריך הזה.

---

## 🎉 פיצ'רים מגרסה 0.11.24

### מפת יוצרים משופרת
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
db/schema.sql      # טבלאות, enums, RLS policies, טריגר handle_new_user (כבר מתוקן)
db/m001.sql        # שינויי עמודות בטבלת songs
db/m002_public_song_files_select.sql   # האזנה לאורחים
db/m003_fix_handle_new_user.sql        # תיקון/חיזוק טריגר ההרשמה + backfill
db/pol.sql         # Storage bucket policies
```

**סדר הרצה:**
1. `schema.sql` — יוצר את כל הטבלאות (כולל הגרסה המתוקנת של `handle_new_user`)
2. `m001.sql` — עדכוני עמודות
3. `m002_…` — מאפשר האזנה לאורחים
4. `m003_…` — בטוח להריץ גם בהתקנה חדשה (idempotent); ה-backfill פשוט לא ימצא מה למלא
5. `pol.sql` — מגדיר storage policies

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

## 🔐 פתרון בעיית Google OAuth — "עובד רק לי, לא לאחרים"

אם התחברות עם Google עובדת רק עבור משתמש אחד (בדרך כלל בעל הפרויקט) ונכשלת עבור משתמשים אחרים — זו **לא בעיה בקוד**. זו בעיית תצורה בשלושה מקומות שצריך לסדר:

### שלב 1 — Google Cloud Console → OAuth Consent Screen

הסיבה הסבירה ביותר: ה-OAuth Consent Screen נמצא במצב **"Testing"**, ובמצב הזה רק משתמשים מאושרים יכולים להתחבר.

1. כנסי ל-https://console.cloud.google.com/
2. בחרי את הפרויקט הרלוונטי
3. **APIs & Services → OAuth consent screen**
4. בדקי את **Publishing status**:
   - **"Testing"** → הבעיה כאן
   - **"In Production"** → הבעיה במקום אחר (עברי לשלב 2)

#### אופציה א' — פתרון מהיר (עד 100 משתמשים)
- גללי ל-**Test users**
- לחצי **+ ADD USERS** והוסיפי כתובות אימייל

#### אופציה ב' — פרסום ה-App (מומלץ לפרודקשן)
- לחצי **PUBLISH APP**
- כיוון שה-scopes שלך הם רק `email`, `profile`, `openid` (לא רגישים), הפרסום **מיידי וללא Google Verification**
- מאותו רגע — כל משתמש Google בעולם יכול להתחבר

5. ודאי שמולאו השדות:
   - **Application home page**: הדומיין שלך (`https://gather-songs.com` או דומיין Netlify)
   - **Authorized domains**: הוסיפי את הדומיינים שלך

### שלב 2 — Google Cloud Console → Credentials

1. **APIs & Services → Credentials**
2. לחצי על ה-**OAuth 2.0 Client ID** של ה-Web Application

3. תחת **Authorized JavaScript origins** — חובה שיהיו:
   ```
   https://<supabase-project-ref>.supabase.co
   https://gather-songs.com
   https://your-site.netlify.app
   http://localhost:3000
   ```

4. תחת **Authorized redirect URIs** — חובה שיהיה:
   ```
   https://<supabase-project-ref>.supabase.co/auth/v1/callback
   ```
   ⚠️ זהו ה-callback של Supabase, **לא** של האתר שלך. ה-callback ב-Google חייב להצביע על Supabase.

### שלב 3 — Supabase Dashboard → Authentication → URL Configuration

1. **Supabase Dashboard** → הפרויקט שלך
2. **Authentication → URL Configuration**

3. **Site URL** — חייב להיות הדומיין הסופי של ה-production:
   ```
   https://gather-songs.com
   ```
   (לא localhost, לא URL זמני)

4. **Redirect URLs** — חייבים להיות כל הדומיינים שמהם מתבצעת התחברות:
   ```
   https://gather-songs.com/auth/callback
   https://gather-songs.com/**
   https://your-site.netlify.app/auth/callback
   https://your-site.netlify.app/**
   http://localhost:3000/auth/callback
   http://localhost:3000/**
   ```

   ⚠️ **חשוב במיוחד:** הקוד שולח `redirectTo: ${window.location.origin}/auth/callback`. אם הדומיין הזה לא ב-whitelist של Supabase — Supabase ידחה את ההתחברות.

### שלב 4 — Supabase Dashboard → Authentication → Providers → Google

1. ודאי ש-Google **מופעל** (toggle ירוק)
2. **Client ID** ו-**Client Secret** ממולאים מ-Google Cloud Console
3. ה-**Callback URL** המוצג כאן — זה ה-URL שצריך להופיע ב-Google Cloud Console תחת "Authorized redirect URIs"

### בדיקה — איך לאבחן את השגיאה המדויקת

אם משתמש אחר נתקל בבעיה, בקשי ממנו צילום מסך של השגיאה. כל שגיאה מצביעה על בעיה אחרת:

| הודעת השגיאה | המקור | מה לתקן |
|---|---|---|
| "Access blocked: ... has not completed the Google verification" | Google | OAuth Consent במצב Testing — עברי לשלב 1 |
| "Error 400: redirect_uri_mismatch" | Google | חסר redirect URI — עברי לשלב 2 |
| "redirected too many times" | Supabase | Redirect URLs לא מוגדרים — עברי לשלב 3 |
| מפנה ל-localhost במקום ל-production | Supabase | Site URL מוגדר ל-localhost — עברי לשלב 3 |
| "Invalid login URL" | Supabase | Site URL ריק או שגוי — עברי לשלב 3 |
| התחברות מצליחה אך לא חוזרת לאתר | Code/Supabase | בדקי שטבלת profiles נוצרת (ראה DEBUG_GUIDE_HE.md) |

### בדיקת ה-Trigger ב-Supabase

לאחר תיקון התצורה, כדאי לוודא שה-trigger `handle_new_user` שיוצר את ה-profile עובד גם עבור משתמשי Google. ב-Supabase Dashboard → SQL Editor הריצי:

```sql
SELECT id, email, raw_user_meta_data
FROM auth.users
ORDER BY created_at DESC
LIMIT 5;
```

לאחר מכן:

```sql
SELECT p.id, p.username, p.display_name, u.email
FROM profiles p
JOIN auth.users u ON u.id = p.id
ORDER BY p.created_at DESC
LIMIT 5;
```

אם משתמש מופיע ב-`auth.users` אבל לא ב-`profiles` — ה-trigger לא רץ, וזה מצביע על בעיה ב-SQL. ראה `db/schema.sql` לבדיקת ה-trigger `handle_new_user`.

---

## 📚 מסמכים נוספים

- `CHANGELOG.md` — היסטוריית שינויים
- `.ai-context.md` — זיכרון פרויקט למערכות AI
- `DEBUG_GUIDE_HE.md` — מדריך אבחון מפורט
- `db/schema.sql` — מבנה מסד הנתונים

---

**גרסה:** 0.11.31  
**תאריך עדכון:** 2026-05-28  
**מתחזק:** Gather Songs Team
