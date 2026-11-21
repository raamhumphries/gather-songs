# INSTALL_GUIDE — gather-songs v0.11.134

**Version 0.11.134** | Focus: SEC-1, the Next.js security update (tested separately first). **Nothing for you to do.**

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה חדש בגרסה הזאת

**🔒 עדכון Next.js (המערכת שהאתר בנוי עליה) ל־16.4.6, עם תיקוני אבטחה.**

- בגרסה הקודמת (16.4.2) היו התראות אבטחה ברמה בינונית. הן תוקנו בגרסה החדשה.
  רובן נוגעות לחלקים שהאתר בכלל לא משתמש בהם.
- עודכן גם החלק שמעלה את האתר ל־Cloudflare (OpenNext), לגרסה האחרונה באותה
  סדרה.
- **איך זה נבדק, כמו שביקשת:**
  - GitHub לא מאפשר לעשות fork לריפו בתוך אותו חשבון, ולכן נעשה עותק נפרד של
    כל הפרויקט, וכל הבדיקות נעשו עליו:
    - כל 1253 הבדיקות האוטומטיות;
    - בניית האתר, כולל הבנייה ל־Cloudflare;
    - הרצה של האתר כמו ב־Cloudflare;
    - לחיצות על 25 עמודים, עם השוואה מול הגרסה הנוכחית באותה צורה בדיוק.
  - הכול יצא זהה, בלי שגיאות. רק אחרי זה הפרויקט עצמו עודכן, ונבדק שוב.
- **אין שינוי בקוד של האתר**: אותו מראה, אותם עמודים.

### 1. מה צריך לעשות? — **כלום**

אחרי המיזוג Cloudflare מעלה את הגרסה לבד.

**מומלץ, 2 דקות:** אחרי שהגרסה באתר, להיכנס לעמוד הבית, ל"גלה שירים", לעמוד
של שיר ולכניסה לחשבון, ולוודא שהכול נראה כרגיל. ההרצה המקומית היא הכי קרובה
שאפשר לאתר האמיתי, אבל היא לא האתר האמיתי.

**עדיין מחכה לך מהגרסה הקודמת:** OT-18, קובץ SQL אחד שפותח לבעלי השירים את
בחירת העטיפה. פרטים ב־[`docs/operator-tasks/OT-18-run-m031.md`](./docs/operator-tasks/OT-18-run-m031.md)
וב־[`docs/operator-tasks/WORKDAY.md`](./docs/operator-tasks/WORKDAY.md).

---

## 🇬🇧 English

### 0. What's new

- **Versions:** Next.js 16.4.2 → 16.4.6 (moderate security advisories fixed);
  `@opennextjs/cloudflare` → 1.20.18.
- **Tested first in a separate worktree:**
  - tsc and 1253 tests;
  - the Next.js and Cloudflare builds;
  - the Worker run under wrangler;
  - 25 routes plus clicks, compared against the current version. All
    identical.
- **Then applied** to the project and re-checked.
- **No code changes.**

### 1. What to do

Nothing. OT-18 (from 0.11.133) is still pending.

---

## 📋 Verification checklist

- [ ] `package.json` version = `0.11.134`, `next` = `^16.4.6`, `@opennextjs/cloudflare` = `^1.20.18`
- [ ] `npm test` = 1253 pass / 16 skipped / 0 fail
- [ ] `npx tsc --noEmit` = 0 errors; `npm run build` and `npm run build:cloudflare` pass
- [ ] live site after deploy: home, /songs, a song page, sign-in, /en look as before

---

*Related docs*: [`docs/changelog/v0-11-134.md`](./docs/changelog/v0-11-134.md) · [`docs/operator-tasks/WORKDAY.md`](./docs/operator-tasks/WORKDAY.md) · [`CONTINUATION_PROMPT_v0.11.135.md`](./CONTINUATION_PROMPT_v0.11.135.md).
