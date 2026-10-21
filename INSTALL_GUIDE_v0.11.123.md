# INSTALL_GUIDE — gather-songs v0.11.123

**Version 0.11.123** | Focus: role-based profiles, stage 1 — the profile page follows the role. Nothing required.

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה חדש בגרסה הזאת

**👤 פרופילים לפי תפקיד — שלב 1** (אישרת את הדוגמאות). כל פרופיל שייך
לאחת משתי משפחות, לפי התפקידים שהמשתמש סימן:

- **אמנים** (זמרים, כותבים, מלחינים, נגנים, DJ). קודם השירים שלהם, אחר כך
  שירים של אחרים שעבדו עליהם, ואז ביקורות. זה הסדר שהיה עד עכשיו.
- **נותני שירות** (מפיקים, מעבדים, מיקס ומאסטרינג, אולפן, ווקאל קואץ׳,
  ויז׳ואל, עסקים):
  - קודם **"עבודות שעשיתי"**: שירים של אחרים שעבדו עליהם.
  - אחר כך ביקורות.
  - והשירים שלהם בסוף. מבקרים לא רואים את החלק הזה אם אין שירים.

**מתחת לשם** מופיעים התפקידים (עד שלושה).

**הכפתור לפי התפקיד:**

| תפקיד | הכפתור |
|---|---|
| זמר/ת | "הזמינו אותי לשיר את השיר שלכם" |
| נגנים | "הזמינו לסשן" |
| מפיקים וויז׳ואל | "בקשת הצעה" |
| ווקאל קואץ׳ | "קביעת שיעור" |
| עסקים | "בואו נדבר על קריירה" |

הכפתור עדיין פותח שיחה. מי שלא מחובר רואה את אותו נוסח, עם "(צריך להתחבר)".

**שתי השאלות הפתוחות מהדוגמאות** הלכו לפי מה שהופיע בהן: מעבד/ת וּווקאל
קואץ׳ נמצאים אצל נותני השירות. אם תרצה אחרת, זה שינוי של שורה.

### 1. מה צריך לעשות? — **כלום**

אין קובץ SQL ואין הגדרות. כדי לבדוק, פתח פרופיל של מפיק או של זמרת
(`gather-songs.com/pro/<שם משתמש>`).

### 2. מה הלאה

- **0.11.124 — שלב 2א:** קובץ SQL אחד (OT-15). הוא מוסיף:
  - בחירת תפקיד ראשי;
  - פרטים מקצועיים במתגים (סוג קול, כלים ורמה, עבודה מרחוק, זמן עבודה,
    אולפן);
  - פס עובדות בראש הפרופיל.
- **0.11.125 — שלב 2ב:** עמוד שירות עם כרטיסים, לשונית למשפחה השנייה
  ו"בקשת הצעה" עם שאלון קצר.
- **0.11.126 — שלב 3:** חיפוש ומפה לפי הפרטים.
- **אחר כך M-1:** גבולות רשויות במפה וסינון לפיהם.

### 3. המשימות שלך — לפי הסדר המומלץ

1. קבצי SQL, בערך 17 דקות ביחד: OT-6, OT-7, OT-8, OT-10, OT-11, OT-12,
   OT-13, OT-14, ו-OT-9 אם תרצה.
2. OT-2.
3. OT-1.
4. OT-4.
5. OT-3.

פירוט ב־[לוח המצב](./docs/operational/status-board.md).

---

## 🇬🇧 Installation guide — English

### 0. What's new

The roles a person marked now pick a family:
- **Artists** lead with their own songs (the order the page had before).
- **Service providers** (studio, visual, business) lead with "Work I did"
  (other people's songs they're credited on), then reviews, then their own
  songs. Visitors don't see the songs section when there are none.

The roles show under the name. The contact button is worded by role:
"Request a quote", "Book a session", "Book me to sing your song", and so on.
No migration.

### 1. What to do — nothing

---

## 📋 Verification checklist

- [ ] `package.json` version = `0.11.123`
- [ ] `npm test` = 1059 pass / 16 skipped / 0 fail
- [ ] `npx tsc --noEmit` = 0 errors
- [ ] A producer's profile: "עבודות שעשיתי" first, then reviews; the button says "בקשת הצעה"
- [ ] A singer's profile: songs first; the button says "הזמינו אותי לשיר את השיר שלכם"
- [ ] The roles show under the name, in Hebrew on `/pro/…` and in English on `/en/pro/…`

---

*Related docs*: [`docs/changelog/v0-11-123.md`](./docs/changelog/v0-11-123.md) · [`CONTINUATION_PROMPT_v0.11.124.md`](./CONTINUATION_PROMPT_v0.11.124.md).
