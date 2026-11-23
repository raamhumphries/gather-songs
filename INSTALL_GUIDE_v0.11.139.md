# INSTALL_GUIDE — gather-songs v0.11.139

**Version 0.11.139** | Focus: QA-1, lint runs again (0 errors). **Nothing required.**

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה חדש בגרסה הזאת

**🧹 בדיקת הקוד האוטומטית (lint) חזרה לעבוד.** זו בדיקה שעוברת על כל הקוד
ומחפשת טעויות נפוצות. היא הפסיקה לרוץ בשקט כשעברנו ל־Next.js 16.

- בהרצה הראשונה היו 54 שגיאות. עכשיו יש 0.
- תוקנו כמה דברים אמיתיים, למשל רכיבים שנבנו מחדש בכל לחיצה (בעריכת הפרופיל
  ובמצב האזנה).
- מה שנכתב ככה בכוונה נשאר כאזהרה, עם הסבר בקוד.
- **המפה לא השתנתה.**

### 1. מה צריך לעשות? — **כלום**

---

## 🇬🇧 English

- `eslint.config.mjs` (Next 16 flat config), `npm run lint` = `eslint .`,
  0 errors; Convention #28. Nothing to do.

---

## 📋 Verification checklist

- [ ] `package.json` version = `0.11.139`
- [ ] `npm run lint` = 0 errors
- [ ] `npm test` = 1340 pass / 16 skipped / 0 fail
- [ ] `npx tsc --noEmit` = 0 errors; `npm run build` passes

---

*Related docs*: [`docs/changelog/v0-11-139.md`](./docs/changelog/v0-11-139.md) · [`CONTINUATION_PROMPT_v0.11.140.md`](./CONTINUATION_PROMPT_v0.11.140.md).
