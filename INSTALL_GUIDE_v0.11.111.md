# INSTALL_GUIDE — gather-songs v0.11.111

**Version 0.11.111** | Focus: the contract builder questionnaire (K-1). Claude-only release.

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה חדש בגרסה הזאת

1. **📜 "בונים הסכם" בעמוד מדריך החוזים:** 16 שאלות — **רק מתגים וכפתורי
   בחירה גלויים**, בלי רשימות נפתחות ובלי הקלדת ערכים. שאלה שתלויה בשאלה אחרת
   מופיעה רק כשהיא רלוונטית (למשל "איך מתחלקות ההכנסות" רק בבעלות משותפת).
2. **📝 הערות ותנאים משלך:** "+ הערה" ליד כל שאלה, "רקע להסכם", ו"+ הוספת
   תנאי משלך" (כותרת + פירוט, כמה שרוצים).
3. **📋 תקציר חי:** סוג ההסכם (השמות מ־0.11.110) מתעדכן מיד לפי התשובות,
   כל תשובה כמשפט פשוט, ההערות מתחת, התנאים שלך בחלק נפרד, **אזהרות** על
   צירופים מסוכנים, ו**העתקה / הדפסה / התחלה מחדש**.
4. **🔒 נשמר רק בדפדפן שלך** — עוד לא נשמר על השיר (זה K-2, וצריך בשבילו
   מיגרציה).

### 1. מה צריך לעשות? — **כלום.** (אם בא לך — לנסות: מדריך החוזים → "בונים הסכם".)

### 2. המשימות שלך — עדיין נדחות, לפי הסדר המומלץ

OT-6 + OT-7 + OT-8 + OT-10 (+ OT-9 אם תרצה) — קבצי SQL, ~9 דק' ביחד → OT-2 →
OT-1 → OT-4 → OT-3 → OT-5. פירוט ב־[לוח המצב](./docs/operational/status-board.md).

---

## 🇬🇧 Installation guide — English

### 0. What's new
K-1: the contract builder on /deals — 16 switch / visible-choice questions, notes, own terms, and a live summary (type, clauses, warnings, copy / print). Browser draft only.

### 1. What to do — nothing.

---

## 📋 Verification checklist

- [ ] `package.json` version = `0.11.111`
- [ ] `npm test` = 921 pass / 16 skipped / 0 fail
- [ ] `npx tsc --noEmit` = 0 errors
- [ ] /deals → "בונים הסכם": pick "עוברת לשותף/ה" → the type becomes "העברת זכויות" with two warnings; reload → the answers are still there

---

*Related docs*: [`docs/changelog/v0-11-111.md`](./docs/changelog/v0-11-111.md) · [`CONTINUATION_PROMPT_v0.11.112.md`](./CONTINUATION_PROMPT_v0.11.112.md).
