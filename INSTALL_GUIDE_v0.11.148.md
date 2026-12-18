# INSTALL_GUIDE — gather-songs v0.11.148

**Version 0.11.148** | Focus: CRS-1 — follow other members.

> 👥 **משימה אחת בשבילך: OT-27 (הרצת `m036`, שתי דקות).** בלעדיה האתר נראה
> ועובד בדיוק כמו היום; איתה נדלק המעקב.

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה יש בגרסה

**מעקב אחרי משתמשים** — לפי התכנון שאישרת ([`docs/design/follow.md`](./docs/design/follow.md)):
- כפתור **"עקוב"** בפרופיל (ליד הכפתור הראשי) ובכרטיס היוצר בעמוד השיר.
- **"12 עוקבים · עוקב/ת אחרי 30"** בשורת הצ'יפים של הפרופיל. בפרופיל שלך זה
  קישור לרשימות.
- מתג **"רק ממי שאני עוקב/ת אחריו"** בעמוד השירים.
- כרטיס **"חדש ממי שאני עוקב/ת אחריו"** באזור האישי.
- עמוד **`/following`** — מי אני עוקב/ת אחריו ומי עוקב אחריי. **רק את/ה רואה.**
- התראה כשמישהו מתחיל לעקוב אחריך (לכל היותר אחת בשבוע מאותו אדם).

**בנוסף**: לעמוד הכתיבה נוספה כותרת נסתרת לקוראי מסך. במסך לא משתנה כלום.

### 1. מה צריך לעשות?

1. **הפרסום כבר קרה** — המיזוג ל־`main` בונה ומעלה את האתר.
2. **OT-27** — להריץ את `db/m036_user_follows.sql` ב־Supabase:
   [`docs/operator-tasks/OT-27-run-m036.md`](./docs/operator-tasks/OT-27-run-m036.md).
   בסוף מופיעות חמש שורות: `true`, `3`, `true`, `1`, `1`.

לא צריך אחריו את ההרצה החוזרת של `m034`.

### 2. בדיקה — שני חשבונות, חמש דקות

המדריך, שלב 3: לעקוב מחשבון א' אחרי חשבון ב', לראות את ההתראה אצל ב', להדליק
"רק ממי שאני עוקב/ת" בעמוד השירים, ולבטל מעקב מ־`/following`.

---

## 🇬🇧 English

**Deploy**: merging to `main` publishes (Workers Builds). No env changes.

**Operator — OT-27**: run `db/m036_user_follows.sql` in the Supabase SQL
Editor (table `user_follows` + RLS, `follow_stats()`, a `new_follower`
trigger). Pass: the last query shows `true`, `3`, `true`, `1`, `1`. Then the
two-account check in OT-27 step 3. Independent of the m034 re-run.

**New files**: `db/m036_user_follows.sql`, `docs/operator-tasks/OT-27-run-m036.md`,
`src/lib/follow.ts`, `src/c/pro/FollowButton.tsx`, `src/c/dash/DashFollowing.tsx`,
`src/app/following/page.tsx`, `src/test/follow.test.ts`,
`src/test/follow-button.render.test.tsx`.
