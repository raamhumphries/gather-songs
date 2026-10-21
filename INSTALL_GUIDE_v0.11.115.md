# INSTALL_GUIDE — gather-songs v0.11.115

**Version 0.11.115** | Focus: "build an agreement for this song". Claude-only release.

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה חדש בגרסה הזאת

1. **📜 "בניית הסכם לשיר הזה"** בעמוד השיר (בתיבת שיתוף הפעולה): פותח את בונה
   החוזים כבר על סוג החוזה של השיר, ו"רקע להסכם" כבר כתוב: "הסכם לשיר: <שם>".
2. **טיוטה שמורה לא נמחקת בלי לשאול:** אם כבר יש טיוטה, מופיעה שאלה — להתחיל
   טיוטה חדשה לשיר, או להמשיך בשמורה.
3. **📝 משימה חדשה ברשימה (ביקשת): U-7 "קצת עליי"** — שורה קצרה מתחת לשם בפרופיל,
   שנשאלת בהרשמה ובעריכה. עוד לא נבנתה; מחכה לאישור שלך.

### 1. מה צריך לעשות? — **כלום.**

### 2. המשימות שלך — עדיין נדחות, לפי הסדר המומלץ

OT-6 + OT-7 + OT-8 + OT-10 (+ OT-9 אם תרצה) — קבצי SQL, ~9 דק' ביחד → OT-2 →
OT-1 → OT-4 → OT-3 → OT-5. פירוט ב־[לוח המצב](./docs/operational/status-board.md).

---

## 🇬🇧 Installation guide — English

### 0. What's new
The song page links to the contract builder preset to the song's type and title (`/deals?type=&song=`); a saved draft is never replaced without asking. New planned task U-7 ("קצת עליי" short line on profiles).

### 1. What to do — nothing.

---

## 📋 Verification checklist

- [ ] `package.json` version = `0.11.115`
- [ ] `npm test` = 948 pass / 16 skipped / 0 fail
- [ ] `npx tsc --noEmit` = 0 errors
- [ ] A song page → "בניית הסכם לשיר הזה" → the builder shows the song's type and "הסכם לשיר: …"

---

*Related docs*: [`docs/changelog/v0-11-115.md`](./docs/changelog/v0-11-115.md) · [`CONTINUATION_PROMPT_v0.11.116.md`](./CONTINUATION_PROMPT_v0.11.116.md).
