> **Archived.** This file lived at the repository root and was deleted when the
> next release replaced it (Convention #23 step 6). It is kept here because ~45
> changelog entries link to it — history is split, not shortened (Convention #22).
> The text below is unchanged; only the relative paths in its links were adjusted
> for this folder, two levels below the root where they were written.

---

# INSTALL_GUIDE — gather-songs v0.11.136

**Version 0.11.136** | Focus: fewer server errors (the CPU limit on Workers Free). **Nothing required; OT-20 optional.**

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה חדש בגרסה הזאת

**⚡ פחות שגיאות שרת.** בלוגים ששלחת, כמעט כל השגיאות (כ־8% מהבקשות) היו
"Worker exceeded CPU time limit". בתוכנית החינמית של Cloudflare יש לכל בקשה כ־10
אלפיות שנייה של זמן מעבד, והאתר עבר את זה בשלושה מקרים:

- **בוטים שמחפשים פרצות** (`wp-admin`, `.php`): עכשיו הם מקבלים תשובה קצרה
  "לא נמצא", בלי להפעיל את האתר בכלל.
- **תמונות התצוגה המקדימה** (כששולחים קישור בוואטסאפ): כל תמונה נשמרת 15 דקות
  בזיכרון החינמי של Cloudflare, ולא מצוירת מחדש בכל פעם.
- **דפים ציבוריים לאורחים** (עמוד הבית, שירים, שיר, פרופיל, מפה ועוד): נשמרים
  60 שניות. **משתמש מחובר תמיד מקבל דף טרי**. אורח יכול לראות שינוי (למשל שיר
  חדש) באיחור של עד דקה.
- לאורחים האתר כבר לא בודק התחברות בכל דף, וגם זה חוסך זמן מעבד.

### 1. מה צריך לעשות? — **כלום**

**לא חובה, 3 דקות, בחינם:** OT-20, כלל ב־Cloudflare שחוסם את הבוטים עוד לפני
שהם מגיעים לאתר. המדריך:
[`docs/operator-tasks/OT-20-block-bot-probes.md`](../../operator-tasks/OT-20-block-bot-probes.md).

**בעוד שבוע:** תסתכל שוב ב־Observability ← Events, עם אותו סינון
(`$metadata.error` exists). אמורות להיות הרבה פחות שגיאות. שלח לי צילום, ונראה
אם צריך צעד נוסף.

**עדיין מחכים:** OT-19 (התראה כשהמקום לקבצים מתמלא) ו־OT-18, ב־
[`docs/operator-tasks/WORKDAY.md`](../../operator-tasks/WORKDAY.md).

---

## 🇬🇧 English

- `worker.ts` (new wrangler `main`) wraps `.open-next/worker.js`: probe
  paths → 404; link previews cached 15 min and guest page loads 60 s in the
  Workers Cache API (never for signed-in members or RSC requests).
- `src/middleware.ts` skips Supabase when there is no auth cookie.
- Nothing to do. Optional: OT-20 (WAF rule).

---

## 📋 Verification checklist

- [ ] `package.json` version = `0.11.136`; `wrangler.jsonc` `main` = `worker.ts`
- [ ] `npm test` = 1308 pass / 16 skipped / 0 fail
- [ ] `npx tsc --noEmit` = 0 errors; `npm run build` and `npm run build:cloudflare` pass
- [ ] live: open a public page twice as a guest (private window) → the response has `x-edge-cache: HIT`; `/wp-login.php` → 404 (or Cloudflare's block page after OT-20); signed in, pages stay fresh

---

*Related docs*: [`docs/changelog/v0-11-136.md`](../v0-11-136.md) · [`docs/operator-tasks/OT-20-block-bot-probes.md`](../../operator-tasks/OT-20-block-bot-probes.md) · [`CONTINUATION_PROMPT_v0.11.137.md`](./CONTINUATION_PROMPT_v0.11.137.md).
