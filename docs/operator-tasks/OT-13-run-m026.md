# 👤 משימת מפעיל: הרצת `m026` — שמירת ההסכם על השיר

> **Operator task OT-13** — see [`../operational/status-board.md`](../operational/status-board.md).
>
> **סטטוס**: ⏸️ ממתין לך — **מתי שתרצה** (אחרי שגרסה 0.11.120 באתר).
> **זמן משוער**: כ־2 דקות. **הכי נוח: באותה ישיבה עם OT-6…OT-12** —
> אותם צעדים בדיוק, קובץ אחר.
> **מה זה פותח**:
> - **בונה ההסכמים ב"מדריך חוזים"**: בעל השיר יכול לשמור את ההסכם שבנה על
>   השיר עצמו, לחזור ולערוך אותו, או להסיר אותו.
> - **בעמוד השיר**: לשונית "הסכם" עם ההסכם השמור — הסוג, הסעיפים, ההערות
>   והתנאים שהוסיף. כל מי שרואה את השיר רואה את ההסכם; רק בעל השיר משנה.
>
> בלי זה האתר ממשיך לעבוד כרגיל — השמירה על השיר פשוט לא מוצעת עדיין.
>
> _Written in v0.11.120. Background: [`../changelog/v0-11-120.md`](../changelog/v0-11-120.md)._

---

## 🇮🇱 עברית

### מה הקובץ עושה (בשפה פשוטה)

מוסיף לכל שיר שני שדות חדשים, ריקים בהתחלה: ההסכם השמור, ומתי נשמר. שום דבר
קיים לא משתנה. מי שרואה את השיר רואה גם את ההסכם, ורק בעל השיר יכול לשנות.

הקובץ **בטוח להרצה חוזרת** והוא "הכול או כלום": אם משהו נכשל באמצע, שום
דבר לא משתנה.

### שלב 1 — לפתוח את הקובץ ב־GitHub (30 שניות)

1. היכנס ל־GitHub → הריפו `gather-songs` → התיקייה `db`.
2. פתח את הקובץ **`m026_song_agreement.sql`**.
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

1. באתר, היכנס לאחד השירים שלך → בצד, תחת "שיתוף פעולה", לחץ
   "בניית הסכם ושמירה על השיר".
2. למעלה מופיעה תיבה "ההסכם על השיר". ענה על כמה שאלות ולחץ **"שמירה על השיר"**.
3. לחץ "לעמוד השיר" — מופיעה לשונית **"הסכם"** עם מה ששמרת.

כשזה עובד — תגיד לי, ואעביר את OT-13 ל־"✅ בוצע".

---

## 🇬🇧 English

1. After v0.11.120 is deployed: GitHub → `db/m026_song_agreement.sql` → copy the raw file.
2. Supabase → SQL Editor → New query → paste → **Run** → "Success. No rows
   returned". Any red error: stop and send a screenshot — the file is one
   transaction, so nothing changed.
3. Check: on one of your songs, side panel → "Build an agreement and save it
   on the song" → answer a few questions → **Save on the song** → "To the
   song page" → the **Agreement** tab shows it.

Optional: the verification query at the end of the SQL file → two rows.
