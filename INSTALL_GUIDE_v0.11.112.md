# INSTALL_GUIDE — gather-songs v0.11.112

**Version 0.11.112** | Focus: Next.js 16 (the Cloudflare build stopped) + English pages on the live site. Claude-only release.

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה חדש בגרסה הזאת

1. **🛠️ תיקון דחוף — האתר לא יכול היה להתעדכן:** התמיכה ב־Next.js 15 (המסגרת
   שהאתר בנוי עליה) הסתיימה היום, 21/10/2026 — שנתיים אחרי שיצאה. כלי הבנייה
   של Cloudflare מסרב לבנות גרסה שלא נתמכת, אז כל עדכון לאתר נכשל. שודרג ל־
   Next.js 16, שנתמך עד אוקטובר 2027. גם כלי הדיווח על שגיאות (Sentry) שודרג,
   והפרטיות נשמרה בדיוק כמו קודם.
2. **🌐 האנגלית באתר החי:** עמודים באנגלית (`/en/...`) הוצגו בעברית באתר
   האמיתי ב־Cloudflare. תוקן ונבדק על בנייה אמיתית של Cloudflare.

### 1. מה צריך לעשות? — **כלום.**

### 2. המשימות שלך — עדיין נדחות, לפי הסדר המומלץ

OT-6 + OT-7 + OT-8 + OT-10 (+ OT-9 אם תרצה) — קבצי SQL, ~9 דק' ביחד → OT-2 →
OT-1 → OT-4 → OT-3 → OT-5. פירוט ב־[לוח המצב](./docs/operational/status-board.md).

---

## 🇬🇧 Installation guide — English

### 0. What's new
Next.js 15 reached its end of support on 2026-10-21 and the Cloudflare (OpenNext) build refused it; upgraded to Next.js 16 + OpenNext 1.20 + Sentry 11 (privacy kept) (§0.11.112-B). English pages rendered in Hebrew on Cloudflare because the middleware runs twice there — fixed (§0.11.112-A).

### 1. What to do — nothing.

---

## 📋 Verification checklist

- [ ] `package.json` version = `0.11.112`, `next` = 16.x
- [ ] `npm test` = 927 pass / 16 skipped / 0 fail
- [ ] `npx tsc --noEmit` = 0 errors
- [ ] The Cloudflare build on the PR passes
- [ ] On the live site, `/en/about` is in English

---

*Related docs*: [`docs/changelog/v0-11-112.md`](./docs/changelog/v0-11-112.md) · [`CONTINUATION_PROMPT_v0.11.113.md`](./CONTINUATION_PROMPT_v0.11.113.md).
