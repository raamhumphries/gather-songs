# INSTALL_GUIDE — gather-songs v0.11.95

**Version 0.11.95** | Focus: upload by member type + only links that play + upload form fixes (U-5b) + phone mini player (S-5). One new deferred operator task (OT-10).

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה חדש בגרסה הזאת

1. **📝 העלאה לפי סוג היוצר/ת** — הטופס מתחיל ב"מה מעלים?":
   - **שיר עם הקלטה** — קובץ שמע או קישור. בלי משהו שמתנגן אי אפשר להמשיך (והטופס
     מציע לבחור "מילים בלבד").
   - **מילים בלבד** — לכותבים: רק מילים (חובה), בלי שמע, אפשר תמונה.
   - **גרסה למילים של כותב/ת** — למפיקים ומוזיקאים: מחפשים את המילים לפי שם השיר
     (או מדביקים קישור לעמוד השיר) ומעלים את הגרסה. בעמוד הגרסה מופיעות המילים
     עם "מילים: [הכותב/ת] · מתוך [השיר]", בעמוד המילים — "גרסאות למילים האלה",
     והכותב/ת מקבל/ת התראה. **האפשרות הזאת מופיעה רק אחרי OT-10** (למטה).
2. **🔗 רק קישורים שמתנגנים** — בהעלאה, בעריכת שיר ובגרסאות: קישור של YouTube,
   Spotify או Suno שלא יתנגן נחסם, ומתחת לשדה כתוב מה לעשות. למשל: קישור לרשימת
   השמעה, קישור מקוצר של Spotify או של Suno (suno.com/s/…), עמוד אמן, או **סרטון
   YouTube שבעליו חסם ניגון מחוץ ל־YouTube**. קישורים שכבר שמורים באתר בצורות
   כמו YouTube Shorts או Spotify עם intl-he — מתחילים להתנגן עכשיו.
3. **🐞 טופס העלאת השיר — 6 תיקונים** (הבעיות שהפיצול בגרסה הקודמת חשף):
   - אם השיר נשמר אבל **קובץ השמע או התגיות לא עלו** — מופיעה הודעה "השיר נשמר,
     אבל לא הכול עלה" עם קישור לשיר. קודם זה עבר בשקט והשיר נשמר בלי שמע בלי
     שאיש ידע.
   - אם השמירה נכשלה — **תמונת העטיפה שכבר עלתה נמחקת** (קודם נשארה באחסון לתמיד).
   - בשלב הסיכום **הז'אנר מוצג בשפת העמוד** (באנגלית הוא הופיע בעברית).
   - **רווחים מיותרים** בשם השיר ובקישורי YouTube / Spotify מנוקים לפני השמירה.
   - שגיאה על תמונה לא תקינה **נעלמת** כשבוחרים תמונה תקינה; אפשר לבחור שוב
     את אותו קובץ.
   - כפתורי השלבים (1-2-3) **נקראים נכון בקורא מסך** ("שלב 2 מתוך 3: מדיה").
4. **🎵 נגן קטן בטלפון** — בעמוד השיר, אחרי שלוחצים "נגן" וגוללים למטה (למילים,
   להפקה), מופיע נגן קטן בתחתית המסך: נגן/השהה, פס התקדמות, זמן, כפתור חזרה
   לנגן המלא, וסגירה. רק בטלפון ובטאבלט, ורק לקובץ שמע שהועלה לאתר (נגני
   YouTube / Spotify / Suno שייכים לאתרים אחרים ואי אפשר לשלוט בהם מבחוץ — ולכן
   בשירים כאלה הוא לא מופיע בכלל).
5. **🐞 2 תיקונים בנגן של עמוד השיר** — אורך השיר לפעמים נתקע על "--:--", והזמן
   הוצג כמו "0:2.200753" במקום "0:02".

### 1. מה צריך לעשות? — **כלום עכשיו.**

משימה חדשה **OT-10** (2 דקות, [מדריך](./docs/operator-tasks/OT-10-run-m023.md)):
קובץ SQL אחד שפותח את "גרסה למילים של כותב/ת". בלעדיו — כל השאר עובד, והאפשרות
פשוט לא מופיעה.

### 2. המשימות שלך — עדיין נדחות, לפי הסדר המומלץ

OT-6 + OT-7 + OT-8 + OT-10 (+ OT-9 אם תרצה) — קבצי SQL, ~9 דק' ביחד → OT-2 → OT-1 →
OT-4 → OT-3 → OT-5. פירוט ב־[לוח המצב](./docs/operational/status-board.md).

---

## 🇬🇧 Installation guide — English

### 0. What's new

Upload starts with "what are you uploading?" (lyrics only / song with a
recording / a version of a writer's lyrics — the last needs m023, OT-10).
Links that won't play (incl. YouTube videos that block embedding) are refused
with what-to-do messages in the upload, edit and versions forms; stored links
in more shapes now play. Upload form: failures after the song is saved (audio, tags) are reported and
shown with a link instead of passing silently; a cover from a failed save is
removed; genre localised on step 3; title / links trimmed; stale cover error
cleared; accessible step dots (U-5b). Song page: a mini player docked to the
bottom on phones while listening (S-5); duration no longer stuck at "--:--";
whole-second times.

### 1. What to do — nothing now. New deferred OT-10 (run `m023`) unlocks versions of a writer's lyrics.

---

## 📋 Verification checklist

- [ ] `package.json` version = `0.11.95`
- [ ] `npm test` = 657 pass / 16 skipped / 0 fail
- [ ] `npx tsc --noEmit` = 0 errors
- [ ] On a phone: a song with an uploaded file → play → scroll down → the mini
      player appears at the bottom; the arrow brings you back to the player
- [ ] Upload: "מה מעלים?" shows two choices (three after OT-10); a `suno.com/s/…`
      link shows a what-to-do message and blocks "הבא"
- [ ] The player shows the song length (not "--:--") and times like "0:02"

---

*Related docs*: [`docs/changelog/v0-11-95.md`](./docs/changelog/v0-11-95.md) · [`CONTINUATION_PROMPT_v0.11.96.md`](./CONTINUATION_PROMPT_v0.11.96.md).
