# INSTALL_GUIDE — gather-songs v0.11.103

**Version 0.11.103** | Focus: `SetLocationModal` split (C-11) + a stray "$" fixed. Claude-only release.

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה חדש בגרסה הזאת

1. **✂️ סדר בקוד — חלון "קביעת מיקום" במפה** (החלון שבו כל משתמש שם את עצמו על
   המפה: חיפוש כתובת, GPS או הזנה ידנית). הקובץ היה 689 שורות ועכשיו 253 + שלושה
   קבצים קטנים. לפני החלוקה נכתבו 13 בדיקות, והן עוברות גם אחרי, בלי שינוי.
2. **🐞 תיקון קטן:** בלשונית "הזנה ידנית" בחלון הזה, שורת ההסבר התחילה בסימן **"$"**
   מיותר. תוקן, ונוספה בדיקה שהוא לא יחזור.

### 1. מה צריך לעשות? — **כלום.**

### 2. המשימות שלך — עדיין נדחות, לפי הסדר המומלץ

OT-6 + OT-7 + OT-8 + OT-10 (+ OT-9 אם תרצה) — קבצי SQL, ~9 דק' ביחד → OT-2 →
OT-1 → OT-4 → OT-3 → OT-5. פירוט ב־[לוח המצב](./docs/operational/status-board.md).

---

## 🇬🇧 Installation guide — English

### 0. What's new
`src/c/map/SetLocationModal.tsx` split (689 → 253) behind a 13-test behaviour lock written first; the stray "$" before the manual-entry help fixed (§0.11.103-A).

### 1. What to do — nothing.

---

## 📋 Verification checklist

- [ ] `package.json` version = `0.11.103`
- [ ] `npm test` = 799 pass / 16 skipped / 0 fail
- [ ] `npx tsc --noEmit` = 0 errors
- [ ] /map (signed in) → "set my location" → search / GPS / manual all work; the manual tab's help text has no "$"

---

*Related docs*: [`docs/changelog/v0-11-103.md`](./docs/changelog/v0-11-103.md) · [`CONTINUATION_PROMPT_v0.11.104.md`](./CONTINUATION_PROMPT_v0.11.104.md).
