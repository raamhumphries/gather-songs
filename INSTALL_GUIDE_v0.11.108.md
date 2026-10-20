# INSTALL_GUIDE — gather-songs v0.11.108

**Version 0.11.108** | Focus: U-5 sweep of data pages — "@username" direction + creator-only listening mode. Claude-only release.

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה חדש בגרסה הזאת

1. **🔍 בדיקה של העמודים עם תוכן:** עמוד שיר, פרופיל, תיבת הודעות ואזור אישי —
   עם נתונים לדוגמה (שמות ארוכים, טקסטים ארוכים, קישורים), בעברית ובאנגלית, בטלפון
   ובמחשב. הכול תקין, חוץ מדבר אחד:
2. **🔤 שם המשתמש הוצג הפוך:** בראש שיחה בתיבת ההודעות ובכרטיסים בעמוד "חפש
   שותפים" הופיע "dana@" במקום "@dana". תוקן. בפרופיל, שם המשתמש עכשיו מיושר מתחת
   לשם (לפני זה הוא היה בצד השני). נוספה בדיקה שתתפוס את זה בכל מקום באתר.
3. **🎧 מצב האזנה מהפרופיל (תיקון למה שדיווחת):** בפרופיל של יוצר יש עכשיו כפתור
   "האזנה לשירים" ליד כותרת השירים — הוא פותח את הנגן עם **רק השירים של אותו
   יוצר**. בעמוד שיר, הקישור ליד "עוד של…" מוביל לשם ("האזנה לשירים של…"),
   והקישור ליד "בסגנון דומה" פותח את מצב ההאזנה בעמוד השירים.

### 1. מה צריך לעשות? — **כלום.**

### 2. המשימות שלך — עדיין נדחות, לפי הסדר המומלץ

OT-6 + OT-7 + OT-8 + OT-10 (+ OT-9 אם תרצה) — קבצי SQL, ~9 דק' ביחד → OT-2 →
OT-1 → OT-4 → OT-3 → OT-5. פירוט ב־[לוח המצב](./docs/operational/status-board.md).

---

## 🇬🇧 Installation guide — English

### 0. What's new
U-5 sweep of the song / profile / inbox / dashboard components with sample data (he/en × 390/1280): clean except the "@username" direction in the inbox header and /net cards (§0.11.108-A), fixed with a static guard test. Reported fix: listening mode from a creator's profile plays only their songs (§0.11.108-B).

### 1. What to do — nothing.

---

## 📋 Verification checklist

- [ ] `package.json` version = `0.11.108`
- [ ] `npm test` = 859 pass / 16 skipped / 0 fail
- [ ] `npx tsc --noEmit` = 0 errors
- [ ] /inbox (Hebrew) → conversation header shows "@name"; /net cards show "@name"; profile "@name" sits under the name

---

*Related docs*: [`docs/changelog/v0-11-108.md`](./docs/changelog/v0-11-108.md) · [`CONTINUATION_PROMPT_v0.11.109.md`](./CONTINUATION_PROMPT_v0.11.109.md).
