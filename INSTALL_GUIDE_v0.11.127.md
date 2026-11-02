# INSTALL_GUIDE — gather-songs v0.11.127

**Version 0.11.127** | Focus: role-based profiles, stage 3 — partner search by services and professional details. **No new SQL.**

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה חדש בגרסה הזאת

**🔎 חיפוש שותפים לפי שירותים ופרטים מקצועיים.**

- ב"חפש שותפים" בוחרים תחום (למשל זמר/ת, מפיק/ה, מעצב/ת קאבר). מעל רשימת
  התחומים מופיעים **השירותים והפרטים של התחום הזה**, באותם כפתורים כמו
  בעריכת הפרופיל:
  - "זמרות **אלט** שמקליטות **מרחוק**";
  - "מפיקים עם **אולפן משלי** ב**צפון**";
  - "מעצבי קאברים עם **זמן עבודה של שבוע**".
- לחיצה שנייה על כפתור מבטלת אותו. בחירת תחום אחר מנקה את הפרטים של
  הקודם.
- **בכרטיסים** בתוצאות מופיעה שורה "שירותים:".
- עובד גם בטלפון (בחלון הסינון).
- **המפה** תקבל את אותו סינון בגרסה הבאה.

### 1. מה צריך לעשות? — **כלום בגרסה הזאת**

הסינון החדש מופיע אחרי **OT-15** (הקובץ `m028`), שכבר נמצא ביום העבודה
המרוכז. עד אז "חפש שותפים" עובד כמו קודם.

### 2. המשימות שלך

הכול מרוכז בעמוד אחד:
[`docs/operator-tasks/WORKDAY.md`](./docs/operator-tasks/WORKDAY.md).

---

## 🇬🇧 Installation guide — English

### 0. What's new

In "find partners", choosing a role opens its services and professional
details as filters (the editor's visible choices); a second press clears a
choice; another role clears the old role's details. Cards show the
services. The map follows in 0.11.128.

### 1. What to do

Nothing for this release. The filters appear after OT-15 (m028).

---

## 📋 Verification checklist

- [ ] `package.json` version = `0.11.127`
- [ ] `npm test` = 1145 pass / 16 skipped / 0 fail
- [ ] `npx tsc --noEmit` = 0 errors
- [ ] Before m028: /net looks and works as before
- [ ] After m028: choose "זמר/זמרת" → pick "אלט" and "עבודה מרחוק" → only matching singers remain; cards show "שירותים:"

---

*Related docs*: [`docs/changelog/v0-11-127.md`](./docs/changelog/v0-11-127.md) · [`docs/operator-tasks/WORKDAY.md`](./docs/operator-tasks/WORKDAY.md) · [`CONTINUATION_PROMPT_v0.11.128.md`](./CONTINUATION_PROMPT_v0.11.128.md).
