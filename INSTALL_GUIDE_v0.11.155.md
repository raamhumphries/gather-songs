# INSTALL_GUIDE — gather-songs v0.11.155

**Version 0.11.155** | Focus: D-8 — the guard that keeps a signup alive.

> 🗄️ **משימה אחת בשבילך: OT-29 — הרצת `m038`. שתי דקות.**
> **לא דחוף.** האתר מתנהג בדיוק אותו דבר לפני ואחרי.

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה יש בגרסה

**רשת ביטחון שנפלה בטעות לפני אחת־עשרה גרסאות — חוזרת.**

פעם אחת בעבר **כל הרשמה חדשה לאתר נכשלה**: אנשים קיבלו "Database error
saving new user" ולא נוצר להם חשבון. המיגרציה שתיקנה את זה, `m003`, עשתה שני
דברים — תיקנה את הסיבה, **וגם** הוסיפה רשת ביטחון: אם יצירת הפרופיל נכשלת
מסיבה כלשהי, החשבון בכל זאת נוצר והשגיאה נרשמת ביומן, במקום להפיל את ההרשמה.

**מיגרציה `m034` (גרסה 0.11.143) כתבה את הפונקציה מחדש בלי הרשת.** לא בכוונה
— היא שינתה שורה אחת שקשורה לכתובת ה־@ והרשת נפלה בדרך. הכותרת שלה אפילו
אומרת "כל השאר לא השתנה", וזה לא מדויק.

התיקון המרכזי של `m003` עדיין שם, אז התקלה המקורית סגורה, ולא ידוע על משהו
שיכול להיכשל שם היום. אבל זה בדיוק מה שהיה נכון גם לפני התקלה ההיא.

### 1. מה צריך לעשות?

**[OT-29](./docs/operator-tasks/OT-29-run-m038.md)** — להדביק קובץ אחד
ב־SQL Editor, להריץ, ואז **להירשם לאתר בחלון פרטי** ולוודא שזה עובד. זו
הבדיקה שאף שאילתה לא מחליפה: הפונקציה הזו רצה רק בהרשמה אמיתית.

### 2. מה משתנה בפועל

**בהרשמה מוצלחת — כלום.** אותן שורות, אותה כתובת @, אותו שם.

**בהרשמה שנכשלת:** לפני — החשבון לא נוצר והמשתמש רואה שגיאה. אחרי — החשבון
נוצר, הפרופיל חסר, ואתה רואה אזהרה ביומן. חשבון בלי פרופיל אפשר לתקן בשתי
דקות; מי שניסה להירשם, קיבל שגיאה והלך — לא.

### 3. איך אני יודע שזה באמת עובד

הבדיקה לא מסתפקת בלוודא שהמילה "EXCEPTION" מופיעה בקובץ. היא **מכשילה את
יצירת הפרופיל בכוונה**, מוודאת שהחשבון שורד, ואז **מחזירה את הגרסה של m034**
ומוודאת שאותה הרשמה נופלת. בלי החצי השני, הבדיקה הייתה עוברת גם אם לא נכשל
כלום מלכתחילה.

---

## 🇬🇧 English

**Deploy**: merging to `main` publishes. No application code changed.

**Operator — OT-29**: run `db/m038_restore_signup_guard.sql` (one
`CREATE OR REPLACE FUNCTION`, one transaction). Verify with the three queries
in the guide, then **sign up on the site** — the function only runs on a real
signup. Not urgent: behaviour is identical before and after, in the success
case.

**What it restores**: m003's `EXCEPTION WHEN OTHERS` handler, which m034 (U-9,
v0.11.143) dropped while stating the function was otherwise unchanged. m034's
body is carried over verbatim; only the handler is added back. m034 itself
gets a correction note — **comment only**, since it has already run.

**Tested with a negative control**: the suite forces the profile insert to
fail, asserts the account survives, then reinstates m034's version and asserts
the same signup fails with `23514`.

**Numbering**: `m038` was pencilled in for R-3; it is taken here, so
**R-3 = m039, R-4 = m040**.

**New**: `db/m038_restore_signup_guard.sql`,
`docs/operator-tasks/OT-29-run-m038.md`, `docs/changelog/v0-11-155.md`.
