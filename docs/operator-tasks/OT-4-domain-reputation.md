# 👤 משימת מפעיל: חימום המוניטין של הדומיין לשליחת מיילים

> **Operator task OT-4** — see [`../operational/status-board.md`](../operational/status-board.md).
>
> **סטטוס**: ⏸️ ממתין לך. **מתחילים רק אחרי OT-1** (הפעלת שליחת מיילים).
> **זמן משוער**: כמה דקות ביום, במשך כשבוע.
>
> **מה זה פותר:** ה־50–100 המיילים הראשונים מדומיין חדש
> (`no-reply@gather-songs.com`) נופלים הרבה פעמים לספאם, גם כשכל ההגדרות
> (SPF, DKIM, DMARC) תקינות. זה תהליך רגיל, לא באג: Gmail ו־Outlook צריכים
> "להכיר" את הדומיין.
>
> _Written in v0.11.126 from the notes in
> [`../operational/deferred-work.md`](../operational/deferred-work.md#-sender-domain-reputation-warming-v01185--monitoring)
> (opened in v0.11.85)._

---

## 🇮🇱 עברית

### מה עושים — כל יום, בשבוע הראשון אחרי OT-1

1. **להסתכל ב־Resend** (2 דקות): נכנסים ל־[resend.com](https://resend.com) ←
   **Logs**. בודקים כמה מיילים סומנו **Delivered** וכמה **Bounced**.
   - אם רובם Delivered — מצוין.
   - אם יש הרבה Bounced — צלם מסך ושלח לי.
2. **לבקש מהמשתמשים הראשונים** (פעם אחת): אם מייל מהאתר הגיע לספאם, שיסמנו
   אותו **"לא ספאם"** / יעבירו לתיבה הראשית. זה מה שמלמד את Gmail ו־Outlook
   שהדומיין אמין.
   - נוסח מוכן להודעה: _"היי! אם קיבלת מייל מ־Gather Songs והוא הגיע
     לספאם — אפשר לסמן אותו 'לא ספאם'? זה עוזר שהמיילים יגיעו לכולם. תודה!"_
3. **לא לשלוח מיילים "סתם" כדי לחמם.** גידול טבעי הוא מה שמערכות המוניטין
   מצפות לו.

### אם אחרי בערך 200 מיילים זה עדיין לא טוב

תגיד לי. הצעד הבא הוא תת־דומיין נפרד לשליחה (`send.gather-songs.com`). אכין
לך מדריך מדויק לזה, צעד אחר צעד.

### מתי זה גמור

כשבמשך כמה ימים רוב המיילים מגיעים לתיבה הראשית (אפשר לבדוק עם משתמש/ת
אחד/ת בג'ימייל). תגיד לי ואעביר את OT-4 ל־"✅ בוצע".

---

## 🇬🇧 English

After OT-1, for about a week: check **Resend → Logs** daily (Delivered vs
Bounced); ask the first users to mark site emails as "not spam"; don't send
extra mail to warm up. If deliverability is still poor after ~200 emails,
tell Claude — the next step is a `send.gather-songs.com` sending subdomain.
