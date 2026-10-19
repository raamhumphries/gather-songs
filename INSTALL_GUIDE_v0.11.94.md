# INSTALL_GUIDE — gather-songs v0.11.94

**Version 0.11.94** | Focus: Hebrew copy review + "the song's journey" + upload form split. Claude-only release (one new optional operator task, OT-9).

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה חדש בגרסה הזאת

1. **🔤 תיקוני עברית בכל האתר** — בעקבות "מגיבורים" שמצאת עברנו על כל 1,440
   הטקסטים באתר:
   - **63 טקסטים** תוקנו: מילים שלא קיימות ("מגיבורים" ← "מבצעים", "לעלוב" ←
     "להעליב"), תרגומים מילוליים מאנגלית ("לדקור מיקום" ← "לסמן מיקום", "מצב
     מוחלש" ← "מושתק", "נוצר עם אהבה" ← "נוצר באהבה"), התאמה במין ובמספר.
   - **28 פעמים "לחצ/י" / "כתב/י"** ← "לחץ/י" / "כתוב/י".
   - **6 שמות תפקידים**: "ערכאי/ת" ← "מעבד/ת", "תופף/ת" ← "מתופף/ת", "בוקר/ת
     הופעות" ← "סוכן/ת הופעות", "מצלם/ת קליפ" ← "צלם/ת קליפ", "שותפ/ה לכתיבה" ←
     "שותף/ה לכתיבה", "מנגן/ית תווים" ← "מנגן/ת מתווים".
     פרופילים שכבר שמרו את הכתיב הישן — מוצגים ומסוננים אוטומטית עם הכתיב החדש.
   - בדיקה אוטומטית מוודאת שהשגיאות האלה לא יחזרו.
   - **מצאת עוד משהו?** צלם או העתק — אני מוסיף לבדיקה ומתקן.
2. **🎵 "המסע של השיר"** — בעמודת הגרסאות יש מתג "רשימה / המסע של השיר": ציר
   זמן מהישן לחדש — הגרסה המקורית לפי תאריך ההעלאה, וכל גרסה לפי תאריך
   ההקלטה. (רואים את זה כשיש גרסאות — אחרי OT-8.)
3. **✂️ סדר בקוד** — טופס העלאת השיר פוצל ל־7 קבצים קטנים (730 ← 74 שורות),
   עם 20 בדיקות שמוודאות שהוא עובד בדיוק כמו קודם. הפיצול חשף 6 בעיות קטנות
   בטופס — רשומות לגרסה הבאה.
4. **📋 קובץ המשך לצ'אט חדש** — `CONTINUATION_PROMPT_v0.11.95.md` בתיקייה
   הראשית. בצ'אט חדש פשוט כתוב: **"המשך מ־CONTINUATION_PROMPT_v0.11.95.md"**.

### 1. מה צריך לעשות? — **כלום.**

משימה חדשה אופציונלית **OT-9** (דקה, [מדריך](./docs/operator-tasks/OT-9-run-m022.md))
מיישרת את הכתיב הישן במסד. האתר כבר עובד נכון גם בלעדיה.

### 2. המשימות שלך — עדיין נדחות, לפי הסדר המומלץ

OT-6 + OT-7 + OT-8 (+ OT-9 אם תרצה) — קבצי SQL, ~7 דק' ביחד → OT-2 → OT-1 →
OT-4 → OT-3 → OT-5. פירוט ב־[לוח המצב](./docs/operational/status-board.md).

---

## 🇬🇧 Installation guide — English

### 0. What's new

Hebrew copy review (63 strings, 28 slash-imperatives, 6 role names with
aliases for stored data + guard test), "the song's journey" timeline view of
versions (S-3), the UploadSongForm split (C-6, 20 lock tests), and a
handoff prompt for a new chat.

### 1. What to do — nothing. Optional OT-9 (run `m022`) cleans old role spellings in stored data.

---

## 📋 Verification checklist

- [ ] `package.json` version = `0.11.94`
- [ ] `npm test` = 571 pass / 16 skipped / 0 fail
- [ ] `npx tsc --noEmit` = 0 errors
- [ ] About page: "מבצעים" (no "מגיבורים"); map help: "לסמן" (no "לדקור")
- [ ] A profile with an old role spelling shows the new one

---

*Related docs*: [`docs/changelog/v0-11-94.md`](./docs/changelog/v0-11-94.md) · [`CONTINUATION_PROMPT_v0.11.95.md`](./CONTINUATION_PROMPT_v0.11.95.md).
