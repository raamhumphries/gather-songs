# INSTALL_GUIDE — gather-songs v0.11.100

**Version 0.11.100** | Focus: SQL files ready for Supabase's Data API change on 2026-10-30. Claude-only release.

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה חדש בגרסה הזאת

1. **🛡️ הכנה לשינוי של Supabase מ־30 באוקטובר** (המייל ששלחת). מהתאריך הזה,
   **טבלה חדשה** במסד הנתונים לא תהיה נגישה לאתר בלי "אישור גישה" (GRANT) מפורש.
   הטבלאות שכבר קיימות באתר לא מושפעות.
   - **למה זה נוגע לנו:** משימה OT-8 (הקובץ `m021`, גרסאות לשירים) יוצרת שתי
     טבלאות חדשות. אם היית מריץ אותה אחרי 30 באוקטובר, הגרסאות וההשוואה לא היו
     עובדות ("permission denied").
   - **מה עשיתי:** הוספתי את אישורי הגישה בתוך קבצי ה־SQL עצמם (`m021`, `schema.sql`
     ועוד ארבעה). עכשיו לא משנה מתי תריץ אותם, לפני או אחרי 30 באוקטובר.
   - **האבטחה לא השתנתה:** הכללים שקובעים מי רואה מה (RLS) נשארו בדיוק כמו קודם.
     הודעות, התראות ומיקום פרטי לא פתוחים לאורחים בכלל.
   - הוספתי בדיקה אוטומטית שמוודאת שכל טבלה חדשה בעתיד תקבל אישור גישה.

### 1. מה צריך לעשות? — **כלום.**

לא צריך להיכנס ל־Supabase בגלל המייל. כשתחליט להריץ את OT-6…OT-10, הקבצים כבר
מוכנים.

### 2. המשימות שלך — עדיין נדחות, לפי הסדר המומלץ

OT-6 + OT-7 + OT-8 + OT-10 (+ OT-9 אם תרצה) — קבצי SQL, ~9 דק' ביחד → OT-2 →
OT-1 → OT-4 → OT-3 → OT-5. פירוט ב־[לוח המצב](./docs/operational/status-board.md).

---

## 🇬🇧 Installation guide — English

### 0. What's new
Explicit Data API grants after every `CREATE TABLE` in `db/schema.sql` and `db/m*.sql` (m021 matters most), for Supabase's 2026-10-30 change. Enforced by `src/test/migration-grants.test.ts`.

### 1. What to do — nothing.

---

## 📋 Verification checklist

- [ ] `package.json` version = `0.11.100`
- [ ] `npm test` = 749 pass / 16 skipped / 0 fail
- [ ] `npx tsc --noEmit` = 0 errors
- [ ] (when OT-8 runs, any date) the owner's "ניהול גרסאות" page loads and saves a version without "permission denied"

---

*Related docs*: [`docs/changelog/v0-11-100.md`](./docs/changelog/v0-11-100.md) · [`CONTINUATION_PROMPT_v0.11.101.md`](./CONTINUATION_PROMPT_v0.11.101.md).
