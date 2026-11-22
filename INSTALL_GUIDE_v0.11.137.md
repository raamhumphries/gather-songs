# INSTALL_GUIDE — gather-songs v0.11.137

**Version 0.11.137** | Focus: IMG-1, images shrunk in the browser before upload. **Nothing required; OT-21 on the batch day.**

---

## 🇮🇱 מדריך התקנה — עברית

### 0. מה חדש בגרסה הזאת

**🖼️ תמונות מוקטנות לפני ההעלאה.** כשמשתמש מעלה תמונה, הדפדפן שלו מקטין
אותה לפני שהיא נשלחת:

| מה | גודל מקסימלי | פורמט |
|---|---|---|
| עטיפת שיר | 1200 פיקסלים | JPEG |
| תמונת פרופיל | 512 פיקסלים | JPEG |
| באנר בפרופיל | 1600 פיקסלים | WebP |

- תמונה מהטלפון של כמה מגה יוצאת בערך 100–300KB. בבדיקה, תמונה של 24MB יצאה
  91KB. **זה חוסך מקום ב־Supabase**, הגבול הראשון שלנו, והדפים נטענים מהר יותר.
- **למה JPEG ולא WebP בעטיפות ובתמונות פרופיל:** תצוגת הקישור (כששולחים שיר
  בוואטסאפ) לא יודעת לצייר WebP, והעטיפה הייתה יוצאת שם ריבוע שחור.
- **GIF** (שיכול לזוז), ותמונות שהדפדפן לא מצליח לקרוא (למשל HEIC מאייפון
  בחלק מהדפדפנים), עולים כמו שהם, כמו היום.
- תמונות שכבר הועלו לא משתנות.

### 1. מה צריך לעשות? — **כלום**

**ביום העבודה המרוכז** נוסף **OT-21: לפתוח את Cloudflare R2**, החלופה
החינמית לאחסון של Supabase (כ־10 דקות). כל השלבים כתובים ב־
[`docs/operator-tasks/OT-21-enable-r2.md`](./docs/operator-tasks/OT-21-enable-r2.md),
וכל מה שמחכה לך מרוכז ב־[`docs/operator-tasks/WORKDAY.md`](./docs/operator-tasks/WORKDAY.md).

---

## 🇬🇧 English

- `src/lib/imageShrink.ts`: song cover ≤ 1200 px JPEG, avatar ≤ 512 px JPEG,
  banner ≤ 1600 px WebP, before upload; originals kept for GIF / SVG / HEIC /
  failures / no gain. JPEG where `opengraph-image` draws the image (resvg can't
  draw WebP).
- Nothing to do. OT-21 (enable R2 + two buckets) added to the batch day.

---

## 📋 Verification checklist

- [ ] `package.json` version = `0.11.137`
- [ ] `npm test` = 1320 pass / 16 skipped / 0 fail
- [ ] `npx tsc --noEmit` = 0 errors; `npm run build` passes
- [ ] live: upload a song with a large phone photo as the cover → Supabase → Storage → `song-covers` shows a `.jpg` of ~100–300 KB; sharing the song link in WhatsApp shows the cover

---

*Related docs*: [`docs/changelog/v0-11-137.md`](./docs/changelog/v0-11-137.md) · [`docs/operator-tasks/OT-21-enable-r2.md`](./docs/operator-tasks/OT-21-enable-r2.md) · [`CONTINUATION_PROMPT_v0.11.138.md`](./CONTINUATION_PROMPT_v0.11.138.md).
