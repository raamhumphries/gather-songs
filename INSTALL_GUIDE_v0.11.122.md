# INSTALL_GUIDE — gather-songs v0.11.122

**Version 0.11.122** | Focus: the map, fixed for good — filters, legend, no tile basemap (+ see-through glass across the site). Nothing required.

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה חדש בגרסה הזאת

1. **🪟 המשטחים ה"זכוכיתיים" חזרו להיות מטושטשים — בכל האתר.** מאז השדרוג
   ל־Next.js 16 (גרסה 0.11.112) הם היו כמעט שקופים. הסיבה: שתי שורות CSS
   בסדר הפוך, וכלי הבנייה החדש השאיר רק את השורה שכרום לא מבין. תוקן, ונוספה
   בדיקה שתתפוס את זה אם זה יחזור.
2. **🗺️ הסינון במפה — תיקון מהשורש.**
   - **כל מה שצף על המפה** (סינון, מקרא, חיפוש, כפתורים) **כמעט אטום**,
     וקריא על כל רקע.
   - **בטלפון:** הסינון נפתח כחלון שעולה מלמטה, מחוץ למפה, עם כפתור
     "הצגת N יוצרים".
   - **במחשב:** החלונית נשארת בתוך גבולות המפה וגוללת בפנים.
   - **כשהסינון פתוח, שאר הדברים על המפה מוסתרים** (חיפוש, מקרא, כפתורי
     המיקום שלי), כך ששום דבר לא עולה עליו.
   - **"בחירת נקודה על המפה"** סוגרת את הסינון כדי שאפשר יהיה ללחוץ על המפה,
     ואחרי הבחירה הוא נפתח שוב.
   - **המקרא עבר אל מתחת למפה**, ולכן הוא גלוי תמיד, גם בזמן סינון.
3. **🗺️ בלי מפת בסיס** (ביקשת). במקום אריחי מפה רואים:
   - רקע כהה (הים);
   - קו חוף, יבשה מול ים, בלי גבולות מדיניים;
   - שמות הערים הגדולות, ועוד ערים כשמתקרבים.

   הכול מגיע עם האתר, בלי שירות מפות חיצוני, כך שאין מה שייפול ואין צורך
   במפתח. **OT-5 כבר לא נחוץ.** המרחקים מחושבים מהמיקום האמיתי כמו קודם,
   והסינון לפי מרחק עובד בדיוק אותו דבר.

### 1. מה צריך לעשות? — **כלום**

אין קובץ SQL ואין הגדרות. אפשר לבדוק בטלפון ובמחשב: `gather-songs.com/map` → "סינון יוצרים".

### 2. המשימות שלך — לפי הסדר המומלץ

OT-6 + OT-7 + OT-8 + OT-10 + OT-11 + OT-12 + OT-13 + OT-14 (+ OT-9 אם תרצה) — קבצי SQL, ~17 דק' ביחד → OT-2 →
OT-1 → OT-4 → OT-3. פירוט ב־[לוח המצב](./docs/operational/status-board.md).

---

## 🇬🇧 Installation guide — English

### 0. What's new
Glass surfaces were see-through site-wide since Next 16 (the CSS pipeline dropped the unprefixed `backdrop-filter`); fixed, with a guard test. The map's filters now own the map while open: a bottom sheet on phones, a panel inside the map on computers, the other overlays hidden; picking a point closes and reopens them; everything over the map is near-opaque. The legend sits under the map. No tile basemap: a coastline (Natural Earth) and city names shipped with the site — no tile provider or key (OT-5 no longer needed); distances still come from the coordinates.

### 1. What to do — nothing

---

## 📋 Verification checklist

- [ ] `package.json` version = `0.11.122`
- [ ] `npm test` = 1048 pass / 16 skipped / 0 fail
- [ ] `npx tsc --noEmit` = 0 errors
- [ ] /map on a phone: "סינון יוצרים" opens a sheet from the bottom; nothing shows through it
- [ ] /map on a computer: the panel stays inside the map; search and pin buttons are hidden while it's open; the legend under the map stays
- [ ] /map: no map tiles — coastline + city names; the distance filter still counts by real distance

---

*Related docs*: [`docs/changelog/v0-11-122.md`](./docs/changelog/v0-11-122.md) · [`CONTINUATION_PROMPT_v0.11.123.md`](./CONTINUATION_PROMPT_v0.11.123.md).
