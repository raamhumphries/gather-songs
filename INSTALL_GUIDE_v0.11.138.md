# INSTALL_GUIDE — gather-songs v0.11.138

**Version 0.11.138** | Focus: the `/songs` search box waits for typing to stop. **Nothing required; OT-21 still on the batch day.**

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה חדש בגרסה הזאת

**🔎 החיפוש בעמוד השירים מחכה שתסיים להקליד.** עד עכשיו כל אות שהוקלדה
בחיפוש בעמוד השירים טענה את העמוד מחדש מהשרת, ונכנסה להיסטוריה של הדפדפן:
כדי לחזור אחורה היה צריך ללחוץ "חזור" אות אחרי אות.

- החיפוש מופעל עכשיו כשמפסיקים להקליד לרגע (0.3 שניות), או מיד ב־Enter.
- **"חזור" עובר בין חיפושים, לא בין אותיות.** חיפשת "רוק" ואחר כך "ג'אז"?
  "חזור" מחזיר ל"רוק", ולחיצה נוספת לעמוד בלי חיפוש.
- אם לוחצים על סינון (ז'אנר, סוג וכו') באמצע הקלדה, מה שהוקלד לא הולך לאיבוד.
- פחות עומס על השרת ועל Supabase: בקשה אחת לחיפוש במקום אחת לכל אות.

### 1. מה צריך לעשות? — **כלום**

**ביום העבודה המרוכז** עדיין מחכה **OT-21: לפתוח את Cloudflare R2** (כ־10
דקות). כל השלבים ב־
[`docs/operator-tasks/OT-21-enable-r2.md`](./docs/operator-tasks/OT-21-enable-r2.md),
וכל מה שמחכה לך מרוכז ב־[`docs/operator-tasks/WORKDAY.md`](./docs/operator-tasks/WORKDAY.md).

---

## 🇬🇧 English

- `src/c/sng/SongFilters.tsx`: the search box keeps local state; `?q` is
  updated 300 ms after typing stops (Enter at once). One history entry per
  search: `router.push` first, `router.replace` after; a new search after
  Enter / blur / a chip or clear click / Back-Forward / 2 s since the last
  update. A chip click carries the pending text.
- Nothing to do.

---

## 📋 Verification checklist

- [ ] `package.json` version = `0.11.138`
- [ ] `npm test` = 1328 pass / 16 skipped / 0 fail
- [ ] `npx tsc --noEmit` = 0 errors; `npm run build` passes
- [ ] live: on `/songs`, type "rock" quickly → the address bar changes once, after you stop; type another word after a pause or Enter → Back returns to "rock", Back again → no search

---

*Related docs*: [`docs/changelog/v0-11-138.md`](./docs/changelog/v0-11-138.md) · [`docs/operator-tasks/OT-21-enable-r2.md`](./docs/operator-tasks/OT-21-enable-r2.md) · [`CONTINUATION_PROMPT_v0.11.139.md`](./CONTINUATION_PROMPT_v0.11.139.md).
