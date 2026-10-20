# INSTALL_GUIDE — gather-songs v0.11.102

**Version 0.11.102** | Focus: `useMediaController` split (C-10). Claude-only release.

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה חדש בגרסה הזאת

1. **✂️ סדר בקוד — "המנוע" של נגן הרדיו** בעמוד השירים (הנגן שמנגן קבצים שהועלו,
   YouTube ו־Spotify). הקובץ היה ארוך מדי (709 שורות) ועכשיו 478 + שלושה קבצים קטנים.
   - **לפני** החלוקה כתבתי 13 בדיקות שבודקות איך הנגן מתנהג (ניגון, עצירה,
     קפיצה בשיר, מעבר לשיר הבא, שגיאות). הן עוברות גם אחרי, בלי שינוי.
   - **למשתמשים לא משתנה כלום.**

### 1. מה צריך לעשות? — **כלום.**

### 2. המשימות שלך — עדיין נדחות, לפי הסדר המומלץ

OT-6 + OT-7 + OT-8 + OT-10 (+ OT-9 אם תרצה) — קבצי SQL, ~9 דק' ביחד → OT-2 →
OT-1 → OT-4 → OT-3 → OT-5. פירוט ב־[לוח המצב](./docs/operational/status-board.md).

---

## 🇬🇧 Installation guide — English

### 0. What's new
`src/lib/media/useMediaController.ts` split (709 → 478): SDK typings + loaders, public types, per-driver controls — behind a 13-test behaviour lock written first.

### 1. What to do — nothing.

---

## 📋 Verification checklist

- [ ] `package.json` version = `0.11.102`
- [ ] `npm test` = 785 pass / 16 skipped / 0 fail
- [ ] `npx tsc --noEmit` = 0 errors
- [ ] /songs → radio player: play, pause, next, seek work for an uploaded song, a YouTube song and a Spotify song

---

*Related docs*: [`docs/changelog/v0-11-102.md`](./docs/changelog/v0-11-102.md) · [`CONTINUATION_PROMPT_v0.11.103.md`](./CONTINUATION_PROMPT_v0.11.103.md).
