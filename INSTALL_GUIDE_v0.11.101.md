# INSTALL_GUIDE — gather-songs v0.11.101

**Version 0.11.101** | Focus: `seo.ts` split (C-9). Claude-only release.

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה חדש בגרסה הזאת

1. **✂️ סדר בקוד — הקובץ שאחראי על "איך האתר נראה בגוגל"** (שמות העמודים
   בתוצאות החיפוש, התמונה כשמשתפים קישור בוואטסאפ, והמידע המיוחד שגוגל קורא על
   שירים ויוצרים). הקובץ היה ארוך מדי (741 שורות). חילקתי אותו לשניים: 363 + 392.
   - **לפני** החלוקה כתבתי 23 בדיקות ששומרות "צילום" של כל מה שהקובץ מייצר.
     אחרי החלוקה הצילומים זהים לגמרי, עד התו האחרון.
   - **למשתמשים ולגוגל לא משתנה כלום.**

### 1. מה צריך לעשות? — **כלום.**

### 2. המשימות שלך — עדיין נדחות, לפי הסדר המומלץ

OT-6 + OT-7 + OT-8 + OT-10 (+ OT-9 אם תרצה) — קבצי SQL, ~9 דק' ביחד → OT-2 →
OT-1 → OT-4 → OT-3 → OT-5. פירוט ב־[לוח המצב](./docs/operational/status-board.md).

---

## 🇬🇧 Installation guide — English

### 0. What's new
`src/lib/seo.ts` split (741 → 363): JSON-LD builders → `src/lib/seoSchema.ts`, behind a 23-snapshot behaviour lock written first.

### 1. What to do — nothing.

---

## 📋 Verification checklist

- [ ] `package.json` version = `0.11.101`
- [ ] `npm test` = 772 pass / 16 skipped / 0 fail
- [ ] `npx tsc --noEmit` = 0 errors
- [ ] View source of a public song page → one `application/ld+json` block (MusicRecording), as before

---

*Related docs*: [`docs/changelog/v0-11-101.md`](./docs/changelog/v0-11-101.md) · [`CONTINUATION_PROMPT_v0.11.102.md`](./CONTINUATION_PROMPT_v0.11.102.md).
