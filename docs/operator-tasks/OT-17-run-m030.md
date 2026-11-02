# 👤 משימת מפעיל: הרצת `m030` — אישורי זמן חיצוניים לתיעוד הזכויות

> **Operator task OT-17** — see [`../operational/status-board.md`](../operational/status-board.md).
>
> **סטטוס**: ⏸️ ממתין לך — **מתי שתרצה**, אבל **רק אחרי OT-16** (`m029`).
> **זמן משוער**: כ־2 דקות, ועוד 2 דקות בדיקה. **הכי נוח: מיד אחרי OT-16**,
> באותה ישיבה.
>
> **מה זה פותח:**
> - **אחרי כל שינוי** בסוג החוזה (ברירת המחדל בפרופיל, או סוג של שיר), האתר
>   מבקש מגורם חיצוני וחינמי (**FreeTSA**, ואם הוא לא עונה — **DigiCert**)
>   "אישור זמן" על השורה החדשה בתיעוד.
> - **בהיסטוריה** של כל שינוי מופיע: **"אישור זמן חיצוני: [תאריך ושעה]
>   (FreeTSA)"**.
> - **כפתור "הורדת התיעוד (קובץ)"** — בפרופיל שלך (בכרטיס "כיוון השותפות")
>   ובעריכת שיר (בתיעוד של סוג החוזה). מוריד קובץ עם כל השורות, האישורים
>   והסבר איך לבדוק אותם גם בלי האתר.
>
> **בלי הקובץ האתר ממשיך לעבוד כמו אחרי OT-16** — התיעוד נרשם, רק בלי
> אישור זמן. כפתור ההורדה עובד גם בלי הקובץ.
>
> _Written in v0.11.130. Background: [`../changelog/v0-11-130.md`](../changelog/v0-11-130.md),
> design: [`../design/rights-record.md §6`](../design/rights-record.md#6--החלטה-אישורי-זמן-חינמיים-rfc-3161)._

---

## 🇮🇱 עברית

### מה זה "אישור זמן" (בשפה פשוטה)

כל שורה בתיעוד כבר "קשורה" לשורה שלפניה בקוד אימות, ואי אפשר לערוך או
למחוק אותה. אבל מי שמנהל את מסד הנתונים (אתה, או Supabase) יכול תיאורטית
לכבות את ההגנה.

**אישור זמן** סוגר את הפרצה הזאת: גורם חיצוני ובלתי תלוי חותם על **קוד
האימות של השורה** ואומר "הקוד הזה היה קיים בשעה הזאת". אם מישהו ישנה אחר כך
את השורה, הקוד שלה ישתנה, והאישור לא יתאים.

- **מה נשלח החוצה:** רק קוד האימות (64 תווים). **לא שמות, לא מילים, לא
  שירים.**
- **עלות:** חינם. בלי חשבון ובלי מפתח.
- **מה זה לא:** זה **לא חוזה ולא הגנה משפטית**. זה עוזר להראות מה הוצהר
  ומתי.

### מה הקובץ עושה

1. מוסיף פונקציה אחת ששומרת את האישור בשורה — **פעם אחת בלבד**, ורק בשורה
   של מי שביקש. (אף אחד לא יכול לעדכן את טבלת התיעוד ישירות, ולכן צריך
   פונקציה מיוחדת.)
2. מעדכן את ההיסטוריה הציבורית בפרופיל כך שתראה גם מתי כל שינוי קיבל
   אישור.

הקובץ **בטוח להרצה חוזרת**, והוא "הכול או כלום".

### שלב 1 — לוודא ש־OT-16 בוצע (10 שניות)

אם עוד לא הרצת את `m029` — קודם [OT-16](./OT-16-run-m029.md). בלעדיו הקובץ
הזה ייכשל (בהודעה אדומה, בלי לשנות כלום).

### שלב 2 — להריץ (1 דקה)

1. ב־GitHub, בריפו `gather-songs`, נכנסים לתיקייה `db` ופותחים את
   **`m030_rights_timestamps.sql`**.
2. לוחצים על **Copy raw file** (כפתור ההעתקה).
3. ב־[supabase.com](https://supabase.com) ← הפרויקט של Gather Songs ←
   **SQL Editor** ← **New query**.
4. מדביקים (Ctrl+V) ולוחצים **Run**.
5. אמורה להופיע הודעה ירוקה: **Success. No rows returned**.

> ⚠️ הודעה אדומה? **לא לתקן לבד.** צלם מסך ושלח לי. שום דבר לא השתנה.

### שלב 3 — לבדוק שזה עובד באתר (2 דקות)

זו הבדיקה החשובה: **מסביבת העבודה שלי אי אפשר להגיע ל־FreeTSA או
ל־DigiCert**, אז בדקתי עם שרת חותמות מקומי שעובד באותו תקן. באתר החי זה
הפעם הראשונה שהבקשה יוצאת באמת.

1. באתר: **הפרופיל שלך ← עריכה** ← "סוג החוזה שלי כברירת מחדל". בחר סוג
   (אם כבר בחרת — בחר אחר, וסמן סיבה). **שמירה**.
2. חכה כ־10 שניות, ואז פתח את **הפרופיל שלך** (רענן את הדף).
3. בכרטיס **"כיוון השותפות"** ← **"היסטוריית השינויים"**. בשורה העליונה
   אמור להופיע: **"אישור זמן חיצוני: … (FreeTSA)"** (או DigiCert).
4. מתחת: **"הורדת התיעוד (קובץ)"** — לחץ. יורד קובץ
   `gather-songs-record-….json`.

**לא הופיע אישור?** זה לא שובר כלום — השינוי נשמר. תגיד לי, ואבדוק. (הבא
בתור יכסה גם את השורה הזאת, כי כל שורה כוללת את הקודמת.)

### (לא חובה) בדיקה ב־SQL

```sql
SELECT id, kind, tsa_provider, tsa_at FROM public.rights_log ORDER BY id DESC LIMIT 5;
```

בשורה העליונה אמורים להיות `tsa_provider` ו־`tsa_at` מלאים.

כשזה עובד, תגיד לי ואעביר את OT-17 ל־"✅ בוצע".

---

## 🇬🇧 English

**When:** any time **after OT-16 (m029)**. ~2 minutes + 2 minutes to check.

**What it unlocks:** after each contract-type change the site asks a free
RFC 3161 Time-Stamp Authority (FreeTSA, DigiCert fallback) to stamp the new
record row's hash; the history shows "Outside timestamp: … (FreeTSA)"; the
"Download the record (file)" button gives a JSON file with every row, its
token and how to check it with `openssl ts -verify`. Only the 64-character
hash leaves the site. Not a contract, not legal protection.

**Steps:** GitHub → `db/m030_rights_timestamps.sql` → Copy raw file →
Supabase → SQL Editor → New query → paste → Run → "Success. No rows
returned". Then change your default contract type on your profile editor,
wait ~10 s, reload your profile → the newest history row shows the outside
timestamp. The TSAs could not be reached from Claude's sandbox (tested
against a local `openssl ts` authority), so this is the first real
end-to-end check — tell Claude if no stamp appears.

**Optional SQL check:**
`SELECT id, kind, tsa_provider, tsa_at FROM public.rights_log ORDER BY id DESC LIMIT 5;`
