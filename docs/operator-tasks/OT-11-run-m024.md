# 👤 משימת מפעיל: הרצת `m024` — "קצת עליי" ו"פתוח/ה לשיתוף פעולה"

> **Operator task OT-11** — see [`../operational/status-board.md`](../operational/status-board.md).
>
> **סטטוס**: ⏸️ ממתין לך — **מתי שתרצה** (אחרי שגרסה 0.11.116 באתר).
> **זמן משוער**: כ־2 דקות. **הכי נוח: באותה ישיבה עם OT-6 / OT-7 / OT-8 / OT-10** —
> אותם צעדים בדיוק, קובץ אחר.
> **מה זה פותח**:
> - **"קצת עליי"** — שורה קצרה מתחת לשם בפרופיל (עד 120 תווים). נשאלת באזור
>   האישי של מי שעוד לא כתב, ובעריכת הפרופיל.
> - **"פתוח/ה לשיתוף פעולה"** — מתג בעריכת הפרופיל. מי שמדליק מקבל תג בפרופיל,
>   בכרטיסים בעמוד "חפש שותפים" ובהתאמות באזור האישי, ואפשר לסנן רק אותם.
>
> בלי זה האתר ממשיך לעבוד כרגיל — שני השדות פשוט לא מוצעים עדיין.
>
> _Written in v0.11.116. Background: [`../changelog/v0-11-116.md`](../changelog/v0-11-116.md)._

---

---

> ## ⚠️ אחרי הקובץ הזה — להריץ מחדש את `m034`
>
> **זה לא אופציונלי. בלי זה טופס עריכת הפרופיל נשבר לכולם — לא רק השדה
> החדש.**
>
> הטופס שולח **UPDATE אחד** שכולל את כל השדות יחד
> (`src/c/pro/ProfileEditForm.tsx`). עמודה שאין עליה הרשאה גורמת
> ל-Postgres לזרוק `42501: permission denied for column` — שגיאה
> אמיתית, לא שתיקה — **והשמירה כולה נכשלת**, כולל השם, האודיו והעיר.
> המשתמש יראה "לא הצלחנו לשמור".
>
> מאז v0.11.143 (`m034`, [OT-23](./OT-23-run-m034.md)) למשתמש מחובר אין
> הרשאת כתיבה על **הטבלה** `profiles`, אלא רק על **רשימת עמודות** —
> כדי שאי אפשר יהיה לכתוב לעצמו תיוג או דירוג (Convention #29).
> הרשימה נבנתה כשהעמודות `tagline, open_to_collab` עוד לא היו קיימות, ולכן הן
> **לא בתוכה**.
>
> **מה לעשות:** מיד אחרי שהקובץ הזה עובר, פתח New query, הדבק שוב את
> `db/m034_username_choice.sql` והרץ. הוא בטוח להרצה חוזרת והוא בונה
> את רשימת ההרשאות מחדש — הפעם כולל העמודות החדשות.
>
> **לבדוק שזה עבד** (צריך להחזיר את העמודות של הקובץ הזה):
> ```sql
> SELECT column_name FROM information_schema.column_privileges
>  WHERE table_schema='public' AND table_name='profiles'
>    AND grantee='authenticated' AND privilege_type='UPDATE'
>  ORDER BY column_name;
> ```

---
## 🇮🇱 עברית

### מה הקובץ עושה (בשפה פשוטה)

מוסיף לכל פרופיל שני שדות חדשים: שורה קצרה "קצת עליי" (ריקה בהתחלה), ומתג
"פתוח/ה לשיתוף פעולה" (כבוי בהתחלה). שום דבר קיים לא משתנה, וכמו שאר
הפרופיל — כל אחד יכול לראות, ורק בעל הפרופיל יכול לשנות.

הקובץ **בטוח להרצה חוזרת** והוא "הכול או כלום": אם משהו נכשל באמצע, שום
דבר לא משתנה.

### שלב 1 — לפתוח את הקובץ ב־GitHub (30 שניות)

1. היכנס ל־GitHub → הריפו `gather-songs` → התיקייה `db`.
2. פתח את הקובץ **`m024_profile_tagline_and_open_to_collab.sql`**.
3. לחץ על כפתור ההעתקה (**Copy raw file**, אייקון של שני דפים בפינה
   הימנית־עליונה של הקובץ).

### שלב 2 — להריץ ב־Supabase (1 דקה)

1. היכנס ל־[supabase.com](https://supabase.com) → הפרויקט של Gather Songs.
2. בתפריט הצד: **SQL Editor** → **New query**.
3. הדבק את כל מה שהעתקת (Ctrl+V).
4. לחץ **Run** (או Ctrl+Enter).
5. בתחתית אמורה להופיע הודעה ירוקה: **Success. No rows returned**. זה מצוין.

> ⚠️ אם מופיעה הודעה אדומה — **אל תנסה לתקן לבד**. צלם מסך ושלח לי.
> בגלל ש"הכול או כלום", שום דבר לא השתנה במסד.

### שלב 3 — לבדוק שזה עבד (1 דקה)

1. באתר, היכנס לאזור האישי — מופיעה תיבה "קצת עליי". כתוב משפט ולחץ "שמירה".
2. היכנס לעריכת הפרופיל — יש את השדה "קצת עליי" ואת המתג "פתוח/ה לשיתוף פעולה".
   הדלק את המתג ושמור.
3. בפרופיל שלך מופיעים המשפט מתחת לשם והתג "פתוח/ה לשיתוף פעולה".

כשזה עובד — תגיד לי, ואעביר את OT-11 ל־"✅ בוצע".

---

## 🇬🇧 English

1. After v0.11.116 is deployed: GitHub → `db/m024_profile_tagline_and_open_to_collab.sql` → copy the raw file.
2. Supabase → SQL Editor → New query → paste → **Run** → "Success. No rows
   returned". Any red error: stop and send a screenshot — the file is one
   transaction, so nothing changed.
3. Check: /dash shows the "about me" box; the profile editor has the
   "about me" field and the "open to collaborate" switch; after saving, the
   profile shows the line under the name and the badge.

Optional: the verification query at the end of the SQL file → two rows.
