# INSTALL_GUIDE — gather-songs v0.11.154

**Version 0.11.154** | Focus: D-6 (2 of 2) — every RLS invariant is tested.

> ✅ **אין משימה בשבילך.** אין SQL, אין הגדרות, אין שינוי באתר.
> אבל יש **החלטה אחת קטנה** שמחכה לך — פרטים בסעיף 2.

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה יש בגרסה

**הפער הגדול ביותר בפרויקט נסגר.**

16 בדיקות אבטחה ישבו במאגר כ"מדולגות" מאז גרסה 0.11.77 — כתובות, אבל אף פעם
לא רצות. הן בודקות את השכבה שבאתר הזה באמת מגינה על נתוני המשתמשים: הדפדפן
מדבר ישירות עם Supabase, ולכן 98 מדיניות RLS הן מה שעומד בין חבר אחד לשני.

**עכשיו כולן רצות — 17 בדיקות מול Postgres אמיתי בכל Pull Request.**

מה נבדק: שחבר קורא רק את הפרטים הפרטיים שלו, שאי אפשר לערוך או למחוק שיר של
מישהו אחר, שהעמודות הנעולות נשארות נעולות **גם מול הבעלים**, ששני הצדדים
בשיחה רואים אותה ושצד שלישי לא רואה כלום, ושקובץ שמצורף להצעה נגיש רק למי
שאמור — זו בדיוק הפרצה של SEC-2.

**איך אני יודע שהבדיקות באמת בודקות משהו:** בכל בדיקה של "אסור לראות" יש
חבר שלישי שלא קשור לכלום, או חצי חיובי לידה. בדיקה שאומרת "א' לא רואה את של
ב'" מרוצה גם אם לא נוצר כלום מלכתחילה — אז אין כזו כאן.

### 1. מה צריך לעשות?

**כלום.** המיזוג ל־`main` מפרסם כרגיל. אין SQL, אין תלות חדשה, ואין שינוי
בקוד האתר. אצלך הבדיקות האלה מדלגות על עצמן (אין מסד מקומי), אז `npm test`
מתנהג בדיוק כמו קודם.

### 2. ההחלטה שמחכה לך

**כתיבת הבדיקות מצאה משהו אמיתי.**

כשבעל שיר מוריד אותו מפרסום, **מי שכתב עליו הצעה מאבד אותה**. היא נעלמת לו
גם מ"ההצעות ששלחתי", והוא לא יכול למחוק אותה. הסיבה: המדיניות שמחליטה מי
רואה הצעות בודקת "השיר ציבורי, או שלי" — ואין בה ענף למי שכתב את ההצעה.

זה לא באג אבטחה, וזה לא דחוף. זו שאלה מוצרית, ויש טיעון לכל צד:

- **להשאיר** — הורדה מפרסום היא אמירה "זה לא לאף אחד", וטבעי שגם מה שמחובר
  לשיר ישתתק. הפרטיות של הבעלים גוברת.
- **לתקן** — להוסיף "או שאני כתבתי אותה", כך שמי שהגיב ישמור על מה שכתב
  ויוכל למשוך אותו. זה חושף פיסת מידע אחת — שהשיר עדיין קיים — למי שכבר ראה
  אותו ממילא.

הפירוט המלא ב־`docs/operational/deferred-work.md`. תגיד לי מה אתה מעדיף
ואבנה את זה; בינתיים ההתנהגות לפחות ידועה ובדוקה, ולא הפתעה.

### 3. דבר שני שהבדיקות גילו

שתי בדיקות נכשלו כי הנחתי שה־@handle נגזר מכתובת המייל. **זה נכון בקובץ
הסכמה, ולא נכון באתר** — מיגרציה m034 (גרסה 0.11.143) שינתה את זה בכוונה
לשם זמני ניטרלי, כי החבר בוחר את הכתובת שלו בעצמו. הבדיקות תוקנו לפי
ההתנהגות האמיתית. בלי זה, התיעוד היה ממשיך לתאר התנהגות שאין באתר כבר
אחת־עשרה גרסאות.

---

## 🇬🇧 English

**Deploy**: merging to `main` publishes. No SQL, no env change, no new
dependency, no operator task.

**D-6 (2 of 2)**: the remaining 13 invariants are filled in — **17 tests now
pass against Postgres 16 in CI**, and the `it.skip` stubs from v0.11.77 are
gone. Covered: `profile_private` isolation, `profiles` insert/update,
`songs` update/delete, the m009 immutable lock, `messages` (both the allow and
the deny halves), the SEC-2 suggestion-files regression, and the signup
trigger. Every deny test has a third member in it or a positive half beside
it, so none can pass vacuously.

**One decision waits for you** (§2 above, written up in
`docs/operational/deferred-work.md`): `song_suggestions_select` has no
`author_id = auth.uid()` branch, so when an owner unpublishes a song, whoever
commented on it loses their own suggestion — from `/sugg` too — and cannot
withdraw it. Reachable, not a security hole, and arguable either way.

**New**: `docs/changelog/v0-11-154.md`.
