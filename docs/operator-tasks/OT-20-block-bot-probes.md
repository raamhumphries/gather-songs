# 👤 משימת מפעיל: חסימת בוטים שסורקים פרצות (כלל ב־Cloudflare)

> **Operator task OT-20** — see [`../operational/status-board.md`](../operational/status-board.md).
>
> **סטטוס**: ⏸️ ממתין לך — **מתי שתרצה**. בחינם, כ־3 דקות.
> **מה זה פותח**:
> - בקשות של בוטים ל־`wp-admin`, ל־`*.php` וכדומה נחסמות **לפני** שהן מגיעות
>   לאתר. הן לא צורכות זמן מעבד ולא נספרות במכסת 100K הבקשות היומית.
> - מגרסה 0.11.136 האתר כבר עונה לבקשות כאלה בתשובה קצרה וזולה, כך שזה לא
>   חובה. הכלל ב־Cloudflare פשוט עוצר אותן עוד קודם.
>
> _Written in v0.11.136. Background: [`../changelog/v0-11-136.md`](../changelog/v0-11-136.md) ·
> [root-cause §0.11.136-A](../root-cause-log/entries.md)._

---

## 🇮🇱 עברית

### למה

בלוגים של Cloudflare יש אלפי בקשות של בוטים שמחפשים פרצות של WordPress. האתר
לא בנוי על WordPress, אז אין סכנה. אבל עד 0.11.136 כל בקשה כזו הפעילה את האתר
כדי להציג דף "לא נמצא", ונכשלה על חריגה מזמן המעבד.

### הצעדים

1. [dash.cloudflare.com](https://dash.cloudflare.com) ← לוחצים על הדומיין **gather-songs.com**.
2. בתפריט: **Security** ← **Security rules**. בחשבונות מסוימים זה נקרא
   **WAF** ← **Custom rules**.
3. **Create rule** ← **Custom rule**.
4. **Rule name**: `Block bot probes`.
5. לוחצים על **Edit expression** ומדביקים את כל השורה הזאת:

   ```
   (http.request.uri.path contains ".php") or (starts_with(http.request.uri.path, "/wp-")) or (starts_with(http.request.uri.path, "/vendor")) or (starts_with(http.request.uri.path, "/.env")) or (starts_with(http.request.uri.path, "/.git"))
   ```

6. **Choose action** ← **Block**.
7. **Deploy**.

### בדיקה

פותחים בדפדפן `https://gather-songs.com/wp-login.php`. אמור להופיע דף של
Cloudflare עם הכיתוב "Sorry, you have been blocked". זה מצוין: הכלל עובד.
האתר עצמו (`https://gather-songs.com`) נפתח כרגיל.

**זה בטוח:** לאתר אין שום כתובת שמסתיימת ב־`.php` או שמתחילה ב־`/wp-`,
`/vendor`, `/.env` או `/.git`.

כשזה עובד — תגיד לי, ואעביר את OT-20 ל־"✅ בוצע".

---

## 🇬🇧 English

Cloudflare → gather-songs.com → Security → Security rules (WAF) → Create
rule → Custom rule → name `Block bot probes` → Edit expression → paste the
expression above → action **Block** → Deploy. Check: `/wp-login.php` shows
Cloudflare's block page; the site itself loads normally. Free plan custom
rules are enough. Since v0.11.136 `worker.ts` already answers these paths
with a cheap 404; this rule stops them before the Worker runs at all.
