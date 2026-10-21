# INSTALL_GUIDE — gather-songs v0.11.119

**Version 0.11.119** | Focus: the open call on the map + role names in English. Nothing new to run.

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה חדש בגרסה הזאת

1. **🗺️ הקול הקורא במפה.**
   - בחלון שנפתח כשלוחצים על יוצר רואים את השירים שלו שיש להם קול קורא,
     ואת מי מחפשים בכל אחד. לחיצה על שם השיר פותחת אותו.
   - ברשימה ליד המפה כתוב "מחפשים: …" ליד מי שיש לו קול קורא.
   - בסינון של המפה יש אפשרות חדשה: "רק יוצרים עם קול קורא".
2. **🌐 תיקון: שמות תפקידים באנגלית.** באתר באנגלית, שמות התפקידים
   (Singer, Guitarist וכו') הופיעו בעברית במפה ובחיפוש שותפים. עכשיו הם
   באנגלית.
3. **ניגודיות.** הטקסט הסגול בחלון של יוצר במפה בהיר יותר, וקל יותר לקרוא אותו.

### 1. מה צריך לעשות? — **כלום חדש**

הקול הקורא במפה משתמש באותו קובץ SQL של OT-12 (`m025`). עד שתריץ אותו,
המפה נראית כמו קודם.

### 2. המשימות שלך — לפי הסדר המומלץ

OT-6 + OT-7 + OT-8 + OT-10 + OT-11 + OT-12 (+ OT-9 אם תרצה) — קבצי SQL, ~13 דק' ביחד → OT-2 →
OT-1 → OT-4 → OT-3 → OT-5. פירוט ב־[לוח המצב](./docs/operational/status-board.md).

---

## 🇬🇧 Installation guide — English

### 0. What's new
The map shows creators' open calls (popup box, list line, "only creators with an open call" filter). Role names on /en/map and /en/net are in English now. Better contrast in the map popup.

### 1. What to do — nothing new
The map uses OT-12's migration (m025); before it runs the map looks as before.

---

## 📋 Verification checklist

- [ ] `package.json` version = `0.11.119`
- [ ] `npm test` = 1001 pass / 16 skipped / 0 fail
- [ ] `npx tsc --noEmit` = 0 errors
- [ ] /en/net and /en/map: role names in English
- [ ] After m025 and an open call on a song: the creator's map popup lists it; the map filter "only creators with an open call" keeps them

---

*Related docs*: [`docs/changelog/v0-11-119.md`](./docs/changelog/v0-11-119.md) · [`CONTINUATION_PROMPT_v0.11.120.md`](./CONTINUATION_PROMPT_v0.11.120.md).
