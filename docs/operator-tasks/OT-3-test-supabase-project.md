# 👤 משימת מפעיל: פרויקט Supabase נפרד לבדיקות

> **Operator task OT-3** — see [`../operational/status-board.md`](../operational/status-board.md).
>
> **סטטוס**: ⏸️ ממתין לך (פתוח מאז 0.11.77, נדחה לבקשתך ב־0.11.86).
> **זמן משוער**: כ־20 דקות בצד שלך, ואז 2–3 שעות עבודה שלי.
> **מה זה פותח**: 16 הבדיקות שמדולגות היום (`it.skip`) — בדיקות שמוודאות
> שמשתמש אחד לא יכול לראות/לשנות מידע פרטי של משתמש אחר (RLS), ושטריגר
> ההרשמה יוצר את שתי שורות הפרופיל. אלה בדיקות האבטחה החשובות ביותר שעוד
> לא רצות.
>
> _Written in v0.11.86 from the prerequisites recorded in_
> _`src/test/profile-trigger.test.ts`, `src/test/rls-isolation.test.ts`_
> _and [`../operational/open-issues.md`](../operational/open-issues.md)._

---

## 🇮🇱 עברית

### למה צריך פרויקט נפרד

הבדיקות יוצרות ומוחקות משתמשים אמיתיים. **אסור** להריץ אותן על
פרויקט הייצור — הן היו מלכלכות את האתר האמיתי.

### 1. יצירת הפרויקט (5 דקות)

1. [supabase.com](https://supabase.com) → **New Project**.
2. שם: `gather-songs-test` | Region: **West EU (Ireland)** (כמו הייצור).
3. סיסמת DB — שמור אותה בצד (לא צריך לשלוח לי).
4. חכה ~2 דקות שהפרויקט יעלה.

### 2. הרצת הסכמה והמיגרציות (10 דקות)

בדיוק כמו בהתקנה הראשונה (ראה `README.md` → Step 1.2–1.5):

1. **SQL Editor → New query** → כל התוכן של `db/schema.sql` → **Run**.
2. כל קובץ `db/m*.sql` לפי הסדר, כל אחד בנפרד → **Run**.
3. יצירת 4 ה־buckets ו־`db/pol.sql` (Step 1.4–1.5 ב־README).

### 3. העברת המפתחות (5 דקות)

1. בפרויקט הבדיקות: **Project Settings → API**.
2. העתק את **Project URL** ואת המפתח **service_role** (לא anon).
3. ⚠️ המפתח הזה נותן גישה מלאה לפרויקט הבדיקות. **אל תדביק אותו בצ'אט.**
   הדרך הבטוחה: להגדיר אותו כ־Secret בסביבת הענן של Claude Code
   (שמות: `TEST_SUPABASE_URL` ו־`TEST_SUPABASE_SERVICE_KEY`). כשתגיע לשלב
   הזה תגיד לי ואסביר בדיוק איפה לוחצים.

---

## 🇬🇧 English

1. Create a separate Supabase project `gather-songs-test` (never run these
   tests against production — they create and delete users).
2. Apply `db/schema.sql`, every `db/m*.sql` in order, the 4 buckets and
   `db/pol.sql` (README Step 1.2–1.5).
3. Provide `TEST_SUPABASE_URL` + `TEST_SUPABASE_SERVICE_KEY` (service_role)
   as environment secrets — not pasted into chat.
4. Claude then wires `.env.test` loading in `src/test/setup.ts` and un-skips
   `profile-trigger.test.ts` (3 tests) first, then `rls-isolation.test.ts`
   (13 tests).

---

**כשסיימת** — תגיד לי, ואני ממשיך מכאן לבד.
