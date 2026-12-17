# 🔗 משימת מפעיל: תיקון ה־Site URL ב־Supabase (שתי דקות)

> **Operator task OT-25** — see [`../operational/status-board.md`](../operational/status-board.md).
>
> **סטטוס**: ⏸️ ממתין. **שתי דקות, שדה אחד.**
>
> **למה זה כאן**: ב-2026-12-17 דיווחת שאיפוס הסיסמה שולח מייל עם קישור
> לא תקין, שמוביל לדף שכתוב בו `{"error":"requested path is invalid"}`.
> הקוד תוקן ב-v0.11.144 והקישור עובד שוב **בלי לגעת בדשבורד** — אבל
> תוך כדי הבדיקה התגלה שדה שבור בהגדרות, שהוא זה שהפך תקלה רגילה לדף
> השגיאה המכוער הזה. **זה לא דחוף ולא חוסם כלום**, וכדאי לסגור את זה
> כדי שהתקלה הבאה תנחת על האתר ולא על דף JSON של Supabase.
>
> **מה זה פותח**: שום תכונה. זו רשת ביטחון.

---

## 🇮🇱 עברית

### מה בדיוק שבור

ב־Supabase → **Authentication** → **URL Configuration** → **Site URL**
רשום היום:

```
gather-songs.<החשבון-שלך>.workers.dev
```

שתי בעיות בשורה אחת:

1. **חסר `https://`** בהתחלה. בלי הסכמה, Supabase לא בונה כתובת מלאה
   אלא נתיב יחסי — והדפדפן פותר אותו **מול הדומיין של Supabase**:
   `https://<הפרויקט>.supabase.co/gather-songs.<...>.workers.dev`.
   לנתיב הזה אין שום משמעות אצל Supabase, אז השער שלה עונה
   `{"error":"requested path is invalid"}`. זה הדף שראית.
2. **זו כתובת ה־workers.dev** (כתובת התצוגה המקדימה), לא
   `https://gather-songs.com`. גם אם תתוקן הסכמה, היעד עדיין לא הדומיין
   האמיתי של האתר. ה־README (סעיף 3.7) כבר אומר שזה צריך להיות הדומיין.

ה־Site URL הוא **ברירת המחדל** של Supabase: לכל קישור במייל שהיעד שלו
נדחה מרשימת ההיתר, היא שולחת את המשתמש לשם. כלומר כל תקלה עתידית בזרימת
המיילים — לא רק איפוס סיסמה — נוחתת על אותו דף שגיאה.

### מה לעשות

1. פתח [supabase.com/dashboard](https://supabase.com/dashboard) → הפרויקט `gather-songs`.
2. בתפריט הצדדי: **Authentication** → **URL Configuration**.
3. בשדה **Site URL**, מחק מה שכתוב והכנס **בדיוק** את זה:

   ```
   https://gather-songs.com
   ```

   בלי `/` בסוף, בלי `www`.
4. **Save**.

### מה לא לשנות

**אל תיגע ברשימת Redirect URLs.** בה רשומות שתי הכתובות:

```
https://gather-songs.com/auth/callback
http://localhost:3000/auth/callback
```

שתיהן נכונות, וכל הזרימות (הרשמה, Google, איפוס סיסמה) עובדות דרכן אחרי
v0.11.144. אין צורך להוסיף כלום.

> ⚠️ **אם בכל זאת תוסיף פעם כתובת חדשה** — שים לב ש־Supabase משווה את
> **כל** הכתובת מול הרשימה, **כולל ה־query string**. `…/auth/callback`
> ברשימה **לא** מתאים ל־`…/auth/callback?next=/dash`. זו בדיוק הסיבה
> שהקישור נשבר: הקוד שלח `?next=`. אל תחזיר query string לקישור מייל
> בלי להוסיף תבנית מתאימה לרשימה.

### איך לוודא שזה נתפס

בלי לשלוח מייל ובלי לשנות כלום — הדבק את השורה הזאת בטרמינל (היא משתמשת
בטוקן מזויף בכוונה, אז לא קורה כלום):

```bash
curl -sI "https://<הפרויקט>.supabase.co/auth/v1/verify?token=bogus&type=recovery&redirect_to=https%3A%2F%2Fgather-songs.com%2Fsomewhere-not-allowed" | grep -i location
```

- **לפני התיקון**: `location: /gather-songs.<...>.workers.dev` — נתיב
  יחסי, בלי `https://`. זו התקלה.
- **אחרי התיקון**: `location: https://gather-songs.com/...` — כתובת
  מלאה של האתר.

`<הפרויקט>` הוא ה־Project ID מ־Supabase → Settings → General.

---

## 🇬🇧 English

### What is broken

**Authentication → URL Configuration → Site URL** currently holds
`gather-songs.<account>.workers.dev` — with **no `https://` scheme**, and
pointing at the preview host rather than the live domain.

Without a scheme Supabase emits it as a *relative* `Location`, which the
browser resolves against the Supabase API host:
`https://<project>.supabase.co/gather-songs.<...>.workers.dev`. Supabase
routes nothing there, so its gateway answers
`{"error":"requested path is invalid"}` — the page the operator reported
on 2026-12-17.

Site URL is Supabase's **fallback** for every email link whose
`redirect_to` is rejected by the allow list, so any future hiccup in the
email flows lands on that same page.

### Fix

Set **Site URL** to exactly `https://gather-songs.com` (no trailing
slash, no `www`) and **Save**. README §3.7 already specifies this.

### Leave the Redirect URLs alone

The allow list holds `https://gather-songs.com/auth/callback` and
`http://localhost:3000/auth/callback`. Both are correct and every flow
works through them as of v0.11.144.

> ⚠️ Supabase matches `redirect_to` against the allow list over the
> **whole** url, query string included — `…/auth/callback` does **not**
> match `…/auth/callback?next=/dash`. That mismatch is what broke the
> reset link. Don't put a query string back on an email `redirectTo`
> without adding a pattern that covers it.

### Verify

```bash
curl -sI "https://<project>.supabase.co/auth/v1/verify?token=bogus&type=recovery&redirect_to=https%3A%2F%2Fgather-songs.com%2Fsomewhere-not-allowed" | grep -i location
```

Before: a relative `location: /gather-songs.<...>.workers.dev`.
After: an absolute `https://gather-songs.com/...`.

---

## 📋 Verification checklist

- [ ] Supabase → Authentication → URL Configuration → Site URL reads `https://gather-songs.com`
- [ ] Redirect URLs still hold both `/auth/callback` entries, unchanged
- [ ] The `curl` probe above returns an absolute `https://gather-songs.com/...` location

---

**כשסיימת** — תגיד לי, ואעביר את המשימה ל־"✅ בוצע" בלוח המצב.
