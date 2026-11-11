# 🗓️ יום עבודה מרוכז — כל מה שמחכה לך, במקום אחד

> **One page for the operator's batch day** (asked 2026-11-02: _"מה שצריך
> פעולה שלי רשום כעבודה להמשך […] כדי שאוכל לעבוד על הכל במרוכז ביום אחר
> (עם הוראות לכל מה שאני צריך לעשות כמובן)"_).
> Every item links to its full step-by-step guide. Kept up to date every
> release (Convention #24) together with the
> [status board](../operational/status-board.md).
>
> **עודכן לאחרונה**: 2026-11-11 — **נוספה OT-18** (הגנה מניחוש סיסמאות בהתחברות — Cloudflare Turnstile + Supabase, חלק 2א)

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

**בדיקה מהירה באתר אחרי כולם** (5 דקות):
- **פרופיל ← עריכה**: יש "קצת עליי", "התפקיד והפרטים המקצועיים", "השירותים
  שלי" ו"סוג החוזה שלי כברירת מחדל". ממלאים, שומרים.
- **בפרופיל**: פס העובדות, "מה אני עושה" (אם הדלקת שירותים) והכרטיס "כיוון השותפות".
- **שיר שלך**: מופיעים "ניהול גרסאות" ו"קול קורא".
- **אישור זמן (OT-17)**: אחרי ששמרת ברירת מחדל, חכה 10 שניות ורענן את
  הפרופיל ← "היסטוריית השינויים" ← בשורה העליונה "אישור זמן חיצוני: …".
  **זו הבדיקה האמיתית הראשונה** של אישורי הזמן — לא הופיע? תגיד לי.

---

## חלק 2 — כניסה עם Google לכולם (בערך 10 דקות)

היום רק אתה יכול להתחבר עם Google. אחרי השלב הזה — כל אחד.

☐ **OT-2** — ב־Google Cloud Console: **OAuth consent screen** ← **Publish
app**. ב־Supabase: **Authentication** ← **URL Configuration**, ולוודא את
כתובת החזרה. → [מדריך מלא](./OT-2-google-oauth-publish.md)

---

## חלק 2א — הגנה מניחוש סיסמאות בהתחברות (בערך 10 דקות)

היום אפשר לנסות סיסמאות שוב ושוב בצורה אוטומטית (Supabase מגביל רק לפי
כתובת IP). אחרי השלב הזה, בחלון ההתחברות מופיעה בדיקת "אני לא רובוט" של
Cloudflare — לרוב עוברת לבד בלי לחיצה — ו־Supabase דוחה כל ניסיון בלעדיה.
הקוד כבר באתר ומחכה; עד שתעשה את זה, הכול עובד כמו היום. עובד על כל אחסון,
גם אחרי מעבר (בדומיין חדש — רק להוסיף אותו בשלב 1).

> ⚠️ **הסדר חשוב**: שלב 2 **לפני** שלב 3. אם מפעילים ב־Supabase קודם — אף
> אחד לא יוכל להתחבר עד שהמפתח מגיע לאתר. תקלה? מכבים את שלב 3 וזה חוזר מיד.

☐ **OT-18 · שלב 1 — ווידג'ט ב־Cloudflare** (3 דק')
1. [dash.cloudflare.com](https://dash.cloudflare.com) ← בתפריט הצד **Turnstile** ← **Add widget**.
2. **Widget name**: `gather-songs`.
3. **Hostnames** — כל כתובת שהאתר נפתח בה: `gather-songs.com`,
   `www.gather-songs.com`, כתובת ה־`workers.dev` של האתר, ו־`localhost`.
4. **Widget mode**: `Managed` ← **Create**.
5. מעתיקים לפתק שני מפתחות: **Site Key** (ציבורי) ו־**Secret Key** (סודי — לא לשלוח לאף אחד, גם לא אליי).

☐ **OT-18 · שלב 2 — המפתח הציבורי באתר** (4 דק')
1. Cloudflare ← **Workers & Pages** ← `gather-songs` ← **Settings**.
2. **Build** ← **Variables and secrets** ← **Add**: שם `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, ערך = ה־**Site Key**.
3. **Variables and Secrets** (של ה־Worker, לא של ה־Build) ← אותו שם ואותו ערך.
4. מפעילים deploy מחדש: **Deployments** ← הבנייה האחרונה ← **Retry build** (או ממזגים PR כלשהו).
5. **בדיקה**: פותחים את האתר ← "התחברות" ← מתחת לשדות מופיעה בדיקת Cloudflare. מתחברים כרגיל — עובד.

☐ **OT-18 · שלב 3 — הפעלה ב־Supabase** (3 דק') — **רק אחרי שהבדיקה בשלב 2 הצליחה**
1. [supabase.com](https://supabase.com) ← הפרויקט ← **Authentication** ← **Attack Protection**
   (בממשק ישן: **Settings** ← **Bot and Abuse Protection**).
2. **Enable CAPTCHA protection** ← ספק **Turnstile by Cloudflare**.
3. **Secret key** ← מדביקים את ה־**Secret Key** משלב 1 ← **Save**.
4. **בדיקה**: מתנתקים ומתחברים שוב — עובד. סיסמה שגויה ← מופיעה הודעה "כתובת אימייל או סיסמה שגויים", ולניסיון הבא הבדיקה מתחדשת.

→ [מדריך מלא + ביטול](./OT-18-turnstile-login-protection.md)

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

---

## 🇬🇧 English (summary)

One batch day: (1) run the SQL files m019 → m030 in order (OT-6 … OT-17,
OT-9 optional, OT-14 after OT-13, OT-17 after OT-16 — then check that a
profile change shows "Outside timestamp"), each "copy raw → SQL Editor → Run →
expected result" as in the table; (2) OT-2 Google sign-in to production;
(2a) OT-18 login protection — Turnstile widget in Cloudflare, then the
public site key as NEXT_PUBLIC_TURNSTILE_SITE_KEY (build + runtime) and a
redeploy, and ONLY THEN CAPTCHA protection in Supabase with the secret key;
(3) OT-1 email delivery; (4) OT-4 a week of reputation monitoring after
OT-1; (5) OT-3 test project (not urgent); (6) two decisions: D-2
collaborator vs. credit, D-3 the order of R-3 … R-5 (R-2 done in v0.11.130).
