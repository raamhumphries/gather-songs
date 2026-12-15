# 📉 משימת מפעיל: ניטור הקיבולת — מה שלא מכוסה

> **Operator task OT-24** — see [`../operational/status-board.md`](../operational/status-board.md).
>
> **סטטוס**: ⏸️ ממתין — **ולא עכשיו**. נכון ל-2026-12-15: 11 משתמשים,
> 14 שירים, כ-5% מהמקום. אין מה לעשות עם זה היום.
>
> **מתי זה נעשה רלוונטי — שלושה טריגרים, כל אחד מספיק:**
> 1. **הגיעה התראת 70%** בדשבורד (זה מה ש-OT-19 הפעיל).
> 2. **אתה ניגש ל-OT-21 / SC-11** (העברת האודיו ל-R2) — אז סעיף 2ב׳ כאן
>    הוא **חלק מהמשימה**, לא המשך שלה.
> 3. **משהו נשבר בכתיבה** — שגיאות `25006` או `53100` בלוגים.
>
> _נכתב ב-v0.11.143 אחרי שהאופרטור ביקש שההתראה תגיע למייל. הרקע המלא
> ב-[`../operational/deferred-work.md`](../operational/deferred-work.md)._

---

## ✅ מה כן מכוסה היום

`m032` (OT-19, רץ ב-2026-12-15): `storage_room()` סוכם את
`storage.objects` מול `site_capacity.limit_bytes` (1 GiB), ומרים התראת
`storage_warning` ב-70% / 90%. `operator_id` הוגדר, אז ההתראה מגיעה
לפעמון בדשבורד שלך.

**זה מכסה דבר אחד: מקום הקבצים ב-Supabase.** זהו.

---

## ❌ מה לא מכוסה

### 1. דיסק המסד — והוא נופל הכי חזק

מכסה **נפרדת לגמרי** מהקבצים. בתוכנית החינמית: **2 GB**. מהתיעוד של
Supabase (`guides/platform/database-size`, נקרא 2026-12-15):

> *"When disk usage reaches 95%, Supabase puts your database into
> **read-only mode**."*
> *"If the disk becomes full, Postgres shuts down. It stays down until you
> upgrade to the Pro Plan."*

**תרחיש הכישלון:** האתר מפסיק בשקט לקבל **כל כתיבה** — העלאות, הודעות,
דירוגים, עריכת פרופיל. ואין התראה: זה מתגלה כשגיאות
`25006` (`cannot execute INSERT in a read-only transaction`) ו-`53100`
(`disk_full`), בלוגים בלבד.

**אף אחד לא מנטר את זה כרגע.**

### 2. אחרי SC-11 — ההתראה הקיימת תתעוור

`storage_room()` מודד `storage.objects`, כלומר דליים של Supabase. SC-11
מעביר את **האודיו** ל-R2, והאודיו הוא רוב הבייטים.

**מהיום ש-SC-11 עולה, `site_capacity` ידווח שיש מלא מקום בזמן שהמקום שבו
הקבצים באמת יושבים לא מנוטר.** ההתראה לא תישבר ברעש — היא תמשיך לענות,
ותמשיך לענות "הכול בסדר". זה הכישלון הכי קשה לגלות.

מה יישאר ב-Supabase אחרי SC-11 ועדיין צריך ניטור: **המסד** (סעיף 1,
שהמעבר ל-R2 לא עוזר לו בכלל) והדלי `avatars`.

### 3. ההתראות לא יוצאות מהאתר

`site_capacity.operator_id` הוא `UUID` אל `profiles`, וההתראה היא שורה
ב-`public.notifications` — פעמון, לא הודעה. אי אפשר לשים שם כתובת מייל.

---

## 🚫 מה לא יעבוד — אל תבזבז על זה זמן

כל אחד מאלה נבדק ב-2026-12-15, כדי שלא ייבדק שוב.

**Supabase לא שולח התראות מכסה במייל.** ה-billing FAQ אומר רק *"you will
be notified when you exceed the Free Plan quota"* ו**לעולם לא אומר איך**.
אין שום נתיב מתועד להגדרות התראה. ו-`guides/platform/cost-control` אומר
מפורשות:

> *"The Spend Cap doesn't allow for fine-grained cost control, such as
> setting budgets for specific usage item or **receiving notifications when
> certain costs are reached**."*

הדרך המתועדת היחידה לראות איפה אתה עומד: `https://supabase.com/dashboard/org/_/usage`.

**ל-Cloudflare אין התראת R2.** דף ההתראות הזמינות לא מזכיר R2 בכלל. הכי
קרוב זה **"Usage Based Billing"**, שדורש *"Professional plans or higher"*
ו*"Pay-as-you-go accounts only"* — **והתיעוד לא מאשר ש-R2 ברשימת המוצרים
שלה** (הדוגמאות היחידות: Argo ו-Load Balancing). ו-**Monitors** רצים על
datasets של SQL API, בעוד שאלה של R2 הם GraphQL.

**האתר לא יודע לשלוח מייל בכלל.** אין מפתח API של Resend ב-`.env.example`
(רק Supabase, Sentry ומפות), אין ספריית שליחה, וה-API routes היחידים הם
`media-check` ו-`rights`. Resend מחובר כ-SMTP של Supabase Auth ושולח רק
מיילי אימות ואיפוס סיסמה.

**וגשר מייל נדחה במכוון.** הוצע Database Webhook → Edge Function → Resend
API, **והאופרטור דחה ב-2026-12-15**, בנימוק נכון: מפתח API של צד שלישי
ו-webhook הם שטח תקיפה שאין בו צורך. **אל תציע את זה שוב בלי שהוא יעלה
את זה** — ההחלטה מתועדת, והיא לא מחוסר ידיעה.

---

## 🛠️ מה כן לעשות, לפי סדר

### א. הזול ביותר, אפס קוד — להציץ

`https://supabase.com/dashboard/org/_/usage` מראה את כל המכסות, כולל
הדיסק. ל-R2 (כשיהיה): R2 > Overview > הדלי > Metrics.

### ב. להרחיב את `storage_room()` גם לדיסק המסד — 🤖 קטן ושווה

התשתית כבר קיימת; **חסרה רק המדידה**. בקובץ חדש:

```sql
-- בתוך storage_room(), לצד ספירת storage.objects:
SELECT pg_database_size(current_database());
```

ולהרים את אותה התראת `storage_warning` ב-70% / 90% מ-2 GB. זה נשאר
לגמרי בתוך האתר. **עדיף לעשות את זה לפני שמגיעים ל-70% של משהו.**

### ג. ב-SC-11 — להחליף את מקור המדידה

כשהאודיו עובר ל-R2, `storage_room()` צריך לשאול את **R2 GraphQL
Analytics API** במקום את `storage.objects`:

- dataset `r2StorageAdaptiveGroups`, שדות `payloadSize`, `metadataSize`,
  `objectCount`
- דורש פילטר `accountTag` עם מזהה החשבון
- טווח שאילתה מקסימלי: 31 יום
- מכסה חינמית: **10 GB-month**, Class A מיליון בקשות, Class B עשרה
  מיליון, **egress חינם**

הקריאה נעשית מהשרת עם מפתח **קריאה-בלבד** של Cloudflare, ומרימה את אותה
התראת `storage_warning` הקיימת. **אין כאן שטח תקיפה חדש** — אין webhook
נכנס, אין מפתח כתיבה, ואין יציאה מהאתר. זה עומד בהחלטה של סעיף
"מה לא יעבוד".

---

## 🇬🇧 English

What is covered today: Supabase **file storage** only — `storage_room()`
sums `storage.objects` against 1 GiB and raises an in-app
`storage_warning` at 70% / 90% to `operator_id` (set 2026-12-15).

Not covered: **(1)** the database disk — a separate 2 GB quota on Free that
goes **read-only at 95%** and shuts Postgres down when full, surfacing only
as SQLSTATE `25006` / `53100` in the logs; **(2)** after SC-11, the audio
lives on R2 and `storage_room()` cannot see it, so the alert keeps
answering "fine"; **(3)** notifications never leave the site.

Ruled out, with evidence, so it is not re-investigated: Supabase documents
no quota-warning email and `cost-control` says usage-threshold
notifications are not available; Cloudflare has no R2 alert and its
"Usage Based Billing" notification needs Professional + Pay-as-you-go with
R2 unconfirmed as a supported product; the app cannot send arbitrary email
at all; and the operator **declined** an email bridge on 2026-12-15 because
a third-party API key plus a webhook is attack surface they do not need —
do not re-propose it unprompted.

To do, in order: watch the usage page; extend `storage_room()` with
`pg_database_size(current_database())` (the notification plumbing already
exists, only the measurement is missing); and at SC-11 switch the
measurement to R2's GraphQL `r2StorageAdaptiveGroups`, read-only, from the
server, raising the same existing notification.
