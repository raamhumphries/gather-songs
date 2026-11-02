# INSTALL_GUIDE — gather-songs v0.11.126

**Version 0.11.126** | Focus: role-based profiles, stage 2b — the service page and "request a quote"; the operator's batch day. **No new SQL.**

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה חדש בגרסה הזאת

**🛠️ עמוד שירות (פרופילים לפי תפקיד — שלב 2ב).**

- **בעריכת הפרופיל**, מתחת לפרטים המקצועיים, יש חלק חדש: **"השירותים
  שלי"**. מדליקים את מה שמציעים, לפי התפקידים: מיקס, מאסטרינג, הפקה, הקלטה,
  שיעורי פיתוח קול, קליפ, עטיפה, ניהול אמנים, שירה באולפן, רמיקס ועוד.
  לכל שירות בוחרים זמן עבודה, עבודה מרחוק, ומשפט קצר אם רוצים.
- **בפרופיל** מופיע **"מה אני עושה"** — השירותים ככרטיסים. אצל נותני שירות
  זה החלק הראשון בעמוד.
- **"בקשת הצעה"**: מי שנכנס לפרופיל בוחר שירות, מתי, ומה כבר יש לו, ואפשר
  להוסיף הערה. הלחיצה פותחת את תיבת ההודעות עם הודעה כתובה מראש. שום דבר
  לא נשלח עד שלוחצים "שליחה".
- **מי שיש לו תפקידים משתי המשפחות** (זמרת שגם מלמדת, מפיק שגם מוציא
  שירים) מקבל בראש הפרופיל פס קישורים לכל חלק בעמוד.
- **תיבת ההודעות**: אפשר עכשיו לכתוב כמה שורות. Enter שולח, ו־Shift+Enter
  יורד שורה.

**🗓️ יום עבודה מרוכז.** כל מה שמחכה לך — קבצי SQL, Google, מיילים,
מעקב, החלטות — בעמוד אחד, לפי הסדר, עם הוראות ותיבות סימון:
[`docs/operator-tasks/WORKDAY.md`](./docs/operator-tasks/WORKDAY.md).

### 1. מה צריך לעשות? — **כלום בגרסה הזאת**

עמוד השירות עובד אחרי **OT-15** (הקובץ `m028`), שכבר מופיע ביום העבודה
המרוכז. עד אז הפרופילים נראים כמו קודם.

### 2. המשימות שלך

הכול מרוכז בעמוד אחד:
[`docs/operator-tasks/WORKDAY.md`](./docs/operator-tasks/WORKDAY.md).

---

## 🇬🇧 Installation guide — English

### 0. What's new

- **Services** in the profile editor (switches per role; turnaround,
  remote, a short line), shown on the profile as "What I do" cards — first
  for service providers.
- **"Request a quote"**: visible choices + a note → the inbox opens with
  the message drafted; nothing is sent until the visitor presses send.
- **Two-family profiles** get a bar of section links.
- **The inbox** box takes several lines (Enter sends, Shift+Enter breaks).
- **The operator's batch day**: `docs/operator-tasks/WORKDAY.md`.

### 1. What to do

Nothing for this release. The service page works after OT-15 (m028).

---

## 📋 Verification checklist

- [ ] `package.json` version = `0.11.126`
- [ ] `npm test` = 1133 pass / 16 skipped / 0 fail
- [ ] `npx tsc --noEmit` = 0 errors
- [ ] Before m028: the editor says the services are coming; profiles look as before
- [ ] After m028: switch on a service, pick a turnaround → save → "What I do" shows on the profile
- [ ] As another user: "Request a quote" → choices → the inbox opens with the drafted message, unsent

---

*Related docs*: [`docs/changelog/v0-11-126.md`](./docs/changelog/v0-11-126.md) · [`docs/operator-tasks/WORKDAY.md`](./docs/operator-tasks/WORKDAY.md) · [`CONTINUATION_PROMPT_v0.11.127.md`](./CONTINUATION_PROMPT_v0.11.127.md).
