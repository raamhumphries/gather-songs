# INSTALL_GUIDE — gather-songs v0.11.125

**Version 0.11.125** | Focus: the rights record, R-0 + R-1 — honest wording, a default contract type, a log nobody can delete. **One SQL file (OT-16), whenever convenient.**

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה חדש בגרסה הזאת

**🧾 תיעוד הזכויות — שלב ראשון.**

- **ניסוח כן.** האתר כבר לא מבטיח "בעלות ברורה" או "הגנה על זכויות
  יוצרים". במקום זה כתוב מה שבאמת קורה: תאריך ההעלאה נשמר, וסוג החוזה וכל
  שינוי בו נרשמים. ב"מדריך חוזים" יש הסבר חדש: **סוג החוזה הוא הצהרת
  כוונות, לא חוזה**, והתיעוד עוזר לשמור על בהירות — הוא לא הגנה משפטית.
- **בחירת סוג חוזה בכפתורים גלויים** (במקום רשימה נפתחת), עם **"?"** שפותח
  הסבר על חמשת הסוגים וקישור "עזרו לי לבחור" לשאלון.
- **ברירת מחדל בפרופיל.** כל אחד בוחר סוג חוזה כברירת מחדל. היא מוצגת לכולם
  בכרטיס **"כיוון השותפות"**, עם **כל השינויים** — תאריך וסיבה.
- **שיר חדש מתחיל מברירת המחדל**, ואפשר לבחור לו סוג אחר.
- **שינוי סוג מבקש "למה?"** — בחירה מכמה כפתורים, והערה אם רוצים. ההערה
  נראית רק למי שכתב אותה.
- **יומן שאי אפשר למחוק.** כל שינוי נרשם ביומן עם קוד אימות שקושר כל שורה
  לקודמת. אף אחד — כולל אתה — לא יכול לערוך או למחוק שורה בלי שזה יתגלה.

### 1. מה צריך לעשות? — **קובץ SQL אחד, מתי שנוח לך (OT-16)**

**בלי הקובץ האתר עובד כרגיל**, עם הכפתורים החדשים — רק בלי ברירת מחדל ובלי
תיעוד.

הצעדים, בקצרה:
1. ב-GitHub פתח את `db/m029_rights_record.sql` והעתק את הקובץ.
2. ב-Supabase: **SQL Editor** ← **New query**, הדבק ולחץ **Run**.
3. אמורה להופיע הודעה ירוקה: **Success. No rows returned**.
4. בדיקה: `SELECT * FROM public.rights_log_check();` — בעמודה
   `first_broken_id` צריך להיות ריק.

המדריך המלא: [`docs/operator-tasks/OT-16-run-m029.md`](./docs/operator-tasks/OT-16-run-m029.md).

### 2. המשימות שלך — לפי הסדר המומלץ

1. קבצי SQL, בערך 21 דקות ביחד: OT-6, OT-7, OT-8, OT-10, OT-11, OT-12,
   OT-13, OT-14, OT-15, OT-16, ו-OT-9 אם תרצה.
2. OT-2.
3. OT-1.
4. OT-4.
5. OT-3.

פירוט ב־[לוח המצב](./docs/operational/status-board.md).

---

## 🇬🇧 Installation guide — English

### 0. What's new

- **Honest wording:** no "clear ownership" / "copyright protection";
  `/deals#intent` explains the type is a declared intent and the record is
  not legal protection.
- **The contract type as visible choices** with a "?" dialog (the five
  types + "help me choose").
- **A default contract type on the profile** — public "Partnership
  direction" card with every change, its date and reason.
- **New songs start from the default**; a change asks why (reason + an
  optional note only its writer sees).
- **An append-only, hash-chained record** of every change.

### 1. What to do

Run one SQL file whenever convenient (OT-16):
`db/m029_rights_record.sql` → Supabase SQL Editor → Run →
"Success. No rows returned". Check with
`SELECT * FROM public.rights_log_check();` (`first_broken_id` empty).

Until then the site works as before, with the new buttons.

---

## 📋 Verification checklist

- [ ] `package.json` version = `0.11.125`
- [ ] `npm test` = 1112 pass / 16 skipped / 0 fail
- [ ] `npx tsc --noEmit` = 0 errors
- [ ] Before m029: upload and edit show the five choices + "?"; saving works as before; no "Partnership direction" card
- [ ] After m029: set a default in the profile editor → the card shows on the profile; change it → a reason is asked → the history shows the change
- [ ] After m029: a new song starts from the default; changing a song's type asks why; the owner sees the song's record on the edit page

---

*Related docs*: [`docs/changelog/v0-11-125.md`](./docs/changelog/v0-11-125.md) · [`docs/operator-tasks/OT-16-run-m029.md`](./docs/operator-tasks/OT-16-run-m029.md) · [`docs/design/rights-record.md`](./docs/design/rights-record.md) · [`CONTINUATION_PROMPT_v0.11.126.md`](./CONTINUATION_PROMPT_v0.11.126.md).
