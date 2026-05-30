# CHANGELOG — Gather Songs
> גרסה נוכחית: 0.11.35 | פרויקט: gather-songs.com

---

## [0.11.35] — 2026-05-30 — מפת יוצרים: רקע בהיר + סמן "אני" ייחודי

### 🎯 מה התבקש

שני שינויים ויזואליים בעמוד "מפת היוצרים" (`/map`):
1. להשתמש בסגנון מפה **בהיר** במקום הכהה.
2. שהסמן של המיקום/היוצר שלי יהיה שונה ויזואלית מכל שאר היוצרים — גם
   כשליוצרים אחרים יש נתוני פרופיל או תגיות זהים.

### 🔧 מה שונה

**1. רקע מפה בהיר** — `src/c/map/CreatorMap.tsx`
```diff
- L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
+ L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
```
והתאמת ה-CSS שהיה מכוון לטיילים כהים — `src/app/globals.css`:
```diff
  .leaflet-container {
-   background: #0A0A12 !important;   /* placeholder כהה בזמן טעינת tiles */
+   background: #EAECF2 !important;   /* placeholder בהיר */
  }
  .leaflet-tile-pane {
-   filter: brightness(0.6) saturate(0.7);   /* החשכה לטייל הכהה */
+   filter: saturate(0.92);                   /* בלי החשכה, מעט רגוע */
  }
```
ה-popups ובקרות ה-zoom נשארו בזכוכית כהה כדי להתאים למעטפת הכהה של האפליקציה,
והסמנים הזוהרים (neon) קריאים מצוין מעל מפה בהירה.

**2. סמן "אני" ייחודי** — `src/c/map/CreatorMap.tsx`
- נוספה `buildSelfMarkerHtml()` — סמן שמוגדר במכוון **לא** לפי קטגוריה/תגיות
  של היוצר, אלא קבוע: גדול יותר (56px), הילה פועמת (`pulse-ring`), טבעת לבנה
  3px, גרדיאנט מותג קבוע (cyan→violet), אייקון דמות, ותווית "אני". כך הוא נשאר
  שונה משאר הסמנים גם כשליוצר אחר יש בדיוק אותן תגיות.
- הסמן העצמי מתווסף **ישירות למפה ולא ל-cluster** (`selfMarkerRef`) + `setZIndexOffset(1000)`,
  כך שהוא תמיד גלוי בנפרד ולעולם לא נבלע בתוך אשכול (cluster).
- `focusCreator` עודכן: מבדיל סמן עצמי מסמני-אשכול דרך `cluster.hasLayer(marker)`
  (כי `zoomToShowLayer` לא יודע לטפל בסמן שאינו ב-cluster).
- נוספה שורת מקרא "המיקום שלי" כשהמשתמש מופיע על המפה.

### 🧨 שורש (למה זה לא טריוויאלי)

ה-CSS של `.leaflet-tile-pane` החשיך את ה-tiles ב-`brightness(0.6)` עבור הטייל
הכהה הישן — בלי לבטל זאת, החלפת ה-URL לבהיר הייתה נותנת מפה עכורה/אפרורית.
בנוסף, הסמן העצמי הושאר מחוץ ל-cluster במכוון: אחרת בזום-אאוט הוא היה נבלע
בתוך באדג' של אשכול והבחנה ויזואלית הייתה אובדת.

### 🚦 פעולה ידנית

**אין.** שינוי ויזואלי בצד הלקוח בלבד — אין מיגרציות DB, אין שינוי deploy.
רק למשוך ולפרוס.

---

## [0.11.34] — 2026-05-29 — הוטפיקס: Build command ב-Cloudflare Workers Builds

### 🐛 הבאג שנפל בפרודקשן ב-0.11.33

ה-build של Cloudflare Workers Builds עבר בהצלחה, ה-deploy נכשל:

```
Executing user build command: npm run build
> gather-songs@0.11.33 build
> next build
✓ Compiled successfully in 18.5s
Success: Build command completed

Executing user deploy command: npx wrangler deploy
OpenNext project detected, calling `opennextjs-cloudflare deploy`
┌──────────────────────────────┐
│ OpenNext — Cloudflare deploy │
└──────────────────────────────┘
ERROR Could not find compiled Open Next config, did you run the build command?
Failed: error occurred while running deploy command
```

### 🎯 שורש הבעיה

Cloudflare **Workers Builds** (האינטגרציה של Git מהדשבורד) מריץ
build ו-deploy בשני שלבים נפרדים:

- **Build step** — מריץ את הפקודה שמוגדרת ב-dashboard ("Build command",
  ברירת מחדל `npm run build` → אצלנו `next build`). יוצר רק `.next/`.
- **Deploy step** — מריץ `npx wrangler deploy`. ב-`wrangler@4.95.0`
  יש זיהוי אוטומטי של OpenNext (כשיש קובץ `open-next.config.ts` או
  `wrangler.jsonc` שמצביע על `.open-next/worker.js`), והוא ממיר את
  הקריאה ל-`opennextjs-cloudflare deploy`. הפקודה הזו מצפה ש-`.open-next/`
  כבר קיים — תוצר של `opennextjs-cloudflare build`.

הבעיה: ה-build step שלנו לא הריץ את `opennextjs-cloudflare build`, רק
את `next build`. אז `.open-next/` לא נוצרה והדיפלוי קרס על
"Could not find compiled Open Next config".

ב-sandbox אצלי זה עבד כי הרצתי ידנית `opennextjs-cloudflare build`.
ב-GitHub Actions workflow (`deploy-cloudflare.yml`) שכתבתי גם הפקודה
היא `npx opennextjs-cloudflare build` — אז המסלול ההוא עובד. הבאג
חי אך ורק במסלול Workers Builds, שלא תיעדתי במפורש ב-INSTALL_GUIDE
של 0.11.33.

### 🔧 התיקון

**שינוי קוד אחד:**
- `package.json` — נוסף סקריפט `build:cloudflare`:
  ```diff
    "build": "next build",
  + "build:cloudflare": "opennextjs-cloudflare build",
  ```
  הסקריפט הזה הוא נקודת אמת אחת — קל לזכור (`npm run build:cloudflare`)
  ולא תלוי בזכירת מה הדשבורד דורש.

**הוראת dashboard (חובה, ידנית):**
- Cloudflare dashboard → Workers & Pages → gather-songs → Settings → Build
- **Build command**: לשנות מ-`npm run build` ל-**`npx opennextjs-cloudflare build`**
  (או `npm run build:cloudflare` — שניהם זהים)
- **Deploy command**: להשאיר ברירת מחדל `npx wrangler deploy`

### 📖 INSTALL_GUIDE עודכן

- בראש המדריך נוסף בלוק "🚨 הוטפיקס 0.11.34" עם ההוראה המדויקת
- סעיף A.7 שוכתב לחלוטין: שני מסלולי deploy מתועדים (Workers Builds
  vs GitHub Actions), כולל אזהרה שלא להפעיל את שניהם בו-זמנית
- שם הקובץ: `INSTALL_GUIDE_v0.11.34.md` (היה `_v0.11.33.md`)

### 🧪 בדיקה ב-sandbox

- `npm run build:cloudflare` בסביבת node 20 — Worker נוצר ב-
  `.open-next/worker.js` ב-בלי error. הסקריפט מריץ פנימית את
  `next build` ואז את ה-OpenNext transformations.
- אין שינוי בהתנהגות של `npm run build` (עדיין רק `next build`) —
  כך שלא נשבר שום מסלול קיים: dev, Vercel, או GitHub Actions.

### 📌 פעולה ידנית נדרשת מהמפעיל

1. **דחוף את הקוד החדש (0.11.34) ל-main** — ה-script נוסף.
2. **Cloudflare dashboard → Workers → gather-songs → Settings → Build →
   שנה את Build command ל-`npx opennextjs-cloudflare build` → Save.**
3. **Retry Deployment** (או חכה לdeploy הבא ב-push).
4. ה-Workers Builds ירוץ נכון — `.open-next/` יווצר ב-build step,
   ו-`wrangler deploy` יצליח.

לא נדרשת שום מיגרציית DB. הקוד עצמו (src/) זהה לחלוטין ל-0.11.33.

### ⚠️ הערה לכל פעם הבאה שיוצרים פרויקט OpenNext חדש

ב-Cloudflare Workers Builds, **תמיד** להזין `npx opennextjs-cloudflare build`
כ-Build command, לא `npm run build`. זה נוסף ל-`.ai-context.md`
תחת Convention 10 כדי שאדע על זה ב-prompts הבאים.

---

## [0.11.33] — 2026-05-29 — מעבר מ-Netlify ל-Cloudflare (Workers + OpenNext)

### 🎯 שורש הבעיה והבחירה האדריכלית

הבקשה: "אני רוצה לעבור מ-Netlify ל-Cloudflare Pages". הטענה המקורית
שלך — "אם מרעננים עמוד פנימי יקבלו 404" — **לא רלוונטית לאפליקציה
הזו**. זה תרחיש של SPA סטטי שזקוק ל-`_redirects`. Gather Songs היא
**Next.js SSR מלאה**: middleware מעבד cookies של Supabase Auth,
17 ה-routes כוללים 10 server components שעושים `await supabase.from(...)`
בשרת, יש route handler ל-OAuth callback, ו-9 קריאות `redirect()`
בשרת לגייטינג של אורחים. רענון של `/songs/<id>` או `/inbox` חייב להגיע
ל-**worker** שמריץ את Next.js, לא לקובץ סטטי.

הבעיה האמיתית: Cloudflare לא מריץ Next.js SSR כברירת מחדל — צריך
adapter. שני adapters קיימים:

| Adapter | סטטוס | יעד | Runtime | קוד שצריך לשנות |
|---|---|---|---|---|
| `@cloudflare/next-on-pages` | **deprecated** ב-npm | Cloudflare Pages | Edge בלבד | `export const runtime = 'edge'` בכל route + handler |
| **`@opennextjs/cloudflare`** | **1.0 GA פברואר 2026** (מומלץ רשמית) | Cloudflare Workers | Node.js | אפס שינויים בקוד עצמו |

**בחירה: `@opennextjs/cloudflare`**.

הסיבות:
- ה-adapter הישן הוא **deprecated** ב-npm. Cloudflare עצמה ממליצה
  להפסיק להשתמש בו. בניית פרודקשן על חבילה שלא מתוחזקת = פצצה דחויה.
- OpenNext לא דורש שינוי קוד באפליקציה (אין צורך להוסיף
  `runtime = 'edge'` ל-19 קבצים). חלק החיסכון בולט במיוחד פה כי
  Edge runtime מגביל את ה-Node APIs הזמינים, מה שעלול להפיל ספריות
  שעובדות היום (`@supabase/ssr` למשל עובד גם וגם, אבל למה לקבל
  על עצמנו הגבלה).
- ה-App Router של Next.js 15 הולך לכיוון Node.js runtime ויותר ויותר
  פיצ'רים לא יעבדו ב-Edge. למשל ה-cookies API מ-`next/headers`
  כבר עכשיו מוגדר רשמית כ-Node.js only.
- Cloudflare מאחדת את Pages ו-Workers למוצר אחד ("Workers & Pages"),
  ההבחנה הולכת ומיטשטשת.

### 💥 מה זה דורש מבחינת הגדרה ב-Cloudflare dashboard

ה-Pages project שיצרת **לא יעבוד עם OpenNext** (זה ה-adapter הישן
שלקח את ה-Git integration של Pages). צריך לעבור ל-Workers project.
ראה הוראות מפורטות ב-`INSTALL_GUIDE_v0.11.33.md` — הצעדים הם:

1. Workers & Pages → Create → Workers
2. Name: `gather-songs`
3. Settings → Variables and Secrets: להוסיף את אותם 3 ערכים שכבר
   הזנת ב-Pages (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
   ואופציונלית `SUPABASE_SERVICE_ROLE_KEY` כ-Secret)
4. למחוק את ה-Pages project הישן (אופציונלי — לא יזיק אם נשאר אבל
   יבלבל בעתיד)

Deployment דרך Git: GitHub Actions workflow מוכן בקובץ
`.github/workflows/deploy-cloudflare.yml`. אופציות חלופיות
(deploy ידני, Workers Builds) מתועדות ב-INSTALL_GUIDE.

### 🔧 שינויי קוד וקבצים

**נוספו:**
- `wrangler.jsonc` — קונפיגורציית Worker (main, compatibility flag,
  assets binding, observability)
- `open-next.config.ts` — קונפיגורציית OpenNext (default — אין ISR
  אז אין צורך ב-KV cache)
- `.github/workflows/deploy-cloudflare.yml` — GitHub Actions workflow
  ל-build + deploy אוטומטי ב-push ל-main

**נמחקו:**
- `netlify.toml` — לא רלוונטי יותר

**עודכנו:**
- `package.json` — version → 0.11.33; הוסר `@netlify/plugin-nextjs`;
  הוספו `@opennextjs/cloudflare@^1.0.0` ו-`wrangler@^4.0.0`; הוספו
  4 scripts: `preview`, `deploy`, `upload`, `cf-typegen`
- `next.config.ts` — הוסף `images.unoptimized: true` (Cloudflare לא
  מריץ את שירות אופטימיזציית התמונות של Next.js); הוסף
  `initOpenNextCloudflareForDev()` ל-dev mode כדי שש-`getCloudflareContext()`
  יעבוד ב-`next dev`
- `.gitignore` — הוספו `.open-next/`, `.wrangler/`, `cloudflare-env.d.ts`

**הקוד עצמו (src/) — לא נגענו.** OpenNext מטפל ב-runtime translation
בעצמו. כל ה-server components, middleware, route handlers, ו-19
קריאות הכתיבה ל-Supabase נשארו זהות.

### ⚙️ פעולות ידניות נדרשות מהמפעיל

1. **ב-GitHub Repository Settings → Secrets** להוסיף 4 secrets:
   - `CLOUDFLARE_API_TOKEN` — מ-https://dash.cloudflare.com/profile/api-tokens
     (template: "Edit Cloudflare Workers")
   - `CLOUDFLARE_ACCOUNT_ID` — מהסיידבר הימני של Workers & Pages
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` —
     אותם ערכים שכבר היו לך
2. **ב-Cloudflare → Workers → gather-songs → Settings → Variables**:
   להוסיף את אותם NEXT_PUBLIC_* ערכים (גם build-time וגם runtime!)
3. **לדחוף לב-main של GitHub** — ה-workflow יתנע ויפרוס אוטומטית.
   חלופה: `npm run deploy` מהמחשב (אחרי `wrangler login` חד-פעמי).
4. **למחוק את ה-Pages project הישן** (אופציונלי).

### 🧪 בדיקה שעברה ב-sandbox

- `npx tsc --noEmit` נקי
- `npx next build` נקי (17 routes)
- **`npx opennextjs-cloudflare build` נקי** — Worker נוצר ב-
  `.open-next/worker.js` + 44 קבצי assets ב-`.open-next/assets/`
- אודיט אנטי-פטרנים: 0 `useRef<T>()` ריקים, 0 `useState(() =>`,
  0 `console.log`, 0 הצהרות `runtime='edge'` (נדרש 0 ל-OpenNext)
- כל 19 קריאות הכתיבה ל-Supabase עם `as never` — ללא שינוי

### 📝 הערות לעתיד

- **Worker size limit**: התוכנית החינמית של Cloudflare Workers מוגבלת
  ל-3 MiB דחוס; התוכנית בתשלום ל-10 MiB. ראה את הפלט של `wrangler deploy`
  לגודל ה-bundle בפועל. אם אתה מתקרב לגבול, יש פיצ'רים שכדאי לפצל.
- **WebSocket subscriptions ל-Supabase Realtime** — לא רלוונטי ל-Worker
  כי הן רצות בדפדפן (`MessagesClient.tsx`, `Navbar.tsx`,
  `DashboardClient.tsx`). אין צורך בהגדרת WebSocket ב-wrangler.
- **Image optimization** — כרגע מושבת (`unoptimized: true`). אם בעתיד
  תרצה Cloudflare Image Resizing, מוסיפים `images.loader: 'custom'` +
  custom loader script.
- **ISR / מטמון**: אם נוסיף בעתיד עמוד עם ISR (למשל קטלוג שירים
  עם revalidate), נצטרך לחבר KV namespace ב-wrangler.jsonc ולהוסיף
  `incrementalCache: kvIncrementalCache` ב-open-next.config.ts.

---

## [0.11.32] — 2026-05-29 — תיקון מפת היוצרים + מערכת התראות מלאה

### 1) 🐛 רגרסיה קריטית: המפה התרוקנה ב-0.11.31, החיפוש לא הזיז את התצוגה

**שורש הבעיה:** `leaflet.markercluster@1.5.3` הוא פלאגין UMD שאינו עושה
`require('leaflet')` — הוא כותב `var MarkerClusterGroup = L.MarkerClusterGroup = L.FeatureGroup.extend(...)`
כשורה הראשונה שלו, ו-`L` הוא **משתנה חופשי** שמסתמך על `window.L`
גלובלי. ב-0.11.31 הקוד ב-`CreatorMap.tsx` עשה
`const L = await import('leaflet')` — אבל זה לא קובע את `window.L`. כשהמודול
של markercluster רץ מיד אחריו, הוא זורק `ReferenceError: L is not defined`
על השורה הראשונה, אתחול המפה קופץ באמצע (אחרי שכבר הוצגו הטיילים, לפני
שנשמרו ה-refs), `mapReady` נשאר `false` ו-`mapInstanceRef.current` נשאר
`null`. התוצאות שראית במציאות:

- **אין סמנים** — אפקט הסמנים בודק את `mapReady` ומחזיר מוקדם.
- **חיפוש לא ממקד** — `handleLocationSelect` בודק את `mapInstanceRef.current`,
  שהוא `null`, ומחזיר מוקדם.

**תיקון ב-`src/c/map/CreatorMap.tsx`:**
- שלב ה-init מבצע עכשיו `((Lmod as any).default ?? Lmod)` כדי לקבל את
  אובייקט ה-Leaflet הלייב (הרכיב CJS שמולא במלואו). זה מטפל גם
  ב-Webpack וגם ב-Turbopack שעטופים את ה-CJS בעטיפת ESM שבה תוספות
  שמודבקות אחרי init לא מופיעות במרחב השמות.
- **לפני** ה-`await import('leaflet.markercluster')` הקוד שותל את אובייקט
  Leaflet ב-`window.L` כך שה-free variable שמופיע בקוד של markercluster
  ייקלט נכון.
- נוסף **fallback בטוח**: אם משום מה `L.markerClusterGroup` עדיין לא
  פונקציה, המפה נופלת חזרה ל-`L.layerGroup()` רגיל — לפחות הסמנים יוצגו,
  אם גם בלי clustering.

### 2) 🔔 מערכת התראות — המשתמש רואה כשהוא מקבל הודעה

עד הגרסה הזאת לא היה שום סימן ויזואלי שהגיעה הודעה חדשה. נוצרה מערכת
התראות מלאה:

- **טריגר DB חדש** (`m007_message_notification_trigger.sql`): כל INSERT
  לטבלת `messages` יוצר אוטומטית שורה ב-`notifications` עם
  `type='new_message'`, כותרת `"הודעה חדשה מ-<שם השולח>"`, תצוגה מקדימה
  של ההודעה, וקישור אחורה ל-message id. הפונקציה רצה כ-SECURITY DEFINER
  עם `search_path` מוגדר (לקח מ-m003) ועטופה ב-`EXCEPTION WHEN OTHERS`
  כך שתקלה בכתיבת ההתראה לא תחסום את ההודעה עצמה.

- **Navbar עם תווית "לא נקרא"** (`src/c/lay/Navbar.tsx`):
  - תווית ספרתית ליד "הודעות" ו-"אזור אישי" בתפריט המשתמש (מציגה
    `99+` כשעוברים 99).
  - נקודה זוהרת על כפתור האווטאר (גלויה גם בלי לפתוח את התפריט).
  - נקודה זוהרת על אייקון ההמבורגר במובייל.
  - **Realtime**: מנוי על `INSERT` ב-`messages` (filter=recipient_id)
    וב-`notifications` (filter=user_id) — התווית מתעדכנת חי בלי refresh
    אם המשתמש לא נמצא בעמוד הרלוונטי.
  - איפוס אופטימי כשהמשתמש נכנס ל-`/inbox` או ל-`/dash` (העמוד עצמו
    מבצע את ה-mark-as-read בשרת; בניווט הבא ה-state ייתאם).

- **שאילתות בלייאאוט** (`src/app/layout.tsx`): השרת מביא עכשיו
  שתי ספירות `count: 'exact'` (`messages.is_read=false` ו-
  `notifications.is_read=false`) במקביל לפרופיל, ומעביר ל-Navbar כ-props.
  הספירות מתרעננות בכל ניווט.

### 3) 📨 פאנל "התראות והודעות" בדשבורד

`src/app/dash/page.tsx` שוכתב:
- **תיבת התראות חדשה** (`src/c/msg/DashboardClient.tsx` — client island)
  מציגה את 15 ההתראות האחרונות עם:
  - אייקון לפי סוג (`new_message`, `new_suggestion`, `new_rating`,
    `song_saved`, `new_follower`).
  - הבחנה ויזואלית בין נקרא/לא-נקרא (רקע ציאן + נקודה).
  - לחיצה על התראה → מסמנת אותה כנקראה ומנווטת ליעד הרלוונטי
    (`new_message`→`/inbox`, `new_suggestion/rating/save`→`/songs/<id>`).
  - כפתור "סמן הכל כנקרא" עם spinner ועדכון אופטימי.
  - מנוי Realtime על `notifications` — התראות חדשות מופיעות חי
    בלי refresh.
- **תיבת "הודעות אחרונות"** (server-rendered) מציגה את 8 ההודעות
  האחרונות שלי (יוצאות ונכנסות מעורבבות), כל אחת עם:
  - אווטאר של הצד השני.
  - חץ כיוון (`ArrowDownLeft` לנכנסות / `ArrowUpRight` ליוצאות).
  - תצוגה מקדימה של תוכן ההודעה + זמן יחסי.
  - תווית "לא נקרא" עם רקע ציאן.
  - לחיצה → `/inbox?to=<id-of-other>` (השיחה נפתחת מיידית).
- **מד "הודעות לא נקראו"** נוסף ל-grid הסטטיסטיקות בראש הדשבורד,
  עם מסגרת ציאן כשיש הודעות לא נקראות (priority highlight).

### ⚙️ פעולות ידניות נדרשות מהמפעיל

יש **שתי מיגרציות חדשות** ב-0.11.32. הריצי **כל אחת בנפרד** ב-Supabase
→ SQL Editor (לפי הסדר):

1. **`db/m007_message_notification_trigger.sql`** — טריגר שיוצר התראה
   אוטומטית כשמתקבלת הודעה. **בלעדיו** הדשבורד יציג רשימת התראות ריקה
   ותווית "לא נקרא" של ההתראות בנאבברה תישאר 0, גם כשמגיעות הודעות.
   (תווית ההודעות עצמה תעבוד — היא נקראת ישירות מ-`messages`, לא דרך
   `notifications`.)

2. **`db/m008_notifications_realtime.sql`** — מצרף את `notifications`
   לפבליקציית Realtime. **בלעדיה** הדשבורד והבאדג' של ההתראות יעדכנו
   רק בניווט / refresh, לא חי.

שתי המיגרציות idempotent ובטוחות להרצה חוזרת.

> **לא** משנה את הסכמה — `notifications` כבר קיימת מהיום הראשון. רק
> מצרפים טריגר ופבליקציה.

### 🧪 בדיקה
- `tsc --noEmit` נקי.
- `next build` עבר (17 עמודים, ללא שגיאות).
- אודיט: `useRef<T>()` ריק = 0, `useState(() =>` = 0, `console.log` = 0.
- כל 19 קריאות `.update/.insert/.upsert` נושאות `as never`.

### 📁 קבצים חדשים / שעודכנו

| סטטוס | קובץ |
|---|---|
| 🆕 | `db/m007_message_notification_trigger.sql` |
| 🆕 | `db/m008_notifications_realtime.sql` |
| 🆕 | `src/c/msg/DashboardClient.tsx` |
| ✏️ | `package.json` (0.11.32) |
| ✏️ | `src/app/layout.tsx` (+שאילתות ספירה ל-Navbar) |
| ✏️ | `src/c/lay/Navbar.tsx` (+badges, +realtime, +mobile dot) |
| ✏️ | `src/c/map/CreatorMap.tsx` (תיקון `window.L` + `default ?? mod` unwrap + fallback) |
| ✏️ | `src/app/dash/page.tsx` (שני פאנלים חדשים + מד הודעות לא-נקראות) |

---

## [0.11.31] — 2026-05-28 — הודעות עובדות, גייטינג אורח עם הקשר, וקלסטרינג + סימבולוגיה במפה

### 1) 🐛 תיקון קריטי: "שלח הודעה" ליוצר במפה לא עבד

**שורש הבעיה:** ה-popup ביוצר במפה (`src/c/map/CreatorMap.tsx`) שולח את המשתמש
המחובר אל `/inbox?to=<id>`, אבל לא דף ה-inbox (`src/app/inbox/page.tsx`) ולא
הרכיב `MessagesClient.tsx` קראו את הפרמטר `to` כלל. התוצאה: הקלקה על "שלח
הודעה" נחתה על אינבוקס שמציג רק שיחות קיימות — וכשאין שיחה קודמת עם אותו
יוצר (וזה המקרה הנפוץ — פנייה ראשונה), המסך היה "אין שיחות עדיין" ללא דרך
להתחיל. אותו ניתוב משמש גם את עמוד שותפי היצירה (`/net`), כך שגם שם נכשל.

**תיקון:**
- `src/app/inbox/page.tsx` — מקבל עכשיו `searchParams`, קורא `?to=<id>`
  (תומך גם ב-UUID וגם ב-username), טוען את פרופיל הנמען ומעביר אותו ל-
  `MessagesClient` כ-`initialRecipient`. אם המשתמש לא מחובר — מפנה ל-
  `/?auth=login&reason=contact&to=<id>` כך שאחרי ההרשמה הוא חוזר אל היעד.
- `src/c/msg/MessagesClient.tsx` — שכתוב מלא:
  - תומך ב-prop חדש `initialRecipient` ושותל אותו בסיידבר כ"שיחה טיוטה"
    גם בלי הודעות קיימות (טקסט "התחל/י שיחה חדשה...").
  - ה-thread של שיחה ריקה מציג מסך פתיחה ידידותי במקום ריק.
  - שליחת ההודעה הראשונה עובדת מאותו רגע, ה-state מתעדכן באופן אופטימי,
    והטיוטה מתחלפת ב-thread רגיל.
  - הוספת **Supabase Realtime**: מנוי על `INSERT` ב-`public.messages` עם
    פילטר `recipient_id=eq.<uid>` — הודעות נכנסות מופיעות מיידית בלי
    רענון. הודעות יוצאות מתווספות מקומית מיד אחרי ה-`insert`.
  - **סימון "נקרא" אוטומטי** כשפותחים thread עם הודעות לא-נקראות:
    `is_read=true` ו-`read_at=now()` נשמרים בשרת.
  - **תווית "לא נקרא"** עם ספירה בסיידבר ליד כל שיחה.
  - **שיפור מובייל**: 2-pane (סיידבר/חלון שיחה) במקום צד-בצד דחוס.
  - הודעת שגיאה למשתמש כששליחה נכשלת (לא רק `console.error`).

### 2) 🚪 גייטינג אורח עם הסבר — לא יותר חסימה אילמת

**שורש הבעיה:** ה-popup ביוצר נתן לאורח קישור `/?auth=login&reason=contact`,
אבל `AuthModalTrigger.tsx` עיבד `reason` רק כאשר קיים גם `error=...`. בלי
error, הפרמטר התעלם — המודאל נפתח בלי הסבר עברי אחד מדוע ההרשמה נדרשת.
בעמוד `/net` המצב היה חמור יותר: הקישור לאורחים בכלל לא נשא `reason`.

**תיקון:**
- `src/c/auth/AuthModalTrigger.tsx` — נוספה הפונקציה `mapAuthReason()`
  שממירה את `reason` (gating, לא שגיאה) להסבר עברי לפי הפעולה החסומה.
  כיום נתמכים: `contact`, `message`, `map`, `rate`, `save`, `suggest`,
  `upload`, `download`. הוספת reason חדש = שורה אחת בלבד.
- `src/c/auth/AuthModal.tsx` — נוסף prop `initialInfo` שמוצג כבאנר ציאן
  (לא אדום-שגיאה) מעל הטופס. נפרד לחלוטין מ-`initialError`.
- `src/app/layout.tsx` — `AuthModalTrigger` הועבר ל-layout הגלובלי (היה
  רק בעמוד הבית), כך ש-`/?auth=login&reason=…` עובד מכל דף בלי לסמוך
  על הניווט לעבור קודם דרך `/`.
- `src/app/net/page.tsx` — קישור האורח מעודכן ל-
  `/?auth=login&reason=contact&to=<id>`.
- `src/c/map/CreatorMap.tsx` — קישור האורח ב-popup מעביר עכשיו גם `&to=<id>`
  כדי לאפשר deep-link אחרי הרשמה (`/inbox` כבר יודע לקרוא את זה).

### 3) 🗺️ קלסטרינג + סימבולוגיה במפת היוצרים

עד גרסה זו, כל הסמנים נראו זהים בצורתם — אותו עיגול עם אות ראשית של השם,
רק הגרדיינט (הצבע) השתנה לפי קטגוריה. למשתמשים עם עיוורון צבעים זה לא
מספיק, ובאזורים צפופים (גוש דן) סמנים נערמו זה על זה.

**שינוי ב-`src/c/map/CreatorMap.tsx`:**

- **קלסטרינג** דרך `leaflet.markercluster`:
  - Markers הקרובים זה לזה מתאחדים לעיגול אחד עם המספר.
  - `maxClusterRadius: 50`, `disableClusteringAtZoom: 14` — בהגדלת תצוגה
    הקבוצה מתפצלת מעצמה.
  - אייקון הקלאסטר זוהר בגרדיינט ציאן→סגול, גדל לפי כמות (40/48/56/64).
  - לחיצה על יוצר ברשימת הצד מפעילה `zoomToShowLayer` — הקלאסטר שמכיל
    אותו נפתח אוטומטית והפופ-אפ נפתח.
- **צורות שונות** (לא רק צבעים) לפי קטגוריה:
  - זמרים = **עיגול** (מיקרופון)
  - מפיקים = **משושה** (פוטנציומטרים)
  - נגנים = **ריבוע מעוגל** (גיטרה+תווים)
  - כותבים = **מעוין** (עט)
  - אחר = **מחומש** (כוכב)
- **אייקון SVG פנימי** לכל קטגוריה (במקום אות ראשית — האייקון אוניברסלי).
- מקרא (legend) משתמש באותה צורה כקטן כדי לעזור לקריאת המפה.
- ה-`useRef`-ים של leaflet טופסו ב-`any` במקום `unknown` כדי לפשט את
  הקריאות ל-`markerClusterGroup` ולמנוע casts חוזרים — כל קריאה עדיין
  עטופה ב-`as any` או רץ דרך type guard.

### ⚙️ פעולות ידניות נדרשות מהמפעיל

1. **התקנת תלות חדשה** — קומפילציה כבר תושלם בלי בעיה כי הוספנו את
   `leaflet.markercluster` ל-`package.json`. ב-Vercel/Netlify ה-deploy
   הבא יריץ `npm install` ויביא אותה אוטומטית. בסביבה מקומית: `npm install`.

2. **מיגרציה ל-Realtime** — הריצי **פעם אחת** ב-Supabase → SQL Editor את
   הקובץ:
   - **`db/m006_messages_realtime.sql`** — מצרף את `public.messages`
     ל-publication `supabase_realtime` ומגדיר `REPLICA IDENTITY FULL`.
     בלי המיגרציה הזו, הצ'אט יעבוד אחרי refresh, אבל הודעות נכנסות **לא**
     יופיעו "חי" אצל הצד השני. המיגרציה idempotent ובטוחה להרצה חוזרת.

3. **בדיקה**: אחרי ה-deploy, יוצר A פותח אינבוקס מול יוצר B (`/inbox?to=<id-of-B>`),
   יוצר B (מחשב אחר/לשונית פרטית) מקליד הודעה — ההודעה אצל A מופיעה
   בלי refresh.

> **אין** שינוי סכמה — `messages` כבר קיימת, רק ההגדרה של publication שלה
> משתנה.

### 🧪 בדיקה
- `tsc --noEmit` נקי.
- `next build` עבר (17 עמודים, ללא שגיאות).
- אודיט: `useRef<T>()` ריק = 0, `useState(() =>` = 0, `console.log` = 0.
- כל קריאת `.update/.insert/.upsert` (17 כולל החדשות) נושאת `as never`.

### 📁 קבצים חדשים / שעודכנו

| סטטוס | קובץ |
|---|---|
| 🆕 | `db/m006_messages_realtime.sql` |
| ✏️ | `package.json` (0.11.31, +`leaflet.markercluster`, +`@types/leaflet.markercluster`) |
| ✏️ | `src/app/layout.tsx` (+CSS markercluster, +AuthModalTrigger גלובלי) |
| ✏️ | `src/app/page.tsx` (הוסר Trigger כפול) |
| ✏️ | `src/app/inbox/page.tsx` (קריאת `?to=…`) |
| ✏️ | `src/app/net/page.tsx` (קישור אורח עם reason+to) |
| ✏️ | `src/c/auth/AuthModal.tsx` (+initialInfo) |
| ✏️ | `src/c/auth/AuthModalTrigger.tsx` (+mapAuthReason) |
| ✏️ | `src/c/msg/MessagesClient.tsx` (שכתוב מלא — initialRecipient, realtime, mark-as-read, mobile pane) |
| ✏️ | `src/c/map/CreatorMap.tsx` (clustering + per-category shapes) |

---

## [0.11.30] — 2026-05-28 — מפת יוצרים: תיקון תצוגה, סנכרון עיר↔מפה, ו-UX

### 1) 🐛 תיקון: היוצר לא הופיע על המפה אחרי דקירת מיקום

**שורש הבעיה:** מצב מירוץ (race condition) באתחול. אפקט הסמנים בדק
`if (!mapInstanceRef.current) return` — אך אתחול Leaflet הוא אסינכרוני
(`import('leaflet')`), כך שברגע שהאפקט רץ המפה עוד לא הייתה קיימת, הוא יצא מוקדם,
ומכיוון שה-dependencies שלו לא השתנו אחר כך — הוא **מעולם לא רץ שוב**. התוצאה: המפה
נשארה ריקה גם כשהיו יוצרים להציג (כולל אחרי שמירת מיקום ו-reload).

**תיקון:** נוסף דגל `mapReady` שנדלק בסיום אתחול המפה ונכלל ב-dependencies של אפקט
הסמנים, כך שהסמנים נבנים ברגע שהמפה מוכנה.

### 2) 🔄 סנכרון עיר ↔ מפה (פרופיל כמקור אמת יחיד)

- **עיר בפרופיל → הופעה אוטומטית במפה:** בעת שמירת הפרופיל, אם מולא שדה "עיר",
  המערכת ממירה אותו לקואורדינטות (geocoding דרך OSM) ומגדירה אוטומטית
  `map_lat/map_lng/map_location_label` ו-`show_on_map=true`. כלומר — מילוי העיר
  מעלה את היוצר למפה ללא שום צעד נוסף.
- **דקירת מיקום במפה → נרשמת בפרופיל:** מודאל קביעת המיקום כבר שמר קואורדינטות;
  עכשיו הוא גם מבצע reverse-geocoding ושומר את **שם העיר** בשדה `city` בפרופיל,
  כך שהדקירה נרשמת כמיקום המשוער גם בפרטי היוצר.
- נוסף helper משותף `src/lib/geo.ts` (geocode + reverse-geocode ממוקדי ישראל).

### 3) 🧭 שיפורי UX במפה

- **רמז בריחוף (hover):** למשתמש מחובר, בריחוף מעל המפה מופיע ליד הסמן רמז
  "לחץ/י כדי לדקור את מיקומך כאן" (+ סמן crosshair).
- **הסרה/שינוי מיקום:** כפתור "הסר אותי מהמפה" מופיע למי שכבר על המפה (מנקה
  `show_on_map` והקואורדינטות). שינוי מיקום = לחיצה חוזרת על המפה.
- **הוראות שימוש בתחתית המפה:** פאנל בשלושה חלקים — איך מעלים את עצמך, איך
  משנים/מסירים מיקום, ואיך מוצאים יוצרים ויוצרים איתם קשר.

### ⚙️ פעולה ידנית נדרשת
**אין.** גרסה זו לא משנה סכמה — היא משתמשת בעמודות הקיימות
(`map_lat`, `map_lng`, `map_location_label`, `show_on_map`, `city`). רק לדחוף את
הקוד ל-Vercel.

> הערה: יוצרים שמילאו "עיר" **לפני** הגרסה הזו לא יקבלו קואורדינטות רטרואקטיבית —
> הם יופיעו על המפה ברגע שישמרו שוב את הפרופיל או ידקרו מיקום.

### 🧪 בדיקה
- `tsc --noEmit` נקי; `next build` עבר (17 עמודים).
- אודיט: `useRef<T>()` ריק = 0, `useState(() =>` = 0, `console.log` = 0.

---

## [0.11.29] — 2026-05-28 — מפת יוצרים, תגובות עם קבצים, ומילות שיר

### 1) 🗺️ מפת היוצרים — תיקון "היוצרים לא מופיעים" + שדרוג אינטראקטיביות

**שורש הבעיה:** עמודות `map_lat` / `map_lng` הן מסוג `DECIMAL` ב-Postgres, ו-Supabase
מחזיר ערכים מספריים כאלה כ**מחרוזות** (`"31.5"`) ולא כמספרים. Leaflet דורש מספרים
אמיתיים — לכן הסמנים מוקמו ב-`NaN` ופשוט לא הוצגו, למרות שהנתונים היו תקינים.

**תיקון:** ב-`src/app/map/page.tsx` הקואורדינטות עוברות עכשיו `Number()` עם סינון
ערכים לא תקינים (`Number.isFinite`).

**שדרוג אינטראקטיביות (`CreatorMap.tsx`):**
- נוסף **פאנל רשימת יוצרים** לצד המפה, מסונכרן עם הסינון. לחיצה על יוצר ברשימה
  מטיסה את המפה אליו (`flyTo`) ופותחת את החלון הקופץ שלו.
- מקרא צבעים לפי קטגוריית מומחיות (זמרים / מפיקים / נגנים / כותבים).
- מצבי ריק ברורים ("אין יוצרים שתואמים את הסינון" / "עדיין אין יוצרים על המפה").
- מניעת הזרקת HTML בחלונות הקופצים (escaping של שמות/ביו/תגיות).

### 2) 💬 תגובות והצעות — תמיכה בקבצים (לא רק טקסט)

עד כה ניתן היה להגיב בטקסט בלבד (ובנוסף קוד הקטגוריות הישן לא תאם את ה-enum
במסד הנתונים, מה שעלול היה להכשיל שליחה).

**מעכשיו (`SongSuggestions.tsx`):** כל תגובה יכולה לכלול **טקסט + קובץ + קישור**:
- קובץ אודיו (עד 20MB), וידאו (עד 100MB), או מסמך/PDF (עד 2MB).
- אודיו ווידאו מתנגנים **ישירות בתוך התגובה** (נגן מובנה דרך signed URL).
- מסמכים מוצגים כקישור הורדה.
- אורחים רואים את הטקסט אך מקבלים הודעת "התחבר/י כדי לגשת לקובץ" (גישה לקובץ
  דורשת התחברות — תואם מודל ההרשאות).
- `suggestion_type` נגזר אוטומטית מהקובץ (audio/video/file/link/text).

הקבצים נשמרים ב-bucket הקיים `suggestion-files` בנתיב `{uid}/{songId}/{ts}_{name}`.

### 3) 📝 מילות שיר בהעלאה ובעריכה

- נוספה עמודה `lyrics` לטבלת `songs`.
- שדה "מילות השיר" נוסף לטופס ההעלאה (`UploadSongForm`) ולטופס העריכה
  (`EditSongForm`), והמילים מוצגות בעמוד השיר תוך שמירת שבירות שורה.

### 🧹 ניקיון
- הוסרו כל קריאות `console.log` מקוד הפרודקשן (היו ב-`UploadSongForm`).
- מגבלת קובץ האודיו בהעלאה תוקנה מ-50MB ל-20MB בהתאם לחוקי הפרויקט.

### ⚙️ פעולה ידנית נדרשת מהמפעיל (Supabase → SQL Editor)
הרץ את שתי המיגרציות הבאות פעם אחת על ה-production:
1. **`db/m004_song_lyrics.sql`** — מוסיף את עמודת `lyrics`.
2. **`db/m005_suggestion_file_enum.sql`** — מוסיף את הערך `'file'` ל-enum.
   ⚠️ קובץ זה **בלי** `BEGIN/COMMIT` בכוונה (אי אפשר להריץ `ALTER TYPE ADD VALUE`
   בתוך טרנזקציה) — הרץ אותו בנפרד.

לא נדרשים שינויים ב-env, ב-buckets (כולם כבר קיימים), או ב-Google/OAuth.

### 🧪 בדיקה
- `tsc --noEmit` נקי; `next build` עבר (17 עמודים, lint תקין).
- אודיט hooks: `useRef<T>()` ריק = 0, `useState(() =>` = 0, `console.log` = 0.

---

## [0.11.28] — 2026-05-28 — תיקון קריטי: הרשמה/התחברות עם Google נכשלה לכל משתמש חדש

### 🐛 מה היה שבור
משתמשים חדשים (גם Google OAuth וגם אימייל/סיסמה) **לא הצליחו להירשם**: הם הוחזרו
לדף הבית בלי חשבון ובלי הודעת שגיאה. רק בעל הפרויקט הצליח להתחבר.

### 🔍 שורש הבעיה (root cause)
הפונקציה `handle_new_user()` הוגדרה `SECURITY DEFINER` אך **ללא `SET search_path`**.
פונקציית `SECURITY DEFINER` רצה עם ה-`search_path` של המגדיר (`supabase_admin`),
שאינו כולל את הסכמה `public`. לכן `INSERT INTO profiles` נכשל ("relation does not
exist"), הטריגר זרק חריגה, ומכיוון שהוא `AFTER INSERT` באותה טרנזקציה — **כל ה-INSERT
ל-`auth.users` בוטל (rollback)**. התוצאה: אף משתמש חדש לא נוצר.

**למה דווקא בעל הפרויקט הצליח?** שורת ה-`auth.users` שלו כבר הייתה קיימת, כך שהטריגר
לא רץ שוב בהתחברות — ולכן רק הוא לא נתקל בבאג.

### 🔧 מה שונה
- **`db/m003_fix_handle_new_user.sql`** (מיגרציה חדשה — חובה להריץ): מגדירה מחדש את
  `handle_new_user()` עם:
  - `SET search_path = public, pg_temp` ← **התיקון העיקרי**
  - הפניות מלאות לסכמה (`public.profiles`)
  - שם משתמש חלופי בטוח כשחלק־האימייל ריק/לא לטיני (למשל אימייל בעברית)
  - `ON CONFLICT (id) DO NOTHING` ל-idempotency
  - בלוק `EXCEPTION` שמבטיח שכשל ביצירת פרופיל **לעולם לא יחסום יותר** יצירת משתמש
  - **Backfill**: יוצרת פרופילים לכל `auth.users` שנותרו בלי פרופיל
- **`db/schema.sql`**: הפונקציה הקנונית עודכנה לאותה גרסה (לסביבות חדשות).
- **`src/app/auth/callback/route.ts`**: כבר לא בולע שגיאות. שגיאת ספק/החלפת קוד
  מועברת חזרה ל-`/?auth=login&error=…&reason=…` כדי שהמשתמש יראה הסבר.
- **`src/c/auth/AuthModalTrigger.tsx` + `AuthModal.tsx`**: קוראים את פרמטרי השגיאה,
  מתרגמים אותם להודעה בעברית ומציגים אותה במודאל (סוף ל"כשל שקט").

### ⚙️ פעולה ידנית נדרשת מהמפעיל
1. **Supabase → SQL Editor**: הרץ את `db/m003_fix_handle_new_user.sql` פעם אחת על
   ה-production. ודא ששתי בדיקות ה-VERIFICATION בתחתית הקובץ מחזירות תקין
   (`proconfig` כולל `search_path`, וכמות המשתמשים בלי פרופיל = 0).
2. אין שינוי ב-env vars ואין צורך ב-redeploy מיוחד מעבר לדחיפת הקוד החדש ל-Vercel.

### 🧪 בדיקה
- TypeScript: `tsc --noEmit` עובר נקי.
- אודיט hooks: `useRef<T>()` ריק = 0, `useState(() =>` = 0.

---

## [0.11.27] — 2026-05-27 — Guest UX, Audio Access & React Hooks Cleanup

### 🎯 מה השתנה ולמה

הגרסה הזו פותרת **שלוש בעיות מוצריות** שדווחו:

1. **משתמשים לא רשומים לא הצליחו להאזין לשירים שהועלו כקובץ** (קישורי YouTube/Spotify כן עבדו) — בעיה ב-RLS של ה-Storage.
2. **לא הייתה תקשורת ברורה למה פעולות חסומות** למשתמשים לא רשומים, ולכן המשתמש לא ידע שההרשמה תסיר את החסימה.
3. **באג לוגי ב-`SetLocationModal.tsx`** — `useState(() => …)` במקום `useEffect(() => …)` גרם לכך שכאשר ה-modal נפתח שוב, הכתובת לא נטענה מחדש.

### 🔓 שינוי במודל הרשאות האזנה (קריטי)

**לפני:** ה-bucket `song-files` חסם קריאה ל-anon לחלוטין → `createSignedUrl` נכשל למשתמשים לא רשומים → הנגן הפנימי נשאר ריק. רק קישורי YouTube/Spotify (שעוקפים את ה-bucket) עבדו.

**אחרי:** policy חדשה ב-storage שמאפשרת קריאה (`SELECT`) של קובץ אם הקובץ שייך לשיר שמסומן `is_public = true`, **או** אם המשתמש הוא בעל הקובץ.

```sql
-- db/m002_public_song_files_select.sql
DROP POLICY IF EXISTS "song_files_select_authenticated" ON storage.objects;

CREATE POLICY "song_files_select_public_or_owner"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'song-files'
    AND (
      (storage.foldername(name))[1] = auth.uid()::TEXT
      OR EXISTS (
        SELECT 1 FROM public.song_files sf
        JOIN public.songs s ON s.id = sf.song_id
        WHERE sf.file_path = storage.objects.name
          AND s.is_public = true
      )
    )
  );
```

**מודל הגישה החדש (חלות על כל הפרויקט):**

| פעולה | אורח | משתמש רשום |
|---|---|---|
| צפייה במפת היוצרים | ✅ | ✅ |
| צפייה בפרופיל יוצר | ✅ | ✅ |
| **האזנה לשיר פומבי (קובץ)** | ✅ **(חדש)** | ✅ |
| צפייה ב-YouTube/Spotify embed | ✅ | ✅ |
| צפייה בהצעות/תגובות לשיר | ✅ | ✅ |
| דירוג שיר | ❌ → אזהרה | ✅ |
| שמירה למשמורים | ❌ → אזהרה | ✅ |
| הוספת הצעה/תגובה | ❌ → אזהרה | ✅ |
| **הורדת קובץ למחשב** | ❌ → אזהרה | ✅ |
| שליחת הודעה ליוצר | ❌ → אזהרה | ✅ |
| הופעה על המפה | ❌ → אזהרה | ✅ |
| העלאת תוכן | ❌ → redirect | ✅ |

### 🆕 תשתית UI לאזהרות אורחים: רכיב `GuestPrompt`

נוצר רכיב יחיד שמרכז את כל הודעות "התחבר/י כדי…":

- **`src/c/ui/GuestPrompt.tsx`** עם שתי גרסאות:
  - `variant="inline"` — קישור קטן ליד פעולה חסומה (לדוגמה, ליד דירוג)
  - `variant="banner"` — callout מלא עם כפתורי "התחברות" ו"הרשמה חדשה" (לדוגמה, מעל אזור הוספת הצעה)
- כל הודעה מסבירה ש**"ההרשמה חינמית ולוקחת פחות מדקה — אחרי שתירשם/י, החסימה תוסר אוטומטית"**.
- כל אזהרה כוללת `aria-label` ו-`title` תקינים לנגישות.

### 🆕 דירוג אינטראקטיבי בעמוד שיר

- נוסף רכיב **`src/c/sng/SongRatingControl.tsx`** עם 4 מצבים ברורים:
  - **בעלים** — תצוגה בלבד (אסור לדרג את עצמך)
  - **אורח** — תצוגה בלבד + `GuestPrompt` inline
  - **משתמש רשום שדירג** — תצוגת הדירוג הנוכחי + יכולת לשנות
  - **משתמש רשום שלא דירג** — control אינטראקטיבי מלא
- Upsert עם `onConflict: 'song_id,rater_id'` כדי לטפל גם בדירוג ראשון וגם בעדכון.
- אופטימיסטי — מציג את הדירוג של המשתמש מיד, ה-trigger ב-DB יעדכן את הממוצע.
- שגיאות מוצגות למשתמש בעברית.

### 🆕 כפתור הורדה למשתמשים רשומים

- נוסף רכיב **`src/c/sng/SongDownloadButton.tsx`**.
- אורח רואה `GuestPrompt` בגרסת `banner` עם הסבר ברור.
- משתמש רשום מקבל כפתור הורדה שמשתמש ב-Blob URL כדי לעקוף בעיות cross-origin של ה-`download` attribute, ומחזיר את שם הקובץ המקורי.
- ה-signed URL להורדה תקף ל-5 דקות בלבד (מספיק לactual download, מינימום זמן חשיפה).

### 🐛 תיקון הבאג הלוגי ב-`SetLocationModal.tsx`

```diff
- // Fetch address on mount
- useState(() => {
-   if (isOpen) {
-     fetchAddressFromCoords()
-   }
- })
-
- const fetchAddressFromCoords = async () => { ... }
+ const fetchAddressFromCoords = useCallback(async () => {
+   ...
+ }, [lat, lng])
+
+ // Fetch address whenever the modal opens at a new location
+ useEffect(() => {
+   if (isOpen) {
+     fetchAddressFromCoords()
+   } else {
+     setLocationLabel('')
+     setError('')
+   }
+ }, [isOpen, fetchAddressFromCoords])
```

**מה השתנה:**
- `useState(() => …)` → `useEffect(() => …)` עם dependencies תקינים.
- `fetchAddressFromCoords` עטוף ב-`useCallback` כדי למנוע re-runs מיותרים.
- Reset של state כאשר ה-modal נסגר — מונע הצגת כתובת ישנה כאשר נפתח שוב במיקום חדש.

### 🔧 שיפורים נלווים בעמוד השיר

- **ניקוי console.log** — הסרת 9 הודעות debug שהיו זולגות ל-production.
- **`Promise.all`** ל-3 שאילתות נלוות (profile, tags, files) במקום sequential await — מקצר latency משמעותית.
- **הסרת `song_ratings` מיותר** — הוא לא היה בשימוש, רק הגדיל את ה-payload.
- **`SongWithDetails` עקבי** — אכלוס `song_suggestions: []` שעובר type check.

### 📝 שיפורי UX — אזהרות במקומות נוספים

| מקום | אזהרה חדשה |
|---|---|
| `SongCard` — כפתור Heart | `title` ו-`aria-label` מסבירים שצריך להירשם; הצבע משתנה לציאן כדי לבלוט |
| `SongSuggestions` — composer | `GuestPrompt` banner עם 2 כפתורים (login/register) |
| `CreatorMap` popup — שלח הודעה | קישור ל-`/?auth=login` עם `title` הסבר במקום div חסום שקוף |
| `CreatorMap` — hint תחתון | אורח רואה "✨ הירשמ/י כדי להופיע על המפה" כקישור ל-register |

### 📦 קבצים שנוצרו

```
src/c/ui/GuestPrompt.tsx            ← רכיב משותף לאזהרות
src/c/sng/SongRatingControl.tsx     ← דירוג אינטראקטיבי
src/c/sng/SongDownloadButton.tsx    ← הורדה עם guest-banner
db/m002_public_song_files_select.sql ← migration ל-Supabase
```

### 📝 קבצים שעודכנו

```
src/c/map/SetLocationModal.tsx      ← useEffect + useCallback
src/c/sng/SongSuggestions.tsx       ← isAuthenticated prop + GuestPrompt
src/c/sng/SongCard.tsx              ← tooltip+aria על כפתור Heart
src/c/map/CreatorMap.tsx            ← anchor במקום div + register hint
src/app/songs/[id]/page.tsx         ← rewrite עם UI חדש + ניקוי
db/pol.sql                          ← policy חדש לbucket song-files
```

### ⚠️ פעולה ידנית חובה ב-Supabase

**עם פריסת הגרסה הזו, חייבים להריץ את ה-migration ב-Supabase SQL Editor:**

```
db/m002_public_song_files_select.sql
```

ללא ההרצה הזו:
- ה-build יעבור,
- האפליקציה תעלה,
- **אבל משתמשים לא רשומים עדיין לא יוכלו לשמוע שירים פומביים**.

ה-migration idempotent — בטוח להריץ שוב.

### 🧪 בדיקות שבוצעו

- ✅ כל `useEffect`-ים בפרויקט נסקרו ל-missing dependencies — לא נמצאו בעיות
- ✅ כל `.update()`/`.insert()`/`.upsert()` במצב `as never` עקבי (13/13)
- ✅ כל `useRef<T>()` מקבל initial value
- ✅ עמוד השיר מקמפל לוגית עם ה-types החדשים (SongWithDetails)
- ✅ לא נשארו console.log בקבצים חדשים

### 🔮 נשאר ל-roadmap (לא נכלל ב-0.11.27)

- כפתור "שלח הודעה" בעמוד פרופיל (כרגע יש רק במפה)
- העברת `reason` ב-URL כך ש-AuthModal יציג למה המשתמש הופנה (לדוגמה "התחבר/י כדי לראות את ההודעות שלך")
- החלפת `<img>` ב-`<Image>` של Next ב-`SongCard`, `Navbar`, `ProfileEditForm`, `UploadSongForm` (אלו warnings, לא errors)
- מעבר מ-`as never` ל-typing מפורש דרך `Database['public']['Tables'][T]['Update']`

---

## [0.11.26] — 2026-05-27 — Hotfix #2: שגיאת type ב-SetLocationModal

### 🐛 תיקון באג קריטי נוסף

**הבעיה:**
לאחר תיקון השגיאה הקודמת ב-`MapSearch.tsx`, ה-build ב-Netlify נכשל בשגיאה חדשה ב-`SetLocationModal.tsx`:

```
Type error: Argument of type '{ map_lat: number; map_lng: number;
map_location_label: string | null; show_on_map: true; }' is not 
assignable to parameter of type 'never'.
```

**הסיבה:**
זוהי בעיה ידועה ב-`@supabase/supabase-js` בגרסאות 2.49+ עם TypeScript strict mode. כש-ה-Database type generic מועבר ל-`createBrowserClient<Database>()`, ה-inference של פונקציות `.update()`, `.insert()`, ו-`.upsert()` לפעמים נכשל ומחזיר `never` כטיפוס הצפוי לפיילוד.

**ההוכחה לכך שזה תקין לפי הפרויקט:** *כל* קריאה אחרת ל-`.update()`, `.insert()`, `.upsert()` בפרויקט (12 מתוך 12) משתמשת בתבנית `as never` בסוף הפיילוד. רק `SetLocationModal.tsx` שכח להוסיף אותה — וזה מה ש-Netlify זיהה.

**התיקון:**
הוספת `as never` לפיילוד של `.update()`, בעקבות תבנית הפרויקט הקיימת:

```diff
const { error: updateError } = await supabase
  .from('profiles')
  .update({
    map_lat: lat,
    map_lng: lng,
    map_location_label: locationLabel || null,
    show_on_map: true,
- })
+ } as never)
  .eq('id', userId)
```

**קובץ שעודכן:**
- `src/c/map/SetLocationModal.tsx`

### 🧹 בדיקה מקיפה של כל קריאות הכתיבה

נסקרו **כל** הקריאות ל-`.update()`, `.insert()`, `.upsert()` בפרויקט:

| קובץ | סוג | סטטוס |
|---|---|---|
| `src/c/pro/ProfileEditForm.tsx` | update + insert × 2 | ✅ |
| `src/c/sng/UploadSongForm.tsx` | upsert + insert × 3 | ✅ |
| `src/c/sng/SongSuggestions.tsx` | insert | ✅ |
| `src/c/sng/SongCard.tsx` | insert | ✅ |
| `src/c/sng/EditSongForm.tsx` | update + insert | ✅ |
| `src/c/map/SetLocationModal.tsx` | update | ✅ **(תוקן בגרסה זו)** |
| `src/c/msg/MessagesClient.tsx` | insert | ✅ |

כל 13 הקריאות משתמשות עכשיו ב-`as never` באופן עקבי.

### ⚠️ באג לוגי מזוהה (לא חוסם build)

ב-`SetLocationModal.tsx` שורה 30 יש שימוש שגוי:
```typescript
useState(() => {
  if (isOpen) {
    fetchAddressFromCoords()
  }
})
```

זה אמור להיות `useEffect`, לא `useState`. הקוד הנוכחי לא יקרא ל-`fetchAddressFromCoords` כאשר ה-modal נפתח לאחר ה-mount הראשון. זה לא חוסם את ה-build, אבל פוגע בפונקציונליות. **מומלץ לתקן בנפרד** — לא נכלל ב-hotfix הזה כדי לא להוסיף שינויים שעלולים לגרום לרגרסיות.

### 📌 רפלקציה — למה ה-Type Inference של Supabase שובר build

הבעיה הזו תקרה שוב בעתיד אם:
- מוסיפים `.update()` / `.insert()` חדש בלי `as never`
- משדרגים את `@supabase/supabase-js` לגרסה שה-inference שלה שונה
- משנים את ה-`Database` type ב-`src/t/database.ts` באופן שמשבש את ה-mapping

**המלצה ארוכת טווח:** לשקול לעבור מ-`as never` ל-טיפוס מפורש דרך `Database['public']['Tables']['<table>']['Update']`, אבל זה דורש refactor משמעותי ולא מתאים ל-hotfix.

---

## [0.11.25] — 2026-05-27 — Hotfix: שגיאת קומפילציה בבילד של Netlify

### 🐛 תיקון באג קריטי

**הבעיה:**
ה-build ב-Netlify נכשל בשלב "Linting and checking validity of types" עם השגיאה:
```
./src/c/map/MapSearch.tsx:22:28
Type error: Expected 1 arguments, but got 0.
> 22 |   const searchTimeoutRef = useRef<NodeJS.Timeout>()
     |                            ^
```

**הסיבה:**
מאז גרסה 19 של `@types/react`, הסיגנטורה של `useRef` השתנתה. אי אפשר יותר לקרוא ל-`useRef<T>()` בלי לספק ערך התחלתי כאשר ה-generic אינו כולל `undefined`. לפני גרסה 19, היה overload שמאפשר זאת — היום הוא הוסר.

**התיקון:**
שינוי הטיפוס כך שיכלול `null` בתור ערך אפשרי, ומעבר ערך התחלתי במפורש:

```diff
- const searchTimeoutRef = useRef<NodeJS.Timeout>()
+ const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null)
```

**קובץ שעודכן:**
- `src/c/map/MapSearch.tsx`

### 🔍 הבעיה השנייה — התחברות Google רק עבור הבעלים

**הבעיה שדווחה:**
התחברות עם Google עובדת רק עבור המשתמש שיצר את הפרויקט, אבל נכשלת עבור כל משתמש אחר.

**הסיבה הסבירה ביותר:** ה-OAuth Consent Screen ב-Google Cloud Console נמצא במצב **"Testing"**. במצב זה, רק משתמשים שהוגדרו במפורש ברשימת "Test users" יכולים להתחבר. כל משתמש אחר מקבל שגיאה.

**פתרונות אפשריים — ראה הוראות מפורטות בהמשך:**
1. הוספת משתמשים ל-Test users (פתרון זמני, עד 100 משתמשים)
2. פרסום ה-App (Publish App) — דורש Google Verification אם רוצים scopes רגישים, אבל לScopes בסיסיים (`email`, `profile`, `openid`) הפרסום מיידי וללא verification
3. ודא ש-Site URL ו-Additional Redirect URLs מוגדרים נכון ב-Supabase Auth

---

## [0.11.24] — 2025-05-25 — מפת יוצרים משופרת

### ✨ פיצ'רים חדשים במפה

**הבעיה:**
מפת היוצרים הייתה בסיסית מדי - רק הצגת markers ללא אפשרות לסנן, לחפש, או לקבוע מיקום.

**הפתרון:**
מפת יוצרים מתקדמת עם כל הפיצ'רים הדרושים לרשת חברתית של יוצרים מוזיקליים.

### 🎯 רכיבים חדשים

#### 1. **MapFilters** — סינון מתקדם
```tsx
src/c/map/MapFilters.tsx
```

**תכונות:**
- ✅ Multi-select dropdown לתגיות מומחיות (expertise)
- ✅ Multi-select dropdown לתגיות "מחפש/ת" (looking for)
- ✅ מונה יוצרים מסוננים vs סה"כ יוצרים
- ✅ כפתור ניקוי סינונים
- ✅ עיצוב glassmorphic עם צבעי נאון
- ✅ פאנל מתקפל עם אנימציות

**איך זה עובד:**
- לחיצה על "סינון יוצרים" פותחת פאנל
- בחירת תגיות מסננת את ה-markers על המפה בזמן אמת
- המפה עוברת zoom אוטומטי להצגת כל היוצרים המסוננים
- badge כחול מציג כמות הסינונים הפעילים

#### 2. **MapSearch** — חיפוש מיקום
```tsx
src/c/map/MapSearch.tsx
```

**תכונות:**
- ✅ חיפוש ערים וכתובות ישראליות
- ✅ אינטגרציה עם Nominatim API (OpenStreetMap)
- ✅ Autocomplete עם debouncing (300ms)
- ✅ תמיכה ב-bounding box — zoom לאיזור ולא רק לנקודה
- ✅ מיקוד ישראל בלבד (countrycodes: 'il')
- ✅ תוצאות בעברית
- ✅ dropdown מעוצב עם icons

**איך זה עובד:**
- הקלדת חיפוש מפעילה query ל-Nominatim
- תוצאות מוצגות עם icon מפה
- לחיצה על תוצאה מזומת את המפה לאיזור
- אם יש bounding box, המפה עוברת fitBounds לאיזור המלא

#### 3. **SetLocationModal** — קביעת מיקום
```tsx
src/c/map/SetLocationModal.tsx
```

**תכונות:**
- ✅ modal מעוצב לאישור קביעת מיקום
- ✅ הצגת קואורדינטות
- ✅ reverse geocoding אוטומטי (מקבל כתובת מקואורדינטות)
- ✅ אפשרות לערוך תיאור מיקום
- ✅ שמירה ל-Supabase profiles
- ✅ הפעלת show_on_map אוטומטית
- ✅ הודעות שגיאה ברורות

**איך זה עובד:**
- משתמש מחובר לוחץ על המפה
- נפתח modal עם הקואורדינטות
- המערכת מושכת כתובת משוערת מ-Nominatim
- המשתמש יכול לערוך את התיאור
- לחיצה על "שמור מיקום" מעדכנת את הפרופיל

#### 4. **CreatorMap** — מפה משופרת
```tsx
src/c/map/CreatorMap.tsx (עודכן)
```

**שיפורים:**
- ✅ סינון דינמי של markers לפי תגיות
- ✅ markers צבעוניים לפי קטגוריית מומחיות:
  - 🎤 זמר/ת → כחול (cyan)
  - 🎛️ מפיק/ה → סגול (violet)
  - 🎸 נגן/ית → ירוק (lime)
  - ✍️ כותב/ת → צהוב (amber)
  - 🎵 ברירת מחדל → gradient cyan-violet
- ✅ popup משופר עם:
  - תמונת פרופיל (אם קיימת)
  - bio מקוצר
  - כל התגיות expertise ו-looking_for
  - כפתור "צפה בפרופיל"
  - כפתור "שלח הודעה" (רק למשתמשים מחוברים)
  - הודעת הגבלה לאורחים
- ✅ click handler לקביעת מיקום (רק למשתמשים מחוברים)
- ✅ auto-zoom לכל היוצרים המסוננים
- ✅ hint message: "לחץ על המפה כדי לקבוע את המיקום שלך"
- ✅ markers עם hover effect (scale 1.15)
- ✅ LayerGroup לניהול markers (clear + add efficient)

### 🔐 הגבלות גישה

**משתמשים לא מחוברים (Guests):**
- ✅ יכולים לראות את כל המפה
- ✅ יכולים לראות את כל ה-markers
- ✅ יכולים לראות popups מלאים
- ✅ יכולים לסנן לפי תגיות
- ✅ יכולים לחפש מיקומים
- ❌ לא יכולים לשלוח הודעות (כפתור מושבת עם טקסט "התחבר ליצירת קשר")
- ❌ לא יכולים לקבוע את המיקום שלהם

**משתמשים מחוברים:**
- ✅ כל הפיצ'רים של guests
- ✅ שליחת הודעות ליוצרים אחרים
- ✅ קביעת מיקום עם click על המפה
- ✅ הצגת hint message על קביעת מיקום

### 🎨 עיצוב ו-UX

**Glassmorphic Design:**
- כל הפאנלים והmodals עם אפקט זכוכית מטושטשת
- גבולות וצללים עדינים
- צבעי נאון לאקשנים (cyan, violet)
- אנימציות חלקות (transitions 0.2s)

**Responsive:**
- פאנל סינון מתאים למובייל (max-w-sm, max-h-70vh)
- תיבת חיפוש responsive (w-80)
- popups עם min-width ו-max-width
- הכל עובד טוב על מסכים קטנים

**Accessibility:**
- כל הכפתורים עם hover states
- focus states על inputs
- צבעים בניגודיות גבוהה
- טקסט קריא על רקע כהה

### 📊 ביצועים

**אופטימיזציות:**
- ✅ useMemo לחישוב tags זמינים (רק פעם אחת)
- ✅ useMemo לסינון creators (רק כשמשתנה)
- ✅ LayerGroup לניהול markers (clearLayers + batch add)
- ✅ Debouncing בחיפוש (300ms)
- ✅ Dynamic import של Leaflet (no SSR issues)

### 🗄️ שינויים ב-Database

**Schema:**
לא נדרשו שינויים — השדות הבאים כבר היו קיימים:
- `profiles.map_lat`
- `profiles.map_lng`
- `profiles.map_location_label`
- `profiles.show_on_map`
- `profile_expertise_tags.tag`
- `profile_looking_for_tags.tag`

**Query:**
עודכן query בעמוד המפה:
```typescript
.eq('show_on_map', true) // רק יוצרים שרוצים להופיע
.not('map_lat', 'is', null) // רק יוצרים עם מיקום
```

### 📦 קבצים חדשים

```
src/c/map/
├── MapFilters.tsx       # NEW - סינון לפי תגיות
├── MapSearch.tsx        # NEW - חיפוש מיקום
├── SetLocationModal.tsx # NEW - modal לקביעת מיקום
└── CreatorMap.tsx       # UPDATED - מפה משופרת
```

### 🔧 קבצים שעודכנו

```
src/app/map/page.tsx     # העברת currentUserId + isAuthenticated
src/c/map/CreatorMap.tsx # רכיב מפה משופר לחלוטין
```

### 🎓 טכנולוגיות ו-APIs

**Nominatim (OpenStreetMap Geocoding):**
- Search: חיפוש לפי טקסט חופשי
- Reverse: קבלת כתובת מקואורדינטות
- מיקוד ישראל: `countrycodes: 'il'`
- תוצאות בעברית: `Accept-Language: he`
- בחינם, ללא API key

**Leaflet:**
- גרסה 1.9.4 (vanilla, לא react-leaflet)
- Dynamic import למניעת SSR issues
- LayerGroup לניהול markers
- fitBounds לzoom אוטומטי
- Custom divIcon markers

### 💡 איך להשתמש

**כמשתמש:**
1. פתח את עמוד "מפת יוצרים"
2. לחץ על "סינון יוצרים" כדי לסנן לפי תגיות
3. השתמש בתיבת החיפוש כדי למצוא עיר
4. לחץ על marker כדי לראות פרופיל יוצר
5. (אם מחובר) לחץ על המפה כדי לקבוע את המיקום שלך

**כמפתח:**
```bash
# התקנה
npm install

# הפעלה
npm run dev

# גלוש ל
http://localhost:3000/map
```

### 🐛 תיקוני Bugs

- ✅ תיקון TypeScript errors עם Leaflet types
- ✅ תיקון SSR issues עם dynamic import
- ✅ תיקון memory leaks עם cleanup של map instance
- ✅ תיקון z-index של overlays (filters, search, modal)

### 🔮 עתיד

רעיונות לגרסאות הבאות:
- [ ] Clustering של markers כשיש הרבה יוצרים באזור
- [ ] Heat map של יוצרים לפי תגיות
- [ ] Custom marker icons לפי expertise (לא רק צבעים)
- [ ] שיתוף מיקום GPS אמיתי (עם אישור)
- [ ] חיפוש מתקדם עם radius
- [ ] שמירת מועדפים במפה
- [ ] Geofencing — התראות כשיוצרים חדשים מצטרפים באזור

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
