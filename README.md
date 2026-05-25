# 🎵 Gather Songs — מדריך התקנה מלא
גרסה 0.11.18 | Next.js 15 + Supabase + Vercel

> ✨ **גרסה זו כוללת תיקון חשוב:** שיפור מערכת העלאת שירים עם error handling מפורט וכלי אבחון.
> 📖 קרא את `DEBUG_GUIDE_HE.md` אם אתה נתקל בבעיות העלאה.

---

## שלב 1 — Supabase (בסיס הנתונים והאימות)

### 1.1 צור פרויקט
1. [supabase.com](https://supabase.com) → **New Project**
2. שם: `gather-songs` | Region: **West EU (Ireland)**
3. המתן ~2 דקות

### 1.2 הרץ את הסכמה
**SQL Editor → New query** → פתח `db/schema.sql` → העתק הכל → **Run**

### 1.3 צור Storage Buckets
**Storage → New bucket** — צור 4 buckets:

| שם | Public |
|---|---|
| `avatars` | ✅ כן |
| `song-covers` | ✅ כן |
| `song-files` | ❌ לא |
| `suggestion-files` | ❌ לא |

### 1.4 הרץ Storage Policies
**SQL Editor → New query** → פתח `db/pol.sql` → **Run**

### 1.5 הפעל Google OAuth
**Authentication → Providers → Google → Enable**

ליצור credentials:
1. [console.cloud.google.com](https://console.cloud.google.com) → New Project → `gather-songs`
2. **APIs & Services → OAuth consent screen → External → Create**
3. **Credentials → Create Credentials → OAuth Client ID → Web Application**
4. **Authorized redirect URIs:**
   ```
   https://[PROJECT-REF].supabase.co/auth/v1/callback
   ```
   (PROJECT-REF = Supabase → Settings → General → Project ID)
5. שמור → העתק **Client ID** + **Client Secret** → חזור ל-Supabase → Google Provider → הכנס → **Save**

### 1.6 Redirect URLs
**Authentication → URL Configuration:**
- **Site URL:** `https://gather-songs.com`
- **Redirect URLs** (הוסף את שניהם):
  ```
  https://gather-songs.com/auth/callback
  http://localhost:3000/auth/callback
  ```

### 1.7 שמור את מפתחות ה-API
**Settings → API:**
- **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
- **anon public** → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- **service_role** → `SUPABASE_SERVICE_ROLE_KEY` ⚠️ סודי

---

## שלב 2 — GitHub

### 2.1 צור Repository
[github.com/new](https://github.com/new) → שם: `gather-songs` → **Private** → **Create**

### 2.2 העלה את הקוד
פתח Terminal בתיקיית הפרויקט:
```bash
git init
git add .
git commit -m "Initial commit - Gather Songs v0.4.0"
git remote add origin https://github.com/USERNAME/gather-songs.git
git branch -M main
git push -u origin main
```

---

## שלב 3 — Netlify

### 3.1 צור חשבון
[netlify.com](https://netlify.com) → **Sign up with GitHub**

### 3.2 יבא פרויקט
**Add new site → Import an existing project → GitHub → בחר `gather-songs`**

Netlify יזהה אוטומטית Next.js. אל תשנה הגדרות build.

### 3.3 הוסף משתני סביבה
**לפני Deploy** — גלול ל-**Environment variables → Add variable:**

| Key | Value | מאיפה |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | `https://xxxx.supabase.co` | Supabase → Settings → API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `eyJhbGci...` | Supabase → Settings → API |
| `SUPABASE_SERVICE_ROLE_KEY` | `eyJhbGci...` | Supabase → Settings → API |

### 3.4 Deploy
לחץ **Deploy gather-songs** → המתן 3-5 דקות.

תקבל URL: `https://gather-songs-abc123.netlify.app`

### 3.5 עדכן Redirect URL ב-Supabase
Supabase → Authentication → URL Configuration → הוסף:
```
https://gather-songs-abc123.netlify.app/auth/callback
```

### 3.6 חבר דומיין מותאם
**Netlify → Site settings → Domain management → Add custom domain → `gather-songs.com`**

בספק הדומיין שלך:

**אפשרות א׳ (מומלץ) — Nameservers:**
Netlify יתן 4 nameservers. עדכן אותם אצל ספק הדומיין.

**אפשרות ב׳ — DNS Records:**
```
A     @    [Netlify IP]
CNAME www  [your-site].netlify.app
```

SSL אוטומטי — עד 24 שעות.

### 3.7 עדכן Site URL
אחרי חיבור הדומיין — Supabase → Authentication → URL Configuration:
- **Site URL:** שנה ל-`https://gather-songs.com`

---

## שלב 4 — בדיקה מקומית (אופציונלי)

```bash
# צור .env.local
cp .env.local.example .env.local
# מלא את הערכים

npm install
npm run dev
# → http://localhost:3000
```

---

## Deploy אוטומטי (אחרי setup)

כל push ל-GitHub מפעיל deploy אוטומטי:
```bash
git add .
git commit -m "תיאור השינוי"
git push
```

---

## מפת הדפים

| URL | תיאור | דרוש כניסה |
|---|---|---|
| `/` | דף בית + שירים אחרונים | ❌ |
| `/songs` | גלה שירים עם פילטרים | ❌ |
| `/songs/[id]` | שיר + נגן + הצעות | ❌ |
| `/songs/new` | העלאת שיר | ✅ |
| `/songs/[id]/edit` | עריכת שיר | ✅ בעלים |
| `/net` | חיפוש שותפי יצירה | ❌ |
| `/map` | מפת יוצרים | ❌ |
| `/write` | עורך טיוטות | ✅ |
| `/dash` | דשבורד אישי | ✅ |
| `/mine` | השירים שלי | ✅ |
| `/favs` | שמורים | ✅ |
| `/inbox` | הודעות | ✅ |
| `/deals` | מדריך חוזים A-E | ❌ |
| `/pro/[username]` | פרופיל יוצר | ❌ |
| `/pro/[username]/edit` | עריכת פרופיל | ✅ |
| `/about` | אודות | ❌ |
| `/tos` | תנאי שימוש | ❌ |
