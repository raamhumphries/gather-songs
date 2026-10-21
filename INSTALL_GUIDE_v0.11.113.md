# INSTALL_GUIDE — gather-songs v0.11.113

**Version 0.11.113** | Focus: "songs I worked on" on the profile. Claude-only release.

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה חדש בגרסה הזאת

1. **🎚️ "שירים שעבדתי עליהם" בפרופיל:** שירים של אנשים אחרים שבהם האדם קיבל
   קרדיט — מרשימת ההפקה (למשל "מיקס", "גיטרה") ומהקרדיטים של הגרסאות — עם
   התפקידים שלו בכל שיר וקישור לבעל השיר. רק שירים ציבוריים, בלי השירים שלו עצמו.
2. **שבב בראש הפרופיל:** "קרדיטים על N שירים" — קופץ לרשימה.
3. בלי שינוי במסד. הקרדיטים מהגרסאות יצטרפו אחרי OT-8.

### 1. מה צריך לעשות? — **כלום.**

### 2. המשימות שלך — עדיין נדחות, לפי הסדר המומלץ

OT-6 + OT-7 + OT-8 + OT-10 (+ OT-9 אם תרצה) — קבצי SQL, ~9 דק' ביחד → OT-2 →
OT-1 → OT-4 → OT-3 → OT-5. פירוט ב־[לוח המצב](./docs/operational/status-board.md).

---

## 🇬🇧 Installation guide — English

### 0. What's new
Profiles list other people's public songs the person is credited on (production list + version credits), with roles, and a header chip. No database change.

### 1. What to do — nothing.

---

## 📋 Verification checklist

- [ ] `package.json` version = `0.11.113`
- [ ] `npm test` = 933 pass / 16 skipped / 0 fail
- [ ] `npx tsc --noEmit` = 0 errors
- [ ] A profile of someone assigned in another song's production list shows "שירים שעבדתי עליהם" with that song and role

---

*Related docs*: [`docs/changelog/v0-11-113.md`](./docs/changelog/v0-11-113.md) · [`CONTINUATION_PROMPT_v0.11.114.md`](./CONTINUATION_PROMPT_v0.11.114.md).
