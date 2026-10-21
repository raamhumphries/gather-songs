# INSTALL_GUIDE — gather-songs v0.11.114

**Version 0.11.114** | Focus: "matches for you" on the dashboard. Claude-only release.

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה חדש בגרסה הזאת

1. **🤝 "התאמות בשבילך" באזור האישי:** שני טורים —
   - **"מחפשים בדיוק אותך"**: מי שמחפש את מה שאת/ה עושה (למשל זמרת שמחפשת
     מיקסר תופיע אצל מיקסר);
   - **"מי שאת/ה מחפש/ת"**: מי שעושה את מה שסימנת שאת/ה מחפש/ת.
   בכל כרטיס: השם (קישור לפרופיל), העיר, מה משותף לכם, וכפתור הודעה.
2. מי שעוד לא סימן תחומים בפרופיל — מקבל קישור להשלמת הפרופיל.
3. בלי שינוי במסד.

### 1. מה צריך לעשות? — **כלום.**

### 2. המשימות שלך — עדיין נדחות, לפי הסדר המומלץ

OT-6 + OT-7 + OT-8 + OT-10 (+ OT-9 אם תרצה) — קבצי SQL, ~9 דק' ביחד → OT-2 →
OT-1 → OT-4 → OT-3 → OT-5. פירוט ב־[לוח המצב](./docs/operational/status-board.md).

---

## 🇬🇧 Installation guide — English

### 0. What's new
The dashboard matches profile tags both ways — people looking for what you do, and people who do what you're looking for — with the shared tags and a message button. No database change.

### 1. What to do — nothing.

---

## 📋 Verification checklist

- [ ] `package.json` version = `0.11.114`
- [ ] `npm test` = 940 pass / 16 skipped / 0 fail
- [ ] `npx tsc --noEmit` = 0 errors
- [ ] /dash shows "התאמות בשבילך"; with no profile tags, both sides link to the profile editor

---

*Related docs*: [`docs/changelog/v0-11-114.md`](./docs/changelog/v0-11-114.md) · [`CONTINUATION_PROMPT_v0.11.115.md`](./CONTINUATION_PROMPT_v0.11.115.md).
