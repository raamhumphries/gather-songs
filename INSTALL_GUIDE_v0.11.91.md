# INSTALL_GUIDE — gather-songs v0.11.91

**Version 0.11.91** | Focus: song play counter + checklist split and fixes. Claude-only release (one new optional operator task, deferred).

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה חדש בגרסה הזאת

1. **🎧 מונה השמעות לשירים.** עד היום המונה היה תקוע על 0 — אף אחד לא היה
   מורשה להגדיל אותו. עכשיו כשמישהו מנגן שיר בנגן של האתר (או במצב האזנה)
   זה נספר, פעם אחת לכל שיר בכל ביקור. בעמוד השיר יופיע "N השמעות באתר".
   - **זה יתחיל לעבוד רק אחרי OT-7** (הרצת `m020`, כ־2 דקות). עד אז המונה
     פשוט לא מוצג, ושום דבר אחר לא משתנה.
   - נגנים מוטמעים של YouTube / Spotify / Suno בעמוד השיר לא מדווחים לנו
     מתי לוחצים עליהם, אז שם זה לא נספר. במצב האזנה — כן.
2. **🐞 שלושה תיקונים ברשימת ההפקה של שיר:**
   - **"הערות פנימיות"** הוצגו עד היום לכל מי שנכנס לשיר. עכשיו רק אתה
     (בעל השיר) רואה אותן. ⚠️ עדיין לא לשמור שם מידע רגיש — הסתרה מלאה
     דורשת מיגרציה (F-5, נדחה).
   - הודעת שגיאה כשהזזת שורה למעלה/למטה ונכשל — נמחקה מיד; עכשיו מוצגת.
   - תפקידים (מפיק/ה, מעצב/ת…) מוצגים באנגלית למי שגולש באנגלית.
3. **✂️ סדר בקוד.** הקובץ הגדול ביותר בפרויקט (958 שורות) פוצל ל־6 קבצים
   קטנים, עם 19 בדיקות שמוודאות שהכול עובד בדיוק כמו קודם.

### 1. מה צריך לעשות? — **כלום.**

אחרי מיזוג ל־`main` האתר מתעדכן לבד. משימה חדשה **OT-7** נוספה ללוח המצב
(נדחית, מתי שתרצה — הכי נוח יחד עם OT-6):
[מדריך OT-7](./docs/operator-tasks/OT-7-run-m020.md).

### 2. איך לבדוק (דקה, לא חובה)

1. היכנס לשיר **שלך** שיש לו רשימת הפקה עם הערה → ההערה מופיעה.
2. פתח את אותו שיר **בחלון גלישה בסתר** → ההערה לא מופיעה.

### 3. המשימות שלך — עדיין נדחות, לפי הסדר המומלץ

OT-6 + OT-7 (שני קבצי SQL, ~5 דק' ביחד) → OT-2 → OT-1 → OT-4 → OT-3 → OT-5.
פירוט מלא ב־[לוח המצב](./docs/operational/status-board.md).

---

## 🇬🇧 Installation guide — English

### 0. What's new

Song play counter: the site's own player and Listening Mode count a play once
per song per session through `record_song_play` (`m020`). It only works after
the operator runs m020 (OT-7, deferred); until then it stays hidden.
`SongProductionChecklist.tsx` was split behind 19 behaviour-lock tests. Fixes
the split surfaced: "internal notes" were visible to every visitor (now
owner-only on the page; API-level privacy is F-5), the reorder error was
wiped before showing, and roles weren't translated.

### 1. What to do — nothing. Merge to `main` = deploy. OT-7 is optional and deferred.

### 2. Optional check

Your own song with a checklist note → the note shows; the same song in a
private window → no note.

---

## 📋 Verification checklist

- [ ] `package.json` version = `0.11.91`
- [ ] `npm test` = 437 pass / 16 skipped / 0 fail
- [ ] `npx tsc --noEmit` = 0 errors
- [ ] Checklist notes visible to the owner only
- [ ] (after OT-7) playing a song with an uploaded file → "1 play on the site"

---

*Related docs*: [`docs/changelog/v0-11-91.md`](./docs/changelog/v0-11-91.md).
