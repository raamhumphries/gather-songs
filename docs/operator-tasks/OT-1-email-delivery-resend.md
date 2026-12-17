# 👤 משימת מפעיל: הפעלת שליחת מיילים אמיתית (Resend + Cloudflare DNS + Supabase SMTP)

> **Operator task OT-1** — see [`../operational/status-board.md`](../operational/status-board.md).
>
> **סטטוס**: ✅ **בוצע** — אומת ב-2026-12-15 מהנתונים עצמם, לא מהדשבורד.
> **אומת על המסד החי ב-2026-12-15** (`docs/operator-tasks/where-are-we.sql`): מתוך 11 חשבונות, **4 אישרו את המייל בלחיצה על קישור אמיתי** — המרווח בין `confirmation_sent_at` ל-`email_confirmed_at` חיובי, והארוך ביותר 26.9 שניות, כלומר בן אדם פתח מייל שהגיע ולחץ. **0** חשבונות אושרו אוטומטית, כלומר `Confirm email` דלוק. ששת האחרים אושרו בלי שנשלח מייל — כניסות Google, שבהן גוגל מאמת את הכתובת בעצמו.
>
> חשבון אחד נשאר לא מאושר: אדם אמיתי שנשלח אליו מייל ולא לחץ.
> **OT-4** (חימום מוניטין הדומיין) חיכה ל-OT-1 — הוא כבר לא חסום.
>
> ⚠️ **תיקון לפריט 9 בשלב 8 ("חזור על התהליך עם שכחתי סיסמה")** — עד v0.11.144 הבדיקה הזאת בדקה רק שהמייל מגיע ושהקישור עובד — ושניהם היו נכונים בעוד איפוס הסיסמה לא עובד בכלל (§0.11.144-A/B). **מה לבדוק במקום**: שאחרי הלחיצה על הקישור מגיע מסך לבחירת סיסמה חדשה, שהסיסמה הישנה כבר לא מכניסה, ושהחדשה כן.
> **זמן משוער**: כ־45 דקות.
> **מה זה פותח**: הרשמה עם אימות מייל ושחזור סיסמה עובדים באמת. עד שזה
> נעשה, משתמשים חדשים רואים "בדוק את המייל" — והמייל לא מגיע.
>
> _Moved verbatim (steps 2–10 + verification checklist, Hebrew and English)
> from `INSTALL_GUIDE_v0.11.85.md` during v0.11.86, per Convention #22 —_
> _the install guide is deleted every release (Convention #23 item 6), but_
> _an operator task must survive until it is done. Step 1 of the original_
> _("pull the code") is dropped because it is release-specific; pull the_
> _latest version instead. Source release notes:_
> _[`../changelog/v0-11-85.md`](../changelog/v0-11-85.md)._

---

## 🇮🇱 עברית

### 2. פתיחת חשבון Resend (5 דקות)

1. פתח [resend.com](https://resend.com) בדפדפן.
2. **Sign Up** למעלה מימין → הרשמה עם המייל שלך + סיסמה, או "Continue with Google".
3. Resend שולחת מייל אימות — יגיע (הם ספק אמין). לחץ על הקישור.
4. הגעת לדשבורד. **דלג** על ה־Quickstart אם מוצע — נעשה את זה בעצמנו.

### 3. הוספת ואימות הדומיין `gather-songs.com` (10–30 דקות + זמן פרוטוקציית DNS)

#### 3א. הוספת הדומיין ב־Resend

1. בתפריט הצדדי של Resend: **Domains**.
2. **Add Domain** בפינה.
3. הכנס: `gather-songs.com` (בלי `https://`, בלי `www`).
4. **Region**: `EU (Ireland)` — קרוב יותר ליוזרים בישראל. `US East` גם עובד אם רוצים.
5. **Add**.
6. Resend מציגה רשימת רשומות DNS. **השאר את הכרטיסייה פתוחה** — נצטרך את הערכים בדיוק. יופיעו לרוב 3–5 רשומות:
   - רשומת **MX** (לניתוב bounce-backs)
   - רשומת **TXT ל־SPF** (מאשרת ש־Resend יכולה לשלוח מטעמך)
   - 1–3 רשומות **CNAME ל־DKIM** (חתימה קריפטוגרפית)
   - רשומת **TXT ל־DMARC** (אופציונלית אבל מומלצת)

> ⚠️ **חובה: תעתיק את הערכים** כמו שהם. אפילו רווח או נקודה מיותרים שוברים את האימות.

#### 3ב. הוספת הרשומות ל־Cloudflare DNS

1. פתח בכרטיסייה נפרדת: [dash.cloudflare.com](https://dash.cloudflare.com).
2. בחר את הדומיין `gather-songs.com` מרשימת האתרים שלך.
3. בתפריט הצדדי: **DNS** → **Records**.

לכל רשומה שנתנה לך Resend, לחץ **Add record** בפינה הימנית העליונה של הטבלה:

**עבור רשומות ה־MX** (אם Resend נתנה):
- Type: `MX`
- Name: הערך מ־Resend (בדרך כלל `send` — שיוצר `send.gather-songs.com`)
- Mail server: הערך מ־Resend (למשל `feedback-smtp.eu-west-1.amazonses.com`)
- Priority: מהערך של Resend (בדרך כלל `10`)
- TTL: **Auto**
- **Save**

**עבור רשומת ה־SPF (TXT):**
- Type: `TXT`
- Name: הערך מ־Resend (בדרך כלל `send` או `@`)
- Content: **תעתיק בדיוק** מה־Resend — משהו כמו `v=spf1 include:amazonses.com ~all`
- Proxy status: **DNS only** (הכל הענן האפור — לא לפעיל את הכתומה!)
- TTL: **Auto**
- **Save**

**עבור רשומות ה־DKIM (CNAME):**
לכל אחת מהרשומות שנתנה Resend:
- Type: `CNAME`
- Name: הערך המדויק מ־Resend (בדרך כלל `resend._domainkey` או `<hash>._domainkey`)
- Target: הערך המדויק מ־Resend (מסתיים ב־`.dkim.amazonses.com` או דומה)
- Proxy status: **DNS only** (חשוב מאוד! עם ענן כתום = לא יעבוד)
- TTL: **Auto**
- **Save**

**עבור רשומת ה־DMARC (TXT, אופציונלי אבל מומלץ):**
- Type: `TXT`
- Name: `_dmarc`
- Content: `v=DMARC1; p=none; rua=mailto:כתובת-שלך@gather-songs.com`
- Proxy status: **DNS only**
- TTL: **Auto**
- **Save**

#### 3ג. אימות ב־Resend

1. חזור לכרטיסייה של Resend.
2. לחץ **Verify DNS** או **Refresh** ליד הדומיין.
3. פרוטוקציית DNS ב־Cloudflare היא בדרך כלל 1–5 דקות. אם לא עובד מיד, חכה 15 דקות ולחץ Verify שוב.
4. כשכל הרשומות מסומנות ✅ ירוק — הדומיין מאומת. עכשיו אפשר לשלוח מ־כל כתובת ב־`@gather-songs.com`.

### 4. הפקת מפתח API ב־Resend (2 דקות)

1. ב־Resend: **API Keys** בתפריט הצדדי.
2. **Create API Key**.
3. Name: `supabase-smtp` (או כל שם שיזכיר לך).
4. Permission: **Full access** (או **Sending access** בלבד — עדיף למינימום הרשאות).
5. Domain: `gather-songs.com` (או "All").
6. **Add**.
7. **המפתח מוצג פעם אחת בלבד** — מתחיל ב־`re_`. תעתיק אותו למנהל סיסמאות **עכשיו**. אם תסגור בלי לשמור, תצטרך ליצור מפתח חדש.

### 5. הזנת SMTP ב־Supabase (5 דקות)

1. פתח: [supabase.com/dashboard](https://supabase.com/dashboard) → הפרויקט `gather-songs`.
2. בתפריט הצדדי: **Authentication** → **Emails** → **SMTP Settings**.
3. הפעל את ה־toggle **Enable Custom SMTP**.
4. מלא את השדות:
   - **Sender email**: `no-reply@gather-songs.com`
   - **Sender name**: `Gather Songs`
   - **Host**: `smtp.resend.com`
   - **Port**: `465` (SSL) — או `587` (STARTTLS) אם 465 לא עובד
   - **Username**: `resend` (המילה literally, לא המייל שלך)
   - **Password**: המפתח מ־שלב 4 (הדבק את המחרוזת המלאה `re_...`)
5. **Save**.

### 6. הפעלת "Confirm email" ב־Supabase (חצי דקה)

1. עדיין ב־Supabase Dashboard: **Authentication** → **Providers** → **Email**.
2. וודא ש־**Confirm email** מסומן ✅.
3. אם לא — סמן ולחץ **Save**.

זה ה־toggle שמפעיל את זרימת האימות מלכתחילה. אם הוא כבוי, המשתמש יקבל session מיד בלי אימות מייל, וכל המערך של Resend לא ישמש לכלום.

### 7. התקנת תבניות המייל בעברית (5 דקות)

Supabase שולחת ברירת־מחדל תבניות אנגליות. משתמש דובר עברית שיקבל מייל באנגלית עלול פשוט למחוק. נחליף את שתי התבניות הרלוונטיות.

1. ב־Supabase Dashboard: **Authentication** → **Emails** → **Templates**.
2. בחר **Confirm signup**. החלף את התוכן עם:

```html
<div dir="rtl" lang="he" style="font-family: sans-serif; line-height: 1.6; max-width: 600px; margin: 0 auto; padding: 24px;">
  <h2 style="color: #0a0a12;">ברוכים הבאים ל־Gather Songs</h2>
  <p>קיבלנו את בקשת ההרשמה שלך. כדי להשלים את הפעלת החשבון, אנא לחץ על הקישור הבא:</p>
  <p style="margin: 24px 0;">
    <a href="{{ .ConfirmationURL }}" style="background: #00E5FF; color: #0a0a12; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold;">
      אישור החשבון
    </a>
  </p>
  <p style="color: #666; font-size: 14px;">אם לא ביקשת להירשם ל־Gather Songs, אפשר להתעלם מההודעה — לא תיווצר גישה לחשבון בלי לחיצה על הקישור.</p>
  <p style="color: #666; font-size: 12px; margin-top: 32px;">הקישור בתוקף ל־24 שעות.</p>
</div>
```

3. **Save**.
4. בחר **Reset Password**. החלף עם:

```html
<div dir="rtl" lang="he" style="font-family: sans-serif; line-height: 1.6; max-width: 600px; margin: 0 auto; padding: 24px;">
  <h2 style="color: #0a0a12;">איפוס סיסמה ל־Gather Songs</h2>
  <p>קיבלנו בקשה לאפס את הסיסמה של החשבון שלך. אם ביקשת את זה, לחץ על הקישור:</p>
  <p style="margin: 24px 0;">
    <a href="{{ .ConfirmationURL }}" style="background: #A855F7; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold;">
      איפוס סיסמה
    </a>
  </p>
  <p style="color: #666; font-size: 14px;">אם לא ביקשת איפוס סיסמה, אפשר להתעלם מההודעה — הסיסמה שלך תישאר ללא שינוי.</p>
  <p style="color: #666; font-size: 12px; margin-top: 32px;">הקישור בתוקף לשעה אחת.</p>
</div>
```

5. **Save**.

> `{{ .ConfirmationURL }}` היא משתנה של Supabase שיוזרק אוטומטית. אתה משנה את **העטיפה** של המייל, לא את הלוגיקה של הזרימה.

### 8. בדיקה מקצה־לקצה (5 דקות)

1. **פרוס** את הקוד החדש (Cloudflare Workers, `npm run deploy`) או הרץ מקומית `npm run dev`.
2. פתח את האתר, לחץ **הרשמה**.
3. **הכנס מייל אמיתי שלך שאתה שולט בו** — עדיף לא Gmail בהתחלה (Gmail מחמיר עם דומיינים חדשים). Outlook או Yahoo יותר סלחניים. אתה יכול גם להשתמש בשירות "temp-mail" לבדיקה אבל אחר כך לבדוק גם עם דומיין אמיתי.
4. הכנס שם ל־display + סיסמה, לחץ **הרשמה**.
5. **תראה את מסך ההצלחה החדש**: "שלחנו אימייל לאישור..." + תזכורת ספאם + כפתור "שלח שוב את מייל האישור".
6. פתח את תיבת המייל שלך. **גם בדוק ספאם**. המייל צריך להגיע תוך פחות מדקה.
7. פתח את המייל → אמור להראות את התבנית העברית שהתקנת בשלב 7.
8. לחץ על "אישור החשבון" → אמור להגיע ל־`/dash` **מחובר**.
9. חזור על התהליך עם "שכחתי סיסמה" מהמסך התחברות.

### 9. אם משהו לא עובד — טבלת אבחון

| תסמין | היכן לבדוק |
|---|---|
| הלחיצה על "הרשמה" נתקעת בלי מסך הצלחה | Supabase → Logs → Auth logs — לחפש שגיאות SMTP. אם `535 authentication failed` — המפתח שגוי; חזור לשלב 4 והפק חדש. |
| מסך "בדוק את המייל" מופיע אבל שום מייל לא מגיע | Resend → Logs. אם אין רשומה בכלל — Supabase לא ניסתה לשלוח; ודא ש־Confirm email מסומן. אם יש רשומה עם `Bounced` — כתובת המייל לא קיימת. אם `Delivered` — המייל בספאם. |
| מיילים מגיעים לספאם | נורמלי עבור דומיין חדש. סמן כמה מיילים כ־"לא ספאם" ובקש מהיוזרים הראשונים לעשות אותו דבר. יעבור אחרי ~50 שליחות מוצלחות. |
| DKIM לא מתאמת ב־Resend | ב־Cloudflare, ודא שהענן כתום כבוי (**DNS only**) לרשומות ה־DKIM. אם הענן כתום, Cloudflare משנה את הערכים בדרך ו־Resend לא מזהה. |
| כפתור "שלח שוב" בקוד נותן שגיאה "For security" | מגבלת קצב של Supabase (1 בדקה למייל). חכה דקה ונסה שוב. |

### 10. אין מה לשנות ב־`.env.local` או ב־Cloudflare Workers env

הגדרת ה־SMTP חיה כולה ב־Supabase Dashboard — אין משתני סביבה חדשים. **אל תוסיף** משתנים כמו `RESEND_API_KEY` ל־`.env.local` או ל־Cloudflare — Supabase שולחת את המיילים בשם הפרויקט, לא הקוד. אם יום אחד תרצה לשלוח מייל ישיר מהקוד (למשל התראה מותאמת), אז תוסיף — אבל לא בגרסה הזאת.

---

---

## 🇬🇧 English

### 2. Create a Resend account (5 minutes)

1. Open [resend.com](https://resend.com), Sign Up.
2. Verify your email (Resend delivers reliably, no issues here).
3. Skip the Quickstart if offered — we'll do the setup manually.

### 3. Add and verify the `gather-songs.com` domain (10-30 min + DNS propagation)

#### 3a. Add the domain in Resend

1. Resend sidebar → **Domains** → **Add Domain**.
2. Enter `gather-songs.com` (no `https://`, no `www`).
3. Region: `EU (Ireland)` recommended for Israeli traffic.
4. **Add**. Resend shows a list of DNS records — keep this tab open.

#### 3b. Add the records in Cloudflare

1. Open [dash.cloudflare.com](https://dash.cloudflare.com) → select `gather-songs.com` → **DNS** → **Records**.
2. For each record Resend shows, click **Add record** and copy the values EXACTLY. **Set Proxy status to `DNS only`** (grey cloud) for every record — SPF/DKIM/DMARC don't work through Cloudflare's proxy.

Record types you'll likely add:
- **MX** — for bounce routing (Resend controls this endpoint).
- **TXT (SPF)** — usually at `send` or `@` with content like `v=spf1 include:amazonses.com ~all`.
- **CNAME (DKIM)** — 1-3 records; the Name is unique per-domain (e.g. `resend._domainkey`), the Target ends in `.dkim.amazonses.com`.
- **TXT (DMARC)** — optional, at `_dmarc` with content like `v=DMARC1; p=none; rua=mailto:you@gather-songs.com`.

#### 3c. Verify in Resend

Back in Resend → click **Verify DNS** next to your domain. Cloudflare propagation is typically 1-5 minutes; wait up to 15 if needed. Green checks = you're done.

### 4. Get an API key from Resend (2 minutes)

1. Resend sidebar → **API Keys** → **Create API Key**.
2. Name: `supabase-smtp`.
3. Permission: **Full access** or **Sending access only**.
4. Domain: `gather-songs.com`.
5. Copy the `re_...` string — **it's shown once**. Save it to a password manager.

### 5. Configure Supabase SMTP (5 minutes)

1. [supabase.com/dashboard](https://supabase.com/dashboard) → your `gather-songs` project.
2. **Authentication** → **Emails** → **SMTP Settings**.
3. Enable **Custom SMTP**. Fill in:
   - Sender email: `no-reply@gather-songs.com`
   - Sender name: `Gather Songs`
   - Host: `smtp.resend.com`
   - Port: `465` (SSL) or `587` (STARTTLS)
   - Username: `resend` (literal string)
   - Password: the Resend API key from step 4
4. **Save**.

### 6. Enable "Confirm email" in Supabase (30 seconds)

**Authentication** → **Providers** → **Email**. Verify **Confirm email** is checked ✅.

### 7. Install Hebrew email templates (5 minutes)

**Authentication** → **Emails** → **Templates**. Replace the **Confirm signup** and **Reset Password** templates with the Hebrew HTML shown in section 7 of the Hebrew guide above — identical templates.

### 8. Test end-to-end (5 minutes)

Deploy the new code (`npm run deploy`) or run `npm run dev`. Register with a real email (Outlook or Yahoo first — Gmail is stricter with new domains). You should see the new success screen with the resend button and spam hint, receive the Hebrew email within a minute (check spam), click the link, and land on `/dash` signed in. Repeat with "forgot password".

### 9. Troubleshooting

| Symptom | Where to look |
|---|---|
| Registration hangs, no success screen | Supabase → Logs → Auth logs. `535 authentication failed` = wrong API key; generate a new one. |
| Success screen shows but no email arrives | Resend → Logs. No row = Supabase didn't dispatch; check "Confirm email" toggle. `Bounced` = bad address. `Delivered` = it's in spam. |
| Emails go to spam | Normal on a fresh domain. Ask beta testers to mark as "not spam"; improves after ~50 successful sends. |
| DKIM won't verify in Resend | In Cloudflare, make sure the cloud is GREY (DNS only) for DKIM records. Orange cloud = Cloudflare rewrites values, DKIM fails. |
| "Resend" button gives "For security" error | Supabase's 60s per-email rate limit. Wait a minute. |

### 10. No `.env.local` or Cloudflare env changes needed

All SMTP configuration lives in the Supabase Dashboard. Do NOT add `RESEND_API_KEY` to `.env.local` or Cloudflare Workers env — Supabase sends emails itself, not the app code.

---

## 📋 Verification checklist

- [ ] Resend domain `gather-songs.com` shows all green checkmarks
- [ ] Supabase → Auth → Emails → SMTP Settings shows the Resend config
- [ ] Supabase → Auth → Providers → Email: `Confirm email` = ON
- [ ] Supabase → Auth → Emails → Templates: Confirm Signup + Reset Password installed in Hebrew
- [ ] Test signup with a real Outlook or Yahoo address → email arrives → link works → lands on `/dash`
- [ ] Test forgot-password with the same address → email arrives → link works

---

**כשסיימת** — תגיד לי, ואעביר את המשימה ל־"✅ בוצע" בלוח המצב, אסגור את
ה־Open Issue, ואפתח את המשימות שתלויות בה (OT-4 חימום דומיין, F-2 תבניות
מייל לפי שפה).
