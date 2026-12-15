# INSTALL_GUIDE — gather-songs v0.11.143

**Version 0.11.143** | Focus: U-9, the @handle is chosen by the member.

> ✅ **בוצע ב-2026-12-15** — `m034` רץ, וגם כל הקבצים שנדחו לפניו (`m019`…`m033`), ואז `m034` שוב כדי שההרשאות יכסו את העמודות שהם הוסיפו. אומת ב-`docs/operator-tasks/verify-all-done.sql`. **אין מה לעשות כאן.**

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה חדש בגרסה הזאת

**🏷️ התיוג (@) נבחר ע״י המשתמש, ולא נגזר מהמייל:**

- **בהרשמה** (גם באימייל וגם ב־Google) נכנס מזהה ניטרלי כמו `user_a3f91c2b`.
  עד עכשיו התיוג היה החלק שלפני ה־`@` בכתובת המייל — והוא מפורסם בכתובת
  הפרופיל הציבורית, ב־canonical וב־sitemap. כלומר חצי כתובת מייל, מאונדקסת,
  שאף אחד לא בחר.
- **אחרי ההתחברות הראשונה** מופיעה בדשבורד בקשה "בחרו תיוג משלכם". מי שלא
  בוחר — נשאר עם המזהה הזמני, שהוא ממילא אנונימי. **ברירת המחדל היא
  אנונימיות; בחירת תיוג היא הצעד שהופך אותך לנמצא.**
- **בעריכת הפרופיל** יש כרטיס "תיוג (@)" עם סימן `?` על כל צעד: מה התיוג
  עושה, מה קורה לכתובת הישנה, ומה המתג עושה.
- **מי שמשנה תיוג בוחר** אם הכתובת הישנה תמשיך להוביל אליו. מי שעושה את זה
  מטעמי פרטיות מכבה את זה — העברה אוטומטית היתה משמרת בדיוק את הקשר שהוא סגר.
- תיוג שהשתחרר **חסום 90 יום** כדי שאף אחד לא יתפוס זהות נטושה, ותיוג
  **דומה מדי** לאחר נדחה (`dana.levi` מול `dana_levi`).

**🔒 ושתי פרצות נסגרות באותה מיגרציה** — שתיהן מאותו שורש: למשתמש מחובר
היתה הרשאת כתיבה על **כל** עמודה בשורה שלו ב־`profiles`:

1. **לתיוג לא היה שום אילוץ** — אפשר היה לקבוע `admin`, אותיות גדולות
   (ששוברות את החיפושים) או מחרוזת באורך מגה־בייט.
2. **עמודות הדירוג היו פתוחות לכתיבה** — `average_review` ו־`review_count`
   הם ערכים שטריגר מחשב, אבל משתמש היה יכול לכתוב לעצמו **5 כוכבים מתוך 99
   ביקורות**. באתר שבו בוחרים שותפים לפי דירוג זו החמורה מהשתיים.

הפתרון: הרשאת כתיבה **לפי עמודה** במקום על הטבלה.

### 1. מה צריך לעשות? — **קובץ SQL אחד**

[`docs/operator-tasks/OT-23-run-m034.md`](./docs/operator-tasks/OT-23-run-m034.md)
— כ־3 דקות, **ויש בו שאילתת בדיקה להריץ לפני** (קריאה בלבד).

בלי זה האתר ממשיך לעבוד כרגיל: הכרטיס מופיע ואומר שהצעד ממתין, ואף אחד לא
יכול לשנות תיוג. **אבל שתי הפרצות נשארות פתוחות עד שהקובץ רץ.**

### 2. למשתמשת שביקשה להיות אנונימית

אחרי שהקובץ רץ היא עושה את זה **לבד**: עריכת פרופיל → "תיוג (@)" → תיוג חדש
→ **לכבות** את "להשאיר את הכתובת הישנה עובדת" → שמירה.

וכדאי לבדוק גם את **שם התצוגה** שלה: אם היא נרשמה עם Google, השם מולא
אוטומטית מהשם האמיתי שבחשבון גוגל — היא לא הקלידה אותו. שם תצוגה מופיע
בהרבה יותר מקומות מהתיוג, והיא יכולה לשנות אותו בעצמה בכל רגע.

---

## 🇬🇧 English

1. **Run one SQL file**: [OT-23](./docs/operator-tasks/OT-23-run-m034.md)
   (`db/m034_username_choice.sql`). **Run the read-only pre-flight query
   first** — expect no rows.
2. Until it runs the site behaves exactly as before and the @ card says the
   step is pending — **but both security holes stay open**, so this one is
   worth doing promptly rather than batching.
3. Verify afterwards that `username`, `average_review` and `review_count` are
   no longer updatable by `authenticated` (the query is in OT-23 step 3).

The handle is no longer derived from the email local-part: sign-up seeds a
neutral `user_<8 hex>`, the dashboard asks once after the first sign-in, and
the profile editor has an @ card with an explanation on every step. Whether
the old address still forwards is the member's own choice.

---

## 📋 Verification checklist

- [ ] OT-23 pre-flight query → no rows
- [ ] `m034` ran, "Success", and the `NOTICE` listing the granted columns looks right
- [ ] `information_schema.column_privileges` → `username`, `average_review`, `review_count` NOT updatable by `authenticated`
- [ ] Dashboard shows "בחרו תיוג משלכם"
- [ ] Profile editor → "תיוג (@)" card, `?` tooltips open
- [ ] Changed a handle with forwarding ON → the old `/pro/<old>` redirects, not 404
