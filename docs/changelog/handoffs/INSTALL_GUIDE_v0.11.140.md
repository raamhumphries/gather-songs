> **Archived.** This file lived at the repository root and was deleted when the
> next release replaced it (Convention #23 step 6). It is kept here because ~45
> changelog entries link to it — history is split, not shortened (Convention #22).
> The text below is unchanged; only the relative paths in its links were adjusted
> for this folder, two levels below the root where they were written.

---

# INSTALL_GUIDE — gather-songs v0.11.140

**Version 0.11.140** | Focus: MIX-1, /songs in a different order on every visit. **Nothing required.**

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה חדש בגרסה הזאת

**🔀 סדר שירים אחר בכל כניסה.** בעמוד השירים, כשלא מחפשים ולא מסננים:

- כל כניסה לעמוד מקבלת סדר מעורבב משלה. ככה אותם שירים לא נשארים תמיד
  ראשונים.
- **הסדר נשאר קבוע לאורך הכניסה**: במעבר בין עמודים, ב"חזור" וברענון. אף שיר
  לא מופיע פעמיים ואף שיר לא נעלם.
- בכניסה הבאה לעמוד יש סדר חדש.
- ליד מספר השירים יש מתג **"מעורבב / החדשים קודם"**, למי שרוצה לראות קודם את
  מה שעלה לאחרונה.
- בחיפוש ובסינון (ז'אנר, סוג וכו') הסדר נשאר "החדשים קודם", כמו היום.
- בלי קובץ SQL, ומהיר גם עם הרבה שירים.

### 1. מה צריך לעשות? — **כלום**

---

## 🇬🇧 English

- `src/lib/songOrder.ts`, `MixSeedSync`, `SongOrderToggle`: a per-visit mixed
  order on /songs (seed in `?mix=`, id ranges, no SQL); newest first with
  search / filters or `?sort=new`. Nothing to do.

---

## 📋 Verification checklist

- [ ] `package.json` version = `0.11.140`
- [ ] `npm run lint` = 0 errors; `npm test` = 1355 pass / 16 skipped / 0 fail
- [ ] `npx tsc --noEmit` = 0 errors; `npm run build` passes
- [ ] live: open "גלה שירים" twice from the menu → two different first songs; "הבא" and "חזור" keep the order; "החדשים קודם" shows the newest

---

*Related docs*: [`docs/changelog/v0-11-140.md`](../v0-11-140.md) · [`CONTINUATION_PROMPT_v0.11.141.md`](./CONTINUATION_PROMPT_v0.11.141.md).
