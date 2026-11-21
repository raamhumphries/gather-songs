# 👤 משימת מפעיל: הרצת `m031` — בעל השיר בוחר את העטיפה

> **Operator task OT-18** — see [`../operational/status-board.md`](../operational/status-board.md).
>
> **סטטוס**: ⏸️ ממתין לך — **מתי שתרצה** (אחרי שגרסה 0.11.133 באתר).
> **זמן משוער**: כ־2 דקות. אותם צעדים כמו בקבצי ה־SQL הקודמים, קובץ אחר.
> **מה זה פותח**:
> - **בחירת עטיפה לשיר**, רק לבעל השיר: בטופס העלאת שיר (בשלב התמונה והקובץ)
>   ובעמוד "עריכת שיר". בוחרים אחד מתשעת הסגנונות, ואפשר ללחוץ "וריאציה
>   אחרת". **הצבע נשאר לפי הז'אנר**.
> - העטיפה שנבחרה מופיעה בכל מקום שבו מוצגת העטיפה: כרטיס השיר, עמוד השיר,
>   החיפוש, הפרופיל, האזור האישי, מצב ההאזנה ותמונת השיתוף.
>
> בלי זה האתר ממשיך לעבוד כרגיל: העטיפות נבחרות אוטומטית, כמו היום, ואפשרות
> הבחירה פשוט לא מופיעה.
>
> _Written in v0.11.133. Background: [`../changelog/v0-11-133.md`](../changelog/v0-11-133.md) ·
> design: [`../design/song-covers.md`](../design/song-covers.md)._

---

## 🇮🇱 עברית

### מה הקובץ עושה (בשפה פשוטה)

מוסיף לכל שיר שני שדות:
- **הסגנון שנבחר.** ריק = אוטומטי, כמו היום.
- **מספר הווריאציה.** 0 = העטיפה המקורית של השיר.

אין שדה של צבע, בכוונה. שום דבר קיים לא משתנה: כל השירים נשארים עם העטיפה
האוטומטית שלהם עד שבעל השיר בוחר אחרת. **רק בעל השיר יכול לשנות** (זה כבר
הכלל במסד לכל שדות השיר). המסד גם דוחה כל ערך שאינו אחד מתשעת הסגנונות.

הקובץ **בטוח להרצה חוזרת** והוא "הכול או כלום": אם משהו נכשל באמצע, שום
דבר לא משתנה.

### שלב 1 — לפתוח את הקובץ ב־GitHub (30 שניות)

1. היכנס ל־GitHub → הריפו `gather-songs` → התיקייה `db`.
2. פתח את הקובץ **`m031_song_cover_style.sql`**.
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

### שלב 3 — לבדוק שזה עבד (2 דקות)

1. באתר, היכנס לאחד השירים שלך ← **עריכה**.
2. מתחת ל"סוג השיר" ו"ז'אנר" מופיעה עכשיו התיבה **"עטיפת השיר"**: תמונה
   גדולה של העטיפה, ומתחתיה תשעה סגנונות. הסגנון האוטומטי מסומן כ"אוטומטי".
3. בחר סגנון אחר, ואם תרצה לחץ "🎲 וריאציה אחרת". לחץ **שמירה**.
4. בעמוד השיר ובעמוד "גלה שירים" מופיעה העטיפה שבחרת.

כשזה עובד — תגיד לי, ואעביר את OT-18 ל־"✅ בוצע".

---

## 🇬🇧 English

1. After v0.11.133 is deployed: GitHub → `db/m031_song_cover_style.sql` → copy the raw file.
2. Supabase → SQL Editor → New query → paste → **Run** → "Success. No rows
   returned". If you see a red error, stop and send a screenshot. The file is
   one transaction, so nothing changed.
3. Check: edit one of your songs. Under type / genre there is now a "Song
   cover" box with the nine styles. Pick one (and optionally "another
   variation"), then save. The song page and /songs show the chosen cover.

Optional: run the verification query at the end of the SQL file. It should
return two rows: `cover_style | text | YES` and `cover_variant | integer | NO`.
