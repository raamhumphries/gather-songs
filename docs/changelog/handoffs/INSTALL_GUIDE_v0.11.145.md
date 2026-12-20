> **Archived.** This file lived at the repository root and was deleted when the
> next release replaced it (Convention #23 step 6). It is kept here because ~45
> changelog entries link to it — history is split, not shortened (Convention #22).
> The text below is unchanged; only the relative paths in its links were adjusted
> for this folder, two levels below the root where they were written.

---

# INSTALL_GUIDE — gather-songs v0.11.145

**Version 0.11.145** | Focus: the dashboard's "הצעות שנשלחו" card has a page behind it.

> ✅ **אין מה לעשות בגרסה הזאת** — בלי SQL, בלי Supabase, בלי הרשאות חדשות.
> מיזוג ל־`main` מפרסם את זה לבד.

> העבודה הזאת נכתבה כ־0.11.144, ובזמן שהיא חיכתה לאישור שלך המיזוג המקביל
> (איפוס סיסמה) נכנס ראשון ותפס את המספר. לכן הגרסה הזאת היא **0.11.145**.

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה חדש בגרסה הזאת

**💬 הכרטיס "הצעות שנשלחו" באזור האישי סוף־סוף פותח את ההצעות.**

דיווחת: _"לחיצה על הצעות שנשלחו מוביל לעמוד השירים שלי ולא להצעות"_.

מה שקרה: המספר על הכרטיס סופר את ההצעות והתגובות **שאתה כתבת** — רובן על
שירים של אנשים אחרים. הקישור הוביל ל"השירים שלי", שמציג את השירים
**שבבעלותך**. אלה שתי רשימות שונות, ולכן אפשר היה ללחוץ על "12" ולראות
עמוד שאין בו אפילו הצעה אחת. המספר עצמו תמיד היה נכון.

למה זה קרה: פשוט לא היה עמוד כזה, והכרטיס הופנה לעמוד הכי קרוב שהיה.

**מה שנבנה עכשיו — עמוד "ההצעות ששלחתי"**: כל ההצעות והתגובות שכתבת,
החדשות קודם, ובכל שורה —

- העטיפה של השיר ושמו (לחיצה פותחת את עמוד השיר),
- של מי השיר (לחיצה פותחת את הפרופיל),
- הסימון "פרטי" אם השיר אינו ציבורי,
- סוג ההצעה (טקסט / אודיו / וידאו / קישור / קובץ),
- מה נכתב (או שם הקובץ שצורף), ומתי.

יש גם מעבר בין עמודים (20 בכל עמוד), כדי שגם אחרי מאות הצעות אפשר יהיה
להגיע לכולן.

**ומה שכדאי לדעת**: אם בעל שיר הופך אותו לפרטי, ההצעה שכתבת עליו נעלמת
גם מהמספר וגם מהעמוד — יחד, אף פעם לא אחד בלי השני. זה לא כלל חדש שכתבנו
לעמוד; זו אותה הרשאה שכבר קיימת במסד הנתונים, ושניהם עוברים דרכה.

### 1. מה צריך לעשות?

**לגרסה הזאת — כלום.** אין קובץ SQL, אין שינוי בהרשאות, אין פעולה בשום לוח בקרה.

מהגרסה שלפני (0.11.144, איפוס סיסמה) נשארה מחכה **OT-25** — תיקון שדה אחד ב־Supabase, כשתי דקות, רשת ביטחון ולא תנאי לשום דבר. המדריך הקבוע: [`docs/operator-tasks/OT-25-supabase-site-url.md`](../../operator-tasks/OT-25-supabase-site-url.md).

### 2. איך לבדוק שזה עובד

1. להיכנס לאזור האישי.
2. ללחוץ על הכרטיס **"הצעות שנשלחו"**.
3. אמור להיפתח העמוד **"ההצעות ששלחתי"** עם אותו מספר שהופיע על הכרטיס.
4. לחיצה על שם שיר ברשימה → עמוד השיר, בלשונית ההצעות אפשר לראות את ההצעה
   עצמה.

אם עדיין לא שלחת אף הצעה, העמוד יסביר איפה כותבים אחת ויציע מעבר לעמוד
השירים.

---

## 🇬🇧 English

1. **Nothing to run.** No migration, no Supabase change, no new permission.
2. The dashboard's "suggestions sent" card now opens `/sugg`
   ("ההצעות ששלחתי") instead of `/mine`. The card counted
   `song_suggestions` authored by the member — overwhelmingly on other
   people's songs — while `/mine` lists songs they own, so the destination
   could never hold what the number counted (§0.11.145-A). The page did not
   exist; this release built it.
3. The list shows the song (cover, title, owner, a "private" mark), the
   suggestion's type, what was written (or the attached file's name) and
   when, newest first, 20 per page.
4. What a member may see is RLS's answer (`song_suggestions_select`: the song
   public or their own, not soft-deleted) — the same policy the dashboard
   count goes through, so the number and the page can never disagree.

---

## 📋 Verification checklist

- [ ] Dashboard → "הצעות שנשלחו" opens "ההצעות ששלחתי", not "השירים שלי"
- [ ] The page's count matches the number on the card
- [ ] A row's song title opens that song's page
- [ ] With no suggestions yet: the empty state explains where to write one
- [ ] Signed out, opening `/sugg` → the sign-in dialog, and after signing in
      it returns to `/sugg`
