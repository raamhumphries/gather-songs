# OT-18 — הגנה מניחוש סיסמאות (Cloudflare Turnstile + Supabase)

> **Operator task OT-18** — see [`../operational/status-board.md`](../operational/status-board.md) · [`WORKDAY.md`](./WORKDAY.md) (חלק 2א).
>
> **סטטוס**: ⏸️ ממתין לך — מתי שתרצה. עד שתבצע, האתר עובד בדיוק כמו קודם.
> **זמן משוער**: כ־10 דקות.
> **חשוב — הסדר**: שלב 2 (מפתח באתר) **לפני** שלב 3 (הפעלה ב־Supabase).
> אם תפעיל ב־Supabase קודם, אף אחד לא יוכל להתחבר עד שהמפתח יגיע לאתר.

## מה זה נותן

לפני השליחה של התחברות, הרשמה, "שכחתי סיסמה" ו"שליחת מייל אישור שוב",
מופיעה בחלון בדיקת "אני לא רובוט" של Cloudflare (Turnstile). לרוב היא עוברת
לבד, בלי לחיצה. **Supabase עצמו** בודק את האישור ודוחה כל ניסיון בלעדיו —
כך שאי אפשר יותר לנחש סיסמאות אוטומטית, גם לא מהרבה כתובות IP וגם לא
בעקיפת האתר ופנייה ישירה ל־Supabase.

**לא תלוי באחסון**: הבדיקה רצה בדפדפן ונבדקת ב־Supabase, לא בשרת של האתר.
היא עובדת אותו דבר על כל אחסון (Cloudflare Workers או כל מקום אחר) וגם אחרי
מעבר. בעת מעבר לדומיין חדש צריך רק להוסיף אותו לרשימת הדומיינים של
הווידג'ט (שלב 1). Turnstile חינמי ולא דורש שהאתר יהיה מאחורי Cloudflare.

## שלב 1 — יצירת ווידג'ט ב־Cloudflare

1. [dash.cloudflare.com](https://dash.cloudflare.com) → **Turnstile** → **Add widget**.
2. **Widget name**: `gather-songs`.
3. **Hostnames**: הוסף את כל הכתובות שהאתר נפתח בהן, למשל:
   `gather-songs.com`, `www.gather-songs.com`, כתובת ה־`workers.dev` של האתר,
   ו־`localhost` (לפיתוח מקומי).
4. **Widget mode**: `Managed`.
5. **Create** → שמור את שני המפתחות: **Site Key** (ציבורי) ו־**Secret Key** (סודי).

## שלב 2 — המפתח הציבורי באתר

1. Cloudflare → **Workers & Pages** → `gather-songs` → **Settings**:
   - **Build** → **Variables and secrets** (משתני ה־build של Workers Builds):
     הוסף `NEXT_PUBLIC_TURNSTILE_SITE_KEY` = ה־Site Key.
   - **Variables and Secrets** (משתני ה־runtime): הוסף את אותו משתנה עם אותו ערך.
2. הפעל deploy מחדש (או מזג PR כלשהו).
3. **בדיקה**: פתח את האתר → "התחברות". מתחת לשדות צריכה להופיע בדיקת
   Cloudflare. התחבר כרגיל — זה צריך לעבוד (Supabase עוד לא דורש את הבדיקה).
4. לפיתוח מקומי: אותה שורה ב־`.env.local`. אפשר להשתמש במפתח הבדיקה של
   Cloudflare `1x00000000000000000000AA` שתמיד עובר.

> אם אתה משתמש ב־workflow הידני (`deploy-cloudflare.yml`), הוסף גם
> repository secret בשם `NEXT_PUBLIC_TURNSTILE_SITE_KEY` ב־GitHub.

## שלב 3 — הפעלה ב־Supabase

1. Supabase Dashboard → **Authentication** → **Attack Protection**
   (בגרסאות ישנות של הממשק: **Settings → Bot and Abuse Protection**).
2. **Enable CAPTCHA protection** → ספק: **Turnstile by Cloudflare**.
3. **Secret key**: ה־Secret Key משלב 1 → **Save**.
4. **בדיקה**: התנתק, נסה להתחבר — צריך לעבוד. נסה גם סיסמה שגויה כמה פעמים —
   כל ניסיון דורש בדיקה חדשה (בדרך כלל עוברת לבד).

## אופציונלי — הגבלת קצב

Supabase → **Authentication** → **Rate Limits** → **Sign-ups and sign-ins**:
אפשר להוריד את מספר הניסיונות המותר לכל IP. כשעוברים את המגבלה המשתמש
רואה עכשיו הודעה ברורה בעברית ("יותר מדי ניסיונות…") במקום שגיאה באנגלית.

## ביטול / תקלה

אם משהו לא עובד: **קודם** כבה את CAPTCHA ב־Supabase (שלב 3) — ההתחברות
חוזרת לעבוד מיד. רק אחר כך, אם רוצים, מחק את המשתנה מהאתר.
