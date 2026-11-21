# INSTALL_GUIDE — gather-songs v0.11.133

**Version 0.11.133** | Focus: CV-2, the song owner picks the cover style. **One SQL file (OT-18), whenever you like.**

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה חדש בגרסה הזאת

**🎨 בעל השיר בוחר את העטיפה.**

- **איפה בוחרים:** בטופס **העלאת שיר** (בשלב התמונה והקובץ) ובעמוד **עריכת
  שיר**. בשני המקומות מופיעה תיבה "עטיפת השיר":
  - תמונה גדולה של העטיפה;
  - תשעת הסגנונות, בצבע של הז'אנר;
  - כפתור "🎲 וריאציה אחרת";
  - כפתור "חזרה לבחירה אוטומטית".
- **הצבע נשאר לפי הז'אנר** — אין אפשרות לשנות אותו.
- **רק בעל השיר:**
  - הבחירה נמצאת רק בטפסים של השיר עצמו, ועמוד העריכה מעביר כל מי שאינו
    בעל השיר לעמוד אחר;
  - גם המסד עצמו מרשה רק לבעל השיר לשנות. בדקתי את זה על מסד אמיתי: משתמש
    אחר לא מצליח לשנות, ואורח נחסם;
  - בעמוד השיר, בכרטיסים ובפרופיל רואים את העטיפה, אבל אי אפשר לשנות אותה.
- העטיפה שנבחרה מופיעה בכל מקום: כרטיסים, עמוד השיר, חיפוש, פרופיל, אזור
  אישי, מצב האזנה ותמונת השיתוף.
- אם לשיר יש תמונה שהועלתה, התמונה ממשיכה להופיע, והתיבה אומרת את זה.

### 1. מה צריך לעשות? — **קובץ SQL אחד, מתי שתרצה (OT-18)**

עד שתריץ אותו, האתר עובד בדיוק כמו בגרסה הקודמת: העטיפות אוטומטיות, ואפשרות
הבחירה לא מופיעה.

מדריך מלא: [`docs/operator-tasks/OT-18-run-m031.md`](./docs/operator-tasks/OT-18-run-m031.md).
בקצרה:
1. GitHub → `db/m031_song_cover_style.sql` → העתקה.
2. Supabase → SQL Editor → New query → הדבקה → Run → "Success".
3. בדיקה: עריכת אחד השירים שלך ← "עטיפת השיר" ← בחירה ← שמירה.

הוא מופיע גם ביום העבודה המרוכז:
[`docs/operator-tasks/WORKDAY.md`](./docs/operator-tasks/WORKDAY.md).

---

## 🇬🇧 English

### 0. What's new

The song's owner picks one of the nine generated-cover styles and can ask for
another variation. The colour stays with the genre.

- **Where:** the upload form's media step and the owner-only edit page.
- **Only the owner:** RLS `songs_update_own`, checked on Postgres 16.
- **Shown:** everywhere a cover appears.
- **Before m031:** nothing changes, and the picker is hidden.

### 1. What to do

Run `db/m031_song_cover_style.sql` in the Supabase SQL Editor whenever
convenient (OT-18).

---

## 📋 Verification checklist

- [ ] `package.json` version = `0.11.133`
- [ ] `npm test` = 1253 pass / 16 skipped / 0 fail
- [ ] `npx tsc --noEmit` = 0 errors
- [ ] before m031: `/songs/new` and song edit show no "Song cover" box; covers as in 0.11.132
- [ ] after m031: the box shows in both; a chosen style + variation is saved and shows on the song page, /songs, search, profile
- [ ] someone else's song: no edit page (redirect), no picker anywhere else

---

*Related docs*: [`docs/changelog/v0-11-133.md`](./docs/changelog/v0-11-133.md) · [`docs/operator-tasks/OT-18-run-m031.md`](./docs/operator-tasks/OT-18-run-m031.md) · [`docs/design/song-covers.md`](./docs/design/song-covers.md) · [`CONTINUATION_PROMPT_v0.11.134.md`](./CONTINUATION_PROMPT_v0.11.134.md).
