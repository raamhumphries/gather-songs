# INSTALL_GUIDE — gather-songs v0.11.146

**Version 0.11.146** | Focus: PW-2 — the recovery link that came back in a fragment.

> 🚀 **פרוס, ואז בדוק שוב את הקישור.** זו ההשלמה ל-v0.11.144: שם הקישור
> חזר לחיים, אבל הניתוב למסך הסיסמה לא נדלק. **אין משימת מפעיל חדשה.**

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה תוקן כאן

דיווחת אחרי v0.11.144: _"הקישור שמקבלים למייל פותח את האתר עם המשתמש, אבל
לא מאפשר איפוס של הסיסמה, הוא פשוט פותח את הדף הראשי כמשתמש מחובר"_.

הקישור באמת היה בסדר — §0.11.144-A תוקן. מה שלא עבד הוא **הניתוב** למסך
בחירת הסיסמה.

ב-v0.11.144 זיהיתי "הגיע מאיפוס סיסמה" **במקום אחד** (`/auth/callback`)
לפי **סימן אחד**. הסימן הזה קיים רק כשהקישור חוזר בצורה
`?code=...` — והשרת מקים את ה-session. אבל Supabase יכולה להחזיר את
ה-session **אחרי ה-`#` בכתובת** (`#access_token=...&type=recovery`) —
**ומה שאחרי ה-`#` לעולם לא נשלח לשרת.** אז הקולבק לא ראה כלום, העביר
לדף הראשי, והדפדפן — שכן נושא את ה-`#` איתו — חיבר אותך שם בשקט.

מחובר, בדף הראשי, בלי מקום להקליד סיסמה. בדיוק מה שתיארת.

**והחיבור הוא מה שהסתיר את זה**: זה נראה כאילו הקישור לא עבד. הוא כן —
פשוט אף אחד לא הקשיב למה שהוא הביא.

**מה יש עכשיו**: שלושה סימנים נפרדים, **כל אחד מהם מספיק לבדו** — כך
שהאתר כבר לא צריך לנחש באיזו צורה Supabase תחזיר.

### 1. מה צריך לעשות?

```bash
git pull
npm run deploy
```

**זהו.** אין SQL, אין משתנה סביבה, אין שינוי בדשבורד.

### 2. ועכשיו הבדיקה — בבקשה תריץ אותה שוב

1. **כניסה** → **"שכחת סיסמה?"** → המייל שלך → שלח.
2. פתח את המייל (גם בספאם) → לחץ על הקישור.
3. **הפעם אמור להיפתח מסך "בחירת סיסמה חדשה"** — לא הדף הראשי ולא
   האזור האישי. זה כל ההבדל.
4. סיסמה חדשה פעמיים → **שמירת הסיסמה** → אישור ירוק → האזור האישי.
5. **והצעד שסוגר את הסיפור**: התנתק, ונסה להיכנס עם **הסיסמה הישנה** —
   היא צריכה להידחות. ואז עם החדשה — היא צריכה לעבוד.

> אם משהו בכל זאת לא מסתדר — **תגיד לי מה הופיע בשורת הכתובת** אחרי
> הלחיצה על הקישור (אפשר להעתיק את כל הכתובת, כולל מה שאחרי ה-`#`).
> זה הנתון שמצמצם את התשובה מיד.

### 3. OT-25 — עדיין פתוחה, עדיין לא דחופה

[`docs/operator-tasks/OT-25-supabase-site-url.md`](./docs/operator-tasks/OT-25-supabase-site-url.md)
— ה-Site URL ל-`https://gather-songs.com`. לא קשור לתקלה הזאת ולא חוסם
כלום; רשת ביטחון.

---

## 🇬🇧 English

1. **Deploy** (`git pull && npm run deploy`). No SQL, no env var, no
   dashboard change.
2. **Retest the reset link.** The link should now open the
   **new-password screen**, not the home page. The step that settles it:
   sign out and confirm the **old password no longer works** and the new
   one does.
3. **OT-25** is unchanged and still optional.

What was wrong: v0.11.144 recognised a recovery arrival in one place
(`/auth/callback`) by one signal (`exchangeCodeForSession`'s
`redirectType`), which only exists when the link returns as `?code=`.
Supabase returned the session in the URL **fragment**
(`#access_token=…&type=recovery`), which is never sent to a server — so
the route saw nothing, redirected to the home page, and the browser
established the session there. Recovery is now recognised three ways:
`redirectType`, a one-hour `gather_pwreset` cookie read by the callback,
and a client-side watcher on the fragment and the `PASSWORD_RECOVERY`
event. Any one is enough.

---

## 📋 Verification checklist

- [ ] Deployed
- [ ] "שכחת סיסמה?" → email arrives → the link opens **the new-password screen**
- [ ] Saving shows the green confirmation and lands on the personal area
- [ ] **The old password no longer signs in; the new one does**
- [ ] A second click on the same link shows "הקישור כבר לא בתוקף"
- [ ] English reader (`/en`) gets the screen and the messages in English
