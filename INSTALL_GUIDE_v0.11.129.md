# INSTALL_GUIDE — gather-songs v0.11.129

**Version 0.11.129** | Focus: M-1 — city, council and settlement boundaries on the map, with names, and a filter by them. **Nothing to do.**

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה חדש בגרסה הזאת

**🗺️ גבולות של ערים, מועצות ויישובים במפה — עם שמות.**

- **בכל זום** מופיעים קווי הגבול של 235 ערים, מועצות מקומיות ומועצות
  אזוריות.
- **כשמתקרבים** (זום 10 ומעלה) מופיעים גם **925 היישובים שבתוך המועצות
  האזוריות** — קיבוצים, מושבים וכפרים — בקו מקווקו.
- **השמות של כולם** מופיעים בכל זום, **בלי שיעלו זה על זה**:
  - כשאין מקום, השם מחכה לזום הבא;
  - ערים מודגשות, ומועצות אזוריות בתכלת נטוי;
  - שם שהמפה כבר מציגה לא מופיע פעמיים.
- **בחלון "סינון יוצרים"**, בחלק **"עיר / רשות מקומית"**:
  - כפתורים של הערים והמועצות שיש בהן יוצרים, עם המספרים;
  - בוחרים **מועצה אזורית**, ומתחת מופיעים **היישובים שלה** — ואפשר לבחור
    יישוב אחד;
  - יוצר/ת נספר/ת לפי המיקום שלו/ה על המפה.
- **מקור הנתונים:** גבולות השיפוט הרשמיים של **משרד הפנים** (מידע פתוח,
  2025). ללא יהודה ושומרון, שהמקור לא כולל.
- **אזורים סטטיסטיים:** לא נמצא להם מקור נגיש מכאן.

**איך זה נבנה:** בקבצים חדשים; במפה הקיימת רק נוספו שורות, וכל בדיקות המפה
עוברות בלי שינוי. הנתונים נטענים רק כשנכנסים למפה (היישובים — רק כשמתקרבים
או כשבוחרים מועצה).

### 1. מה צריך לעשות? — **כלום**

הגבולות מגיעים עם האתר. אין SQL ואין חשבון.

### 2. המשימות שלך

הכול מרוכז בעמוד אחד:
[`docs/operator-tasks/WORKDAY.md`](./docs/operator-tasks/WORKDAY.md).

---

## 🇬🇧 Installation guide — English

### 0. What's new

Outlines of 235 cities and councils at every zoom, and of 925 settlements of
the regional councils from zoom 10; every name without overlaps (Ministry of
Interior statutory boundaries, open data, 2025; Judea and Samaria not in the
source). "City / local authority" in the map filters — by map location,
buttons with counts; a regional council opens into its settlements.

### 1. What to do

Nothing.

---

## 📋 Verification checklist

- [ ] `package.json` version = `0.11.129`
- [ ] `npm test` = 1172 pass / 16 skipped / 0 fail
- [ ] `npx tsc --noEmit` = 0 errors
- [ ] /map → outlines and names at the country view; zoom in 3 times → settlement outlines + names; no overlapping names
- [ ] Filters → "עיר / רשות מקומית" → a regional council → its settlements → pick one → only its creators; "clear all" resets

---

*Related docs*: [`docs/changelog/v0-11-129.md`](./docs/changelog/v0-11-129.md) · [`docs/conventions/core.md`](./docs/conventions/core.md) (#27) · [`docs/operator-tasks/WORKDAY.md`](./docs/operator-tasks/WORKDAY.md) · [`CONTINUATION_PROMPT_v0.11.130.md`](./CONTINUATION_PROMPT_v0.11.130.md).
