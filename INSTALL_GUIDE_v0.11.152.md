# INSTALL_GUIDE — gather-songs v0.11.152

**Version 0.11.152** | Focus: DOC-1 — the handoff archive, and 0 broken links.

> ✅ **אין משימה בשבילך.** אין SQL, אין קוד, אין הגדרות. תיעוד בלבד.

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה יש בגרסה

**55 קישורים שבורים בתיעוד — עכשיו אפס.**

הבעיה: כל גרסה כותבת שני קבצים בשורש — קובץ ההמשך (`CONTINUATION_PROMPT`)
ומדריך ההתקנה (`INSTALL_GUIDE`) — והמוסכמה אמרה **למחוק** את הזוג הקודם כשכותבים
את החדש. אבל כל רשומת changelog מסתיימת בקישור לזוג **שלה**, אז אחרי כל גרסה
עוד שני קישורים הפכו למתים. הצטברו 55 קישורים שבורים ב־45 רשומות.

אותה מוסכמה גם הריצה בדיקת קישורים שדיווחה על זה — בכל גרסה מחדש. אף אחד לא
תיקן, כי שתי האפשרויות הברורות גרועות: לשכתב 55 שורות היסטוריות, או לצמצם את
הבדיקה כדי שתפסיק להתלונן.

**הפתרון: מארכבים במקום למחוק.**
- נוצרה תיקייה `docs/changelog/handoffs/` עם **עשרת הקבצים** שהקישורים באמת
  מצביעים עליהם. שחזרתי אותם מתוך ה־commit שמחק כל אחד, כך שהטקסט הוא מה
  שאותה גרסה פרסמה.
- 55 הקישורים מצביעים עכשיו לשם.
- **המוסכמה שונתה**: מעכשיו מעבירים את הקבצים לתיקייה במקום למחוק אותם. הגרסה
  הזו היא הראשונה שעושה את זה — המדריך של 0.11.151 הועבר, לא נמחק.

**למה עשרה ולא כל 104?** בהיסטוריה של הפרויקט יש 104 קבצים כאלה. להכניס את
כולם זה מגה־בייט של טקסט שכל שיחה עתידית תצטרך לגלול מעליו, בשביל לתקן קישורים
שאף אחד לא לוחץ עליהם. עשרה זה בדיוק מה שהיה שבור ונגיש. השאר נשארים בהיסטוריה
של git, שהיא הארכיון האמיתי, ויש הוראה איך לשלוף אותם.

**מה שונה בתוך הקבצים ששוחזרו:** הטקסט לא נגעתי בו. רק נתיבי הקישורים
הפנימיים הותאמו לעומק החדש — הקבצים נכתבו בשורש, ומשם `./docs/...` כבר לא
מוביל לשום מקום. לכל קובץ יש כותרת שאומרת בדיוק את זה.

### 1. מה צריך לעשות?

**כלום.** המיזוג ל־`main` מפרסם כרגיל, ושום דבר באתר לא השתנה.

---

## 🇬🇧 English

**Deploy**: merging to `main` publishes. Documentation only — no code, no
dependency, no SQL, no operator task.

**DOC-1**: Convention #23 step 6 deleted each release's handoff and install
guide when it wrote the next pair, while every past changelog entry's footer
linked to its own — 55 dead links across 45 entries, reported by step 9 at
every release. The ten guides those footers reach were recovered from the
commits that deleted them into `docs/changelog/handoffs/`; step 6 now says
`git mv`, not delete. Text unchanged; only the files' own relative paths were
adjusted for the new depth, and each says so in a banner.

**Result**: 0 broken internal links across `docs/`, `specs/` and the root —
the first clean check since v0.11.82.

**New**: `docs/changelog/handoffs/` (10 guides + INDEX),
`docs/changelog/v0-11-152.md`.
