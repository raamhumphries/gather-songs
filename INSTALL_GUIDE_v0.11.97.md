# INSTALL_GUIDE — gather-songs v0.11.97

**Version 0.11.97** | Focus: ListeningMode split (C-7). Claude-only release, no visible change.

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה חדש בגרסה הזאת

1. **✂️ סדר בקוד — נגן הרדיו** (הנגן שנפתח בתחתית עמוד השירים): הקובץ הגדול ביותר
   באתר פוצל — 856 ← 399 שורות + 6 קבצים קטנים. לפני הפיצול נכתבו 21 בדיקות
   שמוודאות שהנגן עובד **בדיוק** כמו קודם (כפתורים, תור השירים, ערבוב, מילים,
   YouTube / Spotify, סינון), והן עוברות גם אחרי. **למשתמשים לא משתנה כלום** —
   זה מקל על תיקונים ושיפורים בעתיד.
2. **השוואה בין גרסאות** — עדיין מחכה שתבחר עיצוב:
   https://claude.ai/artifact/HzPooNEx8UqWsPJFPEaToc

### 1. מה צריך לעשות? — **כלום.**

### 2. המשימות שלך — עדיין נדחות, לפי הסדר המומלץ

OT-6 + OT-7 + OT-8 + OT-10 (+ OT-9 אם תרצה) — קבצי SQL, ~9 דק' ביחד → OT-2 →
OT-1 → OT-4 → OT-3 → OT-5. פירוט ב־[לוח המצב](./docs/operational/status-board.md).

---

## 🇬🇧 Installation guide — English

### 0. What's new
`ListeningMode.tsx` split (856 → 399 lines) behind a 21-test behaviour lock. No visible change.

### 1. What to do — nothing.

---

## 📋 Verification checklist

- [ ] `package.json` version = `0.11.97`
- [ ] `npm test` = 685 pass / 16 skipped / 0 fail
- [ ] `npx tsc --noEmit` = 0 errors
- [ ] /songs → "מצב האזנה" opens and plays as before

---

*Related docs*: [`docs/changelog/v0-11-97.md`](./docs/changelog/v0-11-97.md) · [`CONTINUATION_PROMPT_v0.11.98.md`](./CONTINUATION_PROMPT_v0.11.98.md).
