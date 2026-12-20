> **Archived.** This file lived at the repository root and was deleted when the
> next release replaced it (Convention #23 step 6). It is kept here because ~45
> changelog entries link to it — history is split, not shortened (Convention #22).
> The text below is unchanged; only the relative paths in its links were adjusted
> for this folder, two levels below the root where they were written.

---

# INSTALL_GUIDE — gather-songs v0.11.135

**Version 0.11.135** | Focus: SC-12, alerts when the file space fills up. **One SQL file (OT-19), no rush.**

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה חדש בגרסה הזאת

**💾 התראה כשהמקום לקבצים מתמלא.**

- ב־Supabase החינמי יש 1 GB לקבצים (שירים, עטיפות, תמונות פרופיל). כרגע
  בשימוש כ־50 MB, כלומר 5%.
- **לך:** התראה בפעמון ובאזור האישי כשהמקום מגיע ל־**70%** ("כדאי לתכנן"),
  ל־**90%** ("צריך להוסיף מקום בקרוב"), וכשמשתמש **לא הצליח להעלות**
  ("נגמר המקום — צריך להוסיף מקום עכשיו").
- **למשתמשים:** רק כשהקובץ שהם מעלים באמת לא נכנס, הם רואים: "כרגע אין באתר
  מקום לקבצים חדשים. אנחנו כבר מוסיפים מקום — נסה/י שוב מאוחר יותר." ושום דבר
  לא נשמר. כל עוד יש מקום לקובץ שלהם, הם לא רואים כלום. מי שמעלה שיר עם קישור
  בלבד (YouTube, Suno, Spotify) לא מושפע בכלל.
- **הערכת הקיבולת עודכנה** לפי הנתונים ששלחת, ב־`docs/operational/deferred-work.md`.

### 1. מה צריך לעשות? — **OT-19, כשתרצה**

קובץ SQL אחד ועוד שורה אחת עם שם המשתמש שלך (כ־3 דקות). אין דחיפות: עד
שתריץ, האתר עובד בדיוק כמו היום, רק בלי ההתראות.
המדריך: [`docs/operator-tasks/OT-19-run-m032.md`](../../operator-tasks/OT-19-run-m032.md).
הוא נמצא גם ב־[`docs/operator-tasks/WORKDAY.md`](../../operator-tasks/WORKDAY.md),
יחד עם OT-18 שעדיין מחכה.

---

## 🇬🇧 English

### 0. What's new

- `db/m032_storage_capacity.sql`: `storage_room(bytes)` (SECURITY DEFINER,
  members only) + the `site_capacity` row + the `storage_warning` notification.
- Before every upload the site asks whether the files fit (limit − 10 MB).
  A member sees `storage.full` only when they don't; the operator gets an
  in-app alert at 70%, at 90% and when a member was refused.
- Before m032, or on any error, uploads work as before.

### 1. What to do

OT-19: run m032, then set `operator_id` (one line in the guide).

---

## 📋 Verification checklist

- [ ] `package.json` version = `0.11.135`
- [ ] `npm test` = 1269 pass / 16 skipped / 0 fail
- [ ] `npx tsc --noEmit` = 0 errors; `npm run build` passes
- [ ] after OT-19: `SELECT limit_bytes, operator_id IS NOT NULL FROM public.site_capacity;` → `1073741824 | true`

---

*Related docs*: [`docs/changelog/v0-11-135.md`](../v0-11-135.md) · [`docs/operator-tasks/OT-19-run-m032.md`](../../operator-tasks/OT-19-run-m032.md) · [`CONTINUATION_PROMPT_v0.11.136.md`](./CONTINUATION_PROMPT_v0.11.136.md).
