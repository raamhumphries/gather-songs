# 👤 משימת מפעיל: הרצת `m036` — מעקב אחרי משתמשים

> **Operator task OT-27** — see [`../operational/status-board.md`](../operational/status-board.md).
>
> **סטטוס**: ⏸️ ממתין לך — **מתי שתרצה** (אחרי שגרסה 0.11.148 באתר).
> **זמן משוער**: כ־2 דקות להרצה, ועוד כ־5 דקות לבדיקה עם שני חשבונות.
> **מה זה פותח** (התכנון שאישרת: [`../design/follow.md`](../design/follow.md)):
> - כפתור **"עקוב"** בפרופיל ובכרטיס היוצר בעמוד השיר.
> - **"12 עוקבים · עוקב/ת אחרי 30"** בפרופיל.
> - מתג **"רק ממי שאני עוקב/ת"** בעמוד השירים, וכרטיס **"חדש ממי שאני עוקב/ת"**
>   באזור האישי.
> - העמוד **`/following`** — מי אני עוקב/ת אחריו ומי עוקב אחריי (רק אתה רואה).
> - התראה כשמישהו מתחיל לעקוב אחריך.
>
> בלי זה האתר ממשיך לעבוד בדיוק כמו היום — אין כפתור ואין מספרים.
>
> _Written in v0.11.148. Background: [`../../db/m036_user_follows.sql`](../../db/m036_user_follows.sql)._

> ⚠️ **מספר המשימה ≠ מספר הקובץ**: OT-27 מריץ את `m036` (ראו
> [RUN-ORDER.md](./RUN-ORDER.md)). **לא צריך אחריו את ההרצה החוזרת של `m034`** —
> הקובץ לא נוגע ב־`profiles`.

---

## 🇮🇱 עברית

### מה הקובץ עושה (בשפה פשוטה)

- **טבלה חדשה** של "מי עוקב אחרי מי". אי אפשר לעקוב אחרי עצמך, ואי אפשר לעקוב
  פעמיים אחרי אותו אדם.
- **הרשאות**: כל אחד יכול להוסיף ולבטל רק מעקב **שלו**. הרשימות פרטיות — כל
  חבר רואה רק את מי שהוא עוקב אחריו ואת מי שעוקב אחריו. **המספרים** גלויים לכולם
  (ההחלטה שלך).
- **התראה** למי שעוקבים אחריו — לכל היותר אחת על אותו אדם בשבוע, כדי שמי שעוקב,
  מבטל ועוקב שוב לא יציף.

שום נתון קיים לא משתנה. הקובץ **בטוח להרצה חוזרת** והוא "הכול או כלום".

### שלב 1 — לפתוח את הקובץ ב־GitHub (30 שניות)

1. GitHub → הריפו `gather-songs` → התיקייה `db`.
2. פתח את **`m036_user_follows.sql`**.
3. **Copy raw file** (כפתור ההעתקה).

### שלב 2 — להריץ ב־Supabase (1 דקה)

1. [supabase.com](https://supabase.com) → הפרויקט של Gather Songs.
2. **SQL Editor** → **New query** → הדבק (Ctrl+V) → **Run**.
3. בתחתית מופיעה טבלה עם **חמש שורות**:

   | item | result |
   |---|---|
   | `user_follows` | `true` |
   | `policies` | `3` |
   | `follow_stats` | `true` |
   | `notify_trigger` | `1` |
   | `new_follower` | `1` |

> ⚠️ הודעה אדומה, או ערך אחר באחת השורות — **אל תתקן לבד**. צלם מסך ושלח לי.

### שלב 3 — לבדוק באתר (5 דקות, שני חשבונות)

1. **חשבון א'** (למשל שלך): היכנס לפרופיל של חשבון אחר → לחץ **"עקוב"**. הכפתור
   הופך ל**"במעקב ✓"**, ומספר העוקבים עולה ב־1.
2. **חשבון ב'**: באזור האישי מופיעה התראה "… התחיל/ה לעקוב אחריך". לחיצה עליה
   פותחת את הפרופיל של חשבון א'.
3. **חשבון א'**: בעמוד השירים, הדלק **"רק ממי שאני עוקב/ת"** — מופיעים רק שירים
   ציבוריים של חשבון ב'. אם אין לו שירים ציבוריים, מופיעה הודעה שאין עדיין.
4. **חשבון א'**: בפרופיל שלך, לחץ על המספרים → נפתח `/following` עם חשבון ב'
   ברשימה. לחץ **"הפסקת מעקב"** — הוא יורד מהרשימה.

כשזה עובד — תגיד לי, ואעביר את OT-27 ל־"✅ בוצע".

---

## 🇬🇧 English

Creates `public.user_follows` (PK on the pair, no self-follow, cascades), RLS
(insert / delete as yourself; select only rows you are in), grants to
`authenticated` / `service_role`, `follow_stats(uuid)` (SECURITY DEFINER —
counts + "I follow", executable by `anon` too), and a SECURITY DEFINER
`AFTER INSERT` trigger that writes a `new_follower` notification, at most one
per pair per 7 days. Ensures `new_follower` exists in `notification_type_enum`
first (outside the transaction). Re-runnable; no m034 re-run needed.

Pass: the last query shows `true`, `3`, `true`, `1`, `1`. Then the two-account
check above.
