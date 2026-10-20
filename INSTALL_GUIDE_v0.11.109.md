# INSTALL_GUIDE — gather-songs v0.11.109

**Version 0.11.109** | Focus: the listening-mode player stops when no song can play. Claude-only release.

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה חדש בגרסה הזאת

1. **🎧 הנגן לא מדלג יותר בלי סוף:** כש־YouTube לא נטען (אין אינטרנט, או שמשהו
   חוסם אותו), כל השירים בתור נכשלו, והנגן דילג משיר לשיר בלי להפסיק. עכשיו
   הוא עוצר אחרי סיבוב אחד ומציג הודעה: "אף שיר בתור לא הצליח להתנגן כרגע".
   לחיצה על "נגן", "הבא" או "הקודם" מנסה שוב.

### 1. מה צריך לעשות? — **כלום.**

### 2. המשימות שלך — עדיין נדחות, לפי הסדר המומלץ

OT-6 + OT-7 + OT-8 + OT-10 (+ OT-9 אם תרצה) — קבצי SQL, ~9 דק' ביחד → OT-2 →
OT-1 → OT-4 → OT-3 → OT-5. פירוט ב־[לוח המצב](./docs/operational/status-board.md).

---

## 🇬🇧 Installation guide — English

### 0. What's new
When no song in the listening-mode queue could play (YouTube blocked / offline), the player skipped round the queue forever. It now stops after one lap with a message (§0.11.109-A).

### 1. What to do — nothing.

---

## 📋 Verification checklist

- [ ] `package.json` version = `0.11.109`
- [ ] `npm test` = 863 pass / 16 skipped / 0 fail
- [ ] `npx tsc --noEmit` = 0 errors
- [ ] /songs → "מצב האזנה" → songs play and move on as before; a profile → "האזנה לשירים" plays only that creator's songs

---

*Related docs*: [`docs/changelog/v0-11-109.md`](./docs/changelog/v0-11-109.md) · [`CONTINUATION_PROMPT_v0.11.110.md`](./CONTINUATION_PROMPT_v0.11.110.md).
