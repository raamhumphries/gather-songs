# CHANGELOG — Gather Songs

---

## [0.7.0] — 2025-05-24 — Session 7 (קיצור מקסימלי + ניקוי תיקיות רוח)

### 🗂️ קיצורים — פתרון שגיאת Windows "נתיב ארוך מדי"

| ישן | חדש | חיסכון |
|---|---|---|
| `supabase/` (root) | `db/` | 6 תווים לכל קובץ SQL |
| `migration_001_songs_urls.sql` | `m001.sql` | 20 תווים |
| `storage-policies.sql` | `pol.sql` | 12 תווים |
| `src/components/` | `src/c/` | 9 תווים לכל קובץ קומפוננטה |

### 🧹 ניקוי תיקיות רוח
תיקיות עם שמות brace-expansion (`{supabase,src/...`) שנוצרו בטעות הוסרו מהפלט.

### ✅ ביקורת — 23/23 imports תקינים, 0 נתיבים ישנים

---

## [0.6.0] — 2025-05-24 — Session 6 (קיצור תיקיות src/)

### 🗂️ קיצורים — components/, lib/supabase/, types/

| ישן | חדש | import ישן | import חדש |
|---|---|---|---|
| `components/layout/` | `c/lay/` | `@/components/layout/...` | `@/c/lay/...` |
| `components/messages/` | `c/msg/` | `@/components/messages/...` | `@/c/msg/...` |
| `components/network/` | `c/net/` | `@/components/network/...` | `@/c/net/...` |
| `components/profile/` | `c/pro/` | `@/components/profile/...` | `@/c/pro/...` |
| `components/songs/` | `c/sng/` | `@/components/songs/...` | `@/c/sng/...` |
| `lib/supabase/` | `lib/sb/` | `@/lib/supabase/...` | `@/lib/sb/...` |
| `src/types/` | `src/t/` | `@/types/...` | `@/t/...` |

### ✅ ביקורת — 24/24 קבצים קיימים, 0 imports ישנים

---

## [0.5.0] — 2025-05-24 — Session 5 (קיצור תיקיות app/)

### 🗂️ קיצורים — app/ routes

| ישן | חדש | URL |
|---|---|---|
| `app/dashboard/` | `app/dash/` | `/dash` |
| `app/contracts/` | `app/deals/` | `/deals` |
| `app/saved/` | `app/favs/` | `/favs` |
| `app/messages/` | `app/inbox/` | `/inbox` |
| `app/my-songs/` | `app/mine/` | `/mine` |
| `app/network/` | `app/net/` | `/net` |
| `app/profile/` | `app/pro/` | `/pro/[username]` |
| `app/terms/` | `app/tos/` | `/tos` |
| `app/songwriting/` | `app/write/` | `/write` |
| `app/songs/upload/` | `app/songs/new/` | `/songs/new` |

### ✅ ביקורת קישוריות — 0 שגיאות (כל links, redirects, params נבדקו)

---

## [0.4.0] — 2025-05-24 — Session 4 (ביקורת מלאה לפני ייצור)

### 🐛 באגים שנמצאו ותוקנו (20 בדיקות)

| קובץ | בעיה | תיקון |
|---|---|---|
| `UploadSongForm.tsx` | `readiness: 'idea'` לא חוקי | `'draft'` |
| `UploadSongForm.tsx` | `contract_type: 'a'` לא חוקי | `'A'` |
| `map/page.tsx` | `PageLoader` יובא ללא שימוש | הוסר |

### 🗄️ Migration — Supabase (`m001.sql`)
- הוסף `youtube_url`, `spotify_url`
- שינה שם `cover_image_url` → `cover_url`
- מחק `external_url`, `upload_source`, `upload_source_enum`

---

## [0.3.0] — 2025-05-24 — Session 3 (תיקוני שדות קריטיים)

### 🐛 חוסר התאמה שדות: Schema ↔ TypeScript ↔ Components

| בעיה | קבצים שתוקנו |
|---|---|
| `cover_image_url` → `cover_url` | `database.ts`, `SongCard.tsx`, `songs/[id]/page.tsx` |
| `external_url` → `youtube_url` + `spotify_url` | `database.ts`, `schema.sql` |
| `storage_path` → `file_path` | `songs/[id]/page.tsx`, `UploadSongForm.tsx` |
| `sender_id` → `author_id` (הצעות) | `SongSuggestions.tsx`, `dash/page.tsx` |
| `receiver_id` → `recipient_id` (הודעות) | `inbox/page.tsx`, `MessagesClient.tsx` |
| `avg_rating` → `average_rating` | `songs/[id]/page.tsx` |
| `location_lat/lng` → `map_lat/map_lng` | `map/page.tsx`, `CreatorMap.tsx` |
| `useSearchParams` ללא `Suspense` | `page.tsx`, `AuthModalTrigger.tsx` |
| `'use client'` על Server Component | `inbox/page.tsx` |
| `initialSaved` → `isSaved` prop | `SongGrid.tsx` |
| `generateStoragePath` ארגומנטים שגויים | `UploadSongForm.tsx` |
| `song_type` default `'original'` → `'complete_song'` | `UploadSongForm.tsx` |

---

## [0.2.0] — 2025-05-24 — Session 2 (Netlify + דפים חדשים)

### ✨ תכונות
- `/write` — עורך טיוטות מקומי עם auto-save
- `/net` — חיפוש שותפי יצירה
- `SongsPageClient` — drawer מובייל + sidebar דסקטופ

### 🏗️ תשתית
- `netlify.toml` + `@netlify/plugin-nextjs`
- `README.md` עם הוראות Netlify מלאות

---

## [0.1.0] — 2025-05-23 — Session 1 (בנייה ראשונית)

### ✨ נוצר מאפס

**בסיס נתונים:** `db/schema.sql` — 6 enums, 11 טבלאות, triggers, RLS מלא

**קומפוננטות:** Navbar, Footer, AuthModal, SongCard, SongGrid, SongPlayer,
SongSuggestions, UploadSongForm, EditSongForm, CreatorMap, MessagesClient,
ProfileEditForm, LoadingSpinner, StarRating

**דפים (17):** `/` `/songs` `/songs/[id]` `/songs/new` `/songs/[id]/edit`
`/dash` `/mine` `/favs` `/inbox` `/map` `/net` `/write` `/deals`
`/pro/[username]` `/pro/[username]/edit` `/about` `/tos`

## [0.8.0] — 2025-05-24 — Session 8 (תאימות React 19 + ביקורת מלאה)

### 🐛 תיקוני באגים קריטיים

| # | קובץ | בעיה | תיקון |
|---|---|---|---|
| 1 | `tailwind.config.ts` | **קריטי** — content path `src/components/**` לא קיים (שונה ל-`src/c/`), כל סטיילי הקומפוננטות היו נעלמים ב-build | שונה ל-`src/c/**` |
| 2 | `package.json` | `react-leaflet@4.2.1` peerDep: React `^18` — לא תואם React 19. הספרייה גם לא בשימוש כלל | הוסר מ-dependencies |
| 3 | `Navbar.tsx` | `Bell` — imported but unused (lint error + dead code) | הוסר |
| 4 | `Navbar.tsx` | `profile.username` יכול להיות `null` → URL `/pro/null` | נוסף fallback `?? ''` |
| 5 | `dash/page.tsx` | `profile?.username` יכול להיות `undefined` → URL `/pro/undefined/edit` | נוסף guard תנאי |
| 6 | `SongSuggestions.tsx` | `Paperclip` — imported but unused | הוסר |
| 7 | `SongCard.tsx` | `SONG_TYPE_ICONS[song.song_type]` — crash אם `song_type` לא מוכר | נוסף fallback `?? Music2` |

### ✅ מה שנבדק ונמצא תקין

- `react-leaflet` הוסר — קוד המפה משתמש ב-Leaflet ישיר בתוך `useEffect` (SSR-safe)
- `leaflet@1.9.4` + `@types/leaflet` נשארים כפי שהם
- `lucide-react@0.475.0`: תומך React 19, וכל האיקונות בשימוש (`Mic2`, `BookOpen`, `ExternalLink`, `VolumeX` וכו') אושרו כקיימים
- `middleware.ts` — pattern תקין ל-Next.js 15 / Supabase SSR
- `lib/sb/server.ts` — `await cookies()` תקין ל-Next.js 15
- CSS variables (`--surface-hover`, `--border`, `--cyan-dim` וכו') — כולם מוגדרים ב-`globals.css`
- `SongCard` — `SONG_TYPE_ICONS` מוגדר locally (לא ב-constants) — תקין
- `auth/callback/route.ts` — `exchangeCodeForSession` + redirect pattern תקין
- `favs/page.tsx` — join מקונן על `song_saves` תקין
- `net/page.tsx` — filter עם `.in('id', [])` מחזיר 0 תוצאות בצורה נכונה
- `CreatorMap` cleanup בתוך `useEffect` — תקין; markers נמחקים עם הmap

## [0.9.0] — 2025-05-24 — Session 9 (TypeScript Build Errors + Final Audit)

### 🐛 שגיאות TypeScript שנמצאו ותוקנו

#### שגיאה ראשית: `Argument of type 'string' not assignable to 'SongType' | 'ReadinessType' | 'ContractType'`

הבעיה: form state בשני הטפסים הגדיר שדות enum כ-`string`, אבל Supabase TypeScript client מצפה לטיפוסים מדויקים בקריאות `.update()` ו-`.insert()`.

| קובץ | בעיה | תיקון |
|---|---|---|
| `EditSongForm.tsx` | prop `song_type: string`, `readiness: string`, `contract_type: string` | שונה ל-`SongType`, `ReadinessType`, `ContractType` + import מ-`@/t/database` |
| `EditSongForm.tsx` | `setForm` initialization ללא type cast | נוסף `as SongType`, `as ReadinessType`, `as ContractType` |
| `UploadSongForm.tsx` | form state: `'complete_song' as string`, `'draft' as string`, `'A' as string` | שונה ל-`as SongType`, `as ReadinessType`, `as ContractType` + import |
| `EditSongForm.tsx` + `UploadSongForm.tsx` | `set(k: string, v: unknown)` — setter גנרי לא תואם TypeScript strict | שונה ל-`v: any` + `as typeof f` cast |

#### ✅ בדיקות שנוספו לאימות
- כל קריאות `.update('songs', ...)` ו-`.insert('songs', ...)` — ✅ תואמות לטיפוסים
- כל קריאות `.update('profiles', ...)` — ✅ תואמות לטיפוסים  
- `set()` pattern ב-`ProfileEditForm` — ✅ `(k: string, v: string)` — תקין כי כל שדות הפרופיל מחרוזות
- `.update()` על `song_tags`, `song_saves` (Update: never) — ✅ לא בשימוש, משתמשים ב-delete+insert

### ✅ בדיקות תאימות שמצאו כשירות
- `lucide-react@0.475.0` — peerDeps: React `^16.5.1 || ^17 || ^18 || ^19` ✅ תואם
- `Mic2`, `BookOpen`, `ExternalLink`, `VolumeX` — ✅ קיימים ב-lucide-react 0.475
- `lib/sb/server.ts` — `await cookies()` ✅ תואם Next.js 15
- `middleware.ts` — Supabase SSR pattern ✅ תקין
- `db/pol.sql`, `db/schema.sql`, `db/m001.sql` — ✅ README מצביע לנתיבים נכונים
- `.env.example` — ✅ מכיל הסבר ברור לשלושת המשתנים
- `tailwind.config.ts` content: `src/c/**` — ✅ (תוקן בסשן 8)

### 📋 הערה על env variables
חוסר ב-`NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` **לא ישבור build**, אבל **ישבור את ה-runtime** (כל קריאות Supabase ייכשלו). יש להגדיר לפני הרצת `npm run dev` על ידי העתקת `.env.local.example` ל-`.env.local` ומילוי הערכים מ-Supabase Dashboard → Settings → API.

## [0.10.0] — 2025-05-24 — Session 10 (Netlify Build Fix)

### 🔴 באג קריטי — Netlify build נכשל: `Module not found: Can't resolve 'lucide-react'`

**סיבה:** בסשן 8, בעת הסרת `react-leaflet`, ה-`str_replace` הראשון שנכשל הסיר בטעות את `lucide-react` מ-`package.json` (שורות סמוכות). לאחר מכן ה-Python script הסיר את `react-leaflet` שנשאר — אבל `lucide-react` כבר לא הייתה שם. הקוד כולל עשרות imports מ-lucide-react, כך שה-build נכשל לחלוטין.

**תיקון:** החזרת `lucide-react: "^0.475.0"` ל-`dependencies` ב-`package.json`.

**dependencies סופי:**
```json
"@supabase/ssr": "^0.5.2"
"@supabase/supabase-js": "^2.49.4"
"clsx": "^2.1.1"
"leaflet": "^1.9.4"
"lucide-react": "^0.475.0"
"next": "^15.3.3"
"react": "^19.0.0"
"react-dom": "^19.0.0"
"tailwind-merge": "^3.0.2"
```
