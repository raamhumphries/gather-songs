# INSTALL_GUIDE — gather-songs v0.11.87

**Version 0.11.87** | Focus: site-wide search (C-1) + landing hover-reveal test (C-2). Claude-only release.

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה חדש בגרסה הזאת

1. **🔍 חיפוש באתר** — כפתור זכוכית מגדלת בסרגל העליון (במחשב ליד בחירת
   השפה, בטלפון ליד כפתור התפריט). מקלידים שם שיר או שם יוצר ומקבלים
   תוצאות מיד. Enter או "לכל התוצאות" מובילים לעמוד חדש: `/search`.
   - מחפש **שירים ציבוריים לפי שם**, ו**יוצרים לפי שם או שם משתמש**.
   - עמוד `/search` עובד גם בלי JavaScript, ולא נכנס לאינדקס של Google
     (כדי לא להתחרות בעמודי "גלה שירים" ו"חפש שותפים").
   - Google מקבל הצהרה שיש באתר חיפוש (`SearchAction`), כך שייתכן שיציג
     תיבת חיפוש של האתר בתוצאות החיפוש שלו.
2. **🧪 בדיקה לאריחי עמוד הבית** — שהטקסט המורחב מוסתר עד מעבר עכבר
   במחשב, תמיד מוצג בטלפון, ונגיש למקלדת ולקורא מסך.

### 1. מה צריך לעשות? — **כלום.**

- **אין** מיגרציה (אין SQL להריץ) — החיפוש משתמש בעמודות שכבר ציבוריות.
- **אין** שינוי ב־Supabase, Cloudflare, Google או Resend.
- **אין** משתני סביבה חדשים.

כדי שזה יעלה לאתר החי — מיזוג ל־`main` (החלטה **D-1** בלוח המצב). מספיק
שתגיד "כן".

רק אם אתה מריץ את הפרויקט גם אצלך במחשב:

```bash
git pull
npm install       # אין חבילות חדשות מול 0.11.86
npm test          # ⏱ צריך לראות 272 pass / 16 skipped / 0 fail
```

### 2. איך לבדוק אחרי העלייה לאתר (2 דקות, לא חובה)

1. פתח את gather-songs.com ולחץ על הזכוכית המגדלת למעלה.
2. הקלד חלק משם של שיר שאתה מכיר → השיר מופיע ברשימה.
3. הקלד חלק משם של יוצר → היוצר מופיע.
4. לחץ Enter → עובר לעמוד `/search` עם כל התוצאות.
5. נסה גם ב־`/en` — הכפתור והתוצאות באנגלית.

### 3. משימות שלך שעדיין פתוחות — נדחו, לא חובה עכשיו

OT-1 (שליחת מיילים — Resend), OT-2 (כניסה עם Google לכולם), OT-3 (פרויקט
Supabase לבדיקות), OT-4 (חימום הדומיין, אחרי OT-1). כל אחת עם מדריך
בתיקייה [`docs/operator-tasks/`](./docs/operator-tasks/) ושורה ב־
[לוח המצב](./docs/operational/status-board.md).

---

## 🇬🇧 Installation guide — English

### 0. What's new

Site-wide search: a magnifier in the Navbar (desktop + mobile) opens a
dialog with instant results — public songs by title, creators by name or
username. Enter / "see all results" opens `/search?q=…` (works without
JavaScript, `noindex`). The home page's JSON-LD now declares a
`SearchAction`. Plus a contract test for the landing tiles' hover reveal.

### 1. What to do — nothing

No migration, no dashboard change, no new env vars. To go live, merge to
`main` (decision D-1). Local checkout: `git pull && npm install && npm test`
→ expect 272 pass / 16 skipped / 0 fail.

### 2. Optional smoke test after deploy

Open the site → magnifier → type part of a known song title and a known
creator name → both appear → Enter lands on `/search` → repeat on `/en`.

### 3. Still-open operator tasks (deferred)

OT-1 … OT-4 — see `docs/operator-tasks/` and the status board.

---

## 📋 Verification checklist

- [ ] `package.json` version = `0.11.87`
- [ ] `npm test` = 272 pass / 16 skipped / 0 fail
- [ ] `npx tsc --noEmit` = 0 errors
- [ ] Navbar shows the magnifier on desktop and on mobile
- [ ] Searching a known song title and a known creator returns both
- [ ] `/search?q=…` renders results; `/en/search?q=…` renders in English

---

*Related docs*: [`docs/changelog/v0-11-87.md`](./docs/changelog/v0-11-87.md) for full release notes.
