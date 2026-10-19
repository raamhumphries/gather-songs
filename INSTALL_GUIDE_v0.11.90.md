# INSTALL_GUIDE — gather-songs v0.11.90

**Version 0.11.90** | Focus: page guides on every page + deploy pipeline cleanup. Claude-only release.

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה חדש בגרסה הזאת

1. **💬 חלון הסבר בכניסה לכל עמוד.** בפעם הראשונה שמישהו נכנס לאחד מ־17
   העמודים באתר, נפתח חלון קטן: כותרת, משפט אחד על מה יש בעמוד, ועד שלוש
   נקודות "מה אפשר לעשות כאן". בטלפון הוא עולה מלמטה, במחשב הוא במרכז.
   - **"הבנתי"** — סוגר, ולא ייפתח שוב לבד באותו עמוד.
   - **"בלי הסברים בכניסה לעמודים"** — מכבה את הפתיחה האוטומטית בכל האתר.
   - **כפתור "?"** בסרגל העליון (ליד החיפוש) — פותח את ההסבר של העמוד בכל רגע.
   - הוא לא נפתח מעל חלון ההתחברות.
   - כל הטקסטים בעברית ובאנגלית. אם תרצה לשנות ניסוח — תגיד לי איזה עמוד
     ומה לכתוב, וזה שינוי של שורה אחת.
2. **🐞 שלושה תיקונים מהצילומים ששלחת:**
   - **מפה** — לוח "סינון יוצרים" כבר לא מוסתר מתחת למקרא ולכפתורי המיקום.
   - **ביקורות יוצרים** — ביקורת שפרסמת מופיעה מיד ברשימה (קודם הרשימה
     נשארה על "(0)" עד רענון מלא של הדף). הממוצע ליד השם עדיין יתעדכן רק
     אחרי OT-6.
   - **דירוג שיר** — לחיצה חוזרת על אותו כוכב **מבטלת** את הדירוג, יש קישור
     "ביטול הדירוג", ולחיצה על כוכב אחר משנה אותו. גם בדירוג יוצר — לחיצה
     חוזרת על הכוכב שבחרת מנקה את הבחירה לפני הפרסום.
3. **🔧 זרימת הפריסה.** פעולת הפריסה של GitHub, שנכשלה בכל עדכון מאז יוני,
   הפכה לידנית. האתר ממשיך להתעדכן כרגיל דרך Cloudflare — פשוט לא תקבל יותר
   הודעות "נכשל".

### 1. מה צריך לעשות? — **כלום.**

אין מיגרציה, אין שינוי בלוחות בקרה, אין משתני סביבה. אחרי מיזוג ל־`main`
האתר מתעדכן לבד.

### 2. איך לבדוק (2 דקות, לא חובה)

1. פתח את האתר **בחלון גלישה בסתר** (כדי שהדפדפן "לא מכיר" אותך).
2. היכנס לעמוד הבית — אחרי שנייה נפתח ההסבר. לחץ "הבנתי".
3. עבור ל"גלה שירים" — נפתח ההסבר שלו. רענן — לא נפתח שוב.
4. לחץ על **"?"** בסרגל — ההסבר נפתח שוב.
5. **מפה בטלפון** → "סינון יוצרים" — הלוח מעל המקרא.
6. **שיר של מישהו אחר** → דרג → לחץ שוב על אותו כוכב — הדירוג בוטל.
7. **פרופיל של יוצר אחר** → כתוב ביקורת → פרסם — היא מופיעה מיד.

### 3. המשימות שלך — עדיין נדחות, לפי הסדר המומלץ

OT-6 (הרצת `m019` — 2–3 דק', מפעיל דירוגים ובאנר) → OT-2 (Google לכולם) →
OT-1 (מיילים) → OT-4 (חימום דומיין) → OT-3 (פרויקט בדיקות) → OT-5 (מפתח מפות,
אופציונלי). פירוט מלא ב־[לוח המצב](./docs/operational/status-board.md),
מדריכים ב־[`docs/operator-tasks/`](./docs/operator-tasks/).

---

## 🇬🇧 Installation guide — English

### 0. What's new

A first-visit "what's on this page" guide on 17 pages (he + en; bottom
sheet on phones), a Navbar "?" to reopen it, and a one-click opt-out.
Fixes: map filter panel above the legend; creator reviews show right after
publishing; song ratings can be removed (tap the same star / "remove"). The
always-failing GitHub Actions deploy is now manual-only — production
deploys through Cloudflare Workers Builds as before.

### 1. What to do — nothing. Merge to `main` = deploy.

### 2. Optional check

Incognito → home: the guide opens after ~1 s → "Got it" → `/songs` opens
its own → reload: not again → "?" reopens it.

### 3. Your deferred tasks (unchanged, recommended order)

OT-6 → OT-2 → OT-1 → OT-4 → OT-3 → OT-5 — see the status board.

---

## 📋 Verification checklist

- [ ] `package.json` version = `0.11.90`
- [ ] `npm test` = 403 pass / 16 skipped / 0 fail
- [ ] Map filter panel sits above the legend on a phone; a published review appears at once; tapping the same star removes a song rating
- [ ] `npx tsc --noEmit` = 0 errors
- [ ] First visit to a page opens its guide once; "?" reopens it; opt-out works
- [ ] GitHub Actions no longer runs the deploy workflow on push

---

*Related docs*: [`docs/changelog/v0-11-90.md`](./docs/changelog/v0-11-90.md).
