# 🎨 עטיפות לשירים — עטיפה שנוצרת לכל שיר בלי תמונה

> **Design doc — generated song covers (CV-1 shipped in v0.11.132; CV-2,
> the owner picks the style, shipped in v0.11.133 — live after OT-18).** Opened 2026-11-21
> after the operator looked at `/songs`: most members don't upload a cover,
> every such card showed the same gradient, and the page looked flat.
> The design went through five mockups with the operator (options for
> "one image per filter type", per-song generative art, a filter-based
> visual language, and finally a set of music-inspired styles) before the
> decisions below. Roadmap rows **CV-1 / CV-2** on
> [`../operational/status-board.md`](../operational/status-board.md); the
> stage-2 spec also lives in
> [`../operational/deferred-work.md`](../operational/deferred-work.md#-generated-song-covers--stage-2-the-owner-picks-the-style-cv-2-surfaced-by-v011132).

---

## 0. מה ביקשת ומה הוחלט (2026-11-21)

> _"ראיתי שרוב המשתמשים לא מעלים תמונה על השיר שלהם, ואז יוצא מצב שמבחינה_
> _ויזואלית כל השירים נראים דומה והעמוד ככלל לא מעניין."_

הרעיון הראשון היה תמונת דיפולט לכל סוג סינון (ז'אנר, הסכם וכו'). בדקנו אותו
במוקאפ ומצאנו שתי בעיות: לשיר יש כמה סוגי סינון ותמונה אחת, ו**בדיוק כשמסננים
(למשל "רוק") כל הכרטיסים חוזרים להיראות זהים**. לכן הוחלט על:

1. **הז'אנר קובע את משפחת הצבע** (רוק אדום, פופ ורוד, ים־תיכונית טורקיז…).
   בלי ז'אנר → אפור־סגול ניטרלי.
2. **השיר עצמו (המזהה שלו) קובע את הסגנון, הגוון המדויק והפרטים** — כך גם
   בסינון לפי ז'אנר אחד כל שיר נראה אחרת, והעטיפה של שיר **לא משתנה לעולם**
   (גם לא כשמשנים את שם השיר).
3. **בלי שם השיר על העטיפה.**
4. **תשעה סגנונות בהשראה מוזיקלית** (התקליט ירד לבקשתך; נוספו אדוות ומד עוצמה):

   | מפתח | שם | מה רואים |
   |---|---|---|
   | `radial` | מעגל קול | ויזואלייזר עגול, כמו רמקול שפועם |
   | `lissajous` | אוסצילוסקופ | הצורה ששני צלילים יוצרים על מסך אוסצילוסקופ |
   | `strings` | מיתרים | מיתרי גיטרה רוטטים מעל פתח התהודה |
   | `piano` | קלידים | מקלדת באלכסון, כמה קלידים "לחוצים" כמו אקורד |
   | `staff` | חמשה זורמת | חמשה מתעקלת כמו סרט, עם תווים |
   | `landscape` | נוף של קול | הרים שעשויים מגלי קול, עם שמש או ירח |
   | `ripples` | אדוות | שני מקורות קול שהגלים שלהם נפגשים |
   | `vu` | מד עוצמה | נורות לד של מערכת סטריאו, עם השתקפות |
   | `bauhaus` | פוסטר גאומטרי | קומפוזיציה בסגנון פוסטר הופעות |

5. **תמונה שהועלתה תמיד גוברת.** התוויות בכרטיס (מוכנות, לב, סוג, הסכם)
   לא השתנו.
6. **בכל מקום שמוצגת תמונת שיר** (הסכמת על "כולם, לעקביות"): כרטיס השיר,
   ראש עמוד השיר, תוצאות החיפוש, "שירים שעבדתי עליהם" בפרופיל, "להמשיך
   להאזין" בעמוד השיר, "קולות קוראים בשבילך" באזור האישי, והפס של מצב
   ההאזנה. ובתמונת השיתוף ברשתות — בפריסה הקיימת "עם תמונה" (העטיפה ליד
   השם; השם נשאר).
7. **שלב 2 (CV-2) — רק אחרי שתאשר את שלב 1:** בעל השיר בוחר סגנון ו"מערבב"
   וריאציה; **הצבע נשאר לפי הז'אנר**.

---

## 1. How it works (CV-1, v0.11.132)

**Code**: `src/lib/covers/` — `palette.ts` (genres → colour families, hash,
RNG, palette), `styles.ts` (the nine styles), `index.ts` (`generateCoverSvg`,
`coverAutoStyle`, `coverDataUri`, `coverBase64Uri`). UI:
`src/c/ui/SongCover.tsx`. Tests: `src/test/song-covers.test.tsx`.

- **Deterministic.** Seed = FNV-1a of the song id (or `id:variant` for a
  stage-2 variant), then xorshift32. No `Math.random`, no `Date`, no globals
  → the server and the browser render the identical cover; hydration agrees.
- **Fixed order of random draws.** The palette always takes the first three
  numbers, then the style pick (always drawn, even when a style is forced),
  then the style's details. Consequence: **changing a song's genre changes
  only its colours, never its style** (tested).
- **Canvas** 400×400, shown with `preserveAspectRatio="xMidYMid slice"` /
  `object-cover`: square slots (song page, search, profile, link preview)
  show the whole square; the wide card (~300×176) shows the middle band. Each
  style keeps its key content inside roughly x 50..350, y 100..300.
- **Rendered as `<img src="data:image/svg+xml,…">`**: each cover is its own
  SVG document (short ids inside never collide), the DOM stays small, no
  `dangerouslySetInnerHTML` (the audit allows it only in `JsonLd.tsx`), and
  `SongCover` has no hooks — it works in server and client components.
- **Small.** ~4.5 KB per cover on average (≤ 9 KB per style, tested) —
  `<use>`, `<pattern>`, shared group attributes and `#rrggbb` colours. A
  48-card `/songs` page carries ~220 KB of covers before gzip (SVG compresses
  well). The mockup's straightforward version was 15–44 KB per cover.
- **Link preview** (`src/app/songs/[id]/opengraph-image.tsx`): a public song
  without `cover_url` gets `coverBase64Uri(...)` in the existing with-cover
  layout. Checked by rendering all nine styles through `next/og`
  (Satori + resvg draw `<use>`, patterns, masks, blur and turbulence). The
  privacy gate (private song → brand card) is untouched.
- **Paper grain** (`feTurbulence`, 9 % opacity) on every cover; `grain:
  false` turns it off if a renderer ever struggles with it.

### Colour families (`COVER_GENRES`)

Spread out from the approved mockup — mizrahi / country / world (orange),
jazz / hip-hop (gold) and pop / R&B (pink-violet) sat too close. Vivid
genres get their own hue band; country, classical, metal and "other" are
told apart by low saturation. A song moves at most ±7° inside its family.
A test keeps every pair ≥ 18° apart in hue or ≥ 20 points in saturation, and
fails if a genre is added to `GENRES` without a colour.

| ז'אנר | גוון° | רוויה% | | ז'אנר | גוון° | רוויה% |
|---|---|---|---|---|---|---|
| רוק | 0 | 72 | | ים-תיכונית | 176 | 68 |
| מוזיקת עולם | 20 | 85 | | אלקטרוני | 196 | 90 |
| מזרחית | 38 | 92 | | דתית / פיוט | 214 | 62 |
| היפ-הופ / ראפ | 56 | 90 | | ג'אז | 238 | 55 |
| קאנטרי | 30 | 38 | | אחר | 262 | 30 |
| קלאסי | 48 | 18 | | R&B / סול | 282 | 60 |
| פולק / אקוסטי | 90 | 45 | | פופ | 322 | 75 |
| רגאיי | 122 | 62 | | מטאל | 0 | 6 |
| ילדים | 152 | 70 | | (בלי ז'אנר) | 250 | 9 |

> ⚠️ **Changing a value here changes the covers of every existing song in
> that genre** (style stays). That's fine — nothing is stored — but do it on
> purpose. Changing the hash, the RNG, the draw order or the style list order
> changes **every** cover; `song-covers.test.tsx` pins seeds and automatic
> styles so that can't happen by accident.

---

## 2. Stage 2 — the owner picks the style (CV-2, not built)

> ✅ **Built in v0.11.133** (m031 / OT-18) as specified below. The operator's
> extra rule when approving it (2026-11-21): _"שים לב למקום שבו אתה שם את
> הדברים, שלא יהיה אופציה לאנשים שאינם בבעלים לערוך את זה, וככלל זה צריך
> להיות באפשרויות שקשורות לשיר ולא בשום מקום אחר"_ — so the picker lives
> only in the upload form's media step and on the owner-only edit page;
> the song page, cards and profile only display. Code:
> `src/c/sng/CoverPicker.tsx`, `src/lib/covers/choice.ts`
> (`withCoverColumns`, `readCoverChoice`, `coverChoiceUpdate`,
> `coverChoiceSupported`). The heading keeps its original wording so links
> to it still work.

**Waits for**: the operator approving CV-1 after seeing it live. _(Approved 2026-11-21.)_

1. **Migration** (the next free number — m031 / m032 are earmarked for R-3 /
   R-4; _built as m031, R-3 / R-4 move to m032 / m033_): `songs.cover_style TEXT NULL` with a CHECK limiting it to the nine
   keys above (NULL = automatic) and `songs.cover_variant INTEGER NOT NULL
   DEFAULT 0` with `CHECK (cover_variant >= 0)`. Idempotent (`DO $$`, `IF NOT
   EXISTS`); check that `m009_lock_song_immutable_fields` and the songs RLS
   let the owner update them. A new **OT-N guide** + a row in
   `docs/operator-tasks/WORKDAY.md`.
2. **Works before the migration runs**: detect the columns (the
   `openCallSupported` pattern in `src/lib/openCall.ts`); missing → no picker,
   automatic cover.
3. **The picker** — in the upload form's media step (`src/c/sng/upload/
   MediaStep.tsx`, next to the cover upload) and in `src/c/sng/EditSongForm.tsx`:
   - nine thumbnails in the colour of the genre currently chosen in the form
     (changing the genre recolours them live);
   - until the owner chooses, the automatic style carries an "אוטו׳" tag;
   - **"ערבב וריאציה"** → `cover_variant + 1` (if no style was chosen yet,
     first set `cover_style` to the current automatic style —
     `coverAutoStyle(id)`);
   - **"חזרה לבחירה אוטומטית"** → `null` / `0`;
   - **no colour control at all**; an uploaded image still wins;
   - new song: the id doesn't exist before insert — preview with a temporary
     id and save style / variant with the insert (or generate the id on the
     client), so the saved cover matches the preview.
4. **Display**: every place that renders `SongCover` passes `cover_style` /
   `cover_variant` (the generator already accepts both and is tested for
   them); add the columns to the queries that feed those places, guarded by
   the detection in (2).
5. **Translations**: the style names (`he` / `en`) and the picker labels via
   `src/i18n/translations.csv` → `npm run build:i18n`.

| key | he | en |
|---|---|---|
| `radial` | מעגל קול | Sound circle |
| `lissajous` | אוסצילוסקופ | Oscilloscope |
| `strings` | מיתרים | Strings |
| `piano` | קלידים | Keys |
| `staff` | חמשה זורמת | Flowing staff |
| `landscape` | נוף של קול | Soundscape |
| `ripples` | אדוות | Ripples |
| `vu` | מד עוצמה | VU meter |
| `bauhaus` | פוסטר גאומטרי | Geometric poster |

The mockup of the picker the operator approved: a live preview card on one
side; genre select (with "the colour follows the genre"), the nine style
thumbnails, "🎲 ערבב וריאציה", "חזרה לבחירה אוטומטית", and "או — העלאת תמונה
משלך (כמו היום)" under them.

---

## 3. Small things noticed, not done

- **"אחר" and "no genre" look alike** (muted violet vs. neutral grey-violet).
  Arguably right — both mean "no particular genre" — but they could be pulled
  apart if the operator wants.
- **Bauhaus** is the least "musical" style; the operator kept it.
