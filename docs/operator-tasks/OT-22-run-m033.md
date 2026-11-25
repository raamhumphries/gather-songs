# 👤 משימת מפעיל: הרצת `m033` — "מאחורי השיר"

> **Operator task OT-22** — see [`../operational/status-board.md`](../operational/status-board.md).
>
> **סטטוס**: ⏸️ ממתין לך — **מתי שתרצה** (אחרי שגרסה 0.11.141 באתר).
> **זמן משוער**: כ־2 דקות. אותם צעדים כמו בקבצי ה־SQL הקודמים, קובץ אחר.
> **מה זה פותח**:
> - לשונית **"מאחורי השיר"** בעמוד השיר: הסיפור של השיר (איך הוא נולד, קו
>   המחשבה, דימויים וסמלים) והסברים לשורות. לחיצה על שורה מסומנת פותחת את
>   ההסבר שלה.
> - העמוד **"מאחורי השיר"** לבעל השיר, שבו כותבים את כל זה. נכנסים אליו
>   מ"עריכת שיר" או מהלשונית עצמה.
>
> בלי זה האתר ממשיך לעבוד כרגיל: הלשונית לא מופיעה, והעמוד של בעל השיר מסביר
> שצריך את הצעד הזה.
>
> _Written in v0.11.141. Background: [`../changelog/v0-11-141.md`](../changelog/v0-11-141.md) ·
> design: [`../design/song-behind.md`](../design/song-behind.md)._

---

## 🇮🇱 עברית

### מה הקובץ עושה (בשפה פשוטה)

יוצר שתי טבלאות חדשות:
- **הסיפור של השיר**: עד שורה אחת לכל שיר, עם שלושה טקסטים שכולם לא חובה.
- **הסברים לשורות**: שורה לכל הסבר. ההסבר שומר את **הטקסט** של השורות שהוא
  מסביר, ולא את מספר השורה. לכן כשמשנים את המילים, ההסבר נשאר על השורות
  הנכונות. אם השורה עצמה השתנתה, ההסבר לא נמחק: בעל השיר רואה אותו
  ומחליט מה לעשות איתו.

**רק בעל השיר יכול לכתוב, לשנות ולמחוק.** מי שרואה את השיר רואה גם את הסיפור
וההסברים. בשיר פרטי, רק בעל השיר רואה אותם.

שום דבר קיים לא משתנה. הקובץ **בטוח להרצה חוזרת** והוא "הכול או כלום": אם
משהו נכשל באמצע, שום דבר לא משתנה.

### שלב 1 — לפתוח את הקובץ ב־GitHub (30 שניות)

1. היכנס ל־GitHub → הריפו `gather-songs` → התיקייה `db`.
2. פתח את הקובץ **`m033_song_behind.sql`**.
3. לחץ על כפתור ההעתקה (**Copy raw file**, אייקון של שני דפים בפינה
   הימנית־עליונה של הקובץ).

### שלב 2 — להריץ ב־Supabase (1 דקה)

1. היכנס ל־[supabase.com](https://supabase.com) → הפרויקט של Gather Songs.
2. בתפריט הצד: **SQL Editor** → **New query**.
3. הדבק את כל מה שהעתקת (Ctrl+V).
4. לחץ **Run** (או Ctrl+Enter).
5. בתחתית מופיעה טבלה קטנה עם **שתי שורות**: `song_line_notes` ו־`song_story`,
   ולצד כל אחת `true`. זה מצוין.

> ⚠️ אם מופיעה הודעה אדומה — **אל תנסה לתקן לבד**. צלם מסך ושלח לי.
> בגלל ש"הכול או כלום", שום דבר לא השתנה במסד.

### שלב 3 — לבדוק שזה עבד (3 דקות)

1. באתר, היכנס לאחד השירים שלך שיש בו מילים ← **עריכה**.
2. בראש העמוד מופיעה התיבה **"מאחורי השיר"**. לחץ עליה.
3. כתוב משפט או שניים ב"איך השיר נולד" ולחץ **שמירת הסיפור**.
4. למטה, ב"שורה אחר שורה", לחץ על שורה, כתוב הסבר קצר ולחץ **שמירת ההסבר**.
5. חזור לעמוד השיר ← לשונית **"מאחורי השיר"**. הסיפור מופיע, ובמעבר
   ל"שורה אחר שורה" השורה מסומנת. לחיצה עליה פותחת את ההסבר.

כשזה עובד — תגיד לי, ואעביר את OT-22 ל־"✅ בוצע".

---

## 🇬🇧 English

1. After v0.11.141 is deployed: GitHub → `db/m033_song_behind.sql` → copy the raw file.
2. Supabase → SQL Editor → New query → paste → **Run** → a two-row result:
   `song_line_notes | true`, `song_story | true`.
3. Check: edit one of your songs that has lyrics → "Behind the song" box at
   the top → save a sentence of story and one line explanation → the song
   page shows a "Behind the song" tab with both.

Creates `song_story` (one row per song, three optional texts) and
`song_line_notes` (one row per explanation, tied to the text of its lines +
which appearance). RLS: readers read with the song; only the song's owner
writes. Idempotent, one transaction. Revert: `DROP TABLE
public.song_line_notes; DROP TABLE public.song_story;` (deletes what owners
wrote).
