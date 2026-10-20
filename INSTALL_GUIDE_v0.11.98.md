# INSTALL_GUIDE — gather-songs v0.11.98

**Version 0.11.98** | Focus: map fix (base map vanished when filtering by location) + CreatorMap split (C-8). Claude-only release.

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה חדש בגרסה הזאת

1. **🗺️ תיקון — המפה כבר לא נעלמת כשמסננים לפי מיקום** (מה שדיווחת). בדקתי: זה
   באג ישן שהיה גם באתר החי, ולא נגרם מהפיצול, ולכן "להחזיר למה שהיה" לא היה עוזר.
   הסיבה: כשמבקר לחץ "בחר/י נקודה על המפה", חלק מהקוד דרס את ההגדרות של המפה עצמה
   (כולל הצבע הכהה) והשכבה נעלמה. תיקנתי, ובדקתי בדפדפן — המפה נשארת. נוספה בדיקה
   אוטומטית שהבאג לא יחזור.
2. **🗺️ תיקון — הסמנים כבר לא "נעלמים" אחרי סינון** (מה שדיווחת). בדקתי: הסמנים לא
   נמחקו — הם פשוט היו מחוץ לחלק של המפה שעל המסך (למשל: הגדלת על הדרום, והתוצאה
   בחיפה). מאז גרסה 0.11.42 המפה בכוונה לא זזה בזמן סינון (כדי שלא תהבהב כשמזיזים
   את סרגל המרחק). עכשיו: אם **אף** תוצאה לא נראית — המפה זזה אליהן לבד; אם לפחות
   אחת נראית — המפה נשארת במקום.
3. **✂️ סדר בקוד — עמוד המפה**: הקובץ של המפה פוצל — 753 ← 442 שורות + 5 קבצים
   קטנים. לפני הפיצול נכתבו 17 בדיקות שמוודאות שהמפה עובדת **בדיוק** כמו קודם
   (סינון לפי תגיות ומרחק, הוספה והסרה של המיקום שלך, חיפוש מקום, הוספה לצוות),
   והן עוברות גם אחרי. **למשתמשים לא משתנה כלום.**
4. **השוואה בין גרסאות** — בחרת בעיצוב ב׳ (מתג א׳/ב׳); נבנה בגרסה הבאה.

### 1. מה צריך לעשות? — **כלום.**

### 2. המשימות שלך — עדיין נדחות, לפי הסדר המומלץ

OT-6 + OT-7 + OT-8 + OT-10 (+ OT-9 אם תרצה) — קבצי SQL, ~9 דק' ביחד → OT-2 →
OT-1 → OT-4 → OT-3 → OT-5. פירוט ב־[לוח המצב](./docs/operational/status-board.md).

---

## 🇬🇧 Installation guide — English

### 0. What's new
Fix: the base map no longer vanishes in "pick a point" mode (§0.11.98-A). `CreatorMap.tsx` split (753 → 442 lines) behind a behaviour lock.

### 1. What to do — nothing.

---

## 📋 Verification checklist

- [ ] `package.json` version = `0.11.98`
- [ ] `npm test` = 706 pass / 16 skipped / 0 fail
- [ ] `npx tsc --noEmit` = 0 errors
- [ ] /map, signed out → סינון → "בחר/י נקודה על המפה" → the base map stays visible
- [ ] /map → zoom into one area → filter by a tag found elsewhere → the map moves to the results
- [ ] /map → filters, distance and "place my pin" work as before

---

*Related docs*: [`docs/changelog/v0-11-98.md`](./docs/changelog/v0-11-98.md) · [`CONTINUATION_PROMPT_v0.11.99.md`](./CONTINUATION_PROMPT_v0.11.99.md).
