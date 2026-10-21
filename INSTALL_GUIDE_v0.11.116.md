# INSTALL_GUIDE — gather-songs v0.11.116

**Version 0.11.116** | Focus: "קצת עליי" + "open to collaborate". One SQL file (OT-11), when convenient.

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה חדש בגרסה הזאת

1. **📝 "קצת עליי"** (ביקשת): שורה קצרה (עד 120 תווים) מתחת לשם בפרופיל.
   - נשאלת **באזור האישי** — תיבה עם שדה אחד וכפתור "שמירה", עד שכותבים.
     זה העמוד הראשון אחרי ההרשמה, אז זה בעצם השלב "ביצירת הפרופיל".
   - אפשר לכתוב ולשנות **בעריכת הפרופיל**.
   - מופיעה גם **בכרטיסים** בעמוד "חפש שותפים" ובהתאמות באזור האישי.
2. **🟢 "פתוח/ה לשיתוף פעולה"**: מתג בעריכת הפרופיל. מי שמדליק מקבל תג ירוק
   בפרופיל ובכרטיסים, ובעמוד "חפש שותפים" אפשר לסנן רק אותם.
3. **"אודות" הארוך נשאר כמו שהוא.**

### 1. מה צריך לעשות? — **OT-11, מתי שנוח לך** (~2 דקות)

להריץ את הקובץ `db/m024_profile_tagline_and_open_to_collab.sql` ב־Supabase —
אותם צעדים כמו בקבצי ה־SQL הקודמים. מדריך מלא:
[OT-11](./docs/operator-tasks/OT-11-run-m024.md).
**עד שתריץ — האתר עובד כרגיל**, ושני השדות פשוט עוד לא מוצעים.

### 2. המשימות שלך — לפי הסדר המומלץ

OT-6 + OT-7 + OT-8 + OT-10 + OT-11 (+ OT-9 אם תרצה) — קבצי SQL, ~11 דק' ביחד → OT-2 →
OT-1 → OT-4 → OT-3 → OT-5. פירוט ב־[לוח המצב](./docs/operational/status-board.md).

---

## 🇬🇧 Installation guide — English

### 0. What's new
A short "about me" line under the name (asked on the dashboard and in the editor, shown on cards) and an "open to collaborate" switch (badge + partner-search filter). One migration: m024.

### 1. What to do — OT-11 when convenient
Run `db/m024_profile_tagline_and_open_to_collab.sql` in the Supabase SQL Editor ([guide](./docs/operator-tasks/OT-11-run-m024.md)). The site works before it runs.

---

## 📋 Verification checklist

- [ ] `package.json` version = `0.11.116`
- [ ] `npm test` = 967 pass / 16 skipped / 0 fail
- [ ] `npx tsc --noEmit` = 0 errors
- [ ] Before m024: the profile editor says the two fields come after a small update; nothing else changes
- [ ] After m024: /dash shows "קצת עליי"; saving it shows the line under the name; the switch shows the badge and /net's filter

---

*Related docs*: [`docs/changelog/v0-11-116.md`](./docs/changelog/v0-11-116.md) · [`CONTINUATION_PROMPT_v0.11.117.md`](./CONTINUATION_PROMPT_v0.11.117.md).
