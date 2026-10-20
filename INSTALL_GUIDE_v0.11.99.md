# INSTALL_GUIDE — gather-songs v0.11.99

**Version 0.11.99** | Focus: compare two versions of a song (S-4, design ב׳). Claude-only release.

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה חדש בגרסה הזאת

1. **🎵 השוואה בין שתי גרסאות** — העיצוב שבחרת (ב׳). בעמוד חדש יש נגן אחד עם מתג
   גדול א׳/ב׳. לוחצים על הצד השני, והשיר ממשיך **מאותה שנייה** בגרסה השנייה.
   כך שומעים בדיוק מה השתנה בין הדמו לגרסה האקוסטית, למשל.
   - יש שתי רשימות לבחירת הגרסאות (א׳ ו־ב׳), צורת גל, ושורה שאומרת מה מתנגן עכשיו
     (שם · סוג · תאריך).
   - **מופיע רק כשזה עובד:** הכפתור "השוואה בין גרסאות" מופיע מתחת לרשימת הגרסאות
     רק אם לשיר יש לפחות שתי גרסאות עם קובץ שמע שהועלה לאתר. גרסאות מ־YouTube,
     Spotify או Suno לא נכנסות להשוואה, ובלי שתי גרסאות כאלה הכפתור לא מופיע בכלל.
   - בדקתי בדפדפן עם שני קבצי שמע אמיתיים, והמעבר המשיך בדיוק מאותה שנייה.
2. **"פרסומת" בקישור התצוגה המקדימה** (מה ששאלת): זו לא פרסומת באתר שלך. זה חלון
   של Netlify עצמה, שמופיע רק בקישורי התצוגה המקדימה (`deploy-preview-…netlify.app`),
   לא באתר האמיתי gather-songs.com, ולא בקוד שלנו. אפשר לכבות אותו בהגדרות Netlify
   (Deploy Previews → Netlify Drawer).

### 1. מה צריך לעשות? — **כלום.**

ההשוואה תופיע מעצמה ברגע שיהיו לשיר גרסאות. גרסאות צריכות את משימה OT-8
(קובץ SQL אחד ב־Supabase), שעדיין נדחית לפי בקשתך.

### 2. המשימות שלך — עדיין נדחות, לפי הסדר המומלץ

OT-6 + OT-7 + OT-8 + OT-10 (+ OT-9 אם תרצה) — קבצי SQL, ~9 דק' ביחד → OT-2 →
OT-1 → OT-4 → OT-3 → OT-5. פירוט ב־[לוח המצב](./docs/operational/status-board.md).

---

## 🇬🇧 Installation guide — English

### 0. What's new
Compare two versions (S-4, design ב׳): `/songs/[id]/compare?a=&b=` — one player with an A/B switch that carries on from the same second. Shown only when two listen items have uploaded audio files.

### 1. What to do — nothing.

---

## 📋 Verification checklist

- [ ] `package.json` version = `0.11.99`
- [ ] `npm test` = 723 pass / 16 skipped / 0 fail
- [ ] `npx tsc --noEmit` = 0 errors
- [ ] A song with no versions, or only YouTube / Spotify / Suno versions → no "השוואה בין גרסאות" entry
- [ ] (after OT-8) a song with two versions that have uploaded files → the entry shows; play A, press ב׳ → B continues from the same second
- [ ] /songs/<id>/compare on a song that can't compare → back to the song page

---

*Related docs*: [`docs/changelog/v0-11-99.md`](./docs/changelog/v0-11-99.md) · [`CONTINUATION_PROMPT_v0.11.100.md`](./CONTINUATION_PROMPT_v0.11.100.md).
