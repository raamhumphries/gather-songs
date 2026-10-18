# INSTALL_GUIDE — gather-songs v0.11.89

**Version 0.11.89** | Focus: creator map fixed, ratings fixed (one SQL file), rich profile page.

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה חדש בגרסה הזאת

1. **🗺️ המפה חוזרת לעבוד.** CARTO, ספק המפות הקודם, התחיל לדרוש מפתח ולכן
   הופיע "API KEY REQUIRED". עברנו ל־OpenStreetMap — בחינם, בלי מפתח, באותו
   מראה כהה. אם הספק לא עונה, המפה עוברת לבד לספק גיבוי.
2. **⭐ הדירוגים.** מצאתי את הבאג: מסד הנתונים שמר כל דירוג, אבל אף פעם לא
   עדכן את הממוצע ואת מספר המדרגים — גם ביוצרים וגם בשירים. התיקון הוא קובץ
   SQL אחד שאתה מריץ (שלב 2 למטה). בנוסף, כששמירה נכשלת מופיע עכשיו קוד
   שגיאה קצר — צילום מסך שלו יספיק לי כדי להבין מה קרה.
3. **🪪 עמוד פרופיל מושקע.** תמונת רקע (באנר), כפתור **"שלח הודעה"**, כרטיס
   **"אודות"** שמכבד פסקאות, **קישורים** (אתר, YouTube, Spotify, Instagram,
   SoundCloud), ובפרופיל שלך — מד "הפרופיל שלך מלא ב־X%" עם מה שחסר.
   טופס העריכה נבנה מחדש: כפתורי העלאה ברורים לתמונה ולבאנר, שדות לקישורים,
   ותיבת "אודות" גדולה.

### 1. העלאה לאתר — כלום ממך

אחרי שתאשר, אני ממזג את הגרסה ל־`main` ו־GitHub Actions מעלה אותה לאתר.

### 2. ⭐ הפעולה היחידה שלך: להריץ את `m019` (כ־2–3 דקות)

**רק אחרי שהגרסה עלתה לאתר.** מדריך מלא צעד־אחר־צעד:
[`docs/operator-tasks/OT-6-run-m019.md`](./docs/operator-tasks/OT-6-run-m019.md).
בקצרה: GitHub → `db/m019_fix_rating_stats_and_profile_cover.sql` → העתקה →
Supabase → SQL Editor → New query → הדבקה → Run.

עד שתריץ — האתר עובד כרגיל, רק הדירוגים עדיין לא נספרים ותמונת הרקע מוצגת
בטופס כ"תהיה זמינה אחרי עדכון".

### 3. מה לבדוק (5 דקות, אחרי שלב 2)

1. **מפה** (`/map`) — רקע מפה כהה עם רחובות וערים, בלי "API KEY REQUIRED".
2. **דירוג** — דרג פרופיל של יוצר אחר, רענן — הממוצע והמספר התעדכנו.
3. **פרופיל של יוצר אחר** — כפתור "שלח הודעה" פותח שיחה איתו.
4. **הפרופיל שלך** → עריכה → העלה באנר ותמונה, הוסף קישור, שמור — הכול מופיע.

רק אם אתה מריץ גם אצלך במחשב: `git pull && npm install && npm test`
(צריך לראות 345 pass / 16 skipped / 0 fail).

### 4. משימות שלך שעדיין פתוחות — נדחו, לא חובה עכשיו

OT-1 (מיילים), OT-2 (Google לכולם), OT-3 (פרויקט בדיקות), OT-4 (חימום
דומיין), OT-5 (מפתח מפות — **אופציונלי**). מדריכים ב־
[`docs/operator-tasks/`](./docs/operator-tasks/), סטטוס ב־
[לוח המצב](./docs/operational/status-board.md).

---

## 🇬🇧 Installation guide — English

### 0. What's new

Creator map back (keyless OpenStreetMap + automatic failover; CARTO now
requires a key). Ratings: root cause found — both stats triggers lacked
`SECURITY DEFINER`, so averages/counts never updated; fixed by `m019`.
Failed saves show an error code. Rich profile: banner, "Send message",
About card, links, completeness meter, rebuilt editor.

### 1. Deploy — nothing to do (merge to `main` = deploy).

### 2. Run `m019` once, after deploy

Guide: `docs/operator-tasks/OT-6-run-m019.md`. Supabase → SQL Editor →
paste `db/m019_fix_rating_stats_and_profile_cover.sql` → Run. Until then:
ratings still don't count; the banner field says it's not available yet.

### 3. Check

`/map` shows a dark street map; rating another creator updates the average
after refresh; another creator's profile has "Send message"; your editor
uploads a banner + avatar and saves links. Local: 345 pass / 16 skipped.

---

## 📋 Verification checklist

- [ ] `package.json` version = `0.11.89`
- [ ] `npm test` = 345 pass / 16 skipped / 0 fail
- [ ] `npx tsc --noEmit` = 0 errors
- [ ] `/map` shows street tiles (no "API KEY REQUIRED")
- [ ] `m019` run in Supabase; verification queries: both functions `prosecdef = true`, 0 out-of-sync rows, `cover_url` column exists
- [ ] Rating a creator / a song updates the average after refresh
- [ ] Profile: banner, "Send message", About, links render; editor saves them

---

*Related docs*: [`docs/changelog/v0-11-89.md`](./docs/changelog/v0-11-89.md) · root cause §0.11.89-A / B in [`docs/root-cause-log/entries.md`](./docs/root-cause-log/entries.md).
