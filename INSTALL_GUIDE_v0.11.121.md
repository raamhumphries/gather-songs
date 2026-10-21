# INSTALL_GUIDE — gather-songs v0.11.121

**Version 0.11.121** | Focus: the partner approves the agreement (K-3). One SQL file (OT-14), after OT-13.

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה חדש בגרסה הזאת

1. **✅ אישור ההסכם ע״י השותף/ה** (מה שבחרת, #8 חלק ב׳).
   - **בעריכת ההסכם על השיר** יש "שותף/ה להסכם". בוחרים מהצוות של השיר או
     לפי שם משתמש, ואפשר להסיר.
   - **השותף/ה מקבל/ת הודעה.** בלשונית "הסכם" בעמוד השיר הוא/היא יכול/ה:
     - לאשר, אפשר עם הערה;
     - לשלוח הערה בלי לאשר;
     - לבטל את התשובה.
   - **אתה רואה את התשובה ומקבל הודעה.**
   - **כל שינוי שתשמור בהסכם מבטל אישור קודם.** השותף/ה צריך/ה לאשר שוב.
   - **רק שניכם רואים את האישור.** שאר המבקרים רואים רק את ההסכם.
   - **זה אישור באתר, לא חתימה על חוזה מחייב.**
2. **כל ההצעות שבחרת (3–8) גמורות.** הבא בתור: פרופילים לפי תפקיד, כשתענה על הדוגמאות.

### 1. מה צריך לעשות? — **OT-14, אחרי OT-13** (~2 דקות)

להריץ את הקובץ `db/m027_song_agreement_approval.sql` ב־Supabase, **אחרי**
`m026` (OT-13). מדריך מלא: [OT-14](./docs/operator-tasks/OT-14-run-m027.md).
**עד שתריץ, האתר עובד כרגיל.**

### 2. המשימות שלך — לפי הסדר המומלץ

OT-6 + OT-7 + OT-8 + OT-10 + OT-11 + OT-12 + OT-13 + OT-14 (+ OT-9 אם תרצה) — קבצי SQL, ~17 דק' ביחד → OT-2 →
OT-1 → OT-4 → OT-3 → OT-5. פירוט ב־[לוח המצב](./docs/operational/status-board.md).

---

## 🇬🇧 Installation guide — English

### 0. What's new
The owner names one partner for the agreement saved on the song; the partner approves or comments in the song's Agreement tab; an owner edit cancels earlier approvals; both sides get notifications; only the two sides see approvals. One migration: m027 (after m026).

### 1. What to do — OT-14, after OT-13
Run `db/m027_song_agreement_approval.sql` in the Supabase SQL Editor after m026 ([guide](./docs/operator-tasks/OT-14-run-m027.md)). The site works before it runs.

---

## 📋 Verification checklist

- [ ] `package.json` version = `0.11.121`
- [ ] `npm test` = 1035 pass / 16 skipped / 0 fail
- [ ] `npx tsc --noEmit` = 0 errors
- [ ] Before m027: the builder's song box has no partner section; the Agreement tab shows no approval box
- [ ] After m027 (with a second member): pick a partner → save → the partner approves in the Agreement tab → you see "✓ approved" and a notification

---

*Related docs*: [`docs/changelog/v0-11-121.md`](./docs/changelog/v0-11-121.md) · [`CONTINUATION_PROMPT_v0.11.122.md`](./CONTINUATION_PROMPT_v0.11.122.md).
