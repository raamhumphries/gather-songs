# INSTALL_GUIDE — gather-songs v0.11.88

**Version 0.11.88** | Focus: Navbar split (C-3) + search phase 2 — tags, expertise, city (C-4). Claude-only release.

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה חדש בגרסה הזאת

1. **🔍 חיפוש חכם יותר** — החיפוש מוצא עכשיו גם:
   - שירים לפי **תגית** (למשל "פופ", "בלדה");
   - יוצרים לפי **מומחיות** (למשל "מפיק", "גיטריסט") ולפי **עיר**.
   כשתוצאה הופיעה בזכות תגית, מוצגת לידה תגית קטנה `#פופ` — כדי שיהיה
   ברור למה היא ברשימה גם אם המילה לא מופיעה בשם.
2. **✂️ סידור קוד** — הסרגל העליון (Navbar) פוצל לשלושה קבצים קטנים יותר.
   לפני הפיצול נכתבו 12 בדיקות שמוודאות שכל כפתור וקישור עובד בדיוק כמו
   קודם — והן עוברות גם אחרי. **אין שום שינוי במה שרואים.**

### 1. מה צריך לעשות? — **כלום.**

- **אין** מיגרציה. בדקתי קודם שהרשאות הקריאה הקיימות של טבלאות התגיות
  כבר מאפשרות את זה.
- **אין** שינוי ב־Supabase, Cloudflare, Google או Resend.
- **אין** משתני סביבה חדשים.

כדי שזה יעלה לאתר — מיזוג ל־`main` (החלטה **D-1**). מספיק "כן".

רק אם אתה מריץ גם אצלך במחשב:

```bash
git pull
npm install       # אין חבילות חדשות
npm test          # ⏱ צריך לראות 291 pass / 16 skipped / 0 fail
```

### 2. איך לבדוק אחרי העלייה (2 דקות, לא חובה)

1. זכוכית מגדלת → הקלד שם של סגנון/תגית שיש לאחד השירים → השיר מופיע עם `#תגית`.
2. הקלד מומחיות (למשל "מפיק") → יוצרים עם המומחיות הזו מופיעים.
3. הקלד שם עיר → יוצרים מהעיר מופיעים.
4. בטלפון ובמחשב — תפריט המשתמש והתפריט הנייד עובדים כרגיל.

### 3. משימות שלך שעדיין פתוחות — נדחו, לא חובה עכשיו

OT-1 (מיילים — Resend), OT-2 (Google לכולם), OT-3 (פרויקט בדיקות), OT-4
(חימום דומיין, אחרי OT-1). מדריכים ב־[`docs/operator-tasks/`](./docs/operator-tasks/),
סטטוס ב־[לוח המצב](./docs/operational/status-board.md).

---

## 🇬🇧 Installation guide — English

### 0. What's new

Search also matches song tags, creator expertise and city, with a `#tag`
chip on tag hits. Navbar split into `UserMenu` + `MobileNavMenu` under a
12-test behaviour lock — no visible change.

### 1. What to do — nothing

No migration (existing RLS already allows the tag reads), no dashboard
change, no new env vars. Go live = merge to `main` (D-1). Local checkout:
`git pull && npm install && npm test` → 291 pass / 16 skipped / 0 fail.

### 2. Optional smoke test

Search a known tag → song shows with `#tag`; search an expertise or city
→ matching creators; user menu + mobile tray behave as before.

### 3. Still-open operator tasks (deferred)

OT-1 … OT-4 — see `docs/operator-tasks/` and the status board.

---

## 📋 Verification checklist

- [ ] `package.json` version = `0.11.88`
- [ ] `npm test` = 291 pass / 16 skipped / 0 fail
- [ ] `npx tsc --noEmit` = 0 errors
- [ ] Searching a song tag returns the song with a `#tag` chip
- [ ] Searching an expertise / a city returns matching creators
- [ ] Desktop user menu and mobile tray work as before (links, badges, logout, Escape)

---

*Related docs*: [`docs/changelog/v0-11-88.md`](./docs/changelog/v0-11-88.md) for full release notes.
