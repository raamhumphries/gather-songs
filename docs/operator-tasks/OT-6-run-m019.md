# 👤 משימת מפעיל: הרצת `m019` — תיקון הדירוגים + תמונת רקע לפרופיל

> **Operator task OT-6** — see [`../operational/status-board.md`](../operational/status-board.md).
>
> **סטטוס**: ⏸️ ממתין לך — **מתי שתרצה** (גרסה 0.11.89 כבר באתר, אז אפשר בכל רגע).
> נדחה לבקשתך לגרסאות ההמשך; אין צורך לעשות את זה עכשיו.
> **זמן משוער**: כ־2–3 דקות.
> **מה זה פותח**:
> - **הדירוגים מתחילים לעבוד** — דירוג יוצר ודירוג שיר מעדכנים את הממוצע
>   ואת מספר המדרגים. גם כל הדירוגים שכבר ניתנו עד היום ייספרו.
> - **תמונת רקע (באנר)** בעמוד הפרופיל ובטופס העריכה.
>
> בלי זה האתר ממשיך לעבוד כרגיל — רק שני הדברים האלה לא.
>
> _Written in v0.11.89. Background: [`../design/ui-improvements.md`](../design/ui-improvements.md) §1,
> root-cause entry §0.11.89-A in [`../root-cause-log/entries.md`](../root-cause-log/entries.md)._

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
> הרשימה נבנתה כשהעמודות `cover_url` עוד לא היו קיימות, ולכן הן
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

כשמישהו מדרג יוצר או שיר, מסד הנתונים אמור לעדכן את הממוצע. הפעולה הזו
רצה עד היום **בהרשאות של מי שדירג** — ולמשתמש אסור לשנות שורה של משתמש
אחר, אז העדכון נחסם בשקט. הקובץ נותן לפעולה הזו את ההרשאה הנכונה (כמו לכל
שאר הפעולות האוטומטיות באתר, למשל ההתראות), מחשב מחדש את כל הממוצעים,
ומוסיף מקום לתמונת רקע בפרופיל.

הקובץ **בטוח להרצה חוזרת** — אם תריץ אותו פעמיים, הפעם השנייה לא משנה כלום.
הוא רץ כ"הכול או כלום": אם משהו נכשל באמצע, שום דבר לא משתנה.

### שלב 1 — לפתוח את הקובץ ב־GitHub (30 שניות)

1. היכנס ל־GitHub → הריפו `gather-songs` → התיקייה `db`.
2. פתח את הקובץ **`m019_fix_rating_stats_and_profile_cover.sql`**.
3. לחץ על כפתור ההעתקה (**Copy raw file**, אייקון של שני דפים בפינה
   הימנית־עליונה של הקובץ).

### שלב 2 — להריץ ב־Supabase (1 דקה)

1. היכנס ל־[supabase.com](https://supabase.com) → הפרויקט של Gather Songs.
2. בתפריט הצד: **SQL Editor** → **New query**.
3. הדבק את כל מה שהעתקת (Ctrl+V).
4. לחץ **Run** (או Ctrl+Enter).
5. בתחתית אמורה להופיע הודעת הצלחה. Supabase יציג רק את תוצאת הבדיקה
   **האחרונה** בקובץ — שורה אחת: `cover_url | text | YES`. זה מצוין.

> ⚠️ אם מופיעה הודעה אדומה — **אל תנסה לתקן לבד**. צלם מסך ושלח לי.
> בגלל ש"הכול או כלום", שום דבר לא השתנה במסד.

### שלב 3 — לבדוק שזה עבד (1 דקה)

1. היכנס לאתר, לפרופיל של יוצר **אחר** (לא שלך), ודרג אותו.
2. רענן את העמוד — הממוצע ומספר המדרגים ליד הכוכבים אמורים להתעדכן.
3. היכנס לפרופיל **שלך** → **עריכה** → למעלה מופיע עכשיו "תמונת רקע (באנר)"
   עם כפתור העלאה (ולא הודעה שהיא "תהיה זמינה אחרי עדכון").

כשזה עובד — תגיד לי, ואעביר את OT-6, U-3 ו־U-4 ל־"✅ בוצע".

---

## 🇬🇧 English

1. After v0.11.89 is deployed: GitHub → `db/m019_fix_rating_stats_and_profile_cover.sql` → copy the raw file.
2. Supabase → SQL Editor → New query → paste → **Run**. The editor shows the
   result of the last verification query: one row `cover_url | text | YES`.
   Any red error: stop and send a screenshot — the file is one transaction,
   so nothing changed.
3. Check: rate another creator's profile → after a refresh the average and
   count move; your own profile editor now offers a cover image upload.

Optional extra checks (run separately; all from the bottom of the file):
both functions report `prosecdef = true`; `songs_out_of_sync` and
`profiles_out_of_sync` are 0.
