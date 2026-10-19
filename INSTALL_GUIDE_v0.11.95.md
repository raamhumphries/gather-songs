# INSTALL_GUIDE — gather-songs v0.11.95

**Version 0.11.95** | Focus: upload form fixes (U-5b) + phone mini player on the song page (S-5). Claude-only release.

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה חדש בגרסה הזאת

1. **🐞 טופס העלאת השיר — 6 תיקונים** (הבעיות שהפיצול בגרסה הקודמת חשף):
   - אם השיר נשמר אבל **קובץ השמע או התגיות לא עלו** — מופיעה הודעה "השיר נשמר,
     אבל לא הכול עלה" עם קישור לשיר. קודם זה עבר בשקט והשיר נשמר בלי שמע בלי
     שאיש ידע.
   - אם השמירה נכשלה — **תמונת העטיפה שכבר עלתה נמחקת** (קודם נשארה באחסון לתמיד).
   - בשלב הסיכום **הז'אנר מוצג בשפת העמוד** (באנגלית הוא הופיע בעברית).
   - **רווחים מיותרים** בשם השיר ובקישורי YouTube / Spotify מנוקים לפני השמירה.
   - שגיאה על תמונה לא תקינה **נעלמת** כשבוחרים תמונה תקינה; אפשר לבחור שוב
     את אותו קובץ.
   - כפתורי השלבים (1-2-3) **נקראים נכון בקורא מסך** ("שלב 2 מתוך 3: מדיה").
2. **🎵 נגן קטן בטלפון** — בעמוד השיר, אחרי שלוחצים "נגן" וגוללים למטה (למילים,
   להפקה), מופיע נגן קטן בתחתית המסך: נגן/השהה, פס התקדמות, זמן, כפתור חזרה
   לנגן המלא, וסגירה. רק בטלפון ובטאבלט, ורק לקובץ שמע שהועלה לאתר (נגני
   YouTube / Spotify / Suno שייכים לאתרים אחרים ואי אפשר לשלוט בהם מבחוץ).
3. **🐞 2 תיקונים בנגן של עמוד השיר** — אורך השיר לפעמים נתקע על "--:--", והזמן
   הוצג כמו "0:2.200753" במקום "0:02".

### 1. מה צריך לעשות? — **כלום.**

### 2. המשימות שלך — עדיין נדחות, לפי הסדר המומלץ

OT-6 + OT-7 + OT-8 (+ OT-9 אם תרצה) — קבצי SQL, ~7 דק' ביחד → OT-2 → OT-1 →
OT-4 → OT-3 → OT-5. פירוט ב־[לוח המצב](./docs/operational/status-board.md).

---

## 🇬🇧 Installation guide — English

### 0. What's new

Upload form: failures after the song is saved (audio, tags) are reported and
shown with a link instead of passing silently; a cover from a failed save is
removed; genre localised on step 3; title / links trimmed; stale cover error
cleared; accessible step dots (U-5b). Song page: a mini player docked to the
bottom on phones while listening (S-5); duration no longer stuck at "--:--";
whole-second times.

### 1. What to do — nothing.

---

## 📋 Verification checklist

- [ ] `package.json` version = `0.11.95`
- [ ] `npm test` = 590 pass / 16 skipped / 0 fail
- [ ] `npx tsc --noEmit` = 0 errors
- [ ] On a phone: a song with an uploaded file → play → scroll down → the mini
      player appears at the bottom; the arrow brings you back to the player
- [ ] The player shows the song length (not "--:--") and times like "0:02"

---

*Related docs*: [`docs/changelog/v0-11-95.md`](./docs/changelog/v0-11-95.md) · [`CONTINUATION_PROMPT_v0.11.96.md`](./CONTINUATION_PROMPT_v0.11.96.md).
