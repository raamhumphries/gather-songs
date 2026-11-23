# INSTALL_GUIDE — gather-songs v0.11.138

**Version 0.11.138** | Focus: SRV-1, filtering and search on the server with pages (songs, partners). **Nothing required.**

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה חדש בגרסה הזאת

**🔎 סינון וחיפוש בשרת, עם מעבר בין עמודים.**

- **עמוד השירים** ו**חיפוש שותפים**: כל הסינון נעשה במסד הנתונים, עמוד אחרי
  עמוד. למטה יש "הקודם / עמוד X מתוך Y / הבא", והמספר שמופיע הוא המספר האמיתי
  של התוצאות.
  - קודם אפשר היה להגיע רק ל־48 השירים האחרונים ול־60 היוצרים האחרונים. כל מי
    שנרשם לפניהם לא הופיע ברשימה בכלל.
- **חיפוש שותפים לפי תחום** כבר לא מפספס אנשים. קודם, כשהיו הרבה אנשים בתחום,
  חלק מהם נעלמו מהתוצאות בלי שום הודעה.
- **תיבת החיפוש בשירים** מחכה שתסיים להקליד, ולא שולחת בקשה לשרת על כל אות.
  "חזור" בדפדפן כבר לא עובר אות אחרי אות.
- כתובת עם ערך סינון לא מוכר (למשל קישור ישן) כבר לא מציגה "אין שירים". הערך
  פשוט לא נלקח בחשבון.
- **המפה לא השתנתה**, כמו שבחרת. מה שמצאתי בה מתועד לעתיד (MAP-S1 עד MAP-S3).

### 1. מה צריך לעשות? — **כלום**

אין קובץ SQL ואין הגדרה חדשה. אחרי המיזוג, Cloudflare מעלה את הגרסה לבד.

---

## 🇬🇧 English

- `/songs` and `/net` filter and page in the database (`src/lib/listQuery.ts`,
  `src/c/ui/Pager.tsx`): `range` + `count: 'exact'`; `/net` role / looking-for
  filters are inner joins (no id lists); `/songs` search sanitised, enum
  values checked, the search box debounced with `router.replace`.
- The map is unchanged (operator's choice); MAP-S1 … S3 and QA-1 (lint) are in
  `docs/operational/deferred-work.md`.
- Nothing to do.

---

## 📋 Verification checklist

- [ ] `package.json` version = `0.11.138`
- [ ] `npm test` = 1340 pass / 16 skipped / 0 fail
- [ ] `npx tsc --noEmit` = 0 errors; `npm run build` passes
- [ ] live: `/songs` and `/net` show the total count; with more than 48 songs / 60 people, "הבא" opens the next page and keeps the filters; typing in the songs search box updates the list after a short pause

---

*Related docs*: [`docs/changelog/v0-11-138.md`](./docs/changelog/v0-11-138.md) · [`CONTINUATION_PROMPT_v0.11.139.md`](./CONTINUATION_PROMPT_v0.11.139.md).
