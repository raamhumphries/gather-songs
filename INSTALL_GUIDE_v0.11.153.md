# INSTALL_GUIDE — gather-songs v0.11.153

**Version 0.11.153** | Focus: D-6 (1 of 2) — RLS tested on a real Postgres.

> ✅ **אין משימה בשבילך.** אין SQL להריץ, אין הגדרות, ואין שינוי באתר.

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה יש בגרסה

**הפער הכי גדול בפרויקט נסגר — חצי ממנו.**

16 בדיקות אבטחה היו כתובות אבל מדולגות מאז גרסה 0.11.77. הן בודקות את השכבה
שבאתר הזה באמת מגינה על נתוני המשתמשים: הדפדפן מדבר ישירות עם Supabase, ולכן
**ההרשאות הן RLS** — 56 מדיניות במסד. כל השאר בפרויקט נבדק ב־1,540 בדיקות;
דווקא השכבה שאוכפת אבטחה נבדקה על ידי הצהרות ריקות. SEC-2 הראה מה קורה כשיש
שם חור.

עכשיו יש מסד נתונים אמיתי בבדיקות האוטומטיות: **Postgres 16 שנבנה מחדש בכל
בדיקה מתוך ה־SQL של הפרויקט עצמו** — הסכמה, המדיניות ו־36 מתוך 37 המיגרציות, בלי
שינוי (m001 היא היסטורית — ההסבר נמצא בדיוק במקום שבו היא מדולגת). בלי פרויקט Supabase שני, בלי סודות, בלי עלות.

התוצאה שהמערכת מדפיסה: **26 טבלאות, 98 מדיניות, RLS פעיל על כל 26**.

שלוש הבדיקות הראשונות עוברות:
1. משתמש לא יכול לקרוא שיר פרטי של משתמש אחר — **וכן** יכול לקרוא את הציבורי
   שלו (שני החצאים; בלי השני, מדיניות שמסתירה הכול הייתה "עוברת" והאתר היה ריק).
2. המפה מציגה רק מי שבחר להופיע **וגם** יש לו קואורדינטות.
3. **בקרה שלילית** — בדיקה שמוכיחה שהבדיקות האחרות באמת בודקות משהו.

### 1. על הבקרה השלילית, כי זה הלקח של היום

בדיקה שמוודאת ש"לא רואים כלום" עוברת גם אם לא נוצר כלום מלכתחילה. בגרסה
הקודמת גיליתי בדיוק את זה בבדיקת הקישורים — היא לא יכלה להיכשל, וצוטטה
כהוכחה.

אז הבדיקה השלישית **מחזירה את השורה המוסתרת לחיים פעמיים**: פעם אחת על ידי
כיבוי RLS, ופעם שנייה על ידי החלפת המדיניות באחת שמתירה הכול. רק ככה ברור
שההסתרה מגיעה מהמדיניות ולא מטעות בשאילתה.

**והיא תפסה את עצמה.** הגרסה הראשונה שלה הייתה שגויה: היא הורידה את המדיניות
וציפתה שהשורה תופיע — אבל כש־RLS פעיל ואין מדיניות, Postgres אוסר הכול, אז
השורה נשארה מוסתרת והבדיקה "עברה" מהסיבה ההפוכה. בדיוק המלכודת שהיא נועדה
לתפוס.

### 2. מה צריך לעשות?

**כלום.** המיזוג ל־`main` מפרסם כרגיל. אם אתה עובד מקומית — `npm ci` פעם אחת
בשביל חבילת `pg` החדשה (כלי פיתוח בלבד). הבדיקות האלה מדלגות על עצמן אצלך
ורצות רק ב־CI, אז `npm test` אצלך מתנהג בדיוק כמו קודם.

### 3. מה בגרסה הבאה

13 הבדיקות הנותרות: קריאה ועדכון של נתונים פרטיים של משתמש אחר, הודעות שאני
לא צד בהן, עדכון שיר של מישהו אחר, ובדיקות הטריגר שיוצר פרופיל בהרשמה.

---

## 🇬🇧 English

**Deploy**: merging to `main` publishes. No SQL, no env change, no operator
task. Run `npm ci` locally once for the new dev dependency (`pg`).

**D-6 (1 of 2)**: a `postgres:16` service container in CI, built from
`db/schema.sql`, `db/pol.sql` and every migration unchanged via
`db/test/apply.sh` (26 tables, 98 policies, RLS on all 26). `db/test/harness.sql`
supplies only the Supabase parts — the `auth` / `storage` schemas, the three
roles, the realtime publication, and `auth.uid()` reading `request.jwt.claims`
as Supabase's does.

Three of the 16 skipped security tests now run: cross-user song isolation (both
halves), the `public_map_creators` opt-in, and a negative control that makes the
hidden row appear twice over — RLS off, then the policy replaced by
`USING (true)`. The control's first version was wrong in the exact way it exists
to catch, and is documented as such.

Locally `DATABASE_URL` is unset and the file skips itself, so `npm test` is
unchanged on the owner's machine.

**New**: `db/test/harness.sql`, `db/test/apply.sh`, `src/test/helpers/db.ts`,
`docs/changelog/v0-11-153.md`; the `rls` job in `.github/workflows/ci.yml`.
