# INSTALL_GUIDE — gather-songs v0.11.124

**Version 0.11.124** | Focus: role-based profiles, stage 2a — the main role, professional details, a facts strip. **One SQL file (OT-15), whenever convenient.**

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה חדש בגרסה הזאת

**👤 פרופילים לפי תפקיד — שלב 2א.**

**בעריכת הפרופיל**, מתחת לתחומי המומחיות, יש חלק חדש: **"התפקיד והפרטים
המקצועיים"**.

- **התפקיד הראשי.** מי שסימן יותר מתפקיד אחד בוחר אחד מהם. התפקיד הזה קובע
  את סדר הפרופיל ואת הכפתור.
- **פרטים מקצועיים לפי התפקידים.** ממלאים רק במתגים ובבחירה בין אפשרויות
  גלויות, בלי להקליד:

  | תפקיד | מה שואלים |
  |---|---|
  | זמרים | סוג קול, שפות, אולפן או הופעות, הקלטה מרחוק |
  | כותבים ומלחינים | סגנונות, שפות, פתיחות לכתיבה משותפת |
  | נגנים | כלים, רמה, זמינות לסשנים, עבודה מרחוק |
  | DJ | סגנונות, הופעות חיות, רמיקס לפי הזמנה |
  | מפיקים, מיקס ומאסטרינג | זמן עבודה, סבבי תיקונים, אולפן משלי, אזור, עבודה מרחוק |
  | ווקאל קואץ׳ | פרונטלי או מרחוק, לאילו רמות |
  | ויז׳ואל | סוגי עבודות, זמן עבודה |
  | עסקים | שירותים, אזור |

**בראש הפרופיל** מופיע **"פס עובדות"** מהפרטים האלה, למשל: "אלט · שפות:
עברית · אנגלית · עבודה מרחוק".

### 1. מה צריך לעשות? — **קובץ SQL אחד, מתי שנוח לך (OT-15)**

**בלי הקובץ האתר עובד כרגיל.** הפרופיל מסודר לפי התפקידים כמו ב־0.11.123,
ובעריכה כתוב שהפרטים יגיעו בקרוב.

הקובץ גם מכין את שתי הגרסאות הבאות, כך שהן לא יצטרכו SQL נוסף:
- 0.11.125: עמוד שירות;
- 0.11.126: חיפוש לפי הפרטים.

הצעדים, בקצרה:
1. ב-GitHub פתח את `db/m028_profile_role_details.sql` והעתק את הקובץ.
2. ב-Supabase: **SQL Editor** ← **New query**, הדבק ולחץ **Run**.
3. אמורה להופיע הודעה ירוקה: **Success. No rows returned**.

המדריך המלא: [`docs/operator-tasks/OT-15-run-m028.md`](./docs/operator-tasks/OT-15-run-m028.md).

### 2. המשימות שלך — לפי הסדר המומלץ

1. קבצי SQL, בערך 19 דקות ביחד: OT-6, OT-7, OT-8, OT-10, OT-11, OT-12,
   OT-13, OT-14, OT-15, ו-OT-9 אם תרצה.
2. OT-2.
3. OT-1.
4. OT-4.
5. OT-3.

פירוט ב־[לוח המצב](./docs/operational/status-board.md).

---

## 🇬🇧 Installation guide — English

### 0. What's new

**In the profile editor:**
- Pick a main role, when more than one role is ticked.
- Fill in professional details per role, with switches and visible choices
  only: voice type, languages, instruments and level, turnaround, revision
  rounds, studio, area, remote, lessons, kinds of work, services.

**On the profile:**
- The details show as a facts strip at the top.
- The main role sets the order and the button.

### 1. What to do

Run one SQL file whenever convenient (OT-15):
`db/m028_profile_role_details.sql` → Supabase SQL Editor → Run →
"Success. No rows returned".

Until then the site works as in 0.11.123. The file also adds the services
column used by the next release.

---

## 📋 Verification checklist

- [ ] `package.json` version = `0.11.124`
- [ ] `npm test` = 1075 pass / 16 skipped / 0 fail
- [ ] `npx tsc --noEmit` = 0 errors
- [ ] Before m028: the editor says the details are coming; saving works as before
- [ ] After m028: pick a main role + a few details → save → the facts strip shows at the top of the profile
- [ ] Untick a role → its questions disappear, and its details aren't saved

---

*Related docs*: [`docs/changelog/v0-11-124.md`](./docs/changelog/v0-11-124.md) · [`docs/operator-tasks/OT-15-run-m028.md`](./docs/operator-tasks/OT-15-run-m028.md) · [`CONTINUATION_PROMPT_v0.11.125.md`](./CONTINUATION_PROMPT_v0.11.125.md).
