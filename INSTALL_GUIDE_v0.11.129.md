# INSTALL_GUIDE — gather-songs v0.11.129

**Version 0.11.129** | Focus: M-1 — city and local-authority boundaries on the map, and a filter by them. **Nothing to do.**

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה חדש בגרסה הזאת

**🗺️ גבולות של ערים ורשויות במפה.**

- כשמתקרבים במפה (זום 9 ומעלה) מופיעים **קווים דקים של גבולות 235 ערים,
  מועצות מקומיות ומועצות אזוריות**.
  - **המקור:** גבולות השיפוט הרשמיים של משרד הפנים (מידע פתוח, מעודכנים
    ל־2025). במפה כתוב "גבולות שיפוט: משרד הפנים".
  - **ללא יהודה ושומרון:** המקור לא כולל אותם.
- בחלון "סינון יוצרים" יש חלק חדש, **"עיר / רשות מקומית"**:
  - כפתורים של הערים שיש בהן יוצרים, עם מספר היוצרים בכל אחת;
  - בוחרים עיר, ונשארים רק היוצרים שבתוכה, והעיר מסומנת במפה בקו תכלת;
  - יוצר/ת נספר/ת בעיר **לפי המיקום שלו/ה על המפה**, לא לפי מה שכתוב
    בשדה "עיר" בפרופיל.
- **אזורים סטטיסטיים** (האפשרות שהעדפת): לא מצאתי להם מקור נגיש מכאן,
  ולכן יש רק רשויות — כמו שאישרת שמספיק. אם יימצא מקור, אפשר להוסיף.

**איך זה נבנה:** כמו בגרסה הקודמת — בקבצים חדשים, ובמפה הקיימת רק נוספו
שורות. כל הבדיקות של המפה עוברות בלי שינוי.

### 1. מה צריך לעשות? — **כלום**

הגבולות מגיעים עם האתר. אין SQL ואין חשבון.

### 2. המשימות שלך

הכול מרוכז בעמוד אחד:
[`docs/operator-tasks/WORKDAY.md`](./docs/operator-tasks/WORKDAY.md).

---

## 🇬🇧 Installation guide — English

### 0. What's new

Thin boundary lines of 235 cities and local / regional councils (Ministry of
Interior statutory boundaries, open data, 2025; Judea and Samaria not in the
source) from zoom 9, and "City / local authority" in the map filters — by
each creator's map location, buttons with counts, the chosen one outlined.

### 1. What to do

Nothing.

---

## 📋 Verification checklist

- [ ] `package.json` version = `0.11.129`
- [ ] `npm test` = 1166 pass / 16 skipped / 0 fail
- [ ] `npx tsc --noEmit` = 0 errors
- [ ] /map → zoom in twice → thin boundary lines; "גבולות שיפוט: משרד הפנים" in the corner
- [ ] Filters → "עיר / רשות מקומית" → pick a city → only its creators; "clear all" resets

---

*Related docs*: [`docs/changelog/v0-11-129.md`](./docs/changelog/v0-11-129.md) · [`docs/conventions/core.md`](./docs/conventions/core.md) (#27) · [`docs/operator-tasks/WORKDAY.md`](./docs/operator-tasks/WORKDAY.md) · [`CONTINUATION_PROMPT_v0.11.130.md`](./CONTINUATION_PROMPT_v0.11.130.md).
