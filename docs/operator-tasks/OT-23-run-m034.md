# 🏷️ משימת מפעיל: הרצת `m034` — תיוג (@) שהמשתמש בוחר בעצמו

> **Operator task OT-23** — see [`../operational/status-board.md`](../operational/status-board.md).
>
> **סטטוס**: ⏸️ ממתין לך — **כדאי בהקדם** (אחרי שגרסה 0.11.143 באתר).
> **זמן משוער**: כ־3 דקות, מהן דקה אחת של שאילתת בדיקה לפני.
> **מה זה פותח**:
> - **בחירת תיוג**: שדה בעריכת הפרופיל + בקשה חד־פעמית בדשבורד למי
>   שלא בחר תיוג בעצמו.
> - **הפסקת הגזירה מהמייל**: מי שנרשם מכאן והלאה מקבל מזהה ניטרלי
>   (`user_a3f91c2b`) ולא את החלק שלפני ה־@ בכתובת המייל שלו.
> - **שמירת הכתובת הישנה**: מי שמשנה תיוג בוחר אם הכתובת הקודמת
>   תמשיך להוביל אליו. מי שמשנה מטעמי פרטיות מכבה את זה.
> - **ושתי פרצות נסגרות** (ראה למטה — זו הסיבה ש"כדאי בהקדם").
>
> בלי זה האתר ממשיך לעבוד כרגיל: השדה מופיע אבל אומר שהצעד הזה ממתין,
> ואף אחד לא יכול לשנות תיוג.
>
> _Written in v0.11.143. SQL: [`../../db/m034_username_choice.sql`](../../db/m034_username_choice.sql)._

---

## 🇮🇱 עברית

### למה זה התחיל

משתמשת ביקשה להיות אנונימית וגילתה שהתיוג שלה הוא כתובת המייל שלה.
היא צדקה שזה הפריע לה: התיוג הוא גם **כתובת הפרופיל** (`/pro/<תיוג>`),
כלומר גם ה־canonical, גם מה שב־sitemap וגם מה שבכרטיס השיתוף. חצי
כתובת מייל, מפורסמת ומאונדקסת, שאף אחד לא בחר. ולא היתה שום דרך לשנות.

### שתי פרצות שנסגרות באותה הזדמנות

שתיהן מאותו שורש: למשתמש מחובר יש הרשאת כתיבה על **כל** עמודה בשורה
שלו ב־`profiles`, והמדיניות בודקת של מי השורה — לא איזו עמודה.

1. **לתיוג לא היה שום אילוץ.** אפשר היה לקבוע אותו ל־`admin`, לאותיות
   גדולות (מה ששובר את החיפושים), או למחרוזת באורך מגה־בייט — ישר
   מהדפדפן.
2. **ועמודות הדירוג היו פתוחות לכתיבה.** `average_review` ו־
   `review_count` הן ערכים מחושבים שטריגר מתחזק, אבל כלום לא מנע
   ממשתמש לכתוב לעצמו **5 כוכבים מתוך 99 ביקורות** בפקודה אחת.
   באתר שבו בוחרים שותפים לפי דירוג, זו החמורה מהשתיים.

הקובץ מחליף את הרשאת הכתיבה הגורפת בהרשאה **לפי עמודה**: כל מה
שמשתמש באמת עורך נשאר, והתיוג ושתי עמודות הדירוג יוצאים.

### שלב 0 — שאילתת בדיקה לפני (דקה, קריאה בלבד)

**הרץ את זה קודם וקרא את התוצאה.** היא לא משנה כלום.

```sql
SELECT id, username, char_length(username) AS len
  FROM public.profiles
 WHERE username !~ '^[a-z0-9_.-]{1,64}$'
 ORDER BY len DESC;
```

**התוצאה הצפויה: אין שורות.** אם כן מופיעות שורות — אל תריץ את הקובץ,
שלח לי צילום. שורה כזאת היא תיוג שנקבע דרך פרצה 1, וצריך לטפל בה
**יחד עם** אותו משתמש. לא משנים לאף אחד את השם כדי שאילוץ יעבור.

### שלב 1 — לפתוח את הקובץ ב־GitHub (30 שניות)

1. GitHub → הריפו `gather-songs` → התיקייה `db`.
2. פתח את **`m034_username_choice.sql`**.
3. לחץ **Copy raw file**.

### שלב 2 — להריץ ב־Supabase (דקה)

1. [supabase.com](https://supabase.com) → הפרויקט של Gather Songs.
2. **SQL Editor** → **New query** → הדבק (Ctrl+V) → **Run**.
3. אמורה להופיע הודעת הצלחה. ב־**Messages** תראה שורת `NOTICE` שמפרטת
   על אילו עמודות ניתנה הרשאת הכתיבה — כדאי להעיף בה עין.

> ⚠️ הודעה אדומה — **אל תנסה לתקן לבד**, צלם ושלח. הקובץ הוא "הכול או
> כלום", ולכן שום דבר לא השתנה במסד.

### שלב 3 — לבדוק שזה עבד (2 דקות)

1. **הדירוג מוגן** — הרץ:
   ```sql
   SELECT column_name FROM information_schema.column_privileges
    WHERE table_name = 'profiles' AND grantee = 'authenticated'
      AND privilege_type = 'UPDATE'
      AND column_name IN ('username', 'average_review', 'review_count');
   ```
   **אין שורות** = שלוש העמודות מוגנות. זו הבדיקה החשובה.
2. **באתר** — דשבורד: אמורה להופיע הבקשה "בחרו תיוג משלכם" (כי גם
   התיוג שלך לא נבחר על ידך).
3. **עריכת פרופיל** — בראש העמוד כרטיס "תיוג (@)" עם סימן `?` לידו.
   שנה את התיוג שלך, השאר את "להשאיר את הכתובת הישנה עובדת" **דלוק**,
   ושמור.
4. **ההפניה** — פתח את הכתובת הישנה `(/pro/<התיוג הישן>)`. היא אמורה
   להעביר אותך אוטומטית לחדשה, לא ל־404.

כשזה עובד — תגיד לי, ואעביר את OT-23 ל־"✅ בוצע".

### מה להגיד למשתמשת שביקשה

אחרי שהקובץ רץ היא יכולה לעשות את זה **לבד**, בלי שתיגע בכלום:
עריכת פרופיל → "תיוג (@)" → תיוג חדש → **לכבות** את "להשאיר את הכתובת
הישנה עובדת" → שמירה. הכיבוי חשוב במקרה שלה: הפניה אוטומטית היתה
משמרת בדיוק את הקשר בין המייל שלה לזהות החדשה.

שני דברים שכדאי לומר לה בכל זאת:
- **הכתובת הישנה כבר אצל גוגל.** היא תיפול מהאינדקס כשגוגל יסרוק מחדש,
  אבל עותקים שמורים אצל צדדים שלישיים הם לא בשליטתנו.
- **כדאי שתבדוק גם את שם התצוגה שלה.** אם היא נרשמה עם Google, השם
  מולא אוטומטית מהשם האמיתי שבחשבון גוגל שלה — היא לא הקלידה אותו
  ואולי לא שמה לב. שם תצוגה מופיע בכל מקום באתר, הרבה יותר מהתיוג,
  והיא יכולה לשנות אותו בעצמה בכל רגע.

### אחר כך, מתישהו (לא דחוף)

אם שאילתת שלב 0 החזירה "אין שורות", אפשר להדק את האילוץ:

```sql
ALTER TABLE public.profiles VALIDATE CONSTRAINT username_format;
```

זה לוקח נעילה חלשה (`SHARE UPDATE EXCLUSIVE`) — קריאות וכתיבות ממשיכות
לעבוד כרגיל.

---

## 🇬🇧 English

1. **First, read-only:** run the pre-flight query at the top of
   `db/m034_username_choice.sql`. Expect no rows. If any row comes back,
   stop — it is a handle set through the open UPDATE, and it is handled
   with that member, not by renaming them to satisfy a constraint.
2. GitHub → `db/m034_username_choice.sql` → copy raw → Supabase → SQL
   Editor → New query → paste → **Run**. A `NOTICE` lists the columns
   that keep UPDATE.
3. **Verify** `username`, `average_review` and `review_count` are no
   longer updatable by `authenticated` (query in step 3 above, expect no
   rows), then choose a handle in the profile editor and confirm the old
   address forwards.

What it does: adds `username_chosen` / `username_changed_at`, the
`username_reserved` and `username_history` tables, a `NOT VALID` CHECK on
the handle, **column-level UPDATE grants** replacing the blanket one
(this is what closes both the free-text handle and the self-written
review average), and four functions — `change_my_username`,
`resolve_username`, `username_available`, `username_skeleton`. Also stops
`handle_new_user()` seeding the handle from the email local-part.

Idempotent, one transaction. Revert: see the REVERSIBLE block in the SQL
file's header.
