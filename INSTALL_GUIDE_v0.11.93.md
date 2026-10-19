# INSTALL_GUIDE — gather-songs v0.11.93

**Version 0.11.93** | Focus: song versions (S-2). Claude-only release; one new optional operator task (OT-8, deferred).

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה חדש בגרסה הזאת

**🎵 גרסאות לשירים** — החלק השני של עמוד השיר החדש:

1. **עמוד "ניהול גרסאות"** לכל שיר שלך (כפתור בצד "איך להאזין"). לכל גרסה:
   - **שם** (למשל "דמו מהבית", "הופעה בבארבי") ו**סוג** — דמו, אקוסטית, גרסה
     מלאה, הופעה חיה, רמיקס, אינסטרומנטלית, קאבר, אחר (כפתורי בחירה).
   - **תאריך הקלטה** ו**כמה מילים** על הגרסה (לא חובה).
   - **האזנה**: אחד מקבצי השיר, **העלאת קובץ חדש**, ו/או קישורי YouTube /
     Spotify / Suno.
   - **מי עשה את הגרסה**: שם ו/או **@שם משתמש באתר** (ואז השם מקשר לפרופיל),
     ותפקיד — שירה, הפקה, גיטרות…
   - הזזה למעלה/למטה, עריכה ומחיקה.
2. **בעמוד השיר** — בצד מופיעות **"הגרסה המקורית"** והגרסאות. בחירה בגרסה
   מחליפה את הנגן, את "מי עשה את הגרסה" ואת "על הגרסה".
3. **הרשאות**: רק אתה יכול לערוך גרסאות של השירים שלך. מי שרואה את השיר רואה
   את הגרסאות שלו (שיר פרטי — רק אתה).

### 1. מה צריך לעשות? — **כלום עכשיו.**

כדי **להפעיל** את הגרסאות צריך להריץ פעם אחת קובץ SQL — **OT-8** (כ־2 דקות,
מדריך מלא: [OT-8](./docs/operator-tasks/OT-8-run-m021.md)). הוא נדחה כמו
שביקשת — מתי שתרצה, והכי נוח יחד עם OT-6 ו־OT-7. עד אז האתר עובד בדיוק כמו
ב־0.11.92, ועמוד "ניהול גרסאות" מסביר שחסר הצעד הזה.

### 2. איך לבדוק (אחרי OT-8, לא חובה)

1. שיר שלך → "ניהול גרסאות" → "הוספת גרסה" → שם + סוג + קישור YouTube →
   "שמירת הגרסה".
2. חזרה לעמוד השיר → בצד "גרסאות": "הגרסה המקורית" + הגרסה החדשה. לחיצה
   מחליפה את הנגן.

### 3. המשימות שלך — עדיין נדחות, לפי הסדר המומלץ

OT-6 + OT-7 + OT-8 (שלושה קבצי SQL, ~6 דק' ביחד) → OT-2 → OT-1 → OT-4 → OT-3 →
OT-5. פירוט מלא ב־[לוח המצב](./docs/operational/status-board.md).

---

## 🇬🇧 Installation guide — English

### 0. What's new

Song versions (S-2): an owner-only "Versions" page per song (name, kind
chips, date, notes, audio — an existing song file, a new upload or links —
and credits with optional @username links), and the song page lists "the
original" + versions; the player, team and notes follow the chosen one.

### 1. What to do — nothing now. To switch versions on, run `m021` once (OT-8, ~2 min, deferred).

### 2. Optional check (after OT-8)

Your song → "Manage versions" → add one → the song page lists it and
switches the player.

---

## 📋 Verification checklist

- [ ] `package.json` version = `0.11.93`
- [ ] `npm test` = 516 pass / 16 skipped / 0 fail
- [ ] `npx tsc --noEmit` = 0 errors
- [ ] Before m021: song pages unchanged; `/songs/[id]/versions` shows the "one step left" note
- [ ] After m021: add / edit / delete / reorder versions; song page switches versions

---

*Related docs*: [`docs/changelog/v0-11-93.md`](./docs/changelog/v0-11-93.md) · [`docs/design/song-page.md`](./docs/design/song-page.md) · [OT-8](./docs/operator-tasks/OT-8-run-m021.md).
