# 👤 משימת מפעיל: הרצת `m037` — תיאור לתמונות (נגישות)

> **Operator task OT-28** — see [`../operational/status-board.md`](../operational/status-board.md).
>
> **סטטוס**: ◐ **שלבים 1–2 בוצעו 2026-12-18** (`exists` ×3, `true` ×2 — תקין).
> **שלב 3 (הבדיקה באתר) נדחה להמשך** — רשום בלוח המצב כ־CHK-2.
> **זמן משוער**: כ־2 דקות, ועוד 3 דקות בדיקה.
> **מה זה פותח** (A11Y-1 — ביקשת לתקן):
> - שדה **"תיאור התמונה (לא חובה)"** מתחת לכל תמונה שמעלים: עטיפת שיר (בהעלאה
>   ובעריכה), תמונת פרופיל ובאנר (בעריכת הפרופיל). השדה מופיע רק אחרי שבוחרים
>   תמונה.
> - קורא מסך מקריא את התיאור במקום רק את שם השיר או השם.
>
> בלי זה האתר ממשיך לעבוד כמו היום — אין שדה, והתמונות מוקראות כמו עכשיו.
>
> _Written in v0.11.149. Background: [`../../db/m037_image_descriptions.sql`](../../db/m037_image_descriptions.sql) ·
> the plan: [`../operational/deferred-work.md`](../operational/deferred-work.md) → A11Y-1._

> ⚠️ **מספר המשימה ≠ מספר הקובץ**: OT-28 מריץ את `m037`. **לא צריך אחריו את
> ההרצה החוזרת של `m034`** — הקובץ נותן בעצמו את ההרשאה לשתי העמודות החדשות
> ב־`profiles`.

---

## 🇮🇱 עברית

### מה הקובץ עושה (בשפה פשוטה)

מוסיף שלוש עמודות, כולן לא חובה ועד 300 תווים:
- **תיאור עטיפת השיר** (`songs.cover_alt`);
- **תיאור תמונת הפרופיל** ו**תיאור הבאנר** (`profiles.avatar_alt`, `profiles.cover_alt`).

ונותן לחברים הרשאה לכתוב את שתי העמודות של הפרופיל. **זה חשוב**: מאז `m034`
אפשר לכתוב ב־`profiles` רק עמודות שקיבלו הרשאה, וטופס עריכת הפרופיל שולח הכול
בבת אחת — בלי ההרשאה הייתה נשברת כל שמירת הפרופיל.

שום נתון קיים לא משתנה. הקובץ **בטוח להרצה חוזרת** והוא "הכול או כלום".

### שלב 1 — לפתוח את הקובץ ב־GitHub (30 שניות)

1. GitHub → הריפו `gather-songs` → התיקייה `db`.
2. פתח את **`m037_image_descriptions.sql`** → **Copy raw file**.

### שלב 2 — להריץ ב־Supabase (1 דקה)

1. [supabase.com](https://supabase.com) → הפרויקט → **SQL Editor** → **New query**.
2. הדבק (Ctrl+V) → **Run**.
3. בתחתית מופיעה טבלה עם **חמש שורות**:

   | item | result |
   |---|---|
   | `songs.cover_alt` | `exists` |
   | `profiles.avatar_alt` | `exists` |
   | `profiles.cover_alt` | `exists` |
   | `avatar_alt writable` | `true` |
   | `cover_alt writable` | `true` |

> ⚠️ הודעה אדומה, שורה ריקה או `false` — **אל תתקן לבד**. צלם מסך ושלח לי.

### שלב 3 — לבדוק באתר (3 דקות)

1. **עריכת הפרופיל**: מתחת לתמונת הפרופיל מופיע **"תיאור תמונת הפרופיל (לא חובה)"**
   (ומתחת לבאנר — **"תיאור הבאנר"**).
   כתוב משפט קצר (למשל "נועה מנגנת בגיטרה על במה") ולחץ **שמירה**.
   השמירה צריכה לעבוד כרגיל — **זה הדבר הכי חשוב לבדוק**.
2. **שיר שלך עם עטיפה שהעלית** → **עריכה** → אחרי בחירת העטיפה האוטומטית מופיע
   **"תיאור עטיפת השיר (לא חובה)"** (העטיפה עצמה לא מוצגת בעמוד הזה). כתוב, שמור.
3. אם יש לך קורא מסך (NVDA / VoiceOver) — בעמוד השיר הוא מקריא את התיאור. בלי
   קורא מסך: לחיצה ימנית על התמונה → **Inspect** → ב־`alt` מופיע מה שכתבת.

כשזה עובד — תגיד לי, ואעביר את OT-28 ל־"✅ בוצע".

---

## 🇬🇧 English

Adds `songs.cover_alt`, `profiles.avatar_alt`, `profiles.cover_alt` (TEXT
NULL, CHECK ≤ 300, each added once in a guarded DO block) and grants UPDATE on
the two `profiles` columns to `authenticated` — required since m034 made
`profiles` writable per column (Convention #29); without it the profile form's
single UPDATE would fail with 42501. Re-runnable; no m034 re-run needed.

Pass: the last query shows `exists` ×3 and `true` ×2. Then save the profile
form with a description (the save must succeed) and a song cover description.
