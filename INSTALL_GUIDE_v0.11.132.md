# INSTALL_GUIDE — gather-songs v0.11.132

**Version 0.11.132** | Focus: CV-1, an own cover for every song without an image. **Nothing for you to do.**

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה חדש בגרסה הזאת

**🎨 לכל שיר בלי תמונה יש עכשיו עטיפה משלו.**

- עד עכשיו כל שיר בלי תמונה הציג את אותו גרדיאנט, וכל הכרטיסים ב"גלה שירים"
  נראו אותו דבר.
- עכשיו כל שיר כזה מקבל עטיפה שנוצרת בשבילו:
  - **הז'אנר קובע את הצבע** (רוק אדום, פופ ורוד, ים־תיכונית טורקיז, וכו').
  - **השיר עצמו קובע את הסגנון**, אחד מתשעה: מעגל קול, אוסצילוסקופ, מיתרים,
    קלידים, חמשה זורמת, נוף של קול, אדוות, מד עוצמה, פוסטר גאומטרי. השיר
    קובע גם את הגוון המדויק ואת הפרטים.
- **העטיפה של שיר לא משתנה לעולם**, גם אם משנים את השם שלו. אם משנים את
  הז'אנר, משתנה רק הצבע.
- **בלי שם השיר על העטיפה.** שיר שהעלו לו תמונה ממשיך להציג את התמונה.
- **איפה רואים את העטיפות:**
  - בכרטיסי השירים;
  - בראש עמוד השיר;
  - בחיפוש;
  - ב"שירים שעבדתי עליהם" בפרופיל;
  - ב"להמשיך להאזין";
  - ב"קולות קוראים בשבילך" באזור האישי;
  - במצב האזנה;
  - **בתמונה שמופיעה כשמשתפים שיר בוואטסאפ או בפייסבוק.**
- הצבעים של ז'אנרים שהיו קרובים מדי במוקאפ (מזרחית, קאנטרי ומוזיקת עולם;
  ג'אז והיפ־הופ; פופ ו־R&B) הורחקו זה מזה.

### 1. מה צריך לעשות? — **כלום**

אין קובץ SQL ואין הגדרה חדשה. אחרי המיזוג Cloudflare מעלה את הגרסה לבד.

**בדיקה קצרה, מומלצת:**
1. להיכנס ל"גלה שירים". השירים בלי תמונה צריכים להיראות שונים זה מזה.
2. לסנן לפי "רוק". כל השירים אדומים, וכל אחד נראה אחרת.
3. לפתוח שיר בלי תמונה. בראש העמוד מופיעה העטיפה המלאה.
4. לשתף קישור לשיר כזה בוואטסאפ. בתצוגה המקדימה מופיעה העטיפה ליד השם.
   (וואטסאפ שומר תצוגות ישנות, אז לשיר ששותף כבר בעבר זה יכול לקחת זמן.)

### 2. ההחלטות שלך

נוספו שתי החלטות, בלי שום עבודה מצדך. שתיהן מופיעות גם ב־
[`docs/operator-tasks/WORKDAY.md`](./docs/operator-tasks/WORKDAY.md):

- **D-4 — העטיפות:** אחרי שתראה אותן באתר, תגיד אם זה נראה טוב. אם כן,
  נבנה את שלב 2: בעל השיר בוחר סגנון ו"מערבב". הצבע נשאר לפי הז'אנר.
- **D-5 — עדכון Next.js:** בבנייה הופיעה התראת אבטחה (ברמה בינונית) על
  גרסת Next.js שבאתר. ההמלצה: לעדכן, כגרסה נפרדת עם בדיקה מלאה. **לא עודכן
  בלי אישורך.**

---

## 🇬🇧 English

### 0. What's new

Every song without an uploaded cover gets its own generated cover:
- the genre picks the colour family;
- the song id picks one of nine music-inspired styles, the shade and the
  details;
- the cover is deterministic, so a song keeps it forever;
- no title on the cover, and an uploaded cover still wins.

It shows wherever a song thumbnail appears, and in the link-preview image
(`src/lib/covers/`, `src/c/ui/SongCover.tsx`; design
`docs/design/song-covers.md`).

Stage 2 (the owner picks the style) waits for the operator's approval (D-4).
Also recorded: SEC-1 / D-5, moderate Next.js advisories on 16.4.2. Not
upgraded in this release.

### 1. What to do

Nothing — no SQL, no settings.

---

## 📋 Verification checklist

- [ ] `package.json` version = `0.11.132`
- [ ] `npm test` = 1238 pass / 16 skipped / 0 fail
- [ ] `npx tsc --noEmit` = 0 errors
- [ ] `/songs`: songs without an image show different covers; filter by a genre: same colour family, different covers
- [ ] a song page without an image shows the full square cover; with an image, the image as before
- [ ] search, profile "songs I worked on", "keep listening", dashboard open calls: covers instead of the note icon
- [ ] sharing a public song without an image: the preview shows the cover next to the title; a private song still shows the brand card
- [ ] `/en/songs` the same

---

*Related docs*: [`docs/changelog/v0-11-132.md`](./docs/changelog/v0-11-132.md) · [`docs/design/song-covers.md`](./docs/design/song-covers.md) · [`docs/operator-tasks/WORKDAY.md`](./docs/operator-tasks/WORKDAY.md) · [`CONTINUATION_PROMPT_v0.11.133.md`](./CONTINUATION_PROMPT_v0.11.133.md).
