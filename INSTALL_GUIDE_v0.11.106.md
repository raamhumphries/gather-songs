# INSTALL_GUIDE — gather-songs v0.11.106

**Version 0.11.106** | Focus: `MessagesClient` split (C-14, the last long file) + four links follow the language. Claude-only release.

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה חדש בגרסה הזאת

1. **✂️ סדר בקוד — תיבת ההודעות** (רשימת השיחות, השיחה הפתוחה, שליחה, הודעות
   שמגיעות בזמן אמת, סימון כ"נקרא"). הקובץ היה 505 שורות ועכשיו 75 + שלושה קבצים.
   לפני החלוקה נכתבו 9 בדיקות, והן עוברות גם אחרי, בלי שינוי.
   **זה היה הקובץ הארוך האחרון ברשימה — כל הקבצים הארוכים מסודרים עכשיו.**
2. **🐞 תיקון: ארבעה קישורים לא התחשבו בשפה.** משתמש באנגלית הגיע לעמוד או לחלון
   התחברות בעברית כשלחץ על:
   - שם המשתמש בראש שיחה בתיבת ההודעות;
   - "הצטרף" במפה (למי שלא מחובר);
   - "+ לצוות" במפה (למי שלא מחובר);
   - הנעילה על קובץ מצורף בהצעות לשיר.
   עכשיו כולם בשפה של המשתמש. נוספה בדיקה.

### 1. מה צריך לעשות? — **כלום.**

### 2. המשימות שלך — עדיין נדחות, לפי הסדר המומלץ

OT-6 + OT-7 + OT-8 + OT-10 (+ OT-9 אם תרצה) — קבצי SQL, ~9 דק' ביחד → OT-2 →
OT-1 → OT-4 → OT-3 → OT-5. פירוט ב־[לוח המצב](./docs/operational/status-board.md).

---

## 🇬🇧 Installation guide — English

### 0. What's new
`src/c/msg/MessagesClient.tsx` split (505 → 75) behind a 9-test behaviour lock written first — the last file on the C-list. Four raw internal links now use `localePath` (§0.11.106-A).

### 1. What to do — nothing.

---

## 📋 Verification checklist

- [ ] `package.json` version = `0.11.106`
- [ ] `npm test` = 841 pass / 16 skipped / 0 fail
- [ ] `npx tsc --noEmit` = 0 errors
- [ ] /inbox: conversations, sending, live incoming messages work as before
- [ ] /en/inbox → "@username" opens /en/pro/…; /en/map (signed out) → "join" opens the English sign-up

---

*Related docs*: [`docs/changelog/v0-11-106.md`](./docs/changelog/v0-11-106.md) · [`CONTINUATION_PROMPT_v0.11.107.md`](./CONTINUATION_PROMPT_v0.11.107.md).
