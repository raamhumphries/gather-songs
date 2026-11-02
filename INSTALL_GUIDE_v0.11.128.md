# INSTALL_GUIDE — gather-songs v0.11.128

**Version 0.11.128** | Focus: the map — filter by services and professional details, built beside the map without changing it. **No new SQL.**

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה חדש בגרסה הזאת

**🗺️ סינון במפה לפי שירותים ופרטים.**

- בחלון "סינון יוצרים" במפה בוחרים **תחום אחד**, ומתחתיו מופיעים השירותים
  והפרטים שלו. אלה אותם כפתורים כמו ב"חפש שותפים": "זמרות אלט שמקליטות
  מרחוק", "מפיקים עם אולפן בצפון".
- כשבוחרים יותר מתחום אחד, כתוב שצריך לבחור תחום אחד.
- "נקה הכול" מנקה גם את הפרטים.

**איך זה נבנה — לפי מה שביקשת:** בלי לפצל ובלי לשכתב את המפה. החלקים
החדשים נמצאים בקבצים חדשים. בקבצים הקיימים של המפה רק **נוספו** כמה שורות
(41), ושום שורה קיימת לא שונתה בלוגיקה שלה. כל 46 הבדיקות שנועלות את
התנהגות המפה עוברות בלי שינוי. הכלל שלך נרשם כ**כלל קבוע (#27)** לכל העבודה
העתידית על המפה.

### 1. מה צריך לעשות? — **כלום בגרסה הזאת**

הסינון החדש מופיע אחרי **OT-15** (הקובץ `m028`), שכבר נמצא ביום העבודה
המרוכז. עד אז המפה עובדת בדיוק כמו קודם.

### 2. המשימות שלך

הכול מרוכז בעמוד אחד:
[`docs/operator-tasks/WORKDAY.md`](./docs/operator-tasks/WORKDAY.md).

---

## 🇬🇧 Installation guide — English

### 0. What's new

In the map's filters, choosing one role opens its services and details (the
same choices as partner search). Built in new files; the existing map files
got only added lines; the map's behaviour locks pass unchanged. The
operator's rule is now Convention #27.

### 1. What to do

Nothing for this release. The filter appears after OT-15 (m028).

---

## 📋 Verification checklist

- [ ] `package.json` version = `0.11.128`
- [ ] `npm test` = 1156 pass / 16 skipped / 0 fail
- [ ] `npx tsc --noEmit` = 0 errors
- [ ] Before m028: the map works exactly as before (no new section)
- [ ] After m028: map → filters → one role → "אלט" → only matching markers; "clear all" resets

---

*Related docs*: [`docs/changelog/v0-11-128.md`](./docs/changelog/v0-11-128.md) · [`docs/conventions/core.md`](./docs/conventions/core.md) (#27) · [`docs/operator-tasks/WORKDAY.md`](./docs/operator-tasks/WORKDAY.md) · [`CONTINUATION_PROMPT_v0.11.129.md`](./CONTINUATION_PROMPT_v0.11.129.md).
