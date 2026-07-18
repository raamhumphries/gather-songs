# INSTALL GUIDE — v0.11.83 (Convention #23 per-release maintenance discipline)

**Release**: 2026-07-17
**Type**: Code-zero housekeeping — adds one project rule
**Manual op required**: NONE (no DB migration, no env vars, no
storage policy changes, no new deps)

---

## 🇮🇱 עברית — מה עליך לעשות (צעד אחר צעד)

### מה יש בגרסה הזו

בקשת בסוף הסשן הקודם: "אתה יכול לכתוב בחוקי הפרויקט לעשות בכל
גרסה את הסדר כמו שעשיתה עכשיו?" הגרסה הזו עונה בדיוק לזה — היא
מוסיפה **Convention #23** לפרויקט, שקובע רשמית שבכל גרסה חייבים
לבצע את כל עשרת השלבים של תחזוקת התיעוד:

1. יצירת קובץ נפרד לשחרור תחת `docs/changelog/v0-11-NN.md`
2. עדכון קבצי מצב תפעולי (`deferred-work`, `open-issues`, וכו')
   אם הגרסה נגעה בהם
3. הוספת קונבנציה חדשה אם עלה דפוס חדש
4. הוספת רשומה ל‑root-cause log אם תועד באג
5. פיצול קבצים שגדלו יותר מדי (לפי Convention #22)
6. עלאת מספר גרסה בכל ארבעת קבצי השורש + INSTALL_GUIDE + CONTINUATION_PROMPT
7. הרצת audit greps ובדיקות
8. וידוא עקביות של מספר הגרסה בין הקבצים
9. וידוא שלמות של כל הקישורים בתוך `docs/`
10. אריזה נכונה של הארכיון (קבצים סמויים בפנים, build artifacts בחוץ)

הגרסה הזו היא **הדגמה עצמית של החוק** — היא לא מכניסה שום פיצ'ר,
אבל היא מריצה את כל 10 השלבים כדי להראות איך החוק עובד בפועל
(במיוחד: איך שלבים 4 ו‑5, שלא רלוונטיים כאן, מדלגים אותם באופן
לגיטימי).

### מה השתנה בקבצים

**קובץ אחד עודכן משמעותית**:
- `docs/conventions/documentation.md` — נוסף בסוף Convention #23
  (כ‑160 שורות חדשות). הקובץ עלה מ‑115 שורות לכ‑299.

**חמישה קבצים עודכנו ברשומה קצרה** (עלאת מספר גרסה או שורה ב‑INDEX):
- `docs/conventions/INDEX.md` — הוספת שורה חדשה בטבלה, עדכון "22" → "23".
- `docs/changelog/INDEX.md` — הוספת שורה עליונה חדשה לגרסה 0.11.83.
- `.ai-context.md` בשורש — עדכון "Current Version" + שורת ההסבר על Convention #22-#23.
- `CHANGELOG.md` בשורש — עדכון "Current version" + מצביע ל‑Latest release.
- `README.md` בשורש — עדכון שורת הבאנר של הגרסה.
- `package.json` — 0.11.82 → 0.11.83.

**קובץ אחד חדש** — `docs/changelog/v0-11-83.md` (הרשומה של הגרסה הזו).

**שני קבצים נמחקו והוחלפו**:
- `INSTALL_GUIDE_v0.11.82.md` → `INSTALL_GUIDE_v0.11.83.md`
- `CONTINUATION_PROMPT_v0.11.83.md` → `CONTINUATION_PROMPT_v0.11.84.md`

### פעולות ידניות שאתה צריך לבצע

**אין!** גרסת תיעוד בלבד.

1. **הורד** את הקובץ `gather-songs-v0_11_83.zip` מהקישור בסוף השיחה.
2. **פרוס אותו** לתיקיית הפרויקט.
3. **וודא** בטרמינל:
   ```bash
   cd gather-songs
   npm install       # אפס שינויים בחבילות
   npm run build     # אמור לעבור נקי (זהה ל‑v0.11.82)
   npm test          # 162 עברו / 16 מדולגים / 0 נכשלו
   ```
4. **פרוס לפרודקשן** — `git push` דרך GitHub Actions ל‑Cloudflare
   Workers. אין שינויים.

### מה זה אומר לגבי סשנים עתידיים

בכל פעם שתרצה גרסה חדשה — פשוט תגיד לי מה אתה רוצה לעבוד עליו, ואני
אעבוד לפי החוק החדש: אבצע את המשימה עצמה + אריץ את כל 10 שלבי תחזוקת
התיעוד. אתה לא צריך לזכור את הרשימה — היא מוטמעת ב‑CONTINUATION_PROMPT
שיווצר בסוף כל גרסה כדי שהסשן הבא יתחיל מהמקום הנכון.

**החוק לא מוסיף לך עבודה ידנית** — הוא מוסיף לי (או לכל AI שיעבוד על
הפרויקט) עבודה. מבחינתך הזרימה לא משתנה: אתה מבקש שינוי, אני מגיש
ארכיון, אתה מפרס.

---

## 🇬🇧 English — What you need to do (step by step)

### What's in this release

At the end of the previous session you asked: "Can you write into
the project rules to do the ordering in every version like you did
now?" This release answers exactly that — it adds **Convention #23**
to the project, which formally requires every release to execute the
10-item documentation maintenance checklist:

1. Create per-release changelog entry under `docs/changelog/v0-11-NN.md`
2. Refresh operational state files (`deferred-work`, `open-issues`,
   etc.) if the release touched them
3. Add a new convention if a new pattern emerged
4. Add a root-cause entry if a bug was documented
5. Split any file that grew too large (per Convention #22)
6. Version bump across all four root docs + INSTALL_GUIDE +
   CONTINUATION_PROMPT
7. Run audit greps + tests
8. Verify version consistency across root docs
9. Verify link integrity across `docs/`
10. Archive discipline (hidden files IN, build artifacts OUT)

This release is the **self-demonstration of the rule** — it ships
NO product features but executes all 10 items to show how the rule
works in practice (in particular, how items 4 and 5, which don't
apply here, are legitimately skipped).

### What changed

**One file substantially updated**:
- `docs/conventions/documentation.md` — Convention #23 appended
  (~160 lines added). File grew from 115 → 299 lines.

**Five files got small updates** (version bump or INDEX row):
- `docs/conventions/INDEX.md` — new row + "22" → "23".
- `docs/changelog/INDEX.md` — new top row for v0.11.83.
- `.ai-context.md` (root) — Current Version + description of #22-#23.
- `CHANGELOG.md` (root) — Current version + Latest release pointer.
- `README.md` (root) — version banner line.
- `package.json` — 0.11.82 → 0.11.83.

**One new file** — `docs/changelog/v0-11-83.md`.

**Two files replaced**:
- `INSTALL_GUIDE_v0.11.82.md` → `INSTALL_GUIDE_v0.11.83.md`
- `CONTINUATION_PROMPT_v0.11.83.md` → `CONTINUATION_PROMPT_v0.11.84.md`

### Manual steps

**NONE.** Documentation-only.

1. Download `gather-songs-v0_11_83.zip`.
2. Extract into project folder.
3. Verify:
   ```bash
   cd gather-songs
   npm install       # no dep changes
   npm run build     # should pass (identical to v0.11.82)
   npm test          # 162 passed / 16 skipped / 0 failed
   ```
4. Deploy — `git push` via GitHub Actions to Cloudflare Workers.

### What this means for future sessions

Whenever you want a new release, just tell me what you want to work
on. I'll do the work AND run all 10 maintenance items automatically
per Convention #23. You don't have to remember the checklist — it
lives in `CONTINUATION_PROMPT_v0.11.NN.md` that gets updated at the
end of every release so the next session starts oriented.

**The rule adds NO manual work for you** — only for me (or any AI
working on the project). Your workflow is unchanged: you request
a change, I deliver an archive, you deploy.
