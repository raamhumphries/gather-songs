# INSTALL_GUIDE — gather-songs v0.11.118

**Version 0.11.118** | Focus: an open call on a song. One SQL file (OT-12), when convenient.

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה חדש בגרסה הזאת

1. **📣 "קול קורא" על שיר** (מה שבחרת, #7).
   - **בעמוד השיר, מתחת לנגן:** בעל השיר לוחץ "פרסום קול קורא", בוחר את מי
     הוא מחפש (עד 3 תפקידים, מתוך רשימה שרואים) ואפשר להוסיף הערה קצרה.
     אפשר לערוך ולהסיר.
   - **מי שנכנס לשיר** רואה את הקול הקורא, עם כפתור "אני רוצה להצטרף — שליחת הודעה".
   - **בעמוד "גלה שירים":** בכרטיס השיר כתוב "מחפשים: …", ויש סינון
     "רק שירים עם קול קורא".
   - **באזור האישי:** "קולות קוראים בשבילך". אלה שירים של אחרים שמחפשים בדיוק
     את מה שכתוב בתחומי המומחיות שלך בפרופיל.
2. **במפה עוד לא.** זה השלב הבא, בלי קובץ SQL נוסף.

### 1. מה צריך לעשות? — **OT-12, מתי שנוח לך** (~2 דקות)

להריץ את הקובץ `db/m025_song_open_call.sql` ב־Supabase —
אותם צעדים כמו בקבצי ה־SQL הקודמים. מדריך מלא:
[OT-12](./docs/operator-tasks/OT-12-run-m025.md).
**עד שתריץ, האתר עובד כרגיל**, והקול הקורא פשוט עוד לא מוצע.

### 2. המשימות שלך — לפי הסדר המומלץ

OT-6 + OT-7 + OT-8 + OT-10 + OT-11 + OT-12 (+ OT-9 אם תרצה) — קבצי SQL, ~13 דק' ביחד → OT-2 →
OT-1 → OT-4 → OT-3 → OT-5. פירוט ב־[לוח המצב](./docs/operational/status-board.md).

---

## 🇬🇧 Installation guide — English

### 0. What's new
An open call on a song: the owner posts up to 3 roles + a note under the player; visitors message the owner; the song card says "Looking for: …" with a /songs filter; the dashboard shows "open calls for you". One migration: m025.

### 1. What to do — OT-12 when convenient
Run `db/m025_song_open_call.sql` in the Supabase SQL Editor ([guide](./docs/operator-tasks/OT-12-run-m025.md)). The site works before it runs.

---

## 📋 Verification checklist

- [ ] `package.json` version = `0.11.118`
- [ ] `npm test` = 991 pass / 16 skipped / 0 fail
- [ ] `npx tsc --noEmit` = 0 errors
- [ ] Before m025: song pages, /songs and /dash look as before (no open-call box, no filter)
- [ ] After m025: on your song, "פרסום קול קורא" → pick roles → "פרסום"; the card on /songs says "מחפשים: …"; the filter shows it

---

*Related docs*: [`docs/changelog/v0-11-118.md`](./docs/changelog/v0-11-118.md) · [`CONTINUATION_PROMPT_v0.11.119.md`](./CONTINUATION_PROMPT_v0.11.119.md).
