# 👤 משימת מפעיל: לפתוח את Cloudflare R2 — החלופה החינמית לאחסון של Supabase

> **Operator task OT-21** — see [`../operational/status-board.md`](../operational/status-board.md).
>
> **סטטוס**: ⏸️ ממתין לך — **מתי שתרצה**. אין דחיפות: כרגע בשימוש כ־5% מהמקום
> ב־Supabase. מומלץ לא יאוחר מההתראה של 70% (OT-19).
> **זמן משוער**: כ־10 דקות.
> **עלות**: בחינם עד 10 GB, ובלי תשלום על השמעות והורדות. Cloudflare עשוי לבקש
> אמצעי תשלום כדי להפעיל את R2, אבל לא יחויב כל עוד נשארים במסגרת החינמית.
> **מה זה פותח** (את הקוד אכתוב אני, אחרי שתגיד לי שסיימת):
> - **SC-11 — קבצי האודיו עוברים ל־R2.** הם רוב המקום. במקום 1 GB ב־Supabase
>   יהיו 10 GB, ובלי מגבלת התעבורה של 5 GB בחודש על השמעות.
> - **SC-2 המלא — שמירת דפים מוכנים.** במקום לבנות כל דף מחדש בכל ביקור.
>   זה הצעד הבא נגד השגיאות של "זמן מעבד" (§0.11.136-A).
>
> _Written in v0.11.137. Background: [`../operational/deferred-work.md`](../operational/deferred-work.md) (SC-2, SC-11)._


> ## ⚠️ לפני SC-11 — קרא את [OT-24](./OT-24-capacity-monitoring-gaps.md)
>
> ברגע שהאודיו עובר ל-R2, **התראת מקום האחסון הקיימת מתעוורת**:
> `storage_room()` מודד `storage.objects` (דליים של Supabase), והאודיו כבר
> לא שם. היא לא תישבר ברעש — היא תמשיך לדווח "הכול בסדר" בזמן שהמקום שבו
> הקבצים באמת יושבים לא מנוטר.
>
> **החלפת מקור המדידה היא חלק מ-SC-11, לא המשך שלו.** ב-[OT-24](./OT-24-capacity-monitoring-gaps.md)
> כתוב בדיוק מה להחליף (R2 GraphQL, `r2StorageAdaptiveGroups`), ומה כבר
> נבדק ולא יעבוד — כדי שלא ייבדק שוב.

---

## 🇮🇱 עברית

### מה זה R2 (בשפה פשוטה)

R2 הוא "דיסק בענן" של Cloudflare, אותה חברה שכבר מריצה את האתר. בניגוד
ל־Supabase, אין שם תשלום על כל פעם שמישהו מוריד או משמיע קובץ, ויש 10 GB בחינם
במקום 1 GB. Supabase נשאר בשביל מסד הנתונים, ההתחברות וההודעות. רק הקבצים
הכבדים עוברים.

### שלב 1 — להפעיל את R2 (3 דקות)

1. [dash.cloudflare.com](https://dash.cloudflare.com) ← בתפריט הצד:
   **Storage & databases** ← **R2 Object Storage**.
2. אם מופיע כפתור **Purchase R2** / **Enable R2** / **Add R2 subscription** —
   לחץ עליו. התוכנית היא **$0** עם מסגרת חינמית. אם מבקשים אמצעי תשלום,
   אפשר להוסיף (לא יחויב בשימוש החינמי).
3. בסוף אמור להופיע מסך **Overview** של R2 עם כפתור **Create bucket**.

### שלב 2 — ליצור שני "דליים" (bucket = תיקייה ראשית) (3 דקות)

לכל אחד: **Create bucket** ← **Bucket name** ← משאירים את שאר ההגדרות כמו
שהן (Location: Automatic, Storage class: Standard) ← **Create bucket**.

| שם הדלי (בדיוק ככה) | בשביל מה |
|---|---|
| `gather-songs-audio` | קבצי האודיו (SC-11) |
| `gather-songs-cache` | הדפים השמורים (SC-2) |

> ⚠️ **לא** להפעיל **Public access** / **Public Development URL** באף אחד
> מהם. האתר ניגש אליהם בעצמו, ואין צורך לחשוף אותם.

### שלב 3 — לבדוק ולהגיד לי (30 שניות)

ב־**R2 Object Storage** ← **Overview** מופיעים שני הדליים, עם 0 B כל אחד.
זהו. **תגיד לי "R2 מוכן"**, ואני:
1. אחבר את הדליים לאתר (שורה בהגדרות, אני עושה);
2. אבנה את SC-2 ואת SC-11, כל אחד בגרסה נפרדת;
3. אכתוב לך אם צריך עוד משהו (למשל העברה חד־פעמית של הקבצים הקיימים).

> חשוב: **עד שתגיד לי, אני לא מחבר את הדליים לאתר**. אם האתר מחפש דלי שלא
> קיים, הוא לא עולה. לכן הסדר הוא: קודם אתה יוצר, אחר כך אני מחבר.

---

## 🇬🇧 English

1. Cloudflare → Storage & databases → R2 Object Storage → enable R2 (the $0
   plan; a payment method may be asked for, nothing is charged within the free
   tier: 10 GB-month storage, 1M class A + 10M class B operations, free egress).
2. Create two buckets with default settings, **no public access**:
   `gather-songs-audio` (SC-11) and `gather-songs-cache` (SC-2, OpenNext
   incremental cache).
3. Tell Claude. Only then are the bindings added to `wrangler.jsonc` — a binding
   to a missing bucket would fail the deploy.
