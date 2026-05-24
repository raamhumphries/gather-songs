# CHANGELOG — Gather Songs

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
