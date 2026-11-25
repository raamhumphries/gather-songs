# INSTALL_GUIDE — gather-songs v0.11.141

**Version 0.11.141** | Focus: BH-1, "Behind the song". **One SQL file when convenient (OT-22).**

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה חדש בגרסה הזאת

**📖 מאחורי השיר.** אפשרות להסביר שיר — לא חובה:

- **לשונית "מאחורי השיר"** בעמוד השיר, אחרי "מילים":
  - **הסיפור**: איך השיר נולד, קו המחשבה, ודימויים וסמלים (כל דימוי בכרטיס
    משלו).
  - **שורה אחר שורה**: השורות שיש להן הסבר מסומנות. לחיצה על שורה פותחת את
    ההסבר ממש מתחתיה, במחשב ובטלפון. הסבר יכול להיות על שורה אחת או על כמה
    שורות ברצף (בית שלם). יש גם "לפתוח את כל ההסברים".
  - מבקרים רואים את הלשונית רק כשיש בה משהו. בעל השיר רואה אותה גם ריקה, עם
    הזמנה לכתוב.
- **עמוד "מאחורי השיר" לבעל השיר**: נכנסים אליו מתיבה בראש "עריכת שיר" או
  מ"עריכה" בלשונית. כותבים את הסיפור, ולוחצים על שורות כדי להסביר אותן.
- **כשמשנים את המילים** ההסברים נשארים על השורות שלהם. אם שורה שונתה, ההסבר
  לא נמחק: הוא מוסתר מהמאזינים, ובעל השיר רואה אותו ומחבר אותו לשורות אחרות
  או מוחק אותו.
- **גרסה למילים של כותב/ת**: ההסברים לשורות הם של כותב/ת המילים, והם מופיעים
  גם בעמוד הגרסה. הסיפור שייך לכל שיר בנפרד.
- **בלי בחירת "סוג" להסבר**, כמו שהחלטת.

### 1. מה צריך לעשות? — **קובץ SQL אחד, מתי שנוח (OT-22)**

עד שתריץ את הקובץ האתר עובד כרגיל: הלשונית לא מופיעה, והעמוד של בעל השיר
מסביר שצריך את הצעד הזה.

1. GitHub → `db/m033_song_behind.sql` → העתקה (Copy raw file).
2. Supabase → SQL Editor → New query → הדבקה → **Run**.
3. אמורות להופיע שתי שורות, ולצד כל אחת `true`.

מדריך מלא: [`docs/operator-tasks/OT-22-run-m033.md`](./docs/operator-tasks/OT-22-run-m033.md)
(הוא גם ברשימה של [יום העבודה המרוכז](./docs/operator-tasks/WORKDAY.md)).

---

## 🇬🇧 English

- "Behind the song" (BH-1): a song-page tab with the story and explained lines,
  and an owner-only `/songs/[id]/behind` page. Tables `song_story` and
  `song_line_notes` in `db/m033_song_behind.sql` (operator task OT-22). Before
  it runs: no tab, and the owner page explains the step.

---

## 📋 Verification checklist

- [ ] `package.json` version = `0.11.141`
- [ ] `npm run lint` = 0 errors; `npm test` = all pass / 16 skipped / 0 fail
- [ ] `npx tsc --noEmit` = 0 errors; `npm run build` passes
- [ ] before OT-22: a song page has no "Behind the song" tab; `/songs/<id>/behind` (owner) shows "One step left in the database"
- [ ] after OT-22: write a story + one line note on your song → the tab shows both; tapping the marked line opens the explanation; editing that line in the lyrics turns the note into "the line changed" on the owner page

---

*Related docs*: [`docs/changelog/v0-11-141.md`](./docs/changelog/v0-11-141.md) · [`docs/design/song-behind.md`](./docs/design/song-behind.md) · [`CONTINUATION_PROMPT_v0.11.142.md`](./CONTINUATION_PROMPT_v0.11.142.md).
