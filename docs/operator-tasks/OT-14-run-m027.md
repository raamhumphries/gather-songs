# 👤 משימת מפעיל: הרצת `m027` — אישור ההסכם ע״י השותף/ה

> **Operator task OT-14** — see [`../operational/status-board.md`](../operational/status-board.md).
>
> **סטטוס**: ⏸️ ממתין לך — **מתי שתרצה, אחרי OT-13** (הקובץ הזה בונה על `m026`).
> **זמן משוער**: כ־2 דקות. **הכי נוח: מיד אחרי OT-13, באותה ישיבה** —
> אותם צעדים בדיוק, קובץ אחר.
> **מה זה פותח**:
> - **בעריכת ההסכם על השיר**: בחירת שותף/ה להסכם — מהצוות של השיר או לפי שם
>   משתמש. השותף/ה מקבל/ת הודעה.
> - **בעמוד השיר, בלשונית "הסכם"**: השותף/ה מאשר/ת או משאיר/ה הערה; בעל השיר
>   רואה את התשובה ומקבל הודעה. כל שינוי שבעל השיר שומר מבטל אישור קודם.
> - **רק שני הצדדים** רואים את האישורים — לא שאר המבקרים.
>
> בלי זה האתר ממשיך לעבוד כרגיל — בחירת שותף/ה פשוט לא מוצעת עדיין.
>
> _Written in v0.11.121. Background: [`../changelog/v0-11-121.md`](../changelog/v0-11-121.md)._

---

## 🇮🇱 עברית

### מה הקובץ עושה (בשפה פשוטה)

- מוסיף לכל שיר שדה "שותף/ה להסכם" (ריק בהתחלה).
- מוסיף טבלה קטנה לתשובות של השותף/ה: אישור או הערה, ולאיזו גרסה של ההסכם.
- מוסיף כללי הרשאה: רק השותף/ה עונה, ורק בעל השיר והשותף/ה רואים.
- מוסיף שתי התראות: לשותף/ה כשמבקשים ממנו/ה, ולבעל השיר כשהשותף/ה עונה.

שום דבר קיים לא משתנה. הקובץ **בטוח להרצה חוזרת** והוא "הכול או כלום".

### שלב 1 — לפתוח את הקובץ ב־GitHub (30 שניות)

1. היכנס ל־GitHub → הריפו `gather-songs` → התיקייה `db`.
2. פתח את הקובץ **`m027_song_agreement_approval.sql`**.
3. לחץ על כפתור ההעתקה (**Copy raw file**).

### שלב 2 — להריץ ב־Supabase (1 דקה)

1. [supabase.com](https://supabase.com) → הפרויקט של Gather Songs → **SQL Editor** → **New query**.
2. הדבק (Ctrl+V) ולחץ **Run**.
3. בתחתית אמורה להופיע הודעה ירוקה: **Success. No rows returned**.

> ⚠️ אם מופיעה הודעה אדומה — **אל תנסה לתקן לבד**. צלם מסך ושלח לי.
> אם כתוב שם משהו על `agreement` שלא קיים — כנראה ש־OT-13 עוד לא רץ; הרץ קודם
> את `m026`.

### שלב 3 — לבדוק שזה עבד (2 דקות, צריך עוד משתמש/ת)

1. בשיר ציבורי שלך → "עריכת ההסכם על השיר" → בתיבה למעלה, **"שותף/ה להסכם"**:
   בחר/י מישהו מהצוות או הקלד/י שם משתמש → "בחירה". שמור/י את ההסכם.
2. השותף/ה מקבל/ת הודעה באזור האישי, נכנס/ת לשיר → לשונית **"הסכם"** →
   "אני מאשר/ת את ההסכם".
3. אצלך מופיעים "✓ … אישר/ה את ההסכם" והתראה.

כשזה עובד — תגיד לי, ואעביר את OT-14 ל־"✅ בוצע".

---

## 🇬🇧 English

1. **After OT-13 (m026)** and after v0.11.121 is deployed: GitHub →
   `db/m027_song_agreement_approval.sql` → copy the raw file.
2. Supabase → SQL Editor → New query → paste → **Run** → "Success. No rows
   returned". Any red error: stop and send a screenshot (one transaction —
   nothing changed). An error about a missing `agreement` column means m026
   hasn't run yet.
3. Check (needs a second member): on a public song of yours → edit the
   agreement → choose a partner → save; the partner gets a notification,
   opens the song's **Agreement** tab and approves; you see "✓ … approved"
   and a notification.

Optional: the verification queries at the end of the SQL file.
