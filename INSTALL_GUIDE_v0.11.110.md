# INSTALL_GUIDE — gather-songs v0.11.110

**Version 0.11.110** | Focus: clear names for the contract types (K-0). Claude-only release.

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה חדש בגרסה הזאת

1. **📜 שמות ברורים לסוגי החוזים:** במקום "חוזה A" עד "חוזה E" יש עכשיו שמות
   שאומרים מה קורה לשיר: **שותפות שווה · שותפות לפי אחוזים · רישיון שימוש ·
   העברת זכויות · יצירה חופשית**. אותו שם מופיע בכל מקום: בכרטיס השיר, בעמוד
   השיר, בסינון, בטופסי ההעלאה והעריכה ובמדריך החוזים.
2. **🐞 תוקנה סתירה:** לפני כן, לאותה אות היו שתי משמעויות (בכרטיס השיר אחת,
   במדריך אחרת). עכשיו יש רק רשימה אחת.
3. **💡 בטופס:** מתחת ל"סוג חוזה" מופיע משפט שמסביר את הסוג שנבחר, וקישור
   "מה זה אומר?" לכרטיס שלו במדריך.
4. **🔔 הודעה חד־פעמית לבעלי שירים** באזור האישי: לבדוק שהסוג של כל שיר עדיין
   נכון (כי המשמעות של חלק מהאותיות השתנתה).
5. **🎧 "בסגנון דומה"** בעמוד שיר פותח את מצב ההאזנה על אותו סגנון.

### 1. מה צריך לעשות? — **כלום.** (מומלץ: לבדוק את סוג החוזה של השירים שלך.)

### 2. המשימות שלך — עדיין נדחות, לפי הסדר המומלץ

OT-6 + OT-7 + OT-8 + OT-10 (+ OT-9 אם תרצה) — קבצי SQL, ~9 דק' ביחד → OT-2 →
OT-1 → OT-4 → OT-3 → OT-5. פירוט ב־[לוח המצב](./docs/operational/status-board.md).

---

## 🇬🇧 Installation guide — English

### 0. What's new
K-0: the contract types have clear names from one source (equal partnership, split partnership, usage license, rights transfer, free collaboration) instead of letters that meant different things on the song card and in the guide (§0.11.110-A). Forms explain the chosen type; song owners get a one-time note; "similar" listening keeps the genre.

### 1. What to do — nothing.

---

## 📋 Verification checklist

- [ ] `package.json` version = `0.11.110`
- [ ] `npm test` = 871 pass / 16 skipped / 0 fail
- [ ] `npx tsc --noEmit` = 0 errors
- [ ] /deals shows the five names (no "חוזה A"); a song card shows the same name; /songs/new step 3 shows the sentence under "סוג חוזה"

---

*Related docs*: [`docs/changelog/v0-11-110.md`](./docs/changelog/v0-11-110.md) · [`CONTINUATION_PROMPT_v0.11.111.md`](./CONTINUATION_PROMPT_v0.11.111.md).
