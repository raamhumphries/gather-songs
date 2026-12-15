# 👤 משימת מפעיל: כניסה עם Google לכל המשתמשים (לא רק לך)

> **Operator task OT-2** — see [`../operational/status-board.md`](../operational/status-board.md).
>
> **סטטוס**: ❓ **התיאור שלמטה לא נכון יותר — צריך בדיקה בקונסולה.**
>
> אומת על המסד החי ב-2026-12-15:
> `SELECT provider, count(*) FROM auth.identities GROUP BY 1;`
> החזיר **google = 7**, email = 5. כלומר **שבעה** חשבונות נכנסו עם Google,
> לא אחד — אז הטענה "עובד רק לחשבון שיצר את הפרויקט" **הופרכה**.
>
> מה שהמסד **לא** יכול לומר הוא אם מסך ההסכמה פורסם (`In production`) או
> שהוא עדיין ב-`Testing` עם שבעה test users שהוספת ידנית. ההבדל חשוב:
> ב-`Testing` יש תקרה של 100 משתמשים, וכל נרשם חדש רואה מסך אזהרה
> "Google hasn't verified this app".
>
> **איפה לבדוק (דקה):** Google Cloud Console → APIs & Services →
> OAuth consent screen → **Publishing status**. אם כתוב `In production`
> — המשימה בוצעה, אפשר לסמן ✅. אם `Testing` — היא עדיין פתוחה, והצעדים
> למטה תקפים.
>
> **זמן משוער**: כ־10 דקות (אם בכלל צריך).
> **מה זה פותח**: כל משתמש יוכל להתחבר עם חשבון Google בלי מסך אזהרה
> ובלי תקרת 100.
>
> _Written in v0.11.86. The original step-by-step lived in_
> _`INSTALL_GUIDE_v0.11.35.md`, which was deleted under the per-release_
> _install-guide rotation; the diagnosis is preserved in_
> _[`../changelog/archived/pre-0-11-60.md`](../changelog/archived/pre-0-11-60.md)_
> _and in [`../operational/open-issues.md`](../operational/open-issues.md)._
> _This file restores the steps as a permanent operator task. Google renames_
> _Console menus from time to time — if a label below differs, look for the_
> _closest match and tell Claude what you see._

---

## 🇮🇱 עברית

### למה זה קורה

מסך ההסכמה של Google (OAuth Consent Screen) נמצא במצב **Testing**. במצב
הזה רק כתובות שהוספו ידנית לרשימת "Test users" יכולות להתחבר — כל השאר
מקבלים שגיאה. זה לא באג בקוד: `AuthModal.tsx` משתמש בזרימת ה־OAuth
הרגילה של Supabase.

### 1. פרסום האפליקציה ב־Google Cloud (5 דקות)

1. היכנס ל־[console.cloud.google.com](https://console.cloud.google.com)
   ובחר למעלה את הפרויקט של Gather Songs.
2. בתפריט: **APIs & Services → OAuth consent screen**
   (בממשק החדש זה נקרא **Google Auth Platform → Audience**).
3. תחת **Publishing status** תראה `Testing`. לחץ **Publish app** ואשר.
4. הסטטוס צריך להשתנות ל־`In production`.

> האתר מבקש רק את ההרשאות הבסיסיות (`email`, `profile`, `openid`), ולכן
> Google **לא** דורשת תהליך אימות (Verification) — הפרסום מיידי. אם Google
> בכל זאת מבקשת אימות, עצור ותגיד לי מה כתוב במסך.

### 2. בדיקת כתובות החזרה ב־Supabase (3 דקות)

1. Supabase Dashboard → הפרויקט → **Authentication → URL Configuration**.
2. **Site URL** צריך להיות `https://gather-songs.com`.
3. ב־**Redirect URLs** צריכה להופיע `https://gather-songs.com/auth/callback`
   (אפשר גם `https://gather-songs.com/**` שמכסה הכול). אם חסר — הוסף ושמור.

### 3. בדיקה (2 דקות)

1. פתח חלון גלישה בסתר (Incognito).
2. היכנס ל־gather-songs.com → התחברות → **התחבר עם Google**.
3. בחר חשבון Google **אחר** משלך (או בקש מחבר לנסות).
4. אמור להיכנס לאתר כמשתמש מחובר.

---

## 🇬🇧 English

1. Google Cloud Console → your project → **APIs & Services → OAuth consent
   screen** (newer UI: **Google Auth Platform → Audience**) → **Publish app**
   → status becomes `In production`. Basic scopes only (`email`, `profile`,
   `openid`), so no Google verification review is required.
2. Supabase → **Authentication → URL Configuration**: Site URL
   `https://gather-songs.com`; Redirect URLs include
   `https://gather-songs.com/auth/callback` (or `https://gather-songs.com/**`).
3. Test in an incognito window with a Google account that is NOT the
   project owner.

---

**כשסיימת** — תגיד לי, ואסגור את המשימה בלוח המצב ואת ה־Open Issue.
