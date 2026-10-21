# INSTALL_GUIDE — gather-songs v0.11.117

**Version 0.11.117** | Focus: partner-search filters on phones. Nothing required.

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה חדש בגרסה הזאת

1. **📱 סינון בעמוד "חפש שותפים" בטלפון.** עד עכשיו אפשרויות הסינון הופיעו
   רק במחשב, ובטלפון אי אפשר היה לסנן בכלל. עכשיו יש כפתור **"סינון"** ליד
   מספר היוצרים. הוא מראה כמה סינונים פעילים, ופותח את כל האפשרויות מלמטה:
   - מומחיות;
   - "רק מי שפתוח/ה לשיתוף פעולה", אחרי OT-11.

   "הצג תוצאות" סוגר את החלון.
2. **במחשב לא השתנה כלום.**

### 1. מה צריך לעשות? — **כלום**

אין קובץ SQL ואין הגדרות. אפשר לבדוק בטלפון:
`gather-songs.com/net` → "סינון".

### 2. המשימות שלך — לפי הסדר המומלץ

OT-6 + OT-7 + OT-8 + OT-10 + OT-11 (+ OT-9 אם תרצה) — קבצי SQL, ~11 דק' ביחד → OT-2 →
OT-1 → OT-4 → OT-3 → OT-5. פירוט ב־[לוח המצב](./docs/operational/status-board.md).

---

## 🇬🇧 Installation guide — English

### 0. What's new
Partner search (`/net`) can be filtered on phones: a "Filter" button below desktop width opens the filters in a bottom sheet (an accessible dialog). Desktop is unchanged.

### 1. What to do — nothing
No migration, no settings.

---

## 📋 Verification checklist

- [ ] `package.json` version = `0.11.117`
- [ ] `npm test` = 972 pass / 16 skipped / 0 fail
- [ ] `npx tsc --noEmit` = 0 errors
- [ ] On a phone, /net shows "סינון"; it opens the filters, a filter updates the count, "הצג תוצאות" closes it
- [ ] On a computer, /net looks as before (filters in the sidebar, no "סינון" button)

---

*Related docs*: [`docs/changelog/v0-11-117.md`](./docs/changelog/v0-11-117.md) · [`CONTINUATION_PROMPT_v0.11.118.md`](./CONTINUATION_PROMPT_v0.11.118.md).
