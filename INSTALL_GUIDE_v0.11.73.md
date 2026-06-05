# INSTALL_GUIDE_v0.11.73.md — Gather Songs

> **Version:** 0.11.73 — Per-song dynamic Open Graph image (SEO Foundation +1)
> **Date:** 2026-06-05

---

## 📋 Summary — מה השתנה ב-v0.11.73

v0.11.73 משלימה את ה-SEO Foundation עם **תמונת OG דינמית לכל שיר ציבורי**. במקום שה-`og:image` ידביק את `cover_url` של היוצר (שעלול לא להכיל את שם השיר או שם היוצר), Next.js כעת מייצר תמונה 1200×630 ייעודית בזמן הבקשה — עם שם השיר באותיות גדולות, שם היוצר, צבעי neon של המותג, וה-cover_url כתמונה קטנה בצד (אם קיים).

**שינויים עיקריים:**
- ✅ קובץ חדש: `src/app/songs/[id]/opengraph-image.tsx` — Next.js File Convention שמייצר את התמונה
- ✅ קובץ חדש: `src/lib/og/fonts.ts` — פונט Heebo עברי משובץ כ-base64 (88 KB סה"כ למשקלים 400 ו-700)
- ✅ קובץ חדש: `public/fonts/HEEBO-OFL.txt` — רישיון SIL OFL (חובה לפי OFL §5)
- ✅ עדכון: `src/lib/seo.ts` — flag חדש `useFileConventionImage` ב-`buildPageMetadata`
- ✅ עדכון: `src/app/songs/[id]/page.tsx` — מעביר `useFileConventionImage: true` במקום `imageUrl: cover_url`

**ללא שינויים** ב-DB, env, storage, RLS, realtime, תלויות, או CSV. אין הגירה חדשה.

---

## 🛠️ פעולה ידנית נדרשת

**אפס.** Pull → `npm install` → `npm run build`.

הזרימה הבאה כאשר אתה דוחף לפרודקשן:
1. `git pull origin main` (או הענף שלך)
2. `npm install` — אין תלויות חדשות, אבל כדאי שיהיה ה-`node_modules` מעודכן
3. `npm run build` — מקמפל את ה-i18n אוטומטית דרך ה-`prebuild` hook
4. דחיפה לפרודקשן (Cloudflare Workers דרך OpenNext, כרגיל)

---

## 🔍 אימות לאחר הפריסה

### בדיקה 1 — Direct HTTP

```bash
# התמונה עצמה צריכה להיות 200 + image/png
curl -sI https://gather-songs.com/songs/<public-uuid>/opengraph-image
# צפוי:
#   HTTP/2 200
#   content-type: image/png
#   content-length: <גדול מ-10000>
```

### בדיקה 2 — meta tag

```bash
curl -s https://gather-songs.com/songs/<public-uuid> | grep -i 'og:image'
# צפוי:
#   <meta property="og:image" content="https://gather-songs.com/songs/<uuid>/opengraph-image">
#   (לא ה-cover_url של היוצר!)
```

### בדיקה 3 — Twitter Card Validator
פתח: https://cards-dev.twitter.com/validator
הדבק את `https://gather-songs.com/songs/<public-uuid>`
צפוי: `summary_large_image` card עם התמונה שלנו.

### בדיקה 4 — Facebook Sharing Debugger
פתח: https://developers.facebook.com/tools/debug/
הדבק את אותו URL.
צפוי: `og:image` נפתר ל-`/opengraph-image`, מימדים 1200×630.

### בדיקה 5 — WhatsApp Web
פתח את WhatsApp Web, הדבק את הקישור בצ'אט. ה-preview צריך להציג את הכרטיס החדש עם שם השיר ושם היוצר. WhatsApp keepe a cache for ~24h per URL, אז אם רוצים לבדוק מחדש שיר שכבר שותף — צריך להמתין או לבחור URL אחר.

### בדיקה 6 — Privacy gate
בחר שיר **פרטי** (`is_public=false`) ובדוק את ה-URL `/songs/<private-uuid>/opengraph-image`:
- אם אתה לא הבעלים — אמור לקבל את הכרטיס הברירת-מחדל (לוגו + tagline), **לא** שם השיר.
- אם אתה כן הבעלים — **גם** הכרטיס הברירת-מחדל. הסיבה: ה-URL של ה-OG image הוא public endpoint; שיר פרטי לא דולף דרכו ללא תלות במצב ה-login של הצופה.

---

## 🐛 פתרון בעיות

### "התמונה לא מופיעה ב-WhatsApp/Twitter/Facebook"

ההגדרות הצפויות:
1. Cloudflare Worker רץ ומשרת את `/songs/<id>/opengraph-image` עם 200 + `image/png`.
2. ה-page של השיר מכיל `<meta property="og:image" content=".../opengraph-image">` (ולא URL אחר).
3. ה-crawler מצליח להגיע ל-URL. בדוק עם curl, ואז עם Twitter Card Validator.

**בעיה נפוצה:** WhatsApp/Twitter/Facebook **שומרים בקאש** את התמונה לכל URL פר ~24 שעות. אם שיתפת לינק עם תמונה ישנה, ייתכן שהשירותים האלה עדיין מציגים את הישנה. השלמת Force Refresh:
- Facebook: ב-Sharing Debugger לחץ "Scrape Again"
- Twitter: אין UI ידני — צריך לחכות לקאש להתפוגג, או להוסיף `?v=2` ל-URL בשיתוף הבא
- WhatsApp: אין UI — צריך URL חדש (לדוגמה הוסף `?` עם פרמטר רנדומלי)

### "התמונה ריקה / שחורה"

זה כמעט תמיד אומר שהפונט לא נטען. בדוק:
```bash
# בדוק שה-WASM נמצא ב-Worker:
ls -la .open-next/server-functions/default/node_modules/next/dist/compiled/@vercel/og/*.wasm
# צפוי לראות resvg.wasm + yoga.wasm
```

אם אין WASM, הבעיה היא ב-OpenNext build. הרץ:
```bash
rm -rf .open-next .next
npm run build:cloudflare
```

### "TypeScript error: 'Uint8Array' is not assignable to 'ArrayBuffer | Buffer'"

זה אומר שמישהו ערך את `src/lib/og/fonts.ts` והחזיר את הטיפוס ל-`Uint8Array`. תקן בחזרה ל-`ArrayBuffer` (ראה את ה-docstring של הקובץ; הסיבה מוסברת ב-Root-Cause Log §0.11.73-B).

### "הקאוור של היוצר עדיין מופיע במקום הכרטיס שלנו"

בדוק את `src/app/songs/[id]/page.tsx`:
- ה-flag `useFileConventionImage: true` חייב להיות מועבר ל-`buildPageMetadata`
- ה-flag `imageUrl: ...` **אסור** להופיע (אם הוא שם, הוא מבטל את ה-File Convention)

זה דפוס שהוסבר ב-§0.11.73-A: Next.js לא ממזג את `openGraph.images` מ-`generateMetadata` עם זה שמופק על-ידי ה-File Convention — אם שניהם מוגדרים, רק `generateMetadata` מנצח. הפתרון הוא לא להגדיר את `openGraph.images` כלל (`useFileConventionImage: true` עושה זאת בשבילך).

### "החל לעבוד אבל הטקסט בעברית הפוך"

אם שם השיר בעברית מופיע מימין לשמאל (כלומר "באופן הפוך") בתמונת ה-OG, ייתכן שיש בעיה ב-`isRtlScript()`. בדוק את `src/app/songs/[id]/opengraph-image.tsx` שורות ~150-160. הפונקציה אמורה לזהות תווי U+0590-05FF (Hebrew) ולהחזיר `true`.

---

## 📁 רשימת קבצים שעודכנו / נוצרו

```
NEW   src/app/songs/[id]/opengraph-image.tsx   (290 שורות, File Convention)
NEW   src/lib/og/fonts.ts                       (120 שורות + 88 KB base64)
NEW   public/fonts/HEEBO-OFL.txt                (4.5 KB, רישיון)
EDIT  src/lib/seo.ts                            (+30 שורות; flag חדש)
EDIT  src/app/songs/[id]/page.tsx               (~10 שורות; useFileConventionImage)
EDIT  package.json                              (version 0.11.72 → 0.11.73)
EDIT  README.md                                 (banner חדש בראש)
EDIT  CHANGELOG.md                              (entry חדש בראש)
EDIT  .ai-context.md                            (Current Version + Quick Index + Convention #18 + Root-Cause §0.11.73-A/B)
DEL   INSTALL_GUIDE_v0.11.72.md
NEW   INSTALL_GUIDE_v0.11.73.md                 (קובץ זה)
```

---

## 🔮 מה לא נכלל בגרסה הזו (deferred)

- **`public/og-default.png` upload** — עדיין pending מ-v0.11.69. אחרי v0.11.73 זה פחות קריטי (שירים מקבלים את הכרטיס הדינמי), אבל ה-Organization JSON-LD logo ושיתופי דפים סטטיים (about / tos / וכו') עדיין מצביעים על הקובץ הזה. כשתעלה את הקובץ, תקבל לוגו ב-Google knowledge panel + תמונה בשיתופי דפים סטטיים.
- **Profile dynamic OG images** — דחוי ל-v0.11.75. אותה תשתית, דף אחר (`/pro/[username]/opengraph-image.tsx`).
- **Locale-aware in-app `<Link>`** — דחוי ל-v0.11.74. כיום משתמש על `/en/about` שלוחץ `<Link href="/songs">` נוחת ב-`/songs` (עברית). לא בעיית SEO (כל URL נשמר באינדקס עם השפה הנכונה) אבל פוטנציאל בעיית UX.
- כל הפריטים ב-"do not touch" list שעברו מ-v0.11.72.

---

## 📞 שאלות?

עיין ב-`.ai-context.md`:
- **Quick Index** — סיכום של כל v0.11.73 בשורה אחת (ארוכה).
- **Root-Cause Log** — §0.11.73-A (File Convention override) + §0.11.73-B (FontOptions.data type).
- **Convention #18** — דפוס מלא לתמונות OG דינמיות. השתמש בזה כשתבנה תמונות OG לעמודים נוספים (פרופילים, וכו').

`CHANGELOG.md` מכיל את כל הפרטים הטכניים של מה השתנה.

---

**End of INSTALL_GUIDE_v0.11.73.md.**
