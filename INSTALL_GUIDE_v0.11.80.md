# INSTALL_GUIDE — Gather Songs v0.11.80

> **Release type**: New dependency (`@sentry/nextjs@^9.40.0`) + new code (browser-only Sentry init + privacy redaction layer + App Router error boundaries) + 6 new env vars + the existing Cloudflare Workers Observability surfaced as the server-side monitoring path. **MANUAL OP: REQUIRED** — see Hebrew section below for step-by-step.

---

## 📖 הסבר בעברית — מה התעדכן ב-v0.11.80 ומה אתה צריך לעשות

### מה השתנה

v0.11.80 מוסיף לאתר **error monitoring** (מעקב אחר באגים בייצור). כשמשתמש נתקל בbug, השגיאה תישלח אוטומטית ל-dashboard שלך עם פרטי הקריסה — בלי להמתין שמישהו ידווח לך.

נבחרה **גישה הייברידית** (אופציה A מההשוואה):

- **צד שרת** (Cloudflare Workers): משתמשים ב-**Cloudflare Workers Observability** שכבר היה פעיל אצלך מ-v0.11.79. אין מה להתקין, אין מה להגדיר. הוא כבר אוסף הכל.
- **צד דפדפן** (קוד שרץ אצל המשתמש): מתקינים **Sentry** רק לצד הדפדפן. ה-SDK של Sentry **לא** נשלח לקוד השרת, כדי למנוע את הבעיות המתועדות של Sentry+OpenNext+Workers ב-2026.

### מה צריך לעשות ידנית (בערך 15 דקות עבודה)

יש 8 שלבים. אם תעצור באמצע, האתר עדיין יעבוד — Sentry פשוט לא ידווח לשום מקום עד שתסיים את כולם. כלומר, **אין שלב שיהרוס לך משהו אם תקפיא באמצע**.

---

### 🔵 שלב 1: הירשם ל-Sentry (3 דקות)

1. היכנס ל-https://sentry.io/signup/
2. תוכל להירשם דרך GitHub / Google / מייל. הכי מהיר זה GitHub אם יש לך חשבון שם.
3. כשמבקשים "Organization Name" — תן שם קצר באנגלית, למשל `gather-songs`. **שמור את השם הזה** — תצטרך אותו בשלב 5.
4. הfree plan מספיק לחלוטין. נותן 5,000 שגיאות בחודש בחינם, וזה הרבה.

---

### 🔵 שלב 2: צור פרויקט חדש מסוג Next.js (2 דקות)

1. אחרי שנכנסת ל-Sentry, אתה צריך להגיע לעמוד "Create a new project".
   - אם זו ההרשמה הראשונה, זה יקפוץ אוטומטית.
   - אם לא, לחץ על "Projects" בתפריט השמאלי → "+ Create Project".
2. בחר את הplatform: **Next.js** (יש רשימה של frameworks; חפש Next.js — יש לו אייקון של משולש שחור).
3. תן לפרויקט שם — למשל `gather-songs-prod`. **שמור את השם הזה** (זה ה-"Project Slug") — תצטרך אותו בשלב 5.
4. לחץ "Create Project". זה יביא אותך לעמוד הוראות התקנה — **תתעלם מההוראות שם**, כי כל הקוד כבר כתוב במערכת שלך. אנחנו רק צריכים לאסוף את הערכים.

---

### 🔵 שלב 3: העתק את ה-DSN (1 דקה)

ה-DSN הוא URL מיוחד ש-Sentry משתמש בו כדי לדעת לאיזה פרויקט לשלוח את השגיאות.

1. בתוך הפרויקט שיצרת: **Settings** (גלגל שיניים בתפריט) → **Projects** → לחץ על שם הפרויקט שלך → **Client Keys (DSN)** בתפריט הצד.
2. תראה שורה בשם "DSN" עם URL שמתחיל ב-`https://...@o000000.ingest.sentry.io/...`.
3. לחץ על אייקון העתקה ליד ה-DSN. **שמור אותו בצד** — תצטרך אותו בשלב 6.

⚠️ **לא סודי**: ה-DSN מוטמע ב-JavaScript של הדפדפן ונחשף לכל אחד שנכנס לאתר. זה תקין; Sentry בנוי כך. ה-DSN הוא רק "כתובת שליחה" — מי שמשתמש בו לא יכול לקרוא שום מידע. רק ה-AUTH_TOKEN משלב 4 הוא הסוד האמיתי.

---

### 🔵 שלב 4: צור Auth Token (2 דקות)

ה-Auth Token משמש את ה-build process להעלות source maps ל-Sentry (כדי שסטאק טריידס יראו את הקוד המקורי שלך ולא minified hash).

1. ב-Sentry: **Settings** (גלגל שיניים בתפריט הראשי) → **Auth Tokens** בתפריט הצד (תחת "Account").
2. לחץ **+ Create New Token**.
3. שדה "Name": תן לו שם זיהוי, למשל `gather-songs cloudflare deploy`.
4. שדה "Scopes": **חייב לסמן את שני אלה**:
   - `project:releases`
   - `project:write`
5. לחץ "Create Token".
6. תופיע שורה ארוכה שמתחילה ב-`sntrys_`. **העתק את זה מיד** — Sentry לא יראה לך אותו שוב אחרי שתסגור את העמוד. שמור אותו בצד (במנהל סיסמאות, או טקסטפייל לוקאלי שתמחק אחר כך).

⚠️ **סודי**: זה ה-Auth Token. אל תשתף אותו, אל תקמיט אותו ל-git, אל תכניס אותו ל-NEXT_PUBLIC_* (זה אומר לדפדפן). אם בטעות חשפת אותו — חזור לעמוד הזה ב-Sentry, מחק את הtoken, וצור חדש.

---

### 🔵 שלב 5: רשום את ה-Organization Slug ואת ה-Project Slug (30 שניות)

1. ב-Sentry: **Settings** → **General Settings**.
2. שדה "Organization Slug" — שורת טקסט קצרה באנגלית (כנראה אותו שם שנתת ברישום, כמו `gather-songs`). זה ה-`SENTRY_ORG`. רשום בצד.
3. ב-Sentry: **Settings** → **Projects** → לחץ על שם הפרויקט שלך → השם בקופסה למעלה הוא ה-Project Slug (כמו `gather-songs-prod`). זה ה-`SENTRY_PROJECT`. רשום בצד.

---

### 🔵 שלב 6: הוסף 6 משתני סביבה ל-Cloudflare Workers (5 דקות)

עכשיו יש לך את כל הערכים. הגיע הזמן להגדיר אותם ב-Cloudflare כדי שה-Worker יוכל לדעת איפה לשלוח שגיאות + להעלות source maps בזמן הdeploy.

1. היכנס ל-Cloudflare Dashboard: https://dash.cloudflare.com/
2. בתפריט הצד: **Workers & Pages** → לחץ על **gather-songs** (או איך שקראת ל-Worker שלך).
3. בתוך הWorker: **Settings** → **Variables and Secrets**.
4. הוסף את 6 המשתנים הבאים. שים לב: **5 הם Variable** (רגיל), **רק SENTRY_AUTH_TOKEN הוא Secret** (מוצפן).

| Key | Type | Value (מאיפה?) |
|---|---|---|
| `NEXT_PUBLIC_SENTRY_DSN` | Variable | ה-DSN משלב 3 |
| `NEXT_PUBLIC_SENTRY_ENVIRONMENT` | Variable | `production` (כתוב את המילה הזו בדיוק) |
| `NEXT_PUBLIC_SENTRY_RELEASE` | Variable | `0.11.80` |
| `SENTRY_AUTH_TOKEN` | **Secret** | ה-token משלב 4 (שמתחיל ב-`sntrys_`) |
| `SENTRY_ORG` | Variable | ה-Organization Slug משלב 5 |
| `SENTRY_PROJECT` | Variable | ה-Project Slug משלב 5 |

⚠️ **חשוב**: שים לב לבחור בדרופ-דאון "Type" → **Secret** רק עבור `SENTRY_AUTH_TOKEN`. אם בטעות שמת אותו כ-Variable, מחק וצור מחדש כ-Secret. ההפך גם — אם שמת variable רגיל כ-Secret, זה לא יזיק (פשוט פחות נוח כי לא תוכל לראות את הערך אחר כך).

5. **לא לשכוח לשמור** את ההגדרות בלחצן Save / Apply שבתחתית.

---

### 🔵 שלב 7: עדכן את GitHub Secrets (2 דקות, רק אם אתה משתמש ב-GitHub Actions)

⚠️ **דלג על שלב זה אם אתה מ-deploy ידנית** (`npm run deploy` מהמחשב שלך). שלב זה רק עבור CI/CD אוטומטי דרך GitHub Actions.

1. היכנס ל-GitHub → ה-repo של gather-songs → **Settings** → **Secrets and variables** → **Actions**.
2. הוסף 3 secrets חדשים (משולב עם ה-secrets הקיימים):

| Secret name | Value |
|---|---|
| `SENTRY_AUTH_TOKEN` | ה-token משלב 4 |
| `SENTRY_ORG` | ה-Organization Slug משלב 5 |
| `SENTRY_PROJECT` | ה-Project Slug משלב 5 |

3. אם יש לך workflow file ב-`.github/workflows/deploy-cloudflare.yml`, ודא שהוא מעביר את הsecrets האלה כ-env vars אל הbuild step. הקובץ הנוכחי כנראה כבר לא תומך בזה — הוסף את השורות הבאות תחת `env:` של ה-build step (אם לא קיימות):

```yaml
env:
  SENTRY_AUTH_TOKEN: ${{ secrets.SENTRY_AUTH_TOKEN }}
  SENTRY_ORG: ${{ secrets.SENTRY_ORG }}
  SENTRY_PROJECT: ${{ secrets.SENTRY_PROJECT }}
```

זה הכרחי **רק אם אתה רוצה source maps**. אם אתה מוותר על source maps (סטאקים שלך יראו minified chunk names במקום שמות קבצים), אתה יכול לדלג על שלב 7 לחלוטין ועדיין לקבל error tracking — פשוט פחות קריא.

---

### 🔵 שלב 8: Deploy + טסט (3 דקות)

עכשיו הכל מוגדר. הגיע הזמן להפעיל.

#### 8.א — אם אתה משתמש ב-GitHub Actions

פשוט push ל-`main` כרגיל:

```bash
cd /path/to/gather-songs
git add .
git commit -m "v0.11.80 — hybrid error monitoring (CF Workers Observability + Sentry browser-only)"
git push
```

תראה את ה-workflow רץ ב-GitHub → Actions tab.

#### 8.ב — אם אתה משתמש ב-deploy ידני

```bash
cd /path/to/gather-songs

# קבע את משתני הסביבה לבילד מקומי (סשן זה בלבד)
export SENTRY_AUTH_TOKEN=sntrys_xxxxxxxxxxxx   # הtoken משלב 4
export SENTRY_ORG=gather-songs                  # ה-org משלב 5
export SENTRY_PROJECT=gather-songs-prod         # ה-project משלב 5

npm install
npm run deploy
```

#### בדיקה אחרי deploy

1. **בדוק שה-build הצליח**: לא צריכות להיות שגיאות כתומות בלוג. אם רואה "Uploaded source maps to Sentry" — שלב 7 עבד.
2. **כנס לאתר** ב-https://gather-songs.com (או הdomain שלך).
3. **בדוק ב-DevTools של הדפדפן** (F12 → Network tab): כשנכנס ל-/songs או דף אחר, צריך להיראות בקשה ל-`ingest.sentry.io`. אם רואה אותה — Sentry פעיל בצד הדפדפן.
4. **חולל שגיאה במזיד** כדי לאמת: היכנס ל-Console של הדפדפן (F12 → Console) והדבק:

```javascript
throw new Error('Test error from v0.11.80 install — please ignore')
```

5. רענן את הדף. תוך 30-60 שניות, השגיאה תופיע ב-Sentry → Issues → Top issues. תראה את ההודעה, את הסטאק, את הדפדפן/OS, ואת ה-URL.
6. **בדוק את Workers Observability** (זה הצד-שרת): Cloudflare Dashboard → Workers & Pages → gather-songs → **Logs** tab. תראה את ה-invocation log של הquery הזה. בכל log אתה יכול לראות את ה-status code, ה-CPU time, וכל console.log/error.

אם שני אלה עובדים — סיימת! 🎉

---

### מה לא לעשות

- **אל תוסיף `instrumentation.ts`** (בלי `-client` בסוף) ל-root. הוא יעלה את ה-Sentry SDK ל-runtime השרת ויחזיר את הבאגים הידועים שאנחנו עוקפים. **רק `instrumentation-client.ts`** קיים.
- **אל תפעיל Session Replay** ב-Sentry. הוא כבר מבוטל בקוד (ב-`integrations: []` ובsample rates שמוגדרים ל-0), אבל בכל מקרה אל תפעיל אותו דרך ה-dashboard של Sentry. הוא יקליט טקסט מילים בעברית = creative IP של משתמשים, וזה בדיוק מה שהפלטפורמה אמורה להגן עליו.
- **אל תוסיף את `@sentry/cloudflare`** או `@sentry/node` ל-package.json. הם לא צריכים להיות מותקנים.

### אם משהו לא עובד

| תסמין | סיבה אפשרית | מה לעשות |
|---|---|---|
| Build נכשל עם `Failed to upload source maps` | חסר אחד מהשלושה: SENTRY_AUTH_TOKEN / SENTRY_ORG / SENTRY_PROJECT | בדוק את שלב 6 (Cloudflare) או 7 (GitHub) |
| השגיאה לא מופיעה ב-Sentry אחרי 1 דקה | NEXT_PUBLIC_SENTRY_DSN לא הוגדר או הוגדר עם value שגוי | בדוק את ה-Cloudflare → Variables. שים לב שאין רווחים מסביב ל-URL. |
| השגיאה מופיעה ב-Sentry אבל הstack trace מראה `[chunk-xxx].js` | source maps לא הועלו | בדוק שהbuild log אומר "Uploaded source maps". אם לא — שלב 6 (SENTRY_AUTH_TOKEN). |
| יש 5,000 שגיאות בחודש ואני חייב לשלם | זה ה-rate limit של הfree tier | במצב זה כנראה יש לך bug משמעותי. סדר אותו לפי הdashboard ויחזרו פחות שגיאות. |
| אני רוצה לבטל את Sentry לגמרי זמנית | לכבות בלי לעקור | מחק את `NEXT_PUBLIC_SENTRY_DSN` מ-Cloudflare → Variables ועשה redeploy. ה-SDK עדיין יישלח לדפדפן (קוד מת) אבל לא יישלחו שום אירועים. |

---

## ✅ Smoke test צ'קליסט

אחרי שגמרת, רוץ את הצ'קליסט הזה כדי לאמת שכלום לא נשבר:

- [ ] האתר עולה ב-https://gather-songs.com ללא 500
- [ ] `/about` בעברית, `/en/about` באנגלית
- [ ] `/map` נטען עם פינים
- [ ] `/songs` מציג שירים
- [ ] DevTools → Network: יש בקשות ל-ingest.sentry.io
- [ ] Sentry Issues tab — מקבל את ה-test error שגרמת מ-Console
- [ ] Cloudflare Workers → Logs — מקבל invocation logs
- [ ] התנהגות זהה לחלוטין ל-v0.11.79 (אין משהו "חדש" שמשתמש רואה — מוניטורינג זה מאחורי הקלעים)

---

## 🔄 Rollback אם יש בעיה

אם אחרי הdeploy יש בעיה ייצורית:

```bash
git revert HEAD          # מבטל את ה-commit של v0.11.80
git push                 # מפעיל auto-deploy חזרה ל-v0.11.79
```

ה-rollback בטוח כי:
- אין שינויי DB
- אין שינויי storage policies
- אין שינויי RLS
- ה-Sentry env vars נשארים מוגדרים ב-Cloudflare (לא מזיק — בלי הקוד הם פשוט מתעלמים)

אחרי שגמרת לפתור, אפשר לחזור ל-v0.11.80 דרך `git revert` נוסף או הdeploy מחדש מ-main.

---

## 📖 English summary

This release adds error monitoring via a hybrid approach: **Cloudflare Workers Observability** (already enabled in `wrangler.jsonc`) covers server-side; **Sentry browser-only** covers client-side. The Sentry init lives at `instrumentation-client.ts` (Next.js 15.3+ convention) and is auto-loaded for the browser only — there is NO `instrumentation.ts` file, so the Sentry SDK never enters the Cloudflare Workers runtime. This deliberately avoids the documented `@sentry/nextjs` + OpenNext + Workers issues from Q1 2026 (upstream GitHub #18842, #18843, #19213).

### Privacy posture

- `sendDefaultPii: false`
- `tracesSampleRate: 0` (no performance tracing)
- `replaysSessionSampleRate: 0` + `replaysOnErrorSampleRate: 0` (no Session Replay — would record lyric text the platform protects)
- `Replay` integration deliberately excluded from `integrations: []` (defence in depth)
- Recursive scrubber in `src/lib/monitoring/sanitize.ts` strips keys matching `email` / `phone` / `lyric*` / `password` / `token` / `secret` / `cookie` / `authorization` / `session` / `apikey` / `api_key` / `api-key` (case-insensitive substring; entire subtree replaced)
- `cookie` / `authorization` / `set-cookie` request headers explicitly deleted

### Required manual steps

1. Sign up at sentry.io (free tier covers 5,000 events/month).
2. Create a new Next.js project; copy the DSN.
3. Create an Auth Token with `project:releases` + `project:write` scopes.
4. Note your Organization Slug + Project Slug.
5. In Cloudflare Dashboard → Workers → `gather-songs` → Settings → Variables and Secrets, add:
   - `NEXT_PUBLIC_SENTRY_DSN` (Variable)
   - `NEXT_PUBLIC_SENTRY_ENVIRONMENT=production` (Variable)
   - `NEXT_PUBLIC_SENTRY_RELEASE=0.11.80` (Variable)
   - `SENTRY_AUTH_TOKEN` (**Secret**)
   - `SENTRY_ORG` (Variable)
   - `SENTRY_PROJECT` (Variable)
6. (Optional) If using GitHub Actions, mirror the three Sentry secrets to GitHub Secrets and pass them to the build step via `env:`.
7. Deploy: `git push` (CI) or `npm run deploy` (manual).
8. Trigger a test error from the browser DevTools console (`throw new Error('test')`) and verify it appears in Sentry → Issues within 60 seconds.

### Build verification

- `npx tsc --noEmit` → 0 errors
- `npm test` → 125 passed / 16 skipped / 0 failed (was 80; +45 are new monitoring-sanitize tests)
- `npx next build` → clean
- `npx opennextjs-cloudflare build` → clean (worker.js 2.3 KB, handler.mjs 1.75 MiB gzipped — well under both 3-MiB free and 10-MiB paid Worker limits)
- Audit greps: `useRef<T>()` / `useState(() =>` / `console.log` — all zero
- Operational `dangerouslySetInnerHTML` count: 1 (unchanged; JsonLd.tsx:86)

### If something breaks

`git revert HEAD && git push` rolls back cleanly. No DB migration, no storage policy change, no RLS change — only env vars + new files. Reverting drops the code; Sentry env vars in Cloudflare can stay (they just become inert without the code that reads them).

### What's deferred to v0.11.81

- Per-profile dynamic OG images (was the SECONDARY brief of v0.11.80, punted because monitoring was the bigger piece). Same machinery as the existing `src/app/songs/[id]/opengraph-image.tsx`; new file goes at `src/app/pro/[username]/opengraph-image.tsx`.
- `safeUrlForCss()` hardening to reject scheme-relative URLs (`//host`). Soft-spot logged v0.11.79.
- Un-skipping the 16 stub tests pending a `gather-songs-test` Supabase project.

---

## 🆘 Help

If you get stuck on a step:
1. The detailed problem (which step, what error message) should be enough for any AI assistant to help. The `.ai-context.md` Convention #21 documents the full architecture.
2. The 45 unit tests in `src/test/monitoring-sanitize.test.ts` are the regression guard — if a future change ever weakens the privacy redaction, those tests catch it.
3. Sentry's documentation for the Next.js SDK is at https://docs.sentry.io/platforms/javascript/guides/nextjs/ — note that we use the BROWSER configuration only.
