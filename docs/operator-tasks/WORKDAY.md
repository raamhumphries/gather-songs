# 🗓️ יום עבודה מרוכז — כל מה שמחכה לך, במקום אחד

> **One page for the operator's batch day** (asked 2026-11-02: _"מה שצריך
> פעולה שלי רשום כעבודה להמשך […] כדי שאוכל לעבוד על הכל במרוכז ביום אחר
> (עם הוראות לכל מה שאני צריך לעשות כמובן)"_).
> Every item links to its full step-by-step guide. Kept up to date every
> release (Convention #24) together with the
> [status board](../operational/status-board.md).
>
> **עודכן לאחרונה**: v0.11.155 (2026-12-21) — נוסף **OT-29** (`m038`, ההגנה על ההרשמה), ו־OT-26/27/28 סומנו כבוצעו. ⚠️ OT-29 חייב לבוא אחרי ההרצה החוזרת של `m034`

**אין לחץ.** האתר עובד גם בלי אף אחד מהדברים כאן. כל משימה רק "פותחת"
משהו שכבר כתוב ומחכה.

**כשתסיים משימה, תגיד לי** (אפשר את כולן בהודעה אחת), ואעדכן את לוח
המצב ואבדוק שהכול עובד.

---

## חלק 1 — קבצי SQL (בערך 30 דקות, הכי משתלם)

כולם באותם צעדים בדיוק:

1. ב־GitHub, בריפו `gather-songs`, נכנסים לתיקייה `db` ופותחים את הקובץ.
2. לוחצים על **Copy raw file** (כפתור ההעתקה).
3. ב־[supabase.com](https://supabase.com) פותחים את הפרויקט ← **SQL Editor** ←
   **New query**.
4. מדביקים (Ctrl+V) ולוחצים **Run**.
5. מחכים להודעה הירוקה (או לתוצאת הבדיקה שכתובה בטבלה).

> ⚠️ הודעה אדומה? **לא לתקן לבד.** צלם מסך, שלח לי, ועבור לקובץ הבא. כל
> קובץ הוא "הכול או כלום", כך ששום דבר לא נשבר.

**להריץ לפי הסדר הזה:**

| ✔ | משימה | הקובץ | מה אמור להופיע | מה זה פותח | מדריך מלא |
|---|---|---|---|---|---|
| ☐ | OT-6 | `m019_fix_rating_stats_and_profile_cover.sql` | שורה `cover_url \| text \| YES` | הדירוגים עובדים + תמונת רקע בפרופיל | [OT-6](./OT-6-run-m019.md) |
| ☐ | OT-7 | `m020_song_play_count.sql` | "Success. No rows returned" | מונה השמעות לשירים | [OT-7](./OT-7-run-m020.md) |
| ☐ | OT-8 | `m021_song_versions.sql` | שתי שורות עם `true` | גרסאות לשירים (דמו, אקוסטית…) | [OT-8](./OT-8-run-m021.md) |
| ☐ | OT-9 *(לא חובה)* | `m022_rename_legacy_role_tags.sql` | `old_spellings_left = 0` | ניקוי שמות תפקידים ישנים במסד | [OT-9](./OT-9-run-m022.md) |
| ☐ | OT-10 | `m023_song_lyrics_source.sql` | שורה `lyrics_source_song_id \| uuid \| YES` | גרסה למילים של כותב/ת אחר/ת | [OT-10](./OT-10-run-m023.md) |
| ☐ | OT-11 | `m024_profile_tagline_and_open_to_collab.sql` | "Success" | "קצת עליי" + "פתוח/ה לשיתוף פעולה" | [OT-11](./OT-11-run-m024.md) |
| ☐ | OT-12 | `m025_song_open_call.sql` | "Success" | קול קורא על שיר | [OT-12](./OT-12-run-m025.md) |
| ☐ | OT-13 | `m026_song_agreement.sql` | "Success" | שמירת ההסכם על השיר | [OT-13](./OT-13-run-m026.md) |
| ☐ | OT-14 | `m027_song_agreement_approval.sql` — **רק אחרי OT-13** | "Success" | אישור ההסכם ע״י השותף/ה | [OT-14](./OT-14-run-m027.md) |
| ☐ | OT-15 | `m028_profile_role_details.sql` | "Success" | תפקיד ראשי + פרטים מקצועיים + **עמוד שירות ו"בקשת הצעה"** (0.11.126) + **חיפוש שותפים ומפה לפי שירותים ופרטים** (0.11.127–0.11.128) | [OT-15](./OT-15-run-m028.md) |
| ☐ | OT-16 | `m029_rights_record.sql` | "Success", ואז בדיקה: `SELECT * FROM public.rights_log_check();` ← `first_broken_id` ריק | תיעוד הזכויות: ברירת מחדל לסוג החוזה + יומן | [OT-16](./OT-16-run-m029.md) |
| ☐ | OT-17 | `m030_rights_timestamps.sql` — **רק אחרי OT-16** | "Success" | אישורי זמן חיצוניים לתיעוד + כפתור "הורדת התיעוד". **בדיקה באתר** (בחלק הבדיקה למטה) | [OT-17](./OT-17-run-m030.md) |
| ☐ | OT-18 | `m031_song_cover_style.sql` | "Success" | בעל השיר בוחר את העטיפה (בהעלאה ובעריכת שיר) | [OT-18](./OT-18-run-m031.md) |
| ☐ | OT-19 | `m032_storage_capacity.sql` — **ואחריו שורה אחת עם שם המשתמש שלך** (במדריך) | "Success", ואז `UPDATE 1` | התראה אליך כשהמקום לקבצים מתמלא (70% / 90% / נגמר) + הודעה למשתמש רק כשהקובץ שלו לא נכנס | [OT-19](./OT-19-run-m032.md) |
| ☐ | OT-22 | `m033_song_behind.sql` | שתי שורות עם `true` | **"מאחורי השיר"**: הסיפור של השיר והסברים לשורות (לשונית בעמוד השיר + עמוד כתיבה לבעל השיר) | [OT-22](./OT-22-run-m033.md) |
| ✅ | ~~OT-26~~ | `m035_suggestion_files_privacy.sql` — **בוצע 2026-12-18** | כלל קריאה אחד לדלי (`suggestion_files_select_visible`), אף אחד בלי סינון דלי | **תיקון אבטחה**: קבצים שצורפו לתגובות נפתחים רק למי שרואה את התגובה | [OT-26](./OT-26-run-m035.md) |
| ✅ | ~~OT-27~~ | `m036_user_follows.sql` — **רץ 2026-12-18.** הבדיקה באתר (שלב 3) נדחתה להמשך: CHK-1 בלוח המצב | — | מעקב אחרי משתמשים — פעיל | [OT-27](./OT-27-run-m036.md) |
| ✅ | ~~OT-28~~ | `m037_image_descriptions.sql` — **רץ 2026-12-18** (`exists` ×3, `true` ×2). הבדיקה באתר (שלב 3) נדחתה להמשך: CHK-2 בלוח המצב | — | תיאור לתמונות — פעיל | [OT-28](./OT-28-run-m037.md) |
| ☐ | **OT-29** | `m038_restore_signup_guard.sql` — ⚠️ **אחרי ההרצה החוזרת של `m034`, תמיד** | `guard_restored = true` | מחזיר את ההגנה שמונעת שהרשמה תיפול אם יצירת הפרופיל נכשלת. `m034` מוחק אותה בכל פעם שהוא רץ |

**בדיקה מהירה באתר אחרי כולם** (5 דקות):
- **פרופיל ← עריכה**: יש "קצת עליי", "התפקיד והפרטים המקצועיים", "השירותים
  שלי" ו"סוג החוזה שלי כברירת מחדל". ממלאים, שומרים.
- **בפרופיל**: פס העובדות, "מה אני עושה" (אם הדלקת שירותים) והכרטיס "כיוון השותפות".
- **שיר שלך**: מופיעים "ניהול גרסאות" ו"קול קורא"; ב**עריכת השיר** מופיעה "עטיפת השיר" (OT-18), ומתחת לשדה המילים הקישור "למאחורי השיר" (OT-22).
- **אישור זמן (OT-17)**: אחרי ששמרת ברירת מחדל, חכה 10 שניות ורענן את
  הפרופיל ← "היסטוריית השינויים" ← בשורה העליונה "אישור זמן חיצוני: …".
  **זו הבדיקה האמיתית הראשונה** של אישורי הזמן — לא הופיע? תגיד לי.

---

## חלק 1א — Cloudflare (בערך 15 דקות, הכול בחינם)

הכול באותו לוח בקרה: [dash.cloudflare.com](https://dash.cloudflare.com).

- [ ] **OT-21** — **לפתוח את R2**, "הדיסק בענן" של Cloudflare, וליצור בו שני
  דליים: `gather-songs-audio` ו־`gather-songs-cache`, **בלי** גישה ציבורית.
  זו החלופה לאחסון של Supabase: 10 GB בחינם במקום 1 GB, בלי תשלום על השמעות.
  אחרי שתגיד לי "R2 מוכן", אני מעביר אליו את קבצי האודיו (SC-11) ומפעיל שמירת
  דפים מלאה (SC-2), הצעד הבא נגד שגיאות זמן המעבד. ייתכן שיבקשו אמצעי תשלום
  כדי להפעיל, בלי חיוב במסגרת החינמית. (כ־10 דקות)
  → [מדריך מלא](./OT-21-enable-r2.md)
- [ ] **OT-20** *(לא חובה)* — כלל אחד (Security rules ← Custom rule ← Block)
  שעוצר בוטים שמחפשים `wp-admin` ו־`.php` לפני שהם מגיעים לאתר. מאז 0.11.136
  האתר כבר עונה להם בזול, אז זה רק שיפור. (כ־3 דקות)
  → [מדריך מלא](./OT-20-block-bot-probes.md)
- [ ] **בדיקה, שבוע אחרי 0.11.136** — Workers & Pages ← gather-songs ←
  Observability ← Events, סינון `$metadata.error` exists, 7 ימים. לצלם ולשלוח
  לי: נראה כמה שגיאות זמן מעבד נשארו.

---

## חלק 2 — כניסה עם Google לכולם (בערך 10 דקות)

היום רק אתה יכול להתחבר עם Google. אחרי השלב הזה — כל אחד.

☐ **OT-2** — ב־Google Cloud Console: **OAuth consent screen** ← **Publish
app**. ב־Supabase: **Authentication** ← **URL Configuration**, ולוודא את
כתובת החזרה. → [מדריך מלא](./OT-2-google-oauth-publish.md)

---

## חלק 3 — שליחת מיילים (בערך 45 דקות)

בלי זה, מי שנרשם עם מייל לא מקבל מייל אישור, ושחזור סיסמה לא עובד.

☐ **OT-1** — חשבון Resend ← הוספת הדומיין ורשומות DNS ב־Cloudflare (ענן
אפור!) ← מפתח API ← SMTP ב־Supabase ← הפעלת "Confirm email" ← תבניות בעברית
← בדיקה. → [מדריך מלא](./OT-1-email-delivery-resend.md)

---

## חלק 4 — אחרי חלק 3: שבוע של מעקב (כמה דקות ביום)

☐ **OT-4** — מסתכלים ב־Resend ← Logs, ומבקשים מהמשתמשים הראשונים לסמן
"לא ספאם". → [מדריך מלא](./OT-4-domain-reputation.md)

---

## חלק 5 — לא דחוף: פרויקט בדיקות (בערך 20 דקות)

☐ **OT-3** — פרויקט Supabase נפרד, רק לבדיקות, כדי ש־16 בדיקות האבטחה
שמדולגות היום ירוצו. → [מדריך מלא](./OT-3-test-supabase-project.md)

---

## חלק 6 — החלטות (בלי עבודה — רק תשובה)

| ✔ | החלטה | ההמלצה שלי | איפה מוסבר |
|---|---|---|---|
| ☐ | **D-2 — שותף/ה מול קרדיט**: מי נחשב/ת שותף/ה לשיר? | קרדיט = תודה ציבורית שהבעלים מוסיפים לבד; שותף/ה = מי שעבר/ה "בואו נסדיר" ואישר/ה. קרדיט למשתמש/ת באתר מציע לו/ה להפוך לשותף/ה | [תכנון תיעוד הזכויות §8.1](../design/rights-record.md#81-שותףה-מול-קרדיט--ההבדל-הסבר-לשאלה-4) |
| ☐ | **D-3 — הסדר של שלבי תיעוד הזכויות** (R-2 ✅ 0.11.130; נשארו R-3 שותפים לשיר, R-4 שינוי בהסכמה, R-5 טביעת אצבע לתוכן) | R-3 ו־R-4 יחד (אחרי D-2); R-5 אפשר כבר עכשיו | [לוח המצב](../operational/status-board.md) |
| ✔ | ~~**D-4 — העטיפות לשירים**~~ — ✅ אישרת (2026-11-21); שלב 2 נבנה ב־0.11.133 (OT-18) | — | [תכנון העטיפות](../design/song-covers.md) |
| ✔ | ~~**D-5 — עדכון Next.js**~~ — ✅ אישרת, בתנאי שייבדק קודם בנפרד (2026-11-21); נבדק ועודכן ב־0.11.134 | — | [לוח המצב (SEC-1)](../operational/status-board.md) |

---

## 🇬🇧 English (summary)

One batch day: (1a) Cloudflare: OT-21 enable R2 + create the buckets
`gather-songs-audio` / `gather-songs-cache` (no public access; unlocks SC-11
and SC-2), OT-20 optional WAF rule, and a screenshot of Observability errors a
week after v0.11.136; (1) run the SQL files m019 → m033 in order (OT-6 … OT-19, OT-22,
OT-9 optional, OT-14 after OT-13, OT-17 after OT-16 — then check that a
profile change shows "Outside timestamp"), each "copy raw → SQL Editor → Run →
expected result" as in the table; (2) OT-2 Google sign-in to production;
(3) OT-1 email delivery; (4) OT-4 a week of reputation monitoring after
OT-1; (5) OT-3 test project (not urgent); (6) two decisions: D-2
collaborator vs. credit, D-3 the order of R-3 … R-5 (R-2 done in v0.11.130),
D-4 approve the generated song covers (opens CV-2), D-5 upgrade Next.js (SEC-1).
