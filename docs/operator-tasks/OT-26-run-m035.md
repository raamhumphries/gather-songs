# 👤 משימת מפעיל: הרצת `m035` — סגירת הגישה לקבצים בתגובות

> **Operator task OT-26** — see [`../operational/status-board.md`](../operational/status-board.md).
>
> **סטטוס**: ✅ **בוצע 2026-12-18.** שאילתת הבדיקה הראתה כלל קריאה אחד בלבד שמגיע
> לדלי (`suggestion_files_select_visible`, רק ל־`authenticated`) ואף כלל בלי סינון
> דלי; `storage_room` רץ כ־`postgres` עם `rolbypassrls = true`.
> **זמן משוער**: כ־2 דקות. אותם צעדים כמו בקבצי ה־SQL הקודמים, קובץ אחר.
> **מה זה סוגר**: עד עכשיו **כל משתמש מחובר** יכול היה לפתוח — ואפילו לקבל
> רשימה של — **כל** הקבצים שצורפו לתגובות באתר: גם בשירים פרטיים, גם של תגובות
> שנמחקו, וגם את שמות הקבצים המקוריים. האתר עצמו אף פעם לא הציג קובץ שאסור,
> אבל אפשר היה לבקש אותם ישירות מ־Supabase.
>
> **מה לא משתנה**: מי שרואה תגובה בשיר ציבורי ממשיך לפתוח את הקובץ שלה; בעל
> השיר רואה הכול גם בשיר פרטי; אורחים רואים את הטקסט ו"התחברו כדי לפתוח" כמו
> היום. אין צורך לשנות שום דבר באתר.
>
> _Written in v0.11.147. Background: [`../../db/m035_suggestion_files_privacy.sql`](../../db/m035_suggestion_files_privacy.sql) (הכותרת שלו מסבירה הכול)._

> ⚠️ **מספר המשימה ≠ מספר הקובץ**: OT-26 מריץ את `m035` (ראו
> [RUN-ORDER.md](./RUN-ORDER.md)).

---

## 🇮🇱 עברית

### מה הקובץ עושה (בשפה פשוטה)

מחליף כלל אחד ב־Supabase Storage. הכלל הישן: "מחובר? אפשר לקרוא כל קובץ
בתגובות". הכלל החדש: אפשר לקרוא קובץ רק אם
- **אתה העלית אותו**, או
- הוא שייך ל**תגובה שלא נמחקה**, על שיר **ציבורי** או שיר **שלך**, ו**מי שכתב
  את התגובה הוא גם מי שהעלה את הקובץ** (כדי שאי אפשר יהיה "להצביע" מתגובה
  חדשה על קובץ של מישהו אחר ולפתוח אותו).

זה בדיוק הכלל שכבר חל על התגובות עצמן, עכשיו גם על הקבצים שלהן. בנוסף נוסף
אינדקס קטן כדי שהבדיקה תהיה מהירה.

שום נתון לא נמחק ולא משתנה. הקובץ **בטוח להרצה חוזרת** והוא "הכול או כלום".

### שלב 1 — לפתוח את הקובץ ב־GitHub (30 שניות)

1. היכנס ל־GitHub → הריפו `gather-songs` → התיקייה `db`.
2. פתח את הקובץ **`m035_suggestion_files_privacy.sql`**.
3. לחץ על כפתור ההעתקה (**Copy raw file**).

### שלב 2 — להריץ ב־Supabase (1 דקה)

1. [supabase.com](https://supabase.com) → הפרויקט של Gather Songs.
2. **SQL Editor** → **New query**.
3. הדבק (Ctrl+V) ולחץ **Run**.
4. בתחתית מופיעה טבלה עם **כל** הכללים שמאפשרים לקרוא קבצים באתר (לא רק של
   התגובות — כלל אחר בשם אחר יכול היה להשאיר את הדלת פתוחה). בודקים שתי עמודות:
   - **`for_this_bucket`** — רק בשורה אחת `true`, והיא
     **`suggestion_files_select_visible`**.
   - **`no_bucket_filter`** — בכל השורות `false`.

   יופיעו גם שורות של תמונות פרופיל, עטיפות וקובצי שירים — זה תקין, ככה יודעים
   שהבדיקה עצמה עובדת. **`suggestion_files_select_authenticated` לא אמור
   להופיע.** אם משהו לא תואם — צלם מסך ושלח לי.

> ⚠️ אם מופיעה הודעה אדומה — **אל תנסה לתקן לבד**. צלם מסך ושלח לי.
> בגלל ש"הכול או כלום", שום דבר לא השתנה.

### שלב 2א — בדיקה אחת נוספת, לא חובה (30 שניות)

התראת המקום לקבצים (`OT-19`) סופרת את כל הקבצים באתר, ובשביל זה היא צריכה
לראות גם קבצים שהכללים מסתירים. ב־**New query** חדש:

```sql
SELECT r.rolname, r.rolbypassrls
FROM pg_proc p JOIN pg_roles r ON r.oid = p.proowner
WHERE p.proname = 'storage_room';
```

מצופה: שורה אחת, `postgres`, ולצידה `true`. אם מופיע `false` — שלח לי צילום.

### שלב 3 — לבדוק שהאתר עדיין עובד (1 דקה)

1. באתר, היכנס לשיר ציבורי שיש בו תגובה עם קובץ (שמע / וידאו).
2. כשאתה מחובר — הקובץ מתנגן כמו קודם.

כשזה עובד — תגיד לי, ואעביר את OT-26 ל־"✅ בוצע".

---

## 🇬🇧 English

Replaces the read policy on the `suggestion-files` bucket. Before: any
authenticated user could read and list every object. After: the uploader
(first path folder = `auth.uid()`), or anyone who can see the suggestion row
(not deleted; song public or owned by the reader) whose author is the
uploader (`file_path` is member-written). Adds a partial index on
`song_suggestions.file_path`. One transaction, re-runnable, no data change.

Pass: the final query lists every SELECT / ALL policy on `storage.objects`;
exactly one has `for_this_bucket = true` (`suggestion_files_select_visible`)
and none has `no_bucket_filter = true`. Optional: `storage_room`'s owner has
`rolbypassrls = true` (the storage alert must see every file). Then play one
attachment on a public song while signed in.
