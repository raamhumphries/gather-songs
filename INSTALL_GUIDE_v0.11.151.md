# INSTALL_GUIDE — gather-songs v0.11.151

**Version 0.11.151** | Focus: SEC-3 — dependency security · QA-2 — checks on every PR.

> ✅ **אין משימה בשבילך.** אין SQL, אין הגדרות, אין שינוי באתר עצמו.

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה יש בגרסה

**עדכוני אבטחה לתלויות (SEC-3).** היו 56 התרעות אבטחה פתוחות — 7 קריטיות
ו־19 גבוהות. הן הצטברו כי ה־repo הפך לציבורי ו־Dependabot התחיל לעבוד, וגם
פתח 16 בקשות שינוי שאף אחד לא טיפל בהן.

- עודכן **כל מה שאפשר בלי לשבור**: `undici`, `form-data`, `ws`,
  `browserslist`, `semver` ועוד — כולם בקובץ הנעילה בלבד.
- עודכן `happy-dom` מ־15 ל־21, שסגר את ההתרעה **הקריטית** היחידה שהייתה
  רלוונטית. זו הסביבה שבה רצות הבדיקות, לא האתר.
- **שים לב לשניים שזזו יותר ממה שנראה**: `next` מ־16.4.6 ל־16.5.3
  ו־`@sentry/nextjs` מ־11.8 ל־11.28. אלה גרסאות משנה בתוך הטווח שכבר היה
  מוגדר, ולכן העדכון לקח אותן לבד — אבל זו המסגרת עצמה ומערכת הדיווח על
  שגיאות, על אתר חי. כל הבדיקות והבנייה עוברות, **והבדיקה של Cloudflare
  ב־PR היא זו שמוכיחה שהאתר באמת נבנה על הגרסה החדשה**. אחרי הפרסום שווה
  להיכנס לאתר ולוודא שעמוד שיר, הצ'אט וההתראות עובדים כרגיל.
- **לא** עודכן `@opennextjs/cloudflare` לגרסה שnpm הציע: ההצעה של npm הייתה לרדת מגרסה 1.20
  לגרסה 0.2 — כלומר אחורה, לגרסה שלא תומכת ב־Next.js שלנו בכלל. זה היה שובר
  את הבנייה לאתר החי. נרשם כמוסכמה #34 כדי שזה לא יקרה בטעות בעתיד.
- **לא** עודכנה חבילת vitest (כלי הבדיקות): זה קפיצה של שלוש גרסאות ראשיות
  והיא דורשת עבודה משלה. היא דווקא לא מגיעה לאתר. רשום כמשימה נפרדת.

**בדיקות אוטומטיות על כל Pull Request (QA-2).** עד היום הבדיקה האוטומטית
היחידה על PR הייתה הבנייה של Cloudflare. מעכשיו כל PR מריץ אוטומטית גם:
בדיקת טיפוסים, בדיקת איכות קוד, 1,537 הבדיקות, והבנייה. זה לא מחליף את
Workers Builds — זו עדיין הבדיקה שמחליטה אם אפשר לפרסם.

נקודה אחת שכדאי לדעת: הבדיקה רצה עם ערכי Supabase מדומים (לא אמיתיים, ולא
סודות), ולכן **היא תרוץ גם על ה־PRים של Dependabot** — ככה תדע אם עדכון של
הבוט באמת שובר משהו, במקום לראות X אדום בלי הסבר.

**דבר אחד שה־CI תפס כבר בריצה הראשונה שלו.** עדכון התלויות העלה בשקט את
גרסת ה־Node המינימלית של הפרויקט ל־22.19 (`undici` החדש דורש אותה). אצלך
רץ Node 22.20 ואצל Cloudflare גרסה עדכנית, אז שתי הבניות עברו והסתירו את זה —
אבל מי שהיה מריץ על Node 20 היה נתקע. עכשיו זה כתוב ב־`package.json`
(`engines`), וה־CI רץ על 22.

### 1. מה צריך לעשות?

**כלום.** המיזוג ל־`main` מפרסם כרגיל. אם אתה עובד על הפרויקט מקומית, כדאי
להריץ `npm ci` פעם אחת כדי לקבל את קובץ הנעילה החדש.

### 2. מה תראה בגיטהאב

על כל PR תופיע מעכשיו בדיקה בשם **"Checks / tsc · lint · tests · build"**.
ירוקה = הכול עבר.

---

## 🇬🇧 English

**Deploy**: merging to `main` publishes. No env changes, no migration, no
operator task. Run `npm ci` locally once for the new lockfile.

**SEC-3**: `npm audit fix` (semver-compatible, two passes) plus `happy-dom`
15 → 21, which closes the one reachable critical advisory. The
`@opennextjs/cloudflare` cluster is deliberately untouched — npm's "fix" is a
downgrade to `0.2.1` that would break the Cloudflare build (Convention #34).
The vitest cluster (dev-only, needs a coordinated three-major upgrade) is
recorded in `docs/operational/deferred-work.md`.

**QA-2**: `.github/workflows/ci.yml` runs `tsc`, `lint`, `test` and `build` on
every PR and on pushes to `main`, with placeholder Supabase env vars so it
also covers Dependabot's PRs. It does not replace `Workers Builds`.

**New files**: `.github/workflows/ci.yml`, `docs/changelog/v0-11-151.md`.
