# הנחיות Deploy — Gather Songs v0.11.0

## 🔧 התיקון שבוצע

**בעיה:** Netlify build נכשל עם השגיאה:
```
`ssr: false` is not allowed with `next/dynamic` in Server Components
```

**פתרון:** הסרנו את `dynamic()` מ-`src/app/map/page.tsx` והחלפנו ב-import ישיר של `CreatorMap`.

**למה זה עובד עכשיו:**
- `map/page.tsx` נשאר Server Component → יכול לעשות data fetching מ-Supabase
- `CreatorMap` הוא Client Component שמטפל ב-Leaflet dynamic loading פנימית
- Next.js מטפל אוטומטית בהפרדה בין Server ו-Client Components

---

## 📋 שלבי Deploy

### 1️⃣ עדכן את הקוד ב-GitHub

```bash
# בתיקיית הפרויקט המקומית שלך:
cd /path/to/gather-songs

# בטל את כל השינויים הלא מתויקים (אם יש)
git status
git stash  # אופציונלי - רק אם יש שינויים שאתה רוצה לשמור

# מחק את הקוד הישן והעתק את הקוד המתוקן
# (או פשוט החלף את src/app/map/page.tsx)

# commit ו-push
git add .
git commit -m "fix: remove dynamic() from map/page.tsx - use direct import"
git push origin main
```

### 2️⃣ צפה ב-Netlify Build

1. היכנס ל-https://app.netlify.com
2. בחר את הפרויקט `gather-songs`
3. צפה ב-deploy החדש שהתחיל אוטומטית
4. המתן עד שה-build יסתיים (בדרך כלל 2-3 דקות)

### 3️⃣ אימות

לאחר שה-build הצליח:

1. פתח את האתר: https://gather-songs.netlify.app (או הדומיין שלך)
2. נווט ל-`/map`
3. בדוק שהמפה נטענת ללא שגיאות
4. בדוק את ה-console של הדפדפן (F12) - לא אמורות להיות שגיאות

---

## 🔍 אם ה-Build עדיין נכשל

### בדיקת שגיאות נפוצות:

1. **שגיאת import path:**
   - ודא ש-`@/c/map/CreatorMap` קיים בדיוק בנתיב הזה
   - ודא שאין typo ב-`CreatorMap` (case-sensitive)

2. **שגיאת Leaflet CSS:**
   - ודא ש-`src/app/layout.tsx` כולל את ה-`<link>` ל-Leaflet CSS:
   ```tsx
   <link
     rel="stylesheet"
     href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"
     integrity="sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY="
     crossOrigin=""
   />
   ```

3. **שגיאת TypeScript:**
   - הרץ `npm run build` מקומית לפני push
   - בדוק שאין שגיאות TypeScript

---

## 📝 שינויים בגרסה 0.11.0

| קובץ | שינוי |
|------|-------|
| `src/app/map/page.tsx` | הסרת `dynamic()`, import ישיר של `CreatorMap` |
| `CHANGELOG.md` | תיעוד הבאג והתיקון |
| `.ai-context.md` | עדכון גרסה ל-0.11.0 |

---

## 🆘 עזרה נוספת

אם אתה עדיין נתקל בבעיות:

1. בדוק את ה-build logs ב-Netlify
2. הרץ `npm run build` מקומית כדי לראות שגיאות
3. ודא ש-`package.json` זהה לגרסה שבפרויקט
4. ודא שה-environment variables מוגדרות ב-Netlify:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`

---

## ✅ Checklist לפני Deploy

- [ ] הקוד המעודכן של `map/page.tsx` נמצא בפרויקט
- [ ] הרצת `npm run build` מקומית ללא שגיאות
- [ ] ה-commit message ברור
- [ ] push ל-GitHub בוצע
- [ ] Netlify התחיל build חדש
- [ ] Build הסתיים בהצלחה
- [ ] המפה עובדת באתר הלייב

---

**בהצלחה! 🚀**
