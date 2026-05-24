# CHANGELOG — Gather Songs

---

## [0.5.0] — 2025-05-24 — Session 5 (קיצור שמות תיקיות + ביקורת סופית)

### 🗂️ שינויי תיקיות ב-app/ (קיצור שמות)

כל שמות התיקיות בתוך `src/app/` קוצרו כדי לתמוך בנתיבי Windows ארוכים:

| שם ישן | שם חדש | ניתוב URL |
|---|---|---|
| `dashboard/` | `dash/` | `/dash` |
| `contracts/` | `deals/` | `/deals` |
| `saved/` | `favs/` | `/favs` |
| `messages/` | `inbox/` | `/inbox` |
| `my-songs/` | `mine/` | `/mine` |
| `network/` | `net/` | `/net` |
| `profile/` | `pro/` | `/pro/[username]` |
| `terms/` | `tos/` | `/tos` |
| `songwriting/` | `write/` | `/write` |
| `songs/upload/` | `songs/new/` | `/songs/new` |

### ✅ ביקורת קישוריות — 0 שגיאות

כל ה-links, redirects ו-params עברו בדיקה מלאה:
- `Navbar` navLinks + authLinks → כל הנתיבים הקצרים ✅
- `Footer` links → כל הנתיבים הקצרים ✅
- `pro/[username]/page.tsx` → `params.username` תקין ✅
- `pro/[username]/edit/page.tsx` → redirect ל-`/pro/${username}` ✅
- `songs/[id]/edit/page.tsx` → redirect ל-`/mine` ✅
- `AuthModal` → redirect ל-`/dash` אחרי login ✅
- `dashboard/page.tsx` (עכשיו `dash/`) → links ל-`/mine`, `/pro/${username}/edit` ✅
- `net/page.tsx` → links ל-`/pro/${username}`, `/inbox` ✅
- `about/page.tsx` → link ל-`/songs` ✅
- `UploadSongForm` → `router.push('/songs/${id}')` ✅
- `EditSongForm` → `router.push('/mine')` אחרי מחיקה ✅
- `ProfileEditForm` → `router.push('/pro/${username}')` ✅

### 📝 הבהרה על תיקיות קומפוננטות
תיקיות `src/components/messages/`, `src/components/network/`, `src/components/profile/` **לא שונו** — הן תיקיות קומפוננטות TypeScript, לא ניתובי URL. שמותיהן לא משפיעים על אורך נתיב ה-URL.

---

## [0.4.0] — 2025-05-24 — Session 4 (Final Audit & Production ZIP)

### 🔍 ביקורת מלאה — 20 בדיקות

בוצעה ביקורת שיטתית של כל קובץ בפרויקט לפני גרסת הייצור. תוצאות:

- ✅ כל ה-imports מצביעים על קבצים קיימים (21 paths נבדקו)
- ✅ כל דפי ה-Server אינם מכילים `'use client'` (17 קבצים)
- ✅ כל ה-Client Components מכילים `'use client'` (14 קבצים)
- ✅ כל שמות השדות בקוד תואמים לסכמת ה-DB
- ✅ `SUPABASE_SERVICE_ROLE_KEY` לא מופיע באף קובץ client-side
- ✅ Leaflet נטען דרך `dynamic()` עם `ssr: false`
- ✅ `useSearchParams` עטוף ב-`<Suspense>` בכל מקום

### 🐛 באגים נוספים שנמצאו ותוקנו

| קובץ | בעיה | תיקון |
|---|---|---|
| `UploadSongForm.tsx` | `readiness: 'idea'` — ערך לא חוקי | תוקן ל-`'draft'` |
| `UploadSongForm.tsx` | `contract_type: 'a'` — ערך לא חוקי | תוקן ל-`'A'` |
| `map/page.tsx` | `PageLoader` יובא אך לא שומש | הסרת ה-import |

### 🗄️ Migration — Supabase

הורץ בסיסמת נתונים קיימת סקריפט `migration_001_songs_urls.sql`:
- הוסף `youtube_url TEXT`
- הוסף `spotify_url TEXT`
- שינה שם `cover_image_url` → `cover_url`
- מחק `external_url`, `upload_source`
- מחק `upload_source_enum`

### ✅ Storage Policies — ללא שינוי
`storage-policies.sql` לא הושפע מהשינויים. הפוליסות עובדות ברמת path/auth בלבד.

---

## [0.3.0] — 2025-05-24 — Session 3 (Schema Sync + Zip)

### 🐛 באגים שתוקנו

#### חוסר התאמה שדות: Schema ↔ TypeScript ↔ Components

| בעיה | קבצים שתוקנו |
|---|---|
| `Song.cover_image_url` → `cover_url` | `database.ts`, `SongCard.tsx`, `songs/[id]/page.tsx`, `UploadSongForm.tsx` |
| `Song.external_url` → `youtube_url` + `spotify_url` | `database.ts`, `schema.sql` |
| `Song` — הסרת `upload_source` | `database.ts`, `schema.sql` |
| `SongFile.storage_path` → `file_path` | `songs/[id]/page.tsx`, `UploadSongForm.tsx` |
| `song_suggestions.sender_id` → `author_id` | `SongSuggestions.tsx`, `dashboard/page.tsx` |
| `messages.receiver_id` → `recipient_id` | `messages/page.tsx`, `MessagesClient.tsx` |
| `Song.avg_rating` → `average_rating` | `songs/[id]/page.tsx` |
| `map_lat / map_lng` (לא `location_lat/lng`) | `map/page.tsx`, `CreatorMap.tsx`, `ProfileEditForm.tsx` |
| `useSearchParams` ללא `Suspense` | `page.tsx`, `AuthModalTrigger.tsx` |
| `'use client'` על Server Component | `messages/page.tsx` |
| `initialSaved` → `isSaved` prop | `SongGrid.tsx` |
| `mode` prop חסר | `AuthModalTrigger.tsx` |
| `generateStoragePath` — ארגומנטים שגויים | `UploadSongForm.tsx` |
| `song_files` — שדות שגויים ב-insert | `UploadSongForm.tsx` |
| `song_type` default `'original'` → `'complete_song'` | `UploadSongForm.tsx` |

### 📄 קבצי תיעוד שנוצרו
- `CHANGELOG.md`
- `.ai-context.md`
- `supabase/migration_001_songs_urls.sql`

---

## [0.2.0] — 2025-05-24 — Session 2 (Netlify + Pages)

### ✨ תכונות חדשות
- **`/write`** — עורך טיוטות מקומי עם auto-save (localStorage)
- **`/net`** — דף חיפוש שותפי יצירה עם פילטר מומחיות
- **`SongsPageClient`** — Layout responsive: bottom-sheet drawer במובייל, sidebar בדסקטופ

### 🏗️ תשתית
- `netlify.toml` עם `@netlify/plugin-nextjs` ו-Node 20
- `@netlify/plugin-nextjs` נוסף ל-`devDependencies`
- `README.md` עודכן עם הוראות Netlify מלאות

### 🔗 ניווט
- `Navbar`: נוסף `/net` ו-`/write`
- `Footer`: נוסף `/net` ו-`/songs`

---

## [0.1.0] — 2025-05-23 — Session 1 (Initial Build)

### ✨ נוצר מאפס

**תשתית:** `package.json`, `next.config.ts`, `tailwind.config.ts`, `tsconfig.json`, `middleware.ts`, `.env.example`

**בסיס נתונים:**
- `supabase/schema.sql` — סכמה מלאה: 6 enums, 11 טבלאות, indexes, triggers, RLS מלא
- `supabase/storage-policies.sql` — 4 buckets: avatars, song-covers, song-files, suggestion-files

**Core:** `globals.css`, `layout.tsx`, `auth/callback/route.ts`

**Types & Utils:** `database.ts`, `constants.ts`, `utils.ts`, `supabase/client.ts`, `supabase/server.ts`

**Components:** Navbar, Footer, AuthModal, AuthModalTrigger, SongCard, SongFilters, SongGrid, SongPlayer, SongSuggestions, UploadSongForm, EditSongForm, CreatorMap, MessagesClient, ProfileEditForm, LoadingSpinner, StarRating

**Pages (17):** `/`, `/songs`, `/songs/[id]`, `/songs/new`, `/songs/[id]/edit`, `/dash`, `/mine`, `/favs`, `/inbox`, `/map`, `/deals`, `/pro/[username]`, `/pro/[username]/edit`, `/about`, `/tos`, `/not-found`

---

## [0.5.0] — 2025-05-24 — Session 5 (קיצור שמות תיקיות)

### ♻️ שינוי מבנה — שמות תיקיות קוצרו

לטובת תאימות עם מגבלת נתיב Windows (MAX_PATH 260 תווים):

| נתיב ישן | נתיב חדש | URL ישן | URL חדש |
|---|---|---|---|
| `src/app/dashboard/` | `src/app/dash/` | `/dashboard` | `/dash` |
| `src/app/my-songs/` | `src/app/mine/` | `/my-songs` | `/mine` |
| `src/app/saved/` | `src/app/favs/` | `/saved` | `/favs` |
| `src/app/messages/` | `src/app/inbox/` | `/messages` | `/inbox` |
| `src/app/contracts/` | `src/app/deals/` | `/contracts` | `/deals` |
| `src/app/network/` | `src/app/net/` | `/network` | `/net` |
| `src/app/songwriting/` | `src/app/write/` | `/songwriting` | `/write` |
| `src/app/profile/` | `src/app/pro/` | `/profile/[u]` | `/pro/[u]` |
| `src/app/terms/` | `src/app/tos/` | `/terms` | `/tos` |
| `src/app/songs/upload/` | `src/app/songs/new/` | `/songs/upload` | `/songs/new` |

### ✅ References שעודכנו
- Navbar.tsx — כל navLinks ו-authLinks
- Footer.tsx — כל הקישורים
- AuthModal.tsx — קישור `/tos`
- CreatorMap.tsx — popup links ל-`/pro/`
- PartnerFilters.tsx — `router.push('/net')`
- ProfileEditForm.tsx — `router.push('/pro/')`
- EditSongForm.tsx — `router.push('/mine')`
- dash/page.tsx — quick links
- mine/page.tsx — upload button
- net/page.tsx — profile ו-inbox links
- songs/[id]/page.tsx — profile links
- songs/[id]/edit/page.tsx — redirect
- pro/[username]/edit/page.tsx — redirect
- README.md — טבלת הדפים

### ✅ ביקורת סופית — 0 references ישנים שנשארו

## [0.6.0] — 2025-05-24 — Session 6 (קיצור שמות תיקיות src/)

### 🗂️ שינויי שמות תיקיות — components/, lib/, types/

| תיקייה ישנה | תיקייה חדשה | import ישן | import חדש |
|---|---|---|---|
| `components/layout/` | `components/lay/` | `@/components/layout/...` | `@/components/lay/...` |
| `components/messages/` | `components/msg/` | `@/components/messages/...` | `@/components/msg/...` |
| `components/network/` | `components/net/` | `@/components/network/...` | `@/components/net/...` |
| `components/profile/` | `components/pro/` | `@/components/profile/...` | `@/components/pro/...` |
| `components/songs/` | `components/sng/` | `@/components/songs/...` | `@/components/sng/...` |
| `lib/supabase/` | `lib/sb/` | `@/lib/supabase/...` | `@/lib/sb/...` |
| `src/types/` | `src/t/` | `@/types/...` | `@/t/...` |

### ✅ ביקורת תקינות — 0 שגיאות
- 0 imports עם נתיבים ישנים נותרו
- 24 קבצים נבדקו — כולם קיימים במיקום החדש
- imports יחסיים (`'./AuthModal'`) לא הושפעו
- `tsconfig.json` paths (`@/*` → `./src/*`) תקין לכל הנתיבים
- Tailwind `content` paths (`src/**/*.tsx`) תקינים

## [0.7.0] — 2025-05-24 — Session 7 (קיצור מקסימלי של שמות)

### 🗂️ קיצורים נוספים — פתרון שגיאת Windows "נתיב ארוך מדי"

| ישן | חדש | חיסכון |
|---|---|---|
| `supabase/` (root) | `db/` | 6 תווים לכל קובץ SQL |
| `migration_001_songs_urls.sql` | `m001.sql` | 20 תווים |
| `storage-policies.sql` | `pol.sql` | 12 תווים |
| `src/components/` | `src/c/` | 9 תווים לכל קובץ קומפוננטה |

### מבנה תיקיות סופי (`src/`)
```
src/
├── app/      ← about auth dash deals favs inbox map mine net pro songs tos write
├── c/        ← auth lay map msg net pro sng ui   (was: components/)
├── lib/      ← sb/ constants.ts utils.ts
└── t/        ← database.ts                       (was: types/)
```

### מבנה תיקיות סופי (root)
```
gather-songs/
├── db/       ← schema.sql  pol.sql  m001.sql     (was: supabase/)
└── src/
```

### ✅ ביקורת — 23/23 imports תקינים, 0 נתיבים ישנים
