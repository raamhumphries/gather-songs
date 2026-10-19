# INSTALL_GUIDE — gather-songs v0.11.96

**Version 0.11.96** | Focus: real waveform in the song player (S-8) + S-4 designs. Claude-only release.

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה חדש בגרסה הזאת

1. **〰️ צורת גל אמיתית בנגן** — בעמוד השיר, במקום פס ההתקדמות הדק, מופיע הגל של
   השיר עצמו (רואים איפה חזק ואיפה שקט), והחלק שכבר הושמע צבוע בטורקיז. הגל
   נטען רק אחרי שלוחצים "נגן", כדי לא להכביד על טעינת העמוד. לחיצה על הגל קופצת
   לאותו מקום בשיר, כמו קודם.
   - ציר הזמן עכשיו **משמאל לימין**, כמו הזמנים שמתחתיו (וכמו ב־YouTube בעברית).
     קודם הפס התמלא מימין בזמן שהזמנים נקראו משמאל — זה היה מבלבל.
   - רק לקבצי שמע שהועלו לאתר (נגני YouTube / Spotify / Suno נשארים כמו שהם).
2. **🎨 השוואה בין גרסאות — 3 עיצובים לבחירתך**:
   https://claude.ai/artifact/HzPooNEx8UqWsPJFPEaToc
   - **א׳** שני נגנים זה מעל זה;
   - **ב׳** נגן אחד עם מתג א׳/ב׳ שממשיך מאותה שנייה;
   - **ג׳** שני הגלים על ציר זמן אחד + טבלת "מי עשה מה".

   אפשר לבחור אחד או לשלב.

### 1. מה צריך לעשות? — **כלום.** (רק לבחור עיצוב כשנוח.)

### 2. המשימות שלך — עדיין נדחות, לפי הסדר המומלץ

OT-6 + OT-7 + OT-8 + OT-10 (+ OT-9 אם תרצה) — קבצי SQL, ~9 דק' ביחד → OT-2 →
OT-1 → OT-4 → OT-3 → OT-5. פירוט ב־[לוח המצב](./docs/operational/status-board.md).

---

## 🇬🇧 Installation guide — English

### 0. What's new

The native player's progress bar is now a real waveform (decoded only after
the first play; LTR timeline). Three designs for comparing versions (S-4) are
on a canvas for the operator to pick.

### 1. What to do — nothing.

---

## 📋 Verification checklist

- [ ] `package.json` version = `0.11.96`
- [ ] `npm test` = 664 pass / 16 skipped / 0 fail
- [ ] `npx tsc --noEmit` = 0 errors
- [ ] A song with an uploaded file → play → the bars take the song's shape, played part in cyan

---

*Related docs*: [`docs/changelog/v0-11-96.md`](./docs/changelog/v0-11-96.md) · [`CONTINUATION_PROMPT_v0.11.97.md`](./CONTINUATION_PROMPT_v0.11.97.md).
