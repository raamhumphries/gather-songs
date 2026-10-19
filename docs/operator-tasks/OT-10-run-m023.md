# 👤 משימת מפעיל: הרצת `m023` — גרסאות למילים של כותבים

> **Operator task OT-10** — see [`../operational/status-board.md`](../operational/status-board.md).
>
> **סטטוס**: ⏸️ נדחה — מתי שתרצה. אפשר באותה ישיבה עם OT-6 / OT-7 / OT-8 / OT-9.
> **זמן משוער**: כ־2 דקות.
> **מה זה פותח**: בטופס העלאת השיר מופיעה אפשרות שלישית — **"גרסה למילים של
> כותב/ת"**. מפיק/ה או מוזיקאי/ת בוחרים מילים שכותב/ת העלה לאתר (חיפוש לפי שם
> השיר, או הדבקת קישור לעמוד השיר), ומעלים את הגרסה שלהם:
> - בעמוד הגרסה מופיעות המילים של הכותב/ת עם "מילים: [שם] · מתוך [השיר]";
> - בעמוד המילים מופיעה רשימה "גרסאות למילים האלה";
> - הכותב/ת מקבל/ת **התראה** בכל פעם שמישהו מפרסם גרסה למילים שלו/ה.
>
> **עד שתריץ — האפשרות פשוט לא מופיעה** (מי שלא יכול להשתמש בה, לא רואה אותה).
> כל השאר עובד כרגיל.
>
> _Written in v0.11.95. Background: [`../changelog/v0-11-95.md`](../changelog/v0-11-95.md)._

---

## 🇮🇱 עברית

### מה הקובץ עושה (בשפה פשוטה)

1. מוסיף לכל שיר שדה "המילים לקוחות מהשיר…" (ריק בכל השירים הקיימים).
2. בודק שאפשר להפנות רק למילים **ציבוריות** (או לשיר שלך) — שיר פרטי לא ייחשף.
3. שולח לכותב/ת התראה כשמתפרסמת גרסה חדשה למילים שלו/ה.

אם מוחקים את שיר המילים — הגרסאות נשארות, רק בלי ההפניה. בטוח להרצה חוזרת.

### שלבים (2 דקות)

1. GitHub → הריפו `gather-songs` → `db` → **`m023_song_lyrics_source.sql`** → Copy raw file.
2. [supabase.com](https://supabase.com) → הפרויקט → **SQL Editor** → **New query** → הדבקה → **Run**.
3. בתחתית: שורה אחת — `lyrics_source_song_id | uuid | YES`. זה מצוין.
4. בדיקה באתר: "העלה שיר" → מופיעות **שלוש** אפשרויות למעלה.

> ⚠️ הודעה אדומה — צלם מסך ושלח לי. שום דבר לא השתנה במסד.

---

## 🇬🇧 English

GitHub → `db/m023_song_lyrics_source.sql` → copy → Supabase SQL Editor → Run
→ one row `lyrics_source_song_id | uuid | YES`. Unlocks "a version of a
writer's lyrics" in the upload form (hidden until then): the version shows the
writer's lyrics with a credit, the lyrics page lists its versions, and the
writer is notified. Adds `songs.lyrics_source_song_id`, a public-or-own check
trigger and a notification trigger (both SECURITY DEFINER, pinned search_path).
