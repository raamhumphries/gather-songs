# INSTALL_GUIDE — gather-songs v0.11.107

**Version 0.11.107** | Focus: U-5 sweep — the songwriting page on phones + its draft list. Claude-only release.

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה חדש בגרסה הזאת

1. **🔍 בדיקה של כל העמודים הציבוריים:** 12 עמודים, בעברית ובאנגלית, בטלפון ובמחשב.
   חיפשתי טקסט שגולש מהמסך, תרגום חסר ובעיות נגישות. הכול תקין, חוץ מעמוד הכתיבה.
2. **📱 עמוד "כתיבת שירים" בטלפון:** רשימת הטיוטות תפסה את רוב המסך, והעורך נדחק
   לרצועה של כ־100 פיקסלים (השיר נשבר מילה־מילה). עכשיו בטלפון הטיוטות למעלה והעורך
   ברוחב מלא מתחת. במחשב לא השתנה כלום.
3. **♿ רשימת הטיוטות:** כפתור המחיקה ישב בתוך כפתור הטיוטה (קוד לא תקין), וקוראי
   מסך לא הכריזו על הטיוטות ככפתורים. תוקן. נוספו 7 בדיקות לעמוד.

### 1. מה צריך לעשות? — **כלום.**

### 2. המשימות שלך — עדיין נדחות, לפי הסדר המומלץ

OT-6 + OT-7 + OT-8 + OT-10 (+ OT-9 אם תרצה) — קבצי SQL, ~9 דק' ביחד → OT-2 →
OT-1 → OT-4 → OT-3 → OT-5. פירוט ב־[לוח המצב](./docs/operational/status-board.md).

---

## 🇬🇧 Installation guide — English

### 0. What's new
U-5 sweep of 12 public pages (he/en × 390/1280): clean except `/write`, which now stacks on phones (§0.11.107-B) and has valid draft-list markup (§0.11.107-A).

### 1. What to do — nothing.

---

## 📋 Verification checklist

- [ ] `package.json` version = `0.11.107`
- [ ] `npm test` = 848 pass / 16 skipped / 0 fail
- [ ] `npx tsc --noEmit` = 0 errors
- [ ] /write on a phone: drafts on top, the editor full width; desktop unchanged
- [ ] /write: open, autosave, switch and delete drafts work as before

---

*Related docs*: [`docs/changelog/v0-11-107.md`](./docs/changelog/v0-11-107.md) · [`CONTINUATION_PROMPT_v0.11.108.md`](./CONTINUATION_PROMPT_v0.11.108.md).
