# INSTALL_GUIDE — gather-songs v0.11.142

**Version 0.11.142** | Focus: BH-1b, finding "Behind the song". **Nothing new required** (OT-22 from 0.11.141 still unlocks the feature).

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה חדש בגרסה הזאת

**📖 איך מגיעים ל"מאחורי השיר":**

- **בטופס ההעלאה**: שורה מתחת לשדה המילים: "אחרי הפרסום אפשר לספר את הסיפור
  של השיר ולהסביר שורות…". אין שלב נוסף בטופס.
- **אחרי הפרסום**: לבעל השיר מופיע מתחת לנגן כרטיס "מה עומד מאחורי השיר?" עם
  כפתור "לכתוב את הסיפור". הכרטיס נעלם כשכותבים משהו, ו"לא עכשיו" מסתיר אותו
  לשיר הזה.
- **בעריכת שיר**: הקישור "למאחורי השיר" נמצא עכשיו מתחת לשדה המילים, במקום
  התיבה שהייתה בראש העמוד.
- **שיר בלי מילים, או שיר שמתנגן מ־YouTube / Suno / Spotify**: האתר לא מושך משם
  מילים. הסיפור עובד תמיד. כדי להסביר שורות צריך להקליד או להדביק את המילים
  בעריכת השיר, וזה כתוב עכשיו במקומות הנכונים.
- **גרסה למילים של כותב/ת**: מוצע רק הסיפור, כי ההסברים לשורות הם של הכותב/ת.

כל אלה מופיעים רק אחרי ש־`m033` רץ (OT-22).

### 1. מה צריך לעשות? — **כלום חדש**

אם עוד לא הרצת את `m033` (OT-22), זה עדיין מה שפותח את "מאחורי השיר":
[`docs/operator-tasks/OT-22-run-m033.md`](./docs/operator-tasks/OT-22-run-m033.md).

---

## 🇬🇧 English

- `BehindPrompt` (owner card under the player while empty), `BehindHint` under
  the lyrics in the upload and edit forms, `ownerLines()` messages for songs
  without lyrics / from links / of a writer's lyrics. No SQL.

---

## 📋 Verification checklist

- [ ] `package.json` version = `0.11.142`
- [ ] `npm run lint` = 0 errors; `npm test` = 1381 pass / 16 skipped / 0 fail
- [ ] `npx tsc --noEmit` = 0 errors; `npm run build` passes
- [ ] after OT-22: publish a song → the card under the player; "Not now" hides it; the edit page shows the link under the lyrics

---

*Related docs*: [`docs/changelog/v0-11-142.md`](./docs/changelog/v0-11-142.md) · [`docs/design/song-behind.md`](./docs/design/song-behind.md) · [`CONTINUATION_PROMPT_v0.11.143.md`](./CONTINUATION_PROMPT_v0.11.143.md).
