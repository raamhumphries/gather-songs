# INSTALL_GUIDE — gather-songs v0.11.147

**Version 0.11.147** | Focus: the course files (`CLAUDE.md`, `specs/`, code reviewer) · SEC-2 — attachments in suggestions.

> 🔒 **משימה אחת בשבילך: OT-26 (הרצת `m035`, שתי דקות).** זה תיקון אבטחה.
> עד שהיא רצה, הפרצה עדיין פתוחה; שום דבר באתר לא תלוי בה.

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה יש בגרסה

**קובצי הקורס** (ביקשת לסגור את פערים 5 ו־6):
- `CLAUDE.md` — המוצר, איך מריצים, ומחזור העבודה כהוראות ל־agent.
- `.claude/agents/code-reviewer.md` — סוקר קוד: התאמה לאפיון, באגים, אבטחה,
  קריאות.
- `specs/product.md`, `specs/stage-1.md` (עם תרשים מסכים) ו־
  `specs/stage-1-checks.md` — רשימת הבדיקה הורצה על האתר החי: 16 עברו.
- `docs/project/tech-stack.md` כבר לא כותב Vercel.

**תיקון אבטחה (SEC-2)**: כל משתמש מחובר יכול היה לפתוח — ולקבל רשימה של —
**כל** הקבצים שצורפו לתגובות באתר, גם בשירים פרטיים. האתר עצמו לא הציג
אותם, אבל אפשר היה לבקש אותם ישירות מ־Supabase. `m035` סוגר את זה.

### 1. מה צריך לעשות?

1. **הפרסום כבר קרה**: מיזוג ל־`main` מפעיל את הבנייה ב־Cloudflare. אין מה
   להריץ מהמחשב.
2. **OT-26** — להריץ את `db/m035_suggestion_files_privacy.sql` ב־Supabase.
   המדריך המלא, צעד אחרי צעד:
   [`docs/operator-tasks/OT-26-run-m035.md`](./docs/operator-tasks/OT-26-run-m035.md).
   בסוף מופיעות **ארבע שורות** שמתחילות ב־`suggestion_files_`, ו־
   `suggestion_files_select_authenticated` **לא** ביניהן.

הקובץ עצמאי: לא צריך אחריו את ההרצה החוזרת של `m034`.

### 2. בדיקה

כשאתה מחובר, פתח שיר ציבורי שיש בו תגובה עם קובץ — הקובץ מתנגן כמו קודם.

### 3. עדיין פתוחות

OT-25 (Site URL ב־Supabase) — רשת ביטחון, לא דחופה. OT-21 (R2) — כשתרצה.

---

## 🇬🇧 English

**Deploy**: merging to `main` publishes (Cloudflare Workers Builds). No env
changes.

**Operator — OT-26**: run `db/m035_suggestion_files_privacy.sql` in the
Supabase SQL Editor. It replaces the `suggestion-files` read policy
(`auth.uid() IS NOT NULL` → the uploader, or anyone who can see the suggestion
row) and adds an index. One transaction, re-runnable, independent of the m034
re-run. Pass: four `suggestion_files_*` policies, `…_select_visible` the only
SELECT. Then play one attachment on a public song while signed in.

**New files**: `CLAUDE.md`, `.claude/agents/code-reviewer.md`,
`specs/product.md`, `specs/stage-1.md`, `specs/stage-1-checks.md`,
`db/m035_suggestion_files_privacy.sql`, `docs/operator-tasks/OT-26-run-m035.md`,
`src/test/suggestion-files-policy.test.ts`.
