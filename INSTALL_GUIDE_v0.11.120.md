# INSTALL_GUIDE — gather-songs v0.11.120

**Version 0.11.120** | Focus: the agreement saved on the song (K-2). One SQL file (OT-13), when convenient.

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה חדש בגרסה הזאת

1. **📜 שמירת ההסכם על השיר** (מה שבחרת, #8 חלק א׳).
   - **בעמוד השיר שלך**, בצד תחת "שיתוף פעולה": "בניית הסכם ושמירה על השיר".
   - **ב"מדריך חוזים"** מופיעה למעלה תיבה "ההסכם על השיר": עונים על השאלות
     ולוחצים "שמירה על השיר". אפשר לחזור ולערוך, או להסיר. התיבה מראה אם
     ההסכם נשמר, ואם יש שינויים שעוד לא נשמרו.
   - **בעמוד השיר** יש לשונית חדשה, "הסכם". כל מי שרואה את השיר יכול
     לקרוא בה את ההסכם, ורק בעל השיר יכול לשנות אותו.
   - **סוג החוזה של השיר** (בכרטיס ובסינון) מתעדכן לפי ההסכם ששמרת.
2. **בגרסה הבאה:** השותף/ה יוכל/תוכל לאשר את ההסכם או להשאיר הערה (K-3).

### 1. מה צריך לעשות? — **OT-13, מתי שנוח לך** (~2 דקות)

להריץ את הקובץ `db/m026_song_agreement.sql` ב־Supabase —
אותם צעדים כמו בקבצי ה־SQL הקודמים. מדריך מלא:
[OT-13](./docs/operator-tasks/OT-13-run-m026.md).
**עד שתריץ, האתר עובד כרגיל**, והשמירה על השיר פשוט לא מוצעת.

### 2. המשימות שלך — לפי הסדר המומלץ

OT-6 + OT-7 + OT-8 + OT-10 + OT-11 + OT-12 + OT-13 (+ OT-9 אם תרצה) — קבצי SQL, ~15 דק' ביחד → OT-2 →
OT-1 → OT-4 → OT-3 → OT-5. פירוט ב־[לוח המצב](./docs/operational/status-board.md).

---

## 🇬🇧 Installation guide — English

### 0. What's new
The song owner saves the agreement from the contract builder on the song (edit / remove later); the song page gets a read-only "Agreement" tab; the song's contract type follows the agreement. One migration: m026.

### 1. What to do — OT-13 when convenient
Run `db/m026_song_agreement.sql` in the Supabase SQL Editor ([guide](./docs/operator-tasks/OT-13-run-m026.md)). The site works before it runs.

---

## 📋 Verification checklist

- [ ] `package.json` version = `0.11.120`
- [ ] `npm test` = 1018 pass / 16 skipped / 0 fail
- [ ] `npx tsc --noEmit` = 0 errors
- [ ] Before m026: /deals and the song page look as before (no save box, no Agreement tab)
- [ ] After m026: on your song → "Build an agreement and save it on the song" → save → the song page has the "Agreement" tab

---

*Related docs*: [`docs/changelog/v0-11-120.md`](./docs/changelog/v0-11-120.md) · [`CONTINUATION_PROMPT_v0.11.121.md`](./CONTINUATION_PROMPT_v0.11.121.md).
