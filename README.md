# 🎵 Gather Songs — מדריך התקנה מלא
גרסה 0.11.35 | Next.js 15 + Supabase + **Cloudflare Workers (OpenNext)**

> ✨ **עדכון 0.11.35:** מפת היוצרים (`/map`) קיבלה רקע **בהיר** (במקום הכהה), והסמן של המיקום שלך נעשה ייחודי ויזואלית מכל שאר היוצרים (סמן גדול עם הילה פועמת, טבעת לבנה ותווית "אני", תמיד גלוי מחוץ ל-cluster). שינוי ויזואלי בצד הלקוח בלבד — **אין מיגרציות ואין פעולה ידנית**.
> 🚨 **הוטפיקס 0.11.34:** אם פרסת את 0.11.33 וקיבלת `ERROR Could not find compiled Open Next config` ב-deploy — זה לא באג בקוד, זו הוראת dashboard חסרה. ב-Cloudflare Workers Builds (האינטגרציה של Git מהדשבורד), צריך לשנות את **Build command** מ-`npm run build` ל-**`npx opennextjs-cloudflare build`**. הסבר מלא עם screenshots מילוליים ב-`INSTALL_GUIDE_v0.11.35.md` בראש המסמך. הקובץ `package.json` עכשיו מכיל גם `npm run build:cloudflare` כקיצור דרך.
> ✨ **רקע (0.11.33):** הפלטפורמה עברה מ-Netlify ל-Cloudflare Workers דרך `@opennextjs/cloudflare` (ה-adapter הרשמי המומלץ של Cloudflare ל-Next.js, GA פברואר 2026). הקוד עצמו לא השתנה — רק קונפיגורציית ה-deploy.
> 📖 קרא את `DEBUG_GUIDE_HE.md` אם אתה נתקל בבעיות העלאה.

---

## שלב 1 — Supabase (בסיס הנתונים והאימות)

### 1.1 צור פרויקט
1. [supabase.com](https://supabase.com) → **New Project**
2. שם: `gather-songs` | Region: **West EU (Ireland)**
3. המתן ~2 דקות

### 1.2 הרץ את הסכמה
**SQL Editor → New query** → פתח `db/schema.sql` → העתק הכל → **Run**

### 1.3 הרץ מיגרציות
לאחר הסכמה, הריצי **בנפרד** את כל קבצי `db/m*.sql` לפי הסדר (התקנה חדשה לחלוטין: רק `m003`+`m006`+`m007`+`m008`; שדרוג מ-0.11.31: רק `m007`+`m008`):

| קובץ | מטרה |
|---|---|
| `m001.sql` | טריגר `handle_new_user` (פרופיל אוטומטי) |
| `m002_public_song_files_select.sql` | אורחים יכולים להאזין לשירים ציבוריים |
| `m003_fix_handle_new_user.sql` | תיקון `search_path` קריטי לטריגר |
| `m004_song_lyrics.sql` | עמודת `lyrics` בטבלת שירים |
| `m005_suggestion_file_enum.sql` | ערך `file` ב-enum תגובות |
| `m006_messages_realtime.sql` | Realtime לטבלת הודעות (0.11.31) |
| **`m007_message_notification_trigger.sql`** | **חדש 0.11.32** — יוצר התראה אוטומטית בכל הודעה |
| **`m008_notifications_realtime.sql`** | **חדש 0.11.32** — Realtime לטבלת התראות |

> כל המיגרציות idempotent — בטוח להריץ אותן שוב בסביבה קיימת.

### 1.4 צור Storage Buckets
**Storage → New bucket** — צור 4 buckets:

| שם | Public |
|---|---|
| `avatars` | ✅ כן |
| `song-covers` | ✅ כן |
| `song-files` | ❌ לא |
| `suggestion-files` | ❌ לא |

### 1.5 הרץ Storage Policies
**SQL Editor → New query** → פתח `db/pol.sql` → **Run**

### 1.6 הפעל Google OAuth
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

### 1.7 Redirect URLs
**Authentication → URL Configuration:**
- **Site URL:** `https://gather-songs.com`
- **Redirect URLs** (הוסף את שניהם):
  ```
  https://gather-songs.com/auth/callback
  http://localhost:3000/auth/callback
  ```

### 1.8 שמור את מפתחות ה-API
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

## שלב 3 — Cloudflare Workers (Deploy)

> סעיף זה הוא **תקציר**. ההוראות המלאות, מסך-מסך, נמצאות ב-`INSTALL_GUIDE_v0.11.35.md`.

### 3.1 צור Worker
[dash.cloudflare.com](https://dash.cloudflare.com) → **Workers & Pages → Create → Workers (לא Pages!) → Name: `gather-songs`**

### 3.2 הוסף משתני סביבה ב-Worker
**Settings → Variables and Secrets → Add:**

| Key | Type | Value |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Variable | `https://xxxx.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Variable | `eyJhbGci...` (anon key) |
| `SUPABASE_SERVICE_ROLE_KEY` | **Secret** | `eyJhbGci...` (service role, אופציונלי) |

### 3.3 הוסף 4 secrets ב-GitHub
**GitHub repo → Settings → Secrets and variables → Actions:**

| Secret | מאיפה |
|---|---|
| `CLOUDFLARE_API_TOKEN` | dash.cloudflare.com/profile/api-tokens → "Edit Cloudflare Workers" |
| `CLOUDFLARE_ACCOUNT_ID` | Cloudflare → Workers & Pages → סיידבר ימני |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Settings → API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Settings → API |

### 3.4 Deploy

**אם הגדרת אינטגרציית Git ב-Cloudflare dashboard ("Workers Builds")** — שנה את **Build command** ל-`npx opennextjs-cloudflare build` (לא `npm run build`). זה הכי חשוב — בלי זה ה-deploy יתפוצץ עם `ERROR Could not find compiled Open Next config`. הסבר מלא ב-INSTALL_GUIDE.

**אם משתמש ב-GitHub Actions בלבד** — דחיפה ל-`main` מפעילה אוטומטית את ה-workflow `.github/workflows/deploy-cloudflare.yml` שעושה הכל נכון. אין הגדרות לשנות.

אחרי 2-3 דקות תקבל URL:

```
https://gather-songs.<your-account>.workers.dev
```

חלופה ל-deploy ידני מהמחשב: `wrangler login` חד-פעמי, ואז `npm run deploy` בכל פעם.

### 3.5 עדכן Redirect URL ב-Supabase
Supabase → Authentication → URL Configuration → הוסף את כתובת ה-Worker:
```
https://gather-songs.<your-account>.workers.dev/auth/callback
```

### 3.6 חבר דומיין מותאם
**Workers → gather-songs → Settings → Domains & Routes → Add Custom Domain → `gather-songs.com`**

Cloudflare יטפל אוטומטית ב-DNS אם הדומיין כבר ב-Cloudflare. אחרת:
```
CNAME @   gather-songs.<your-account>.workers.dev
```

SSL אוטומטי.

### 3.7 עדכן Site URL
Supabase → Authentication → URL Configuration:
- **Site URL:** `https://gather-songs.com`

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
