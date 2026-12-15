# 👤 משימת מפעיל: הרצת `m032` — התראה כשהמקום לקבצים מתמלא

> **Operator task OT-19** — see [`../operational/status-board.md`](../operational/status-board.md).
>
> **סטטוס**: ⏸️ ממתין לך — **מתי שתרצה** (אחרי שגרסה 0.11.135 באתר). אין
> דחיפות: כרגע בשימוש רק כ־5% מהמקום.
> **זמן משוער**: כ־3 דקות. אותם צעדים כמו בקבצי ה־SQL הקודמים, ועוד שורה אחת.
> **מה זה פותח**:
> - **התראה אליך** (בפעמון באתר ובאזור האישי) כשהמקום לקבצים ב־Supabase
>   מגיע ל־**70%**, ל־**90%**, וכשמשתמש **לא הצליח להעלות** כי נגמר המקום.
> - **הודעה למשתמש** רק כשהקובץ שהוא מעלה באמת לא נכנס: "כרגע אין באתר מקום
>   לקבצים חדשים. אנחנו כבר מוסיפים מקום — נסה/י שוב מאוחר יותר." כל עוד יש
>   מקום לקובץ שלו, הוא לא רואה שום הודעה.
>
> בלי זה האתר ממשיך לעבוד כרגיל: ההעלאות עובדות כמו היום, רק בלי התראות.
>
> _Written in v0.11.135. Background: [`../changelog/v0-11-135.md`](../changelog/v0-11-135.md) ·
> capacity: [`../operational/deferred-work.md`](../operational/deferred-work.md) (SC)._


> ## 📉 מה ההתראה הזאת לא מכסה — [OT-24](./OT-24-capacity-monitoring-gaps.md)
>
> היא מודדת **מקום קבצים ב-Supabase בלבד**. לא מכוסים: **דיסק המסד**
> (מכסה נפרדת, 2 GB, עובר ל**קריאה-בלבד ב-95%** ו-Postgres נכבה אם הוא
> מתמלא — הנפילה החמורה יותר), והאודיו אחרי שהוא יעבור ל-R2.
>
> **כשתגיע התראת 70% — זה הרגע לפתוח את [OT-24](./OT-24-capacity-monitoring-gaps.md).**

---


> ### 📌 הצעד הידני — לפי `id`, לא לפי שם משתמש או מייל
>
> המדריך המקורי קובע את `operator_id` לפי **שם משתמש**, וזה היה נכון עד
> `m034` שמאפשר לשנות תיוג. גם לפי **מייל** זה שביר — התאמה מדויקת
> נכשלת על הבדל הקטן ביותר (וזה אכן קרה ב-2026-12-15: `operator_set`
> חזר `false`).
>
> **הדרך שעובדת בוודאות — שני צעדים.** קודם לראות מי מי (בלי מיילים,
> רק נתונים ציבוריים):
>
> ```sql
> SELECT u.id, p.username, p.display_name, u.created_at::date AS joined
>   FROM auth.users u JOIN public.profiles p ON p.id = u.id
>  ORDER BY u.created_at;
> ```
>
> מזהים את השורה שלך לפי התיוג או שם התצוגה, מעתיקים את ה-`id`, ואז:
>
> ```sql
> -- החלף את כל מה שבין הגרשיים, כולל הסוגריים המשולשים.
> -- אם תשאיר את הטקסט הזה תקבל: invalid input syntax for type uuid
> UPDATE public.site_capacity SET operator_id = '<ה-id שהעתקת>' WHERE id = 1;
> ```
>
> אימות (צפוי `true`):
>
> ```sql
> SELECT limit_bytes, operator_id IS NOT NULL AS operator_set FROM public.site_capacity;
> ```

## 🇮🇱 עברית

### מה הקובץ עושה (בשפה פשוטה)

- שומר במסד את גודל המקום לקבצים (1 GB בתוכנית החינמית) ומי מקבל את
  ההתראות (אתה).
- רגע לפני שמשתמש מעלה קובץ (שיר, עטיפה, תמונת פרופיל, קובץ לגרסה או
  להצעה), האתר שואל את המסד "יש מקום לקובץ הזה?":
  - **יש מקום** → ההעלאה ממשיכה, בלי שום הודעה;
  - **אין מקום** → המשתמש רואה את ההודעה, ושום דבר לא נשמר.
- באותה שאלה המסד בודק כמה מקום בשימוש, ושולח לך התראה:

| מתי | הכותרת שתקבל | מה לעשות |
|---|---|---|
| 70% בשימוש | "המקום לקבצים באתר מתמלא (70%)" | עוד כלום. כדאי לתכנן (למטה) |
| 90% בשימוש | "נשאר מעט מקום לקבצים באתר (90%)" | להוסיף מקום בקרוב |
| משתמש נדחה | "נגמר המקום לקבצים באתר — צריך להוסיף מקום" | להוסיף מקום עכשיו |

  כל התראה נשלחת פעם אחת. אם המצב נשאר אותו דבר, תקבל תזכורת אחרי 3 ימים.
  אחרי שתפנה או תוסיף מקום, ההתראות מתחילות מחדש.
- **10 MB אחרונים נשמרים בצד**, כדי שהאתר לא יעבור את המגבלה של Supabase
  (מעבר לה Supabase עלול להגביל את כל הפרויקט).
- משתמשים לא רואים את המספרים, רק "יש מקום / אין מקום".

הקובץ **בטוח להרצה חוזרת** והוא "הכול או כלום".

### שלב 1 — להריץ את הקובץ (2 דקות)

1. GitHub → הריפו `gather-songs` → התיקייה `db` → **`m032_storage_capacity.sql`**.
2. לחץ על **Copy raw file** (כפתור ההעתקה).
3. [supabase.com](https://supabase.com) → הפרויקט של Gather Songs → **SQL Editor** → **New query**.
4. הדבק (Ctrl+V) ולחץ **Run**.
5. אמורה להופיע הודעה ירוקה: **Success. No rows returned**.

> ⚠️ הודעה אדומה? **אל תנסה לתקן לבד.** צלם מסך ושלח לי. שום דבר לא השתנה.

### שלב 2 — לקבוע שאתה מקבל את ההתראות (30 שניות)

ב־**New query** חדש, הדבק את השורה הזאת. **החלף את `השם_שלך`** בשם המשתמש
שלך באתר (מה שמופיע אחרי `/pro/` בכתובת הפרופיל שלך), והשאר את הגרשיים:

```sql
UPDATE public.site_capacity SET operator_id = (SELECT id FROM public.profiles WHERE username = 'השם_שלך') WHERE id = 1;
```

לחץ **Run**. אמור להופיע **Success. 1 row affected** (או "UPDATE 1").

### שלב 3 — לבדוק (30 שניות)

הדבק והרץ:

```sql
SELECT limit_bytes, operator_id IS NOT NULL AS operator_set,
       (SELECT ROUND(SUM((metadata->>'size')::BIGINT) / 1048576.0) FROM storage.objects) AS used_mb
FROM public.site_capacity;
```

אמורה להופיע שורה אחת: `1073741824 | true | 50` בערך (המספר האחרון הוא כמה
MB בשימוש עכשיו). `operator_set` = `false`? שם המשתמש בשלב 2 לא נמצא. בדוק
אותו והרץ שוב.

כשזה עובד — תגיד לי, ואעביר את OT-19 ל־"✅ בוצע".

### כשתקבל התראה — איך מוסיפים מקום

**הדרך החינמית (מומלצת): להעביר את קבצי האודיו ל־Cloudflare R2.**
זה SC-11 ב־[`deferred-work.md`](../operational/deferred-work.md). ב־R2 יש
10 GB בחינם, בלי תשלום על השמעות. **תגיד לי "תתחיל את SC-11"** ואכין את הקוד
ומדריך הגדרה. כדאי להתחיל כבר בהתראה של 70%, כי זה לוקח גרסה או שתיים.

**אחרי שהמקום גדל** (העברה ל־R2, או אם פעם תחליט על תוכנית בתשלום), צריך
לעדכן את הגודל במסד, כדי שההתראות יחושבו לפי הגודל החדש. למשל ל־8 GB:

```sql
UPDATE public.site_capacity SET limit_bytes = 8589934592 WHERE id = 1;
```

(1 GB = 1073741824. אני אגיד לך את המספר המדויק כשנגיע לזה.)

**שים לב:** בארגון שלך ב־Supabase יש **2 פרויקטים**, ומכסת ה־1 GB היא כנראה
משותפת לשניהם. הבדיקה רואה רק את הקבצים של Gather Songs. אם בפרויקט השני
יש קבצים, תגיד לי ונוריד את הגודל בהתאם.

---

## 🇬🇧 English

1. After v0.11.135 is deployed: GitHub → `db/m032_storage_capacity.sql` → copy
   raw → Supabase SQL Editor → **Run** → "Success. No rows returned".
2. Set yourself as the one who gets the alerts (replace the username):
   `UPDATE public.site_capacity SET operator_id = (SELECT id FROM public.profiles WHERE username = '<you>') WHERE id = 1;`
3. Check: `SELECT limit_bytes, operator_id IS NOT NULL FROM public.site_capacity;`
   → `1073741824 | true`.

You then get an in-app notification at 70% and 90% of the 1 GB, and when a
member is refused. Members see a "try again later" message only when their
file doesn't fit (10 MB are kept in reserve). After adding space, update
`limit_bytes`. The 1 GB quota is likely shared with the org's second project,
which this check can't see.
