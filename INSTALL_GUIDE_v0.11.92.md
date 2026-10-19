# INSTALL_GUIDE — gather-songs v0.11.92

**Version 0.11.92** | Focus: new song page (S-1, the "combined" layout). Claude-only release.

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה חדש בגרסה הזאת

**🎵 עמוד שיר חדש** — "המשולב" שבחרת מלוח העיצוב:

1. **פס עליון** — עטיפה, שם השיר, היוצר/ת, תאריך העלאה, השמעות, תגיות שלב
   וחוזה, וכפתורי **שמירה**, **שיתוף** ו**דירוג** (ועריכה — רק לך על השירים שלך).
2. **בצד אחד — "איך להאזין"**: כל מקור של השיר הוא כרטיס — ההקלטה שהועלתה,
   Suno, YouTube, Spotify. לחיצה מחליפה את מה שבנגן. בטלפון הכרטיסים בשורה
   שגוללים הצידה, ממש מתחת לנגן.
   - 🐞 תיקון בדרך: שיר עם קובץ **וגם** קישור YouTube הציג עד היום רק את
     הווידאו — הקובץ לא היה אפשר לנגן. עכשיו בוחרים.
3. **במרכז** — הנגן, כפתור ההורדה, ולשוניות: **מילים · הפקה · הצעות**.
4. **בצד השני**:
   - **היוצר/ת** עם "שלח הודעה" ו"לפרופיל".
   - **מי עובד/ת על השיר** — האנשים שהוספת לרשימת ההפקה, עם התפקיד שלהם.
     (רשימה ריקה? למבקרים זה מוסתר; לך מופיע הסבר איך למלא.)
   - **על השיר** — התיאור והתגיות.
   - **"רוצים לעבוד על השיר?"** — סוג החוזה והשלב, וכפתור הודעה ליוצר/ת.
   - **להמשיך להאזין** — עוד שירים שלך, ושירים בסגנון דומה (אותו ז'אנר, ואז
     תגיות משותפות) של יוצרים אחרים.

**מה עוד לא**: גרסאות אמיתיות (דמו / אקוסטית / רמיקס, לכל אחת צוות משלה) —
זו הגרסה הבאה, 0.11.93, והיא תצטרך ממך קובץ SQL אחד (עם מדריך). "שירה יחד",
אקורדים ונגן קטן בתחתית המסך — בהמשך. הכל ב־[תכנון עמוד השיר](./docs/design/song-page.md).

### 1. מה צריך לעשות? — **כלום.**

אין מיגרציה. אחרי מיזוג ל־`main` האתר מתעדכן לבד.

### 2. איך לבדוק (2 דקות, לא חובה)

1. פתח שיר שלך שיש לו גם קובץ וגם קישור (YouTube / Suno) — בצד יש כרטיס לכל
   אחד; לחיצה מחליפה את הנגן.
2. בטלפון — הנגן, ומתחתיו שורת "איך להאזין".
3. אצל שיר של מישהו אחר — "שלח הודעה" ו"רוצים לעבוד על השיר?".
4. הוסף אדם לרשימת ההפקה (לשונית "הפקה") עם תפקיד — הוא מופיע ב"מי עובד/ת על השיר".

### 3. המשימות שלך — עדיין נדחות, לפי הסדר המומלץ

OT-6 + OT-7 (שני קבצי SQL, ~5 דק' ביחד) → OT-2 → OT-1 → OT-4 → OT-3 → OT-5.
פירוט מלא ב־[לוח המצב](./docs/operational/status-board.md).

---

## 🇬🇧 Installation guide — English

### 0. What's new

The new song page (S-1): a hero band (cover, title, creator, date, plays,
badges, save / share / rating), "ways to listen" (uploaded file / Suno /
YouTube / Spotify — `?v=` picks what the player shows; a YouTube link no
longer hides the uploaded file), the player with lyrics / production /
suggestions tabs, and a side panel with the creator, the team from the
production checklist, about, a collaborate CTA and keep-listening lists.
Real per-song versions are next (0.11.93, one migration for the operator).

### 1. What to do — nothing. Merge to `main` = deploy.

### 2. Optional check

A song with a file and a YouTube link shows two cards; clicking switches the
player. On a phone, "ways to listen" sits right under the player.

---

## 📋 Verification checklist

- [ ] `package.json` version = `0.11.92`
- [ ] `npm test` = 471 pass / 16 skipped / 0 fail
- [ ] `npx tsc --noEmit` = 0 errors
- [ ] Song page: hero, ways to listen (`?v=`), tabs, side panel; phone order hero → player → ways to listen → tabs

---

*Related docs*: [`docs/changelog/v0-11-92.md`](./docs/changelog/v0-11-92.md) · [`docs/design/song-page.md`](./docs/design/song-page.md).
