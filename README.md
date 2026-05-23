# 🎵 Gather Songs — מדריך התקנה מלא

## סקירה כללית
אתר לשיתוף שירים ושיתוף פעולה בין יוצרי מוזיקה ישראלים.
- **Next.js 15** (React 19, App Router)
- **Supabase** (אימות, בסיס נתונים, אחסון)
- **TypeScript + Tailwind CSS**
- **Leaflet** (מפת יוצרים)

---

## שלב 1 — הכנת Supabase (Backend)

### 1.1 צור פרויקט חדש
1. לך ל-[supabase.com](https://supabase.com) → **Sign In** → **New Project**
2. תן שם: `gather-songs`
3. בחר סיסמה חזקה לבסיס הנתונים (שמור אותה!)
4. בחר Region: `West EU (Ireland)` (הכי קרוב לישראל)
5. לחץ **Create new project** — המתן ~2 דקות

### 1.2 הרץ את ה-Schema (טבלאות)
1. בפרויקט Supabase לך ל: **SQL Editor** (בתפריט שמאלי)
2. לחץ **New query**
3. פתח את הקובץ `supabase/schema.sql` (מהקבצים שקיבלת)
4. העתק את כל התוכן ← הדבק בחלון ה-SQL ← לחץ **Run** (Ctrl+Enter)
5. אמור לראות: `Success. No rows returned`

### 1.3 צור Storage Buckets (אחסון קבצים)
לך ל: **Storage** בתפריט שמאלי → **New bucket** — צור 4 buckets:

| שם | Public? |
|---|---|
| `avatars` | ✅ כן |
| `song-covers` | ✅ כן |
| `song-files` | ❌ לא |
| `suggestion-files` | ❌ לא |

### 1.4 הרץ Storage Policies
1. חזור ל-**SQL Editor** → **New query**
2. פתח קובץ `supabase/storage-policies.sql`
3. העתק הכל, הדבק, לחץ **Run**

### 1.5 הפעל Google OAuth
1. לך ל: **Authentication** → **Providers** → **Google**
2. לחץ **Enable**
3. עכשיו תצטרך **Google Client ID** ו-**Client Secret**:

**ליצור Google OAuth credentials:**
1. לך ל: [console.cloud.google.com](https://console.cloud.google.com)
2. צור פרויקט חדש (או בחר קיים)
3. ל: **APIs & Services** → **OAuth consent screen** → **External** → **Create**
4. מלא שם האפליקציה ואימייל
5. ל: **Credentials** → **Create Credentials** → **OAuth Client ID**
6. בחר **Web Application**
7. ב-**Authorized redirect URIs** הוסף:
   ```
   https://[YOUR-SUPABASE-PROJECT-REF].supabase.co/auth/v1/callback
   ```
   (את ה-URL תמצא ב-Supabase → Settings → API → Project URL)
8. שמור → קבל **Client ID** ו-**Client Secret**
9. הכנס אותם ב-Supabase → Authentication → Providers → Google

### 1.6 הגדר Redirect URLs
ב-Supabase: **Authentication** → **URL Configuration**
- **Site URL**: `https://gather-songs.com`
- **Redirect URLs** — הוסף:
  ```
  https://gather-songs.com/auth/callback
  http://localhost:3000/auth/callback
  ```

### 1.7 קח את מפתחות ה-API
**Settings** → **API**:
- **Project URL** → זהו `NEXT_PUBLIC_SUPABASE_URL`
- **anon public** → זהו `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- **service_role** → זהו `SUPABASE_SERVICE_ROLE_KEY` (שמור בסוד!)

---

## שלב 2 — העלאה ל-GitHub

### 2.1 צור חשבון GitHub (אם אין)
לך ל-[github.com](https://github.com) → Sign up (חינם)

### 2.2 צור Repository חדש
1. [github.com/new](https://github.com/new)
2. Repository name: `gather-songs`
3. **Private** (מומלץ)
4. לחץ **Create repository**

### 2.3 העלה את הקבצים
פתח Terminal (Mac: Command+Space → "Terminal" | Windows: PowerShell)

```bash
# היכנס לתיקיית הפרויקט (שינה את הנתיב לפי המיקום שלך)
cd /path/to/gather-songs

# אתחל Git
git init
git add .
git commit -m "Initial commit - Gather Songs"

# חבר ל-GitHub (החלף USERNAME בשם המשתמש שלך)
git remote add origin https://github.com/USERNAME/gather-songs.git
git branch -M main
git push -u origin main
```

---

## שלב 3 — Deploy ב-Vercel

### 3.1 צור חשבון Vercel
[vercel.com](https://vercel.com) → **Sign Up with GitHub** (מחבר אוטומטית)

### 3.2 יבא את הפרויקט
1. Dashboard → **Add New Project**
2. בחר את `gather-songs` מ-GitHub
3. לחץ **Import**

### 3.3 הוסף משתני סביבה
לפני הלחיצה **Deploy**, לחץ **Environment Variables** והוסף:

| Key | Value |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | https://xxxxx.supabase.co |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | eyJhbGci... |
| `SUPABASE_SERVICE_ROLE_KEY` | eyJhbGci... |

4. לחץ **Deploy** — המתן ~3 דקות

### 3.4 חבר את הדומיין
1. ב-Vercel: **Settings** → **Domains**
2. הוסף: `gather-songs.com`
3. Vercel יתן לך שני records להוסיף ב-DNS:

בספק הדומיין שלך (Namecheap / GoDaddy / etc.) הוסף:
- `A Record` לכתובת ה-IP שנתן Vercel
- `CNAME Record` לפי ההוראות

---

## שלב 4 — בדיקה מקומית (אופציונלי)

### 4.1 הכנת .env.local
בתיקיית הפרויקט, צור קובץ `.env.local`:
```env
NEXT_PUBLIC_SUPABASE_URL=https://xxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGci...
SUPABASE_SERVICE_ROLE_KEY=eyJhbGci...
```

### 4.2 התקן והרץ
```bash
npm install
npm run dev
```
פתח [http://localhost:3000](http://localhost:3000)

---

## מבנה הדפים

| URL | תיאור |
|---|---|
| `/` | דף הבית |
| `/songs` | גלה שירים עם פילטרים |
| `/songs/[id]` | דף שיר עם נגן |
| `/songs/upload` | העלאת שיר חדש |
| `/songs/[id]/edit` | עריכת שיר |
| `/dashboard` | דשבורד אישי |
| `/my-songs` | השירים שלי |
| `/saved` | שירים שמורים |
| `/messages` | הודעות |
| `/map` | מפת יוצרים |
| `/contracts` | מדריך חוזים |
| `/profile/[username]` | פרופיל יוצר |
| `/about` | אודות |
| `/terms` | תנאי שימוש |

---

## תמיכה ועזרה

אם משהו לא עובד, שלח screenshot של השגיאה ואענה לך.
