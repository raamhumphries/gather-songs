# INSTALL_GUIDE — gather-songs v0.11.131

**Version 0.11.131** | Focus: SC-1 — the map shows every creator, also past 1,000. **Nothing for you to do.**

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה חדש בגרסה הזאת

**🗺️ המפה מציגה את כל היוצרים, גם כשיהיו יותר מ־1,000.**

- Supabase מחזיר בכל בקשה עד 1,000 שורות, ואת השאר הוא זורק **בלי שגיאה**.
  המפה ביקשה את כל היוצרים בבקשה אחת, אז מהיוצר ה־1,001 אנשים היו נעלמים
  מהמפה, מהרשימה ומהסינון, בלי שום סימן.
- עכשיו, רק כשמגיעים ל־1,000, האתר קורא את היוצרים בחלקים של 1,000 עד
  שכולם נטענים. **כל עוד יש פחות מ־1,000 — נשלחת בדיוק אותה בקשה כמו
  קודם**, כך שהיום שום דבר לא משתנה.
- גם הסינון לפי פרטים מקצועיים ושירותים במפה קורא עכשיו בקבוצות של 200
  אנשים, מאותה סיבה.
- **הקוד של המפה עצמה לא השתנה**: הסינון לפי מיקום, הסימונים, המקרא
  והשמות על המפה נשארו בדיוק כמו שהיו. השינוי רק בשרת, במקום שבו נקראת
  רשימת היוצרים.
- נרשמו גם **SC-1 עד SC-11** — העבודות לכשיהיו עשרות אלפי משתמשים, עם
  סימני אזהרה ועלויות משוערות. הכול נשאר בחינם עד שתחליט אחרת
  ([`docs/operational/deferred-work.md`](./docs/operational/deferred-work.md)).

### 1. מה צריך לעשות? — **כלום**

אין קובץ SQL ואין הגדרה חדשה. אחרי המיזוג Cloudflare מעלה את הגרסה לבד.

**בדיקה קצרה, אם תרצה:** להיכנס למפה ולוודא שהכול נראה כמו קודם — אותם
יוצרים, הסינון לפי מיקום ולפי פרטים עובד, ושמות הערים מופיעים.

### 2. המשימות שלך

לא נוספו משימות. כל מה שמחכה לך עדיין מרוכז ב־
[`docs/operator-tasks/WORKDAY.md`](./docs/operator-tasks/WORKDAY.md).

---

## 🇬🇧 English

### 0. What's new

Supabase returns at most 1,000 rows per request and drops the rest without an
error, so creators past the 1,000th would have vanished from the map. The map
now reads every creator page by page (`src/lib/fetchAllRows.ts`), but only
once the first, unchanged query returns a full page — below 1,000 the page
sends the same queries as v0.11.130. The details/services read goes in chunks
of 200 ids. The map's client code is untouched (Convention #27). The scaling
backlog SC-1 … SC-11 is recorded in `docs/operational/deferred-work.md`.

### 1. What to do

Nothing — no SQL, no settings.

---

## 📋 Verification checklist

- [ ] `package.json` version = `0.11.131`
- [ ] `npm test` = 1214 pass / 16 skipped / 0 fail
- [ ] `npx tsc --noEmit` = 0 errors
- [ ] `/map` looks and behaves as before: the same creators, the location / area / details filters, the legend, the city names
- [ ] `/en/map` the same

---

*Related docs*: [`docs/changelog/v0-11-131.md`](./docs/changelog/v0-11-131.md) · [`docs/operational/deferred-work.md`](./docs/operational/deferred-work.md) · [`docs/operator-tasks/WORKDAY.md`](./docs/operator-tasks/WORKDAY.md) · [`CONTINUATION_PROMPT_v0.11.132.md`](./CONTINUATION_PROMPT_v0.11.132.md).
