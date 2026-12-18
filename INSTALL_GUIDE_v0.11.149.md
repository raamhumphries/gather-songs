# INSTALL_GUIDE — gather-songs v0.11.149

**Version 0.11.149** | Focus: A11Y-1 — image descriptions for screen readers.

> 🖼️ **משימה אחת בשבילך: OT-28 (הרצת `m037`, שתי דקות).** בלעדיה האתר עובד
> בדיוק כמו היום; איתה מופיע שדה התיאור מתחת לתמונות.

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה יש בגרסה

**תיאור לתמונות** — ביקשת לתקן את הנגישות של התמונות:
- מתחת לכל תמונה שמעלים — **עטיפת שיר** (בהעלאה ובעריכה), **תמונת פרופיל**
  ו**באנר** — מופיע **"תיאור התמונה (לא חובה)"**, רק אחרי שבוחרים תמונה.
- קורא מסך מקריא את התיאור. בלי תיאור: בעמוד השיר ובפרופיל נשאר שם השיר / השם;
  בכרטיס השיר העטיפה דקורטיבית (השם כבר כתוב לידה, אז הוא לא יוקרא פעמיים).

**ובתיעוד:**
- **squash** מתועד כמכוון (Convention #33): ב־53 PRs היו 179 commits, וב־`main`
  כל אחד הוא commit אחד = גרסה אחת = פרסום אחד.
- **בלי בדיקות מקצה לקצה** — כתוב כאסטרטגיה, לא כחוסר.
- **פסקת הפתיחה** בקובץ למנחה הוחלפה.
- **OT-27** סומן כ"רץ"; נשאר רק שלב 3 (שני חשבונות).

### 1. מה צריך לעשות?

1. **הפרסום כבר קרה** — המיזוג ל־`main`.
2. **OT-28** — להריץ את `db/m037_image_descriptions.sql`:
   [`docs/operator-tasks/OT-28-run-m037.md`](./docs/operator-tasks/OT-28-run-m037.md).
   בסוף: `exists` ×3, `true` ×2.
3. **הבדיקה הכי חשובה**: לשמור את **עריכת הפרופיל** עם תיאור — השמירה חייבת לעבוד.

לא צריך אחריו את ההרצה החוזרת של `m034`.

---

## 🇬🇧 English

**Deploy**: merging to `main` publishes. No env changes.

**Operator — OT-28**: run `db/m037_image_descriptions.sql` (three TEXT NULL
columns, CHECK ≤ 300, `GRANT UPDATE (avatar_alt, cover_alt) ON profiles TO
authenticated`). Pass: `exists` ×3, `true` ×2; then save the profile form with
a description — it must succeed. Independent of the m034 re-run.

**New files**: `db/m037_image_descriptions.sql`,
`docs/operator-tasks/OT-28-run-m037.md`, `src/lib/imageAlt.ts`,
`src/c/ui/ImageAltInput.tsx`, `src/test/image-alt.test.tsx`.
