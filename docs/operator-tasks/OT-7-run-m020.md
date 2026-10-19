# 👤 משימת מפעיל: הרצת `m020` — מונה השמעות לשירים

> **Operator task OT-7** — see [`../operational/status-board.md`](../operational/status-board.md).
>
> **סטטוס**: ⏸️ ממתין לך — **מתי שתרצה** (אחרי שגרסה 0.11.91 באתר).
> נדחה לבקשתך לגרסאות ההמשך; אין צורך לעשות את זה עכשיו.
> **זמן משוער**: כ־2 דקות. **הכי נוח: באותה ישיבה עם OT-6** — אותם צעדים
> בדיוק, קובץ אחר.
> **מה זה פותח**: ליד תאריך ההעלאה בעמוד השיר יופיע **"N השמעות באתר"**,
> והמספר יעלה בכל פעם שמישהו מתחיל לנגן את השיר.
>
> בלי זה האתר ממשיך לעבוד כרגיל — המונה פשוט מוסתר (כי הוא 0).
>
> _Written in v0.11.91. Background: [`../changelog/v0-11-91.md`](../changelog/v0-11-91.md),
> root-cause entry §0.11.91-A in [`../root-cause-log/entries.md`](../root-cause-log/entries.md)._

---

## 🇮🇱 עברית

### מה הקובץ עושה (בשפה פשוטה)

לכל שיר יש במסד "מונה השמעות", אבל אף אחד לא היה מורשה להגדיל אותו —
המאזין לא יכול לשנות שיר של מישהו אחר. הקובץ מוסיף פעולה אחת בטוחה שכל
מה שהיא יכולה לעשות זה **להוסיף 1 למונה** של שיר ציבורי (לא כשהבעלים
מנגן את השיר של עצמו). בנוסף:

- בעל השיר לא יכול לשנות את המונה ידנית.
- השמעה לא משנה את "תאריך העדכון" של השיר.

**מה נספר**: הפעם הראשונה שמנגנים שיר בנגן של האתר (קובץ שהועלה, או
"מצב האזנה" — שם נספרים גם YouTube ו־Spotify), פעם אחת לכל שיר בכל ביקור
בדפדפן. נגנים מוטמעים בעמוד השיר (YouTube / Spotify / Suno) לא מדווחים לנו
מתי לוחצים עליהם, ולכן לא נספרים שם.

הקובץ **בטוח להרצה חוזרת** והוא "הכול או כלום": אם משהו נכשל באמצע, שום
דבר לא משתנה.

### שלב 1 — לפתוח את הקובץ ב־GitHub (30 שניות)

1. היכנס ל־GitHub → הריפו `gather-songs` → התיקייה `db`.
2. פתח את הקובץ **`m020_song_play_count.sql`**.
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

1. מחלון גלישה בסתר (או מחשבון אחר), פתח שיר **עם קובץ שמע שהועלה**.
2. לחץ ▶️ ותן לו לנגן כמה שניות.
3. רענן את העמוד — ליד תאריך ההעלאה מופיע **"השמעה אחת באתר"**.

כשזה עובד — תגיד לי, ואעביר את OT-7 ל־"✅ בוצע".

---

## 🇬🇧 English

1. After v0.11.91 is deployed: GitHub → `db/m020_song_play_count.sql` → copy the raw file.
2. Supabase → SQL Editor → New query → paste → **Run** → "Success. No rows
   returned". Any red error: stop and send a screenshot — the file is one
   transaction, so nothing changed.
3. Check: in a private window, play a song that has an uploaded audio file
   → reload → "1 play on the site" appears next to the upload date.

Optional: `SELECT proname, prosecdef FROM pg_proc WHERE proname = 'record_song_play';`
→ one row, `prosecdef = true`.
