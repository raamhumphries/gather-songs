# מדריך התקנה והפעלה — Gather Songs v0.11.35

## ✨ עדכון 0.11.35 — מפת יוצרים: רקע בהיר + סמן "אני" ייחודי

> **גרסה זו היא שינוי ויזואלי בלבד בצד הלקוח. אין מיגרציות DB, אין שינוי
> בקונפיגורציית ה-deploy, ואין שום פעולה ידנית נדרשת.**
>
> מה השתנה במפת היוצרים (`/map`):
> 1. מפת הרקע (tiles) הוחלפה מסגנון כהה (CartoDB `dark_all`) לסגנון **בהיר**
>    (`light_all`) — רחובות וערים בישראל קריאים הרבה יותר.
> 2. הסמן של **המיקום שלך** עכשיו שונה ויזואלית מכל שאר היוצרים — גם אם
>    ליוצר אחר יש בדיוק אותן תגיות/מומחיות: סמן גדול יותר עם הילה פועמת,
>    טבעת לבנה, גרדיאנט מותג קבוע ותווית "אני". הוא גם נשאר תמיד גלוי
>    (מחוץ ל-cluster). נוספה גם שורת מקרא "המיקום שלי".
>
> פשוט משכו את הקוד ופרסו כרגיל — אין מה להגדיר.

---

## 🚨 הוטפיקס 0.11.34 — תיקון Build command ב-Cloudflare Workers Builds

> **אם פרסת את 0.11.33 וקיבלת שגיאה ב-deploy:**
> ```
> OpenNext project detected, calling `opennextjs-cloudflare deploy`
> ERROR Could not find compiled Open Next config, did you run the build command?
> ```
> זה לא באג בקוד — זה הוראת dashboard שלא הייתה מספיק ברורה ב-0.11.33.
>
> **פעולה ידנית חובה (10 שניות):**
> 1. dash.cloudflare.com → Workers & Pages → **gather-songs** → **Settings → Build**
> 2. בשדה **Build command** למחוק `npm run build` ולהזין:
>    ```
>    npx opennextjs-cloudflare build
>    ```
>    (חלופה זהה: `npm run build:cloudflare` — סקריפט חדש שנוסף ב-package.json)
> 3. **Deploy command** נשאר ברירת מחדל: `npx wrangler deploy`
> 4. Save → Trigger a new deploy (Push commit חדש, או "Retry deployment" על הכושל)
>
> **למה זה קרה:** Workers Builds מריץ build ו-deploy בשני שלבים נפרדים.
> בעוד `next build` יוצר `.next/`, פקודת ה-deploy (`wrangler deploy`)
> מצפה ל-`.open-next/` — תוצר של `opennextjs-cloudflare build`. בלי
> שמשתמשים בפקודה המורחבת, השלב הראשון לא מייצר את מה שהשלב השני
> מחפש. הוראת ה-INSTALL_GUIDE של 0.11.33 הניחה את שיטת GitHub Actions
> (שם הפקודה כתובה ב-yml ומבוצעת נכון); ההזהרה הזו מתקנת את המסלול
> של Workers Builds.

---

## 🚨 פעולה ידנית חובה בגרסה הזו — מעבר ל-Cloudflare

> **גרסה 0.11.33 משנה את פלטפורמת ה-deploy מ-Netlify ל-Cloudflare Workers**
> דרך `@opennextjs/cloudflare`. **אין מיגרציות סכמה חדשות** ב-DB —
> Supabase נשאר זהה.
>
> אם אתה משדרג מ-0.11.32: מה שצריך זה רק הקטע הזה (Cloudflare).
> אם אתה משדרג מ-0.11.31 או ישן יותר: יש גם מיגרציות m007/m008 ל-Supabase
> (פירוט בהמשך).

לאחר הקריאה של הפרויקט, יש שני בלוקים של עבודה:
- **בלוק A** — הגדרות Cloudflare + GitHub Secrets (חובה רק אם זו פעם ראשונה
  ב-Cloudflare; אם כבר היה לך Pages project — תצטרך לפתוח Workers project חדש)
- **בלוק B** — מיגרציות Supabase (רק אם משדרג מ-0.11.31 ומטה)

---

## 🌩️ בלוק A — Cloudflare Workers (הגדרה ראשונית)

### A.1 — מחק (או התעלם) את ה-Pages project הישן

אם יצרת בעבר Cloudflare Pages project — הוא לא יתאים יותר ל-adapter החדש.
שתי אפשרויות:

- **למחוק**: dash.cloudflare.com → Workers & Pages → לבחור את הפרויקט →
  Settings → גלילה לתחתית → **Delete project**
- **להשאיר**: לא יזיק אם נשאר ריק, אבל יבלבל אותך בעתיד

### A.2 — צור Worker חדש

1. dash.cloudflare.com → **Workers & Pages → Create**
2. בחר **Workers** (לא Pages! לא Hello World!)
3. שם: `gather-songs`
4. לחץ Deploy על הקוד הדיפולטי שלהם (Hello World) — נחליף אותו במיד
   ב-deploy האמיתי שלנו

### A.3 — הוסף משתני סביבה ב-Worker

ב-Worker שיצרת זה עתה:

**Settings → Variables and Secrets → Add variable** (לכל אחד):

| Name | Type | Value | מאיפה |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | **Plaintext** | `https://xxxx.supabase.co` | Supabase → Settings → API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | **Plaintext** | `eyJhbGci...` | Supabase → Settings → API → "anon public" |
| `SUPABASE_SERVICE_ROLE_KEY` | **Secret** (אופציונלי) | `eyJhbGci...` | Supabase → Settings → API → "service_role" |

**שים לב:** ה-anon key נטעם "Plaintext" כי הוא ממילא מגיע ללקוח הדפדפן —
אין סיבה להסתיר אותו. ה-service role key — **חייב להיות Secret** ולעולם
לא יחשף ללקוח.

### A.4 — צור Cloudflare API Token (פעם אחת בלבד)

1. https://dash.cloudflare.com/profile/api-tokens → **Create Token**
2. Template: **"Edit Cloudflare Workers"**
3. תחת Account Resources: בחר את החשבון שלך
4. תחת Zone Resources: בחר "All zones" (או רק את ה-zone של הדומיין שלך)
5. **Continue → Create Token** — העתק את הערך **מיד** (Cloudflare לא תראה
   אותו שוב)

### A.5 — מצא את ה-Account ID

dash.cloudflare.com → **Workers & Pages** → סיידבר ימני → **Account ID**
(string באורך 32 תווים). העתק.

### A.6 — הוסף 4 secrets ל-GitHub

GitHub.com → repo שלך → **Settings → Secrets and variables → Actions → New repository secret** (חזור 4 פעמים):

| Name | Value |
|---|---|
| `CLOUDFLARE_API_TOKEN` | מה-A.4 |
| `CLOUDFLARE_ACCOUNT_ID` | מה-A.5 |
| `NEXT_PUBLIC_SUPABASE_URL` | אותו ערך כמו A.3 |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | אותו ערך כמו A.3 |

**חשוב:** ה-NEXT_PUBLIC_* חייבים להיות **גם** ב-GitHub Actions (build time)
**וגם** ב-Cloudflare Worker (runtime). אם תוסיף רק במקום אחד — ה-build יצליח
וה-deploy יתפוצץ, או הפוך.

### A.7 — Deploy: בחר אחד משני המסלולים

**יש שני מסלולי deploy ל-Cloudflare. בחר אחד — לא שניהם:**

#### 🅰️ מסלול 1: Workers Builds (אינטגרציית Git מהדשבורד)

אם הגדרת אינטגרציית Git ב-Cloudflare dashboard ("Connect to Git"):

1. dash.cloudflare.com → Workers & Pages → **gather-songs** → **Settings → Build**
2. **Build command:**
   ```
   npx opennextjs-cloudflare build
   ```
   ⚠️ **לא** `npm run build` — Cloudflare מציע את זה כברירת מחדל, אבל
   זה מריץ רק `next build` ולא מייצר את `.open-next/` שה-deploy צריך.
   הפקודה הנכונה למעלה מריצה את שניהם.
3. **Deploy command:** ברירת מחדל — `npx wrangler deploy`
4. Save → דחוף ל-main, או "Retry deployment" אם יש פריסה כושלת תלויה.

> חלופה: בקובץ `package.json` יש את הסקריפט `build:cloudflare` שעושה
> בדיוק את הפקודה הזו. אפשר להזין `npm run build:cloudflare` במקום.

#### 🅱️ מסלול 2: GitHub Actions (הקובץ `.github/workflows/deploy-cloudflare.yml`)

אם **לא** הגדרת אינטגרציית Git ב-Cloudflare dashboard:

הקובץ ירוץ אוטומטית בכל push ל-main בלי קונפיגורציה נוספת ב-dashboard.
בלשונית **Actions** של ה-repo תראה את ה-workflow מתחיל.

הקובץ מריץ פנימית את הפקודה הנכונה (`npx opennextjs-cloudflare build`).
אין כאן את הבעיה של מסלול 1.

> אם הפעלת **גם** Workers Builds וגם GitHub Actions — תקבל פריסות
> כפולות (וריצוז על מי האחרון מנצח). בחר אחד. אם בחרת GitHub Actions,
> כבה את "Connect to Git" בdashboard.

---

אחרי deploy מוצלח תקבל URL:
```
https://gather-songs.<your-account-subdomain>.workers.dev
```

ה-URL מופיע ב-output של ה-Action/Build, ובכל מקרה זמין בdashboard.

### A.8 — חבר דומיין מותאם (אופציונלי, מומלץ)

Workers → gather-songs → **Settings → Domains & Routes → Add Custom Domain**

הקלד `gather-songs.com` או הסאב-דומיין שלך.

- אם הדומיין כבר ב-Cloudflare: SSL וניתוב יוגדרו אוטומטית
- אם הדומיין אצל ספק אחר: Cloudflare ייתן רשומת CNAME להוסיף, או ימליץ
  להעביר את הדומיין כולו ל-Cloudflare (הוא חינמי)

### A.9 — עדכן את Supabase שיודע על ה-URL החדש

Supabase → Authentication → **URL Configuration**:

- **Site URL:** `https://gather-songs.com` (או ה-`.workers.dev` URL זמנית)
- **Redirect URLs:** הוסף את כל ה-URLs:
  ```
  https://gather-songs.com/auth/callback
  https://gather-songs.<your-account>.workers.dev/auth/callback
  http://localhost:3000/auth/callback
  ```

### A.10 — Deploy ידני מהמחשב (חלופה ל-GitHub Actions)

אם תרצה לדלג על GitHub Actions ולהפעיל מהמחשב:

```bash
# פעם אחת:
npx wrangler login

# בכל deploy:
npm run deploy
```

הסקריפט עושה בילד מלא + deploy + העלאה ל-Cloudflare. עדיין צריך שה-Worker
יהיה קיים (מ-A.2) ו-vars יהיו מוגדרים (A.3).

---

## 📂 בלוק B — מיגרציות Supabase (רק אם משדרג מ-0.11.31 או ישן יותר)

אם השדרוג שלך הוא מ-0.11.32 → 0.11.33: **אין צורך** במיגרציות. דלג לבדיקה.

### ⭐ גרסה 0.11.32 — אזור התראות, תיקון מפה, חיווי הודעות בנברה

#### שלב 1 — `m007_message_notification_trigger.sql`

1. כנסי ל-Supabase Dashboard ← הפרויקט שלך
2. **SQL Editor → New query**
3. פתחי את `db/m007_message_notification_trigger.sql` במחשב, העתיקי הכל והדביקי
4. לחצי **Run**
5. בדוק: שלח/י הודעת בדיקה לחשבון אחר → ב-Table Editor → טבלת `notifications`
   צריכה להיות שורה חדשה עם `type=new_message`.

#### שלב 2 — `m008_notifications_realtime.sql`

1. **SQL Editor → New query**
2. פתחי את `db/m008_notifications_realtime.sql`, העתיקי הכל והדביקי
3. לחצי **Run**
4. בתחתית מסך התוצאות יופיעו שתי שורות verification:
   - `schemaname=public, tablename=notifications` — הטבלה צורפה ל-`supabase_realtime`
   - `relreplident=f` — REPLICA IDENTITY FULL הוגדר

שני הקבצים idempotent — בטוח להריץ אותם פעמיים.

**מה קורה בלי המיגרציות:**
- בלי m007 — הודעות יישלחו, אבל לא תיווצר התראה ולא יופיע חיווי בנברה. האזור
  האישי יציג רק את ההודעות עצמן (בלי "ההתראות שלי").
- בלי m008 — ההתראות ייווצרו ויופיעו ברענון, אבל לא יקפצו "חי" אצל מי
  שיושב על הדף הראשי או באזור אישי באותו רגע.

### ⭐ גרסה 0.11.31 — Realtime להודעות (אם עוד לא הורץ)

אם אתה משדרג מ-0.11.30 או ישן יותר, הרץ קודם:

1. **`db/m006_messages_realtime.sql`** — מצרף את `public.messages` ל-publication
   של Realtime + REPLICA IDENTITY FULL. idempotent.

בלי הקובץ הזה: שליחה תעבוד, הודעות נכנסות יופיעו רק אחרי refresh.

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

## 🎯 מה חדש בגרסה 0.11.33

### 🌩️ מעבר מ-Netlify ל-Cloudflare Workers

- ה-adapter שמשמש אותנו עכשיו הוא **`@opennextjs/cloudflare`** (GA פברואר 2026,
  מומלץ רשמית של Cloudflare).
- **ה-Pages adapter הישן (`@cloudflare/next-on-pages`) הוא deprecated ב-npm**
  ולא נכנס לפרויקט.
- **הקוד עצמו לא השתנה.** כל הקבצים ב-`src/` זהים ל-0.11.32. רק שכבת ה-build
  + הגדרות ה-deploy.
- אין `runtime = 'edge'` בשום מקום. OpenNext עובד עם Node.js runtime ב-Workers
  ולא תומך ב-directive של edge.
- `next/image` עם `unoptimized: true` — Workers לא מריצים את שירות
  אופטימיזציית התמונות של Next.

### קבצים חדשים בגרסה זו

| קובץ | תפקיד |
|---|---|
| `wrangler.jsonc` | קונפיגורציית Worker (main, compatibility flags, assets binding) |
| `open-next.config.ts` | קונפיגורציית OpenNext (default — אין ISR, אין צורך ב-KV) |
| `.github/workflows/deploy-cloudflare.yml` | Build + deploy אוטומטי ב-push ל-main |

### קבצים שנמחקו

- `netlify.toml` — לא רלוונטי יותר. אם אתה עדיין מפעיל את Netlify (במקביל
  לבדיקות), תצטרך לשמור עותק שלו מקומית — Netlify לא יחסר אותו לאחר ה-push.

### עוד שדרוגים מ-0.11.32 (אם דילגת)

(הסעיף הבא מתאר את 0.11.32 — אם כבר ראית אותו בעבר, דלג ל"בדיקה" בסוף.)

---

### ✅ רגרסיות שתוקנו

**1. המפה לא הציגה משתמשים כלל אחרי 0.11.31, וחיפוש העיר לא התמקד.**  
שורש הבעיה: התוסף `leaflet.markercluster` שהוספנו בגרסה הקודמת מצפה ל-`L`
כמשתנה גלובלי (`window.L`), אבל ה-import הדינמי ב-Next.js לא קושר אותו
לחלון. כתוצאה, ה-`init` של המפה זרק חריגה אחרי שהרקע (tiles) כבר נטען —
ה-refs לא נקבעו, `mapReady` נשאר false, גם הסמנים וגם החיפוש (flyTo) קרסו.
**תיקון:** קביעת `window.L = L` *לפני* `await import('leaflet.markercluster')`,
plus unwrap נכון של ה-default export, plus fallback ל-`L.layerGroup()` אם
מסיבה כלשהי הקלאסטר לא נטען (כדי שהסמנים יופיעו גם אז).

**2. שליחת הודעה עבדה — אבל הצד המקבל לא ידע שקיבל הודעה ומאת מי.**  
לא היה שום חיווי במערכת מחוץ לדף ה-inbox עצמו. **תיקון:** הוספת חיווי בנברה
על מספר הודעות לא-נקראות + נקודה זוהרת על אווטר המשתמש; הוספת מערכת
התראות שלמה (ראה למטה) שהופכת כל הודעה נכנסת להתראה במערכת.

### 🆕 פיצ'רים חדשים — מערכת התראות

- **טאב "ההתראות שלי" באזור האישי (`/dash`)**:
  - מציג את 15 ההתראות האחרונות עם אייקון לפי סוג (`new_message`,
    `new_suggestion`, `new_rating`, `song_saved`, `new_follower`).
  - לחיצה על התראה מסמנת אותה כנקראה ומנווטת ליעד הרלוונטי (לשיחה,
    לשיר, לפרופיל).
  - כפתור "סמן הכול כנקראו".
  - התראות חדשות מופיעות "חי" בלי refresh (דרך Realtime ב-m008).
- **פאנל "ההודעות האחרונות" באזור האישי**:
  - 8 ההודעות האחרונות (גם נכנסות וגם יוצאות) עם חצים שמראים כיוון.
  - לחיצה פותחת את השיחה הרלוונטית ב-`/inbox?to=<id>`.
- **חיווי בנברה (Navbar)**:
  - מספר ליד "הודעות" — סך ההודעות הלא-נקראות שקיבלת.
  - מספר ליד "אזור אישי" — סך ההתראות הלא-נקראות שלך.
  - נקודה ציאן זוהרת על האווטר במצב דסקטופ ועל ההמבורגר במובייל.
  - מתעדכן חי דרך channel `navbar:<uid>` עם שני subscriptions
    (`messages` + `notifications`).
- **טריגר אוטומטי ב-DB**: כל INSERT לטבלת `messages` יוצר שורה תואמת
  ב-`notifications` עם `type='new_message'`, הכותרת = שם השולח (display_name
  או username), והתוכן = 100 התווים הראשונים של ההודעה. הטריגר הוא
  `SECURITY DEFINER` ומקבל הרשאת INSERT לטבלת ההתראות, כך שלקוחות לא
  יוצרים התראות בעצמם — רק המערכת.

### 🔧 שינויי תלות

- **אין** תלות חדשה ב-0.11.32. ה-`package.json` עלה רק במספר הגרסה.
- ה-deploy הבא יריץ `npm ci` ללא שינוי בעץ ה-dependencies.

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

### Cloudflare Workers (הדרך הנוכחית — OpenNext)
```bash
# התקנה חד-פעמית של wrangler (כלי ה-CLI של Cloudflare)
npx wrangler login

# build + deploy בפקודה אחת
npm run deploy

# preview מקומי של ה-Worker (עוזר לבדוק רגרסיות לפני deploy)
npm run preview

# העלאת גרסה בלי לפרסם אותה אוטומטית (gradual rollout)
npm run upload
```

הגדרת משתני סביבה — **שני מקומות**:

1. **Cloudflare Dashboard** → Workers & Pages → gather-songs → Settings →
   Variables and Secrets — להוסיף את ה-NEXT_PUBLIC_* (Plaintext)
   ואת SUPABASE_SERVICE_ROLE_KEY (Secret) אם בשימוש.
2. **GitHub Secrets** (אם משתמש ב-Actions workflow) — אותם ערכים, כדי
   שה-build בענן יוכל לקבל אותם בזמן `next build`.

### Vercel (חלופה — אם רוצים לעזוב Cloudflare)
```bash
npm install -g vercel
vercel login
vercel

# הגדר Environment Variables ב-Vercel Dashboard:
# Settings → Environment Variables
# הוסף: NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY
```

ב-Vercel נדרש למחוק את `wrangler.jsonc` ו-`open-next.config.ts` מהפרויקט
(אחרת `next build` של Vercel עלול להתבלבל).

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
   - **Application home page**: הדומיין שלך (`https://gather-songs.com` או דומיין `.workers.dev` של Cloudflare)
   - **Authorized domains**: הוסיפי את הדומיינים שלך

### שלב 2 — Google Cloud Console → Credentials

1. **APIs & Services → Credentials**
2. לחצי על ה-**OAuth 2.0 Client ID** של ה-Web Application

3. תחת **Authorized JavaScript origins** — חובה שיהיו:
   ```
   https://<supabase-project-ref>.supabase.co
   https://gather-songs.com
   https://gather-songs.<your-account>.workers.dev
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
   https://gather-songs.<your-account>.workers.dev/auth/callback
   https://gather-songs.<your-account>.workers.dev/**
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

**גרסה:** 0.11.35  
**תאריך עדכון:** 2026-05-30  
**מתחזק:** Gather Songs Team
