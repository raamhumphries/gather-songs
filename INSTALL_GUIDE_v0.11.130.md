# INSTALL_GUIDE — gather-songs v0.11.130

**Version 0.11.130** | Focus: the rights record, R-2 — free external timestamps and "download the record". **One SQL file (OT-17), after OT-16 — whenever you like.**

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה חדש בגרסה הזאת

**🕰️ אישורי זמן חיצוניים לתיעוד הזכויות + הורדת התיעוד.**

- **אחרי כל שינוי בסוג החוזה** — ברירת המחדל בפרופיל, סוג של שיר, או שיר
  חדש — האתר מבקש מגורם חיצוני וחינמי **אישור זמן** על השורה החדשה בתיעוד:
  - **FreeTSA**, ואם הוא לא עונה — **DigiCert**;
  - נשלח רק **קוד האימות** של השורה (64 תווים). לא שמות, לא מילים, לא
    שירים;
  - האישור נשמר רק אם הוא חותם בדיוק על אותו קוד ובזמן סביר;
  - בגלל השרשרת, אישור על שורה מכסה גם את כל מה שלפניה.
- **בהיסטוריה** (בפרופיל ובעריכת שיר) מופיע: **"אישור זמן חיצוני: [תאריך]
  (FreeTSA)"**.
- **כפתור "הורדת התיעוד (קובץ)"** — רק לבעלים: בכרטיס "כיוון השותפות"
  בפרופיל, ובתיעוד של סוג החוזה בעריכת שיר. יורד קובץ עם כל השורות,
  האישורים והסבר בעברית ובאנגלית איך לבדוק אותם בלי האתר.
- **הניסוח נשאר כן:** כתוב בקובץ שזה **לא הגנה משפטית ולא חוזה** — זה עוזר
  להראות מה הוצהר ומתי.

**חשוב לדעת:** מסביבת העבודה שלי אי אפשר להגיע ל־FreeTSA או ל־DigiCert.
בדקתי הכול מול שרת חותמות מקומי שעובד באותו תקן (RFC 3161). באתר החי
(Cloudflare) אפשר להגיע אליהם, ולכן **הבדיקה שלך באתר היא הבדיקה האמיתית
הראשונה**.

### 1. מה צריך לעשות? — **קובץ SQL אחד, מתי שתרצה (אחרי OT-16)**

**OT-17** — להריץ את `db/m030_rights_timestamps.sql` ב־Supabase (אותם צעדים
כמו שאר קבצי ה־SQL), ואז בדיקה קצרה באתר:
1. בעריכת הפרופיל — לשנות את סוג החוזה כברירת מחדל ולשמור;
2. לחכות 10 שניות ולרענן את הפרופיל;
3. ב"היסטוריית השינויים" אמור להופיע "אישור זמן חיצוני".

מדריך מלא: [`docs/operator-tasks/OT-17-run-m030.md`](./docs/operator-tasks/OT-17-run-m030.md).

**בלי הקובץ:** התיעוד ממשיך לעבוד כמו אחרי OT-16, רק בלי אישורי זמן.
כפתור ההורדה עובד גם בלי הקובץ.

### 2. המשימות שלך

הכול מרוכז בעמוד אחד:
[`docs/operator-tasks/WORKDAY.md`](./docs/operator-tasks/WORKDAY.md) — OT-17
נוספה שם מיד אחרי OT-16.

---

## 🇬🇧 Installation guide — English

### 0. What's new

After each contract-type change the site asks a free RFC 3161 authority
(FreeTSA, DigiCert fallback) to stamp the new record row's hash (only the
hash leaves the site); the history shows "Outside timestamp: … (FreeTSA)";
the owner can download the record as a JSON file with he / en steps to check
it with `openssl ts -verify`. Not legal protection, not a contract. Tested
against a local `openssl ts` authority — the real TSAs aren't reachable from
Claude's sandbox; the first real stamp happens on the live site.

### 1. What to do

OT-17: run `db/m030_rights_timestamps.sql` in the Supabase SQL Editor
(after OT-16), then change your default on the profile editor, wait ~10 s,
reload your profile → the newest history row shows the stamp.

---

## 📋 Verification checklist

- [ ] `package.json` version = `0.11.130`
- [ ] `npm test` = 1204 pass / 16 skipped / 0 fail
- [ ] `npx tsc --noEmit` = 0 errors
- [ ] After OT-16 + OT-17: change the default → reload the profile → "אישור זמן חיצוני: … (FreeTSA)" on the newest row
- [ ] Profile (owner) → "הורדת התיעוד (קובץ)" → a `gather-songs-record-YYYY-MM-DD.json` with `rows`, `how_to_verify`, `tsa_certificates`
- [ ] Another person's profile → no download button
- [ ] Optional: save a row's `tsa_token` as `row.tst` (`base64 --decode`) → `openssl ts -verify -digest <row_hash> -token_in -in row.tst -CAfile cacert.pem -untrusted tsa.crt` → "Verification: OK"

---

*Related docs*: [`docs/changelog/v0-11-130.md`](./docs/changelog/v0-11-130.md) · [`docs/operator-tasks/OT-17-run-m030.md`](./docs/operator-tasks/OT-17-run-m030.md) · [`docs/design/rights-record.md`](./docs/design/rights-record.md) · [`docs/operator-tasks/WORKDAY.md`](./docs/operator-tasks/WORKDAY.md) · [`CONTINUATION_PROMPT_v0.11.131.md`](./CONTINUATION_PROMPT_v0.11.131.md).
