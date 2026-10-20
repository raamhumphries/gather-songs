# INSTALL_GUIDE — gather-songs v0.11.104

**Version 0.11.104** | Focus: `AuthModal` split (C-12) + the terms link follows the language. Claude-only release.

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה חדש בגרסה הזאת

1. **✂️ סדר בקוד — חלון ההתחברות וההרשמה** (כניסה, הרשמה, "שכחתי סיסמה", כניסה
   עם Google). הקובץ היה 621 שורות ועכשיו 290 + שלושה קבצים קטנים. לפני החלוקה
   נכתבו 17 בדיקות, והן עוברות גם אחרי, בלי שינוי.
2. **🐞 תיקון קטן:** הקישור "תנאי השימוש" בטופס ההרשמה תמיד פתח את העמוד בעברית,
   גם למשתמש באנגלית. עכשיו הוא פותח את העמוד בשפה של המשתמש. נוספה בדיקה.

### 1. מה צריך לעשות? — **כלום.**

### 2. המשימות שלך — עדיין נדחות, לפי הסדר המומלץ

OT-6 + OT-7 + OT-8 + OT-10 (+ OT-9 אם תרצה) — קבצי SQL, ~9 דק' ביחד → OT-2 →
OT-1 → OT-4 → OT-3 → OT-5. פירוט ב־[לוח המצב](./docs/operational/status-board.md).

---

## 🇬🇧 Installation guide — English

### 0. What's new
`src/c/auth/AuthModal.tsx` split (621 → 290) behind a 17-test behaviour lock written first; the sign-up terms link is now locale-aware (§0.11.104-A).

### 1. What to do — nothing.

---

## 📋 Verification checklist

- [ ] `package.json` version = `0.11.104`
- [ ] `npm test` = 817 pass / 16 skipped / 0 fail
- [ ] `npx tsc --noEmit` = 0 errors
- [ ] Sign in / sign up / forgot password / Google work as before
- [ ] /en → sign up → "terms" opens /en/tos

---

*Related docs*: [`docs/changelog/v0-11-104.md`](./docs/changelog/v0-11-104.md) · [`CONTINUATION_PROMPT_v0.11.105.md`](./CONTINUATION_PROMPT_v0.11.105.md).
