# INSTALL_GUIDE — gather-songs v0.11.144

**Version 0.11.144** | Focus: PW-1 — password reset actually resets the password.

> 🚀 **פרוס את הגרסה הזאת.** אחרי שהיא באוויר, איפוס סיסמה עובד —
> **בלי לגעת בשום הגדרה**. יש משימת מפעיל אחת (OT-25, שתי דקות), והיא
> **רשת ביטחון ולא תנאי**.

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה חדש בגרסה הזאת

דיווחת: _"איפוס הסיסמה שולח מייל עם קישור איפוס לא תקין. לא ניתן לאפס
סיסמה"_. אלה התבררו כ**שתי תקלות נפרדות**, זו מאחורי זו.

**🔗 הקישור (§0.11.144-A).** הכתובת שאליה הקישור היה אמור להחזיר נשלחה עם
`?next=/dash` בסופה. Supabase משווה את הכתובת הזאת מול רשימת ה־Redirect
URLs — **ומשווה את כולה, כולל מה שאחרי ה־`?`**. ברשימה רשום
`https://gather-songs.com/auth/callback` בלבד, אז שום דבר לא התאים.
כשכתובת החזרה נדחית, Supabase שולחת את המשתמש ל־**Site URL** של הפרויקט —
ושם שמור `gather-songs.<החשבון>.workers.dev` **בלי `https://`**. בלי
סכמה זו לא כתובת מלאה אלא נתיב יחסי, והדפדפן פתר אותו מול השרת של
Supabase עצמה. שם אין שום דבר — ולכן הדף שראית:
`{"error":"requested path is invalid"}`.

זה גם מסביר למה **רק** איפוס הסיסמה נשבר: אישור הרשמה וכניסת Google
שולחים את אותה כתובת בלי שום `?`, והיא כן ברשימה.

**🔑 האיפוס (§0.11.144-B).** וכשהקישור תוקן, התברר הדבר הגדול יותר:
**לא היה בכלל מסך לבחירת סיסמה חדשה.** הקישור חיבר אותך לאתר והעביר
לאזור האישי — עם הסיסמה שלא זכרת, עדיין בתוקף. כלומר הקישור היה כל
התכונה; שום דבר מעולם לא איפס כלום.

**מה יש עכשיו:** עמוד `/auth/reset-password` — סיסמה חדשה, אימות שלה,
שמירה, ואז מעבר לאזור האישי. בעברית ובאנגלית. אם הקישור כבר לא בתוקף
(שעה, לחיצה אחת, ואותו דפדפן שביקש) — העמוד מסביר את זה ומציע לבקש קישור
חדש, במקום טופס שיכשל בשמירה.

### 1. מה צריך לעשות? — **לפרוס, וזהו**

```bash
git pull
npm run deploy
```

אחרי זה איפוס הסיסמה עובד. **אין קובץ SQL, אין משתנה סביבה, אין שינוי
בדשבורד שחייבים לעשות.**

### 2. ואחר כך, כשנוח — OT-25 (שתי דקות)

[`docs/operator-tasks/OT-25-supabase-site-url.md`](./docs/operator-tasks/OT-25-supabase-site-url.md)
— שדה אחד ב־Supabase: **Authentication → URL Configuration → Site URL**
צריך להיות `https://gather-songs.com`.

**למה זה לא דחוף**: הזרימה עובדת בלעדיו. **למה בכל זאת כדאי**: כל עוד
השדה שבור, כל תקלה עתידית בקישור מייל — לא רק איפוס סיסמה — תנחת על אותו
דף JSON של Supabase במקום על האתר שלך. ה־README (סעיף 3.7) אומר את הערך
הנכון מאז המעבר ל־Workers; הוא פשוט לא הוזן.

**אל תיגע ברשימת Redirect URLs.** שתי הכתובות שבה נכונות.

### 3. איך לבדוק שזה עובד

1. באתר: **כניסה** → **"שכחת סיסמה?"** → הכנס מייל אמיתי שלך → שלח.
2. פתח את המייל (גם בספאם) ולחץ על "איפוס סיסמה".
3. **אמור להיפתח מסך "בחירת סיסמה חדשה"** — לא האזור האישי. זה ההבדל.
4. הכנס סיסמה חדשה פעמיים → שמירה → אישור ירוק → האזור האישי.
5. **הבדיקה האמיתית**: התנתק, ונסה להיכנס עם **הסיסמה הישנה** — היא
   צריכה להידחות. ואז עם החדשה — היא צריכה לעבוד.

> שלב 5 הוא מה שחסר בבדיקה הישנה (OT-1, שלב 8 פריט 9): היא בדקה שהמייל
> מגיע ושהקישור עובד. שניהם היו נכונים לאורך כל הזמן שבו האיפוס לא עבד.

---

## 🇬🇧 English

1. **Deploy** (`git pull && npm run deploy`). Password reset works after
   that — **no SQL, no env var, no dashboard change required**.
2. **Then, when convenient — OT-25** ([`docs/operator-tasks/OT-25-supabase-site-url.md`](./docs/operator-tasks/OT-25-supabase-site-url.md)):
   set Supabase's **Site URL** to `https://gather-songs.com`. One field,
   two minutes. It is a safety net, not a prerequisite — while the field
   has no scheme, *any* future rejected email redirect lands on a
   Supabase JSON error page instead of on the site.
3. **Leave the Redirect URLs list alone.** Both entries are correct.

What was wrong: the reset email's return address carried a `?next=` query
string, and Supabase matches `redirect_to` against the allow list over the
whole url — so it matched nothing, Supabase fell back to a Site URL saved
without `https://`, and the browser resolved that relative value against
Supabase's own host (§0.11.144-A). Behind that, nothing could reset a
password anyway: `updateUser` appeared nowhere in the codebase, so the
link only ever signed the reader in on `/dash` with the forgotten password
still in force (§0.11.144-B). There is now an `/auth/reset-password`
screen, reached from `/auth/callback` when the exchanged code is a
recovery one.

---

## 📋 Verification checklist

- [ ] Deployed; `/auth/reset-password` answers (it should say the link is no longer valid when opened directly)
- [ ] "שכחת סיסמה?" → email arrives → the link opens **the new-password screen**, not `/dash`
- [ ] Saving a new password shows the green confirmation and lands on the personal area
- [ ] **The old password no longer signs in; the new one does**
- [ ] A second click on the same email link shows the "link is no longer valid" screen
- [ ] English reader (`/en`) gets the screen and the messages in English
- [ ] OT-25: Supabase → Authentication → URL Configuration → Site URL = `https://gather-songs.com`
