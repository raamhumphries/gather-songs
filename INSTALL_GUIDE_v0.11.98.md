# INSTALL_GUIDE — gather-songs v0.11.98

**Version 0.11.98** | Focus: CreatorMap split (C-8). Claude-only release, no visible change.

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה חדש בגרסה הזאת

1. **✂️ סדר בקוד — עמוד המפה**: הקובץ של המפה פוצל — 753 ← 442 שורות + 5 קבצים
   קטנים. לפני הפיצול נכתבו 17 בדיקות שמוודאות שהמפה עובדת **בדיוק** כמו קודם
   (סינון לפי תגיות ומרחק, הוספה והסרה של המיקום שלך, חיפוש מקום, הוספה לצוות),
   והן עוברות גם אחרי. **למשתמשים לא משתנה כלום.**
2. **השוואה בין גרסאות** — עדיין מחכה שתבחר עיצוב:
   https://claude.ai/artifact/HzPooNEx8UqWsPJFPEaToc

### 1. מה צריך לעשות? — **כלום.**

### 2. המשימות שלך — עדיין נדחות, לפי הסדר המומלץ

OT-6 + OT-7 + OT-8 + OT-10 (+ OT-9 אם תרצה) — קבצי SQL, ~9 דק' ביחד → OT-2 →
OT-1 → OT-4 → OT-3 → OT-5. פירוט ב־[לוח המצב](./docs/operational/status-board.md).

---

## 🇬🇧 Installation guide — English

### 0. What's new
`CreatorMap.tsx` split (753 → 442 lines) behind a 17-test behaviour lock. No visible change.

### 1. What to do — nothing.

---

## 📋 Verification checklist

- [ ] `package.json` version = `0.11.98`
- [ ] `npm test` = 702 pass / 16 skipped / 0 fail
- [ ] `npx tsc --noEmit` = 0 errors
- [ ] /map → filters, distance and "place my pin" work as before

---

*Related docs*: [`docs/changelog/v0-11-98.md`](./docs/changelog/v0-11-98.md) · [`CONTINUATION_PROMPT_v0.11.99.md`](./CONTINUATION_PROMPT_v0.11.99.md).
