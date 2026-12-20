> **Archived.** This file lived at the repository root and was deleted when the
> next release replaced it (Convention #23 step 6). It is kept here because ~45
> changelog entries link to it — history is split, not shortened (Convention #22).
> The text below is unchanged; only the relative paths in its links were adjusted
> for this folder, two levels below the root where they were written.

---

# INSTALL_GUIDE — gather-songs v0.11.86

**Version 0.11.86** | Focus: Claude-only release — status board, small hardening, AuthModal split, React render tests.

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה חדש בגרסה הזאת

גרסה שנעשתה כולה בלי צורך בפעולה ממך, לבקשתך:

1. **🧭 לוח מצב** — [`docs/operational/status-board.md`](../../operational/status-board.md).
   מסך אחד שמראה מה עשינו, מה Claude יכול לעשות הלאה לבד, ומה מחכה לך.
   כל משימה שלך קיבלה מזהה (`OT-1`, `OT-2`…) ומדריך קבוע בתיקייה
   [`docs/operator-tasks/`](../../operator-tasks) — כך שהיא לא הולכת לאיבוד
   כשמדריך ההתקנה מתחלף בגרסה הבאה.
2. **🛡️ חיזוק אבטחה קטן** במפה — כתובות תמונה מהצורה `//אתר-אחר` נחסמות.
3. **✂️ פיצול קוד** — חלון ההתחברות (`AuthModal`) קטן, החלק של "שלח שוב מייל
   אישור" עבר לקובץ משלו. אין שינוי במה שהמשתמש רואה.
4. **🧪 בדיקות חדשות** — 9 בדיקות שמרנדרות את עמוד הבית ואת כפתור "שלח שוב".

### 1. מה צריך לעשות? — **כלום.**

- **אין** מיגרציה חדשה (אין SQL להריץ).
- **אין** שינוי ב־Supabase, Cloudflare, Google או Resend.
- **אין** משתני סביבה חדשים.

הקוד נמצא ב־branch של הסשן. כדי שיעלה לאתר החי צריך למזג אותו ל־`main`
(GitHub Actions פורס ל־Cloudflare אוטומטית). זו החלטה **D-1** בלוח המצב —
מספיק שתגיד "כן" ו־Claude יפתח וימזג את ה־Pull Request.

רק אם אתה מריץ את הפרויקט גם אצלך במחשב:

```bash
git pull
npm install       # 3 חבילות פיתוח חדשות (לבדיקות בלבד)
npm test          # ⏱ צריך לראות 209 pass / 16 skipped / 0 fail
```

### 2. משימות שלך שעדיין פתוחות — נדחו, לא חובה עכשיו

אלה **לא** חלק מהגרסה הזאת. הן מחכות עד שתחליט, כל אחת עם מדריך:

| מזהה | משימה | מדריך |
|---|---|---|
| OT-1 | הפעלת שליחת מיילים (Resend) — בלי זה הרשמה במייל לא שולחת מייל אישור | [OT-1](../../operator-tasks/OT-1-email-delivery-resend.md) |
| OT-2 | כניסה עם Google לכולם | [OT-2](../../operator-tasks/OT-2-google-oauth-publish.md) |
| OT-3 | פרויקט Supabase לבדיקות | [OT-3](../../operator-tasks/OT-3-test-supabase-project.md) |
| OT-4 | חימום מוניטין הדומיין (אחרי OT-1) | [status board](../../operational/status-board.md) |

---

## 🇬🇧 Installation guide — English

### 0. What's new

Claude-only release, no operator action: a status board
(`docs/operational/status-board.md`) with who-acts tags and permanent
operator guides (`docs/operator-tasks/`, Convention #24);
`safeUrlForCss()` rejects `//host` and `/\host`; AuthModal split
(`ConfirmationPendingRecovery.tsx`); first React render tests.

### 1. What to do — nothing

No migration, no dashboard change, no new env vars. To go live, merge
the session branch into `main` (decision D-1 on the status board). For a
local checkout: `git pull && npm install && npm test` → expect
209 pass / 16 skipped / 0 fail.

### 2. Still-open operator tasks (deferred, not required by this release)

OT-1 email delivery (Resend), OT-2 Google OAuth publish, OT-3 test
Supabase project, OT-4 domain reputation warming — see the table above
and `docs/operator-tasks/`.

---

## 📋 Verification checklist

- [ ] `package.json` version = `0.11.86`
- [ ] `npm test` = 209 pass / 16 skipped / 0 fail
- [ ] `npx tsc --noEmit` = 0 errors
- [ ] `/` landing page renders the 8 tiles (unchanged)
- [ ] Register with a new email → success screen shows the spam hint + resend button (unchanged behaviour; actual email delivery depends on OT-1)

---

*Related docs*: [`docs/changelog/v0-11-86.md`](../v0-11-86.md) for full release notes.
