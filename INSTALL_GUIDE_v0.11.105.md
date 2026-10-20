# INSTALL_GUIDE — gather-songs v0.11.105

**Version 0.11.105** | Focus: `MapPageClient` split (C-13). Claude-only release.

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה חדש בגרסה הזאת

1. **✂️ סדר בקוד — "הצוותים שלי" בעמוד המפה** (יצירת צוות, שינוי שם וצבע, מחיקה,
   הוספה והסרה של יוצרים). הקובץ היה 567 שורות ועכשיו 104 + שני קבצים. לפני החלוקה
   נכתבו 11 בדיקות, והן עוברות גם אחרי, בלי שינוי. **למשתמשים לא משתנה כלום.**

### 1. מה צריך לעשות? — **כלום.**

### 2. המשימות שלך — עדיין נדחות, לפי הסדר המומלץ

OT-6 + OT-7 + OT-8 + OT-10 (+ OT-9 אם תרצה) — קבצי SQL, ~9 דק' ביחד → OT-2 →
OT-1 → OT-4 → OT-3 → OT-5. פירוט ב־[לוח המצב](./docs/operational/status-board.md).

---

## 🇬🇧 Installation guide — English

### 0. What's new
`src/c/map/MapPageClient.tsx` split (567 → 104) behind an 11-test behaviour lock written first.

### 1. What to do — nothing.

---

## 📋 Verification checklist

- [ ] `package.json` version = `0.11.105`
- [ ] `npm test` = 828 pass / 16 skipped / 0 fail
- [ ] `npx tsc --noEmit` = 0 errors
- [ ] /map (signed in) → create / rename / recolour / delete a team; "+ לצוות" adds a creator

---

*Related docs*: [`docs/changelog/v0-11-105.md`](./docs/changelog/v0-11-105.md) · [`CONTINUATION_PROMPT_v0.11.106.md`](./CONTINUATION_PROMPT_v0.11.106.md).
