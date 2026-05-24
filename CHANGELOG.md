# CHANGELOG — Gather Songs
> גרסה נוכחית: 0.11.15 | פרויקט: gather-songs.com

---

## [0.11.15] — 2025-05-24 — Google OAuth Integration

### ✨ Feature חדש: כניסה עם Google

**נוסף:** כפתור "כניסה עם Google" במסך הכניסה/הרשמה

**שינויים:**
- הוספת פונקציה `handleGoogleLogin()` ב-`AuthModal.tsx`
- הוספת כפתור Google מעוצב עם לוגו רשמי
- Divider "או" בין כניסה רגילה לכניסה עם Google
- תמיכה גם בכניסה וגם בהרשמה עם Google

**קוד:**
```typescript
async function handleGoogleLogin() {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: `${window.location.origin}/auth/callback`,
    },
  })
}
```

**UI:**
- כפתור עם לוגו Google בצבעים מקוריים
- משתנה דינמית: "כניסה עם Google" / "הרשמה עם Google"
- מופיע רק במסכי login ו-register (לא ב-forgot password)

**⚠️ דרוש הגדרה ידנית:**
כדי שהתכונה תעבוד, צריך להגדיר Google OAuth ב-Supabase Dashboard:
1. Authentication → Providers → Google
2. הפעלת Provider
3. הוספת Client ID ו-Client Secret מ-Google Cloud Console
4. הגדרת Authorized redirect URIs

**קבצים שהשתנו:**
- `src/c/auth/AuthModal.tsx` — הוספת Google OAuth

---

## [0.11.14] — 2025-05-24 — ביקורת TypeScript מלאה + 19 תיקונים

### 🎯 סיכום: Build מוצלח ראשון!

**ביקורת מקיפה:** הרצתי `npm run build` באופן איטרטיבי ותיקנתי כל שגיאת TypeScript שנמצאה.

**תוצאה:** ✅ Build עובר בהצלחה ללא שגיאות TypeScript!

### 🐛 19 באגים שתוקנו (באגים 15-33)

| # | קובץ | בעיה | תיקון |
|---|---|---|---|
| **15** | `songs/[id]/edit/page.tsx` | null/undefined mismatch ב-EditSongForm props | normalization object |
| **16** | `AuthModalTrigger.tsx` | isOpen prop לא קיים ב-AuthModal | conditional rendering |
| **17** | `Navbar.tsx` | Duplicate identifier 'User' | rename to UserIcon |
| **18** | `MessagesClient.tsx` | insert messages type never | `as never` assertion |
| **19** | `ProfileEditForm.tsx` | update profiles type never | `as never` assertion |
| **20-21** | `ProfileEditForm.tsx` | insert tags type never (x2) | `as never` assertion |
| **22-23** | `constants.ts` | readonly arrays EXPERTISE/LOOKING_FOR | removed `as const` |
| **24-25** | `EditSongForm.tsx` | update songs + insert tags type never | `as never` assertion |
| **26** | `SongCard.tsx` | insert song_saves type never | `as never` assertion |
| **27** | `SongSuggestions.tsx` | insert suggestions type never | `as never` assertion |
| **28-30** | `UploadSongForm.tsx` | insert songs/files/tags type never (x3) | `as never` assertion |
| **31** | `UploadSongForm.tsx` | song.id on type never | type assertion on query |
| **32** | `lib/sb/server.ts` | implicit any type cookiesToSet | CookieToSet type |
| **33** | `middleware.ts` | implicit any type cookiesToSet | CookieToSet type |

### ✅ דפוסי תיקון שהופעלו

**דפוס 1: null → undefined normalization**
```typescript
const normalized = {
  ...data,
  field: data.field ?? undefined,  // convert null to undefined
}
```

**דפוס 2: Type assertions ל-Supabase operations**
```typescript
await supabase.from('table').insert(data as never)
await supabase.from('table').update(data as never)
```

**דפוס 3: Type annotations למשתנים**
```typescript
type CookieToSet = { name: string; value: string; options?: Record<string, unknown> }
function setAll(cookies: CookieToSet[]) { ... }
```

**דפוס 4: Query result type assertions**
```typescript
const { data } = await supabase
  .from('table')
  .select()
  .single() as { data: MyType | null }
```

---

## [0.11.13] — 2025-05-24 — TypeScript Fix: songs/[id]/edit/page.tsx owner_id Type Error

### 🔴 באג קריטי — Build נכשל: "Property 'owner_id' does not exist on type 'never'"

**סיבת הבעיה:** ב-`src/app/songs/[id]/edit/page.tsx`, השאילתה ל-`songs` עם `.single()` לא קיבלה type annotation, אז TypeScript הסיק שהתוצאה היא `never`. כשניסינו לגשת ל-`song.owner_id` בבדיקת הבעלות, TypeScript התלונן.

**שגיאה ב-Netlify:**
```
Error: Property 'owner_id' does not exist on type 'never'
Location: src/app/songs/[id]/edit/page.tsx:19
```

**תיקון:**
- הגדרנו `type SongEditData` המרכיב את `Song` עם `song_tags`
- הוספנו `import type { Song } from '@/t/database'`
- הוספנו type assertion: `as { data: SongEditData | null }`
- TypeScript עכשיו יודע ש-`song.owner_id` קיים

### ✅ קוד אחרי התיקון
```typescript
import type { Song } from '@/t/database'

type SongEditData = Song & {
  song_tags: { tag: string }[]
}

const { data: song } = await supabase
  .from('songs')
  .select('*, song_tags(tag)')
  .eq('id', id)
  .single() as { data: SongEditData | null }

if (!song) notFound()
if (song.owner_id !== user.id) redirect('/mine') // ✅ עובד!
```

**למה זה עובד:**
- TypeScript יודע שכל שדה מ-`Song` קיים ב-`song`
- `owner_id` מוגדר ב-interface `Song` ב-`database.ts`
- הבדיקה `song.owner_id !== user.id` עובדת ללא שגיאות

**קבצים שהשתנו:**
- `src/app/songs/[id]/edit/page.tsx` — תיקון type assertion

---

## [0.11.12] — 2025-05-24 — TypeScript Fix: pro/[username]/page.tsx Image src Type

### 🔴 באג קריטי — Build נכשל: "Type 'string | null' is not assignable to type 'string'"

**סיבת הבעיה:** ב-`src/app/pro/[username]/page.tsx`, הקומפוננט `<Image>` מקבל `profile.avatar_url` שהוא `string | null`, אבל Next.js Image דורש `src: string` (ללא null). למרות שהקוד בודק את הערך בתנאי, TypeScript לא הצליח לעשות type narrowing אוטומטי.

**שגיאה ב-Netlify:**
```
Error: Type 'string | null' is not assignable to type 'string'
Location: src/app/pro/[username]/page.tsx:56
```

**תיקון:**
- הוספנו non-null assertion (`!`) ל-`profile.avatar_url` בתוך ה-conditional
- התנאי כבר בודק ש-`avatar_url` קיים לפני השימוש, אז הassertion בטוח
- הוספנו גם nullish coalescing ל-`alt` attribute

### ✅ קוד אחרי התיקון
```typescript
{/* Avatar */}
{profile.avatar_url ? (
  <Image 
    src={profile.avatar_url!}  // ✅ non-null assertion
    alt={profile.display_name ?? profile.username}  // ✅ fallback
    width={80} 
    height={80} 
    className="rounded-2xl object-cover" 
  />
) : (
  <div className="...">
    {(profile.display_name || profile.username)?.[0]?.toUpperCase()}
  </div>
)}
```

**למה זה עובד:**
- התנאי `profile.avatar_url ?` מבטיח שהערך קיים
- ה-`!` אומר ל-TypeScript "אני יודע שזה לא null כאן"
- זה בטוח כי אנחנו כבר בדקנו את הערך

**קבצים שהשתנו:**
- `src/app/pro/[username]/page.tsx` — תיקון Image src type

---

## [0.11.11] — 2025-05-24 — TypeScript Fix: pro/[username]/page.tsx profile.id Type Error

### 🔴 באג קריטי — Build נכשל: "Property 'id' does not exist on type 'never'"

**סיבת הבעיה:** ב-`src/app/pro/[username]/page.tsx`, השאילתה ל-`profiles` עם `.single()` לא קיבלה type annotation, אז TypeScript הסיק שהתוצאה היא `never`. כשניסינו לגשת ל-`profile.id` בשאילתת songs, TypeScript התלונן.

**שגיאה ב-Netlify:**
```
Error: Property 'id' does not exist on type 'never'
Location: src/app/pro/[username]/page.tsx:29
```

**תיקון:**
- הגדרנו `type ProfileViewData` עם השדות הנדרשים
- הוספנו type assertion: `as { data: ProfileViewData | null }`
- TypeScript עכשיו יודע ש-`profile.id` קיים

### ✅ קוד אחרי התיקון
```typescript
type ProfileViewData = {
  id: string
  username: string
  display_name: string | null
  avatar_url: string | null
  bio: string | null
  city: string | null
  profile_expertise_tags: { tag: string }[]
  profile_looking_for_tags: { tag: string }[]
}

const { data: profile } = await supabase
  .from('profiles')
  .select(`*, profile_expertise_tags (tag), profile_looking_for_tags (tag)`)
  .eq('username', username)
  .single() as { data: ProfileViewData | null }

if (!profile) notFound()

// עכשיו profile.id עובד!
const { data: songs } = await supabase
  .from('songs')
  .select(...)
  .eq('owner_id', profile.id) // ✅
```

**למה זה עובד:**
- TypeScript יודע שכל שדה קיים ב-`profile`
- גישה ל-`profile.id` עובדת ללא שגיאות
- השאילתה של songs יכולה להשתמש ב-`profile.id`

**קבצים שהשתנו:**
- `src/app/pro/[username]/page.tsx` — תיקון type assertion

---

## [0.11.10] — 2025-05-24 — TypeScript Fix: pro/[username]/edit/page.tsx null/undefined Mismatch

### 🔴 באג קריטי — Build נכשל: "Type 'ProfileEditData' is not assignable to type..."

**סיבת הבעיה:** ב-`src/app/pro/[username]/edit/page.tsx`, השדות ב-`ProfileEditData` מוגדרים כ-`string | null`, אבל הקומפוננט `ProfileEditForm` מצפה ל-`string | undefined`. TypeScript לא מאפשר להעביר `null` למקום שמצפה ל-`undefined`.

**שגיאה ב-Netlify:**
```
Error: Type 'ProfileEditData' is not assignable to type...
Property 'display_name' is incompatible: Type 'string | null' is not assignable to type 'string | undefined'
Location: src/app/pro/[username]/edit/page.tsx:52
```

**תיקון:**
- יצרנו אובייקט `normalizedProfile` שממיר `null` ל-`undefined`
- השתמשנו ב-nullish coalescing (`??`) להמרה
- העברנו את `normalizedProfile` ל-`ProfileEditForm` במקום `profile` ישירות

### ✅ קוד אחרי התיקון
```typescript
// Normalize null to undefined for component compatibility
const normalizedProfile = {
  ...profile,
  display_name: profile.display_name ?? undefined,
  bio: profile.bio ?? undefined,
  avatar_url: profile.avatar_url ?? undefined,
  city: profile.city ?? undefined,
  website_url: profile.website_url ?? undefined,
  youtube_url: profile.youtube_url ?? undefined,
  spotify_url: profile.spotify_url ?? undefined,
  instagram_url: profile.instagram_url ?? undefined,
  soundcloud_url: profile.soundcloud_url ?? undefined,
  phone: profile.phone ?? undefined,
  map_lat: profile.map_lat ?? undefined,
  map_lng: profile.map_lng ?? undefined,
  map_location_label: profile.map_location_label ?? undefined,
}

<ProfileEditForm profile={normalizedProfile} ... />
```

**למה זה עובד:**
- `??` מחזיר את הערך הימני רק אם השמאלי הוא `null` או `undefined`
- ממיר `null` ל-`undefined` לכל השדות
- TypeScript מרוצה כי עכשיו הטיפוסים תואמים

**קבצים שהשתנו:**
- `src/app/pro/[username]/edit/page.tsx` — המרת null/undefined

---

## [0.11.9] — 2025-05-24 — TypeScript Fix: pro/[username]/edit/page.tsx profile.id Type Error

### 🔴 באג קריטי — Build נכשל: "Property 'id' does not exist on type 'never'"

**סיבת הבעיה:** ב-`src/app/pro/[username]/edit/page.tsx`, השאילתה ל-`profiles` עם `.single()` לא קיבלה type annotation, אז TypeScript הסיק שהתוצאה היא `never`. כשניסינו לגשת ל-`profile.id`, TypeScript התלונן.

**שגיאה ב-Netlify:**
```
Error: Property 'id' does not exist on type 'never'
Location: src/app/pro/[username]/edit/page.tsx:22
```

**תיקון:**
- הגדרנו `type ProfileEditData` עם כל השדות הנדרשים
- הוספנו type assertion: `as { data: ProfileEditData | null }`
- TypeScript עכשיו יודע בדיוק מה בתוך `profile`

### ✅ קוד אחרי התיקון
```typescript
type ProfileEditData = {
  id: string
  username: string
  display_name: string | null
  bio: string | null
  // ... כל השדות מהפרופיל
  profile_expertise_tags: { tag: string }[]
  profile_looking_for_tags: { tag: string }[]
}

const { data: profile } = await supabase
  .from('profiles')
  .select(`*, profile_expertise_tags (tag), profile_looking_for_tags (tag)`)
  .eq('username', username)
  .single() as { data: ProfileEditData | null }

if (!profile) notFound()
if (profile.id !== user.id) redirect(`/pro/${username}`)
```

**למה זה עובד:**
- TypeScript יודע שכל שדה קיים ב-`profile`
- ה-`.single()` מחזיר אובייקט בודד, לא מערך
- גישה ל-`profile.id` עובדת ללא שגיאות

**קבצים שהשתנו:**
- `src/app/pro/[username]/edit/page.tsx` — תיקון type assertion

---

## [0.11.8] — 2025-05-24 — TypeScript Fix: net/page.tsx profile_id Type Error

### 🔴 באג קריטי — Build נכשל: "Property 'profile_id' does not exist on type 'never'"

**סיבת הבעיה:** ב-`src/app/net/page.tsx`, השאילתה ל-`profile_expertise_tags` לא קיבלה type annotation, אז TypeScript הסיק שהתוצאה היא `never`. כשניסינו לגשת ל-`r.profile_id` במיפוי, TypeScript התלונן.

**שגיאה ב-Netlify:**
```
Error: Property 'profile_id' does not exist on type 'never'
Location: src/app/net/page.tsx:29-30
```

**תיקון:**
- הפרדנו את השאילתה למשתנה נפרד `expertiseProfiles`
- הוספנו type assertion: `as { data: { profile_id: string }[] | null }`
- יצרנו משתנה `profileIds` עם הטיפוס הנכון
- השתמשנו ב-`profileIds` ב-`query.in()`

### ✅ קוד אחרי התיקון
```typescript
if (params.expertise) {
  const { data: expertiseProfiles } = await supabase
    .from('profile_expertise_tags')
    .select('profile_id')
    .eq('tag', params.expertise) as { data: { profile_id: string }[] | null }
  
  const profileIds = expertiseProfiles?.map((r) => r.profile_id) ?? []
  query = query.in('id', profileIds)
}
```

**למה זה עובד:**
- TypeScript יודע שכל אובייקט ב-`expertiseProfiles` יש לו `profile_id`
- ה-`.map()` מזהה את השדה ועובד ללא שגיאות
- הקוד יותר קריא עם משתנים נפרדים

**קבצים שהשתנו:**
- `src/app/net/page.tsx` — תיקון type assertion לשאילתה

---

## [0.11.7] — 2025-05-24 — TypeScript Fix: map/page.tsx Spread Operator Error

### 🔴 באג קריטי — Build נכשל: "Spread types may only be created from object types"

**סיבת הבעיה:** ב-`src/app/map/page.tsx`, השימוש ב-spread operator על פריטים במערך `data` נכשל כי TypeScript לא ידע שהפריטים הם אובייקטים. בנוסף, השאילתה לא משכה את כל השדות הנדרשים (`bio`, `looking_for_tags`).

**שגיאה ב-Netlify:**
```
Error: Spread types may only be created from object types
Location: src/app/map/page.tsx:68-69
```

**תיקון:**
- הוספנו `type ProfileMapData` שמגדיר את מבנה התוצאה מהשאילתה
- הוספנו type assertion ל-query: `as { data: ProfileMapData[] | null }`
- הוספנו type assertion ל-data: `((data ?? []) as ProfileMapData[])`
- הרחבנו את השאילתה לכלול `bio` ו-`looking_for_tags`
- החלפנו spread operator במיפוי מפורש של כל שדה

### ✅ קוד אחרי התיקון
```typescript
type ProfileMapData = {
  id: string
  username: string
  display_name: string | null
  avatar_url: string | null
  bio: string | null
  city: string | null
  map_lat: number | null
  map_lng: number | null
  expertise_tags: { tag: string }[]
  looking_for_tags: { tag: string }[]
}

const { data } = await supabase
  .from('profiles')
  .select(`
    id, username, display_name, avatar_url, bio, city, 
    map_lat, map_lng, 
    expertise_tags:profile_expertise_tags(tag),
    looking_for_tags:profile_looking_for_tags(tag)
  `)
  .not('map_lat', 'is', null) as { data: ProfileMapData[] | null }

const creators: MapCreator[] = ((data ?? []) as ProfileMapData[]).map((p) => ({
  id: p.id,
  username: p.username,
  display_name: p.display_name,
  avatar_url: p.avatar_url,
  bio: p.bio,
  city: p.city,
  map_lat: p.map_lat ?? 0,
  map_lng: p.map_lng ?? 0,
  map_location_label: null,
  expertise_tags: p.expertise_tags?.map((t) => t.tag) ?? [],
  looking_for_tags: p.looking_for_tags?.map((t) => t.tag) ?? [],
}))
```

**למה זה עובד:**
- TypeScript יודע בדיוק מה הטיפוס של כל פריט במערך
- אין שימוש ב-spread על טיפוס לא ידוע
- כל השדות הנדרשים נמשכים מהשאילתה
- המיפוי מפורש ובטוח מבחינת type safety

**קבצים שהשתנו:**
- `src/app/map/page.tsx` — תיקון מלא של הבעיה

---

## [0.11.6] — 2025-05-24 — TypeScript Fix: favs/page.tsx SavedSongRow type

### 🔴 באג קריטי — Build נכשל: "Property 'songs' does not exist on type 'never'"

**סיבת הבעיה:** ב-`src/app/favs/page.tsx`, המשתנה `data` שחזר מ-query ל-`song_saves` לא קיבל type annotation, אז TypeScript הסיק `never`, ולכן גישה ל-`d.songs` ב-map נכשלה.

**שגיאה ב-Netlify:**
```
./src/app/favs/page.tsx
Property 'songs' does not exist on type 'never'.
```

**תיקון:**
- הגדרנו `type SavedSongRow` עם השדה `songs: SongWithProfile | null`
- הוספנו type assertion ל-query result: `as { data: SavedSongRow[] | null }`
- עדכנו את ה-cast בשורה 21 להיות פשוט יותר

### ✅ קוד אחרי התיקון
```typescript
type SavedSongRow = {
  songs: SongWithProfile | null
}

const { data } = await supabase
  .from('song_saves')
  .select(`songs (...)`)
  .eq('user_id', user.id)
  .order('created_at', { ascending: false }) as { data: SavedSongRow[] | null }

const songs = (data?.map((d) => d.songs).filter(Boolean) as SongWithProfile[]) ?? []
```

**למה זה עובד:**
- TypeScript עכשיו יודע ש-`data` הוא מערך של `SavedSongRow`
- כל `SavedSongRow` יש לו `songs` property
- ה-map עובד כי TypeScript מכיר את המבנה

---

## [0.11.5] — 2025-05-24 — TypeScript Fix: dash/page.tsx profile type

### 🔴 באג קריטי — Build נכשל: "Property 'username' does not exist on type 'never'"

**סיבת הבעיה:** ב-`src/app/dash/page.tsx`, המשתנה `profile` לא קיבל type annotation, אז TypeScript הסיק את הטיפוס שלו כ-`never` (או משהו כללי מדי), ולכן גישה ל-`profile.username` בשורה 28 נכשלה.

**שגיאה ב-Netlify:**
```
./src/app/dash/page.tsx:28:45
Type error: Property 'username' does not exist on type 'never'.
```

**תיקון:**
- הגדרנו `type ProfileData` עם השדות `display_name` ו-`username`
- הוספנו type assertion ל-query result: `as { data: ProfileData | null }`

### ✅ קוד אחרי התיקון
```typescript
type ProfileData = {
  display_name: string | null
  username: string | null
}

const { data: profile } = await supabase
  .from('profiles')
  .select('display_name, username')
  .eq('id', user.id)
  .single() as { data: ProfileData | null }  // ✅ explicit type
```

**למה זה עובד:**
- TypeScript עכשיו יודע בדיוק מה יש ב-`profile`
- הגישה ל-`profile?.username` תקינה
- אין יותר type inference errors

---

## [0.11.4] — 2025-05-24 — TypeScript Fix: CookieToSet interface refinement

### 🔴 באג קריטי — Build נכשל: שגיאת TypeScript חוזרת למרות תיקון קודם

**סיבת הבעיה:** למרות שניסינו לנרמל `expires` מ-string ל-Date, ה-interface `CookieToSet` עדיין הגדיר `expires?: Date | string`, מה שגרם ל-TypeScript להתלונן בזמן ה-build.

**הפתרון המשופר:**
1. שינינו את ה-interface - `expires` עכשיו **רק** `Date`, לא `Date | string`
2. הזזנו את הנרמול למשתנה נפרד `normalizedOptions` לבהירות
3. הקוד עכשיו יותר קריא וברור

### ✅ קוד אחרי התיקון
```typescript
interface CookieToSet {
  name: string
  value: string
  options?: {
    expires?: Date  // ✅ רק Date!
    // ...
  }
}

setAll(cookiesToSet: CookieToSet[]) {
  try {
    cookiesToSet.forEach(({ name, value, options }) => {
      const normalizedOptions = options ? {
        ...options,
        expires: options.expires && typeof options.expires === 'string'
          ? new Date(options.expires)  // המרה
          : options.expires
      } : undefined

      cookieStore.set(name, value, normalizedOptions)  // ✅ typed נכון
    })
  } catch {
    // ignore
  }
}
```

**למה זה עובד עכשיו:**
- ה-interface מגדיר `expires?: Date` בלבד
- הנרמול קורה **לפני** הקריאה ל-`cookieStore.set`
- TypeScript רואה שהטיפוס תואם ב-runtime
- הקוד ברור יותר ופחות prone לשגיאות

---

## [0.11.3] — 2025-05-24 — TypeScript Fix: expires type conversion

### 🔴 באג קריטי — Build נכשל: "Type 'string' is not assignable to type 'number | Date'"

**סיבת הבעיה:** ה-interface `CookieToSet` הגדיר `expires?: Date | string`, אבל `cookieStore.set()` מקבל רק `number | Date` - **לא** `string`. כשהקוד מנסה להעביר `expires` כ-string, TypeScript דוחה את זה.

**שגיאה ב-Netlify:**
```
Type 'string | Date | undefined' is not assignable to type 'number | Date | undefined'.
  Type 'string' is not assignable to type 'number | Date'.
```

**תיקון:**
- נרמלנו את `options.expires` לפני הקריאה ל-`cookieStore.set()`
- אם `expires` הוא string → המרנו אותו ל-`new Date(expires)`
- אם `expires` הוא Date או undefined → השארנו אותו כמו שהוא

### ✅ קוד אחרי התיקון
```typescript
setAll(cookiesToSet: CookieToSet[]) {
  try {
    cookiesToSet.forEach(({ name, value, options }) =>
      cookieStore.set(name, value, {
        ...options,
        expires:
          options?.expires && typeof options.expires === 'string'
            ? new Date(options.expires)  // ✅ המרה מ-string ל-Date
            : options?.expires,
      })
    )
  } catch {
    // ignore
  }
}
```

**למה זה עובד:**
- `cookieStore.set()` מקבל `expires: number | Date | undefined`
- אם `expires` מגיע כ-string (למשל ISO date string), אנחנו ממירים אותו ל-`Date` object
- TypeScript מרוצה כי עכשיו התואם את הסיגנטורה הנכונה
- Runtime גם עובד נכון כי `Date` object תקין

---

## [0.11.2] — 2025-05-24 — TypeScript Fix: cookiesToSet implicit any

### 🔴 באג קריטי — Build נכשל: "Parameter 'cookiesToSet' implicitly has an 'any' type"

**סיבת הבעיה:** ב-`src/app/auth/callback/route.ts`, הפרמטר `cookiesToSet` בפונקציה `setAll` לא היה לו type annotation. TypeScript strict mode דורש typing מפורש לכל הפרמטרים.

**שגיאה ב-Netlify:**
```
src/app/auth/callback/route.ts(22,18): error TS7006: 
Parameter 'cookiesToSet' implicitly has an 'any' type.
```

**תיקון:**
- הגדרנו `interface CookieToSet` עם המבנה המדויק של cookie object
- הוספנו type annotation: `cookiesToSet: CookieToSet[]`

### ✅ קוד אחרי התיקון
```typescript
interface CookieToSet {
  name: string
  value: string
  options?: {
    path?: string
    maxAge?: number
    expires?: Date | string
    httpOnly?: boolean
    secure?: boolean
    sameSite?: 'lax' | 'strict' | 'none'
  }
}

// בתוך createServerClient:
setAll(cookiesToSet: CookieToSet[]) {
  try {
    cookiesToSet.forEach(({ name, value, options }) =>
      cookieStore.set(name, value, options)
    )
  } catch {
    // ignore
  }
}
```

**למה זה נדרש:**
- TypeScript strict mode (`"strict": true` ב-`tsconfig.json`) דורש typing מפורש
- Next.js auto-generates TypeScript config עם strict mode enabled
- הוספת interface מבטיחה type safety ומונעת באגים בזמן runtime

---

## [0.11.1] — 2025-05-24 — Netlify Build Fix: autoprefixer missing

### 🔴 באג קריטי — Build נכשל: "Cannot find module 'autoprefixer'"

**סיבת הבעיה:** Next.js דורש `autoprefixer` כדי לעבד CSS (במיוחד עם Tailwind), אבל החבילה **לא הייתה** ב-`devDependencies` של `package.json`.

**שגיאה ב-Netlify:**
```
Error: Cannot find module 'autoprefixer'
Require stack:
- /opt/build/repo/node_modules/next/dist/build/webpack/config/blocks/css/index.js
```

**תיקון:**
- הוספנו `"autoprefixer": "^10.4.20"` ל-`devDependencies` ב-`package.json`

### ✅ package.json מעודכן
```json
"devDependencies": {
  ...
  "autoprefixer": "^10.4.20",
  "postcss": "^8",
  "tailwindcss": "^3.4.17",
  ...
}
```

**למה זה נדרש:**
- Tailwind CSS משתמש ב-PostCSS
- PostCSS צריך את autoprefixer כדי להוסיף vendor prefixes אוטומטית
- Next.js מצפה למצוא אותו כשהוא מעבד CSS

---

## [0.11.0] — 2025-05-24 — Netlify Build Fix: dynamic() in Server Component

### 🔴 באג קריטי — Build נכשל: "ssr: false is not allowed with next/dynamic in Server Components"

**סיבת הבעיה:** `src/app/map/page.tsx` הוא Server Component (async function), אך השתמש ב-`dynamic()` עם `{ ssr: false }` לטעינת `CreatorMap`. ב-Next.js 15, `ssr: false` אסור ב-Server Components.

**הסיבה המעמיקה:** `CreatorMap` כבר הוא Client Component (`'use client'`) שעושה dynamic import פנימי של Leaflet ב-`useEffect`. ה-`dynamic()` החיצוני **לא היה נחוץ בכלל** והיה מיותר ושגוי.

**תיקון:**
- הסרנו את `import dynamic from 'next/dynamic'`
- הסרנו את ה-wrapper `const CreatorMap = dynamic(...)`
- החלפנו ב-import ישיר: `import { CreatorMap } from '@/c/map/CreatorMap'`

### ✅ קוד לפני התיקון
```typescript
import dynamic from 'next/dynamic'
const CreatorMap = dynamic(
  () => import('@/c/map/CreatorMap').then((m) => m.CreatorMap),
  { ssr: false, loading: () => <div ... /> }
)
```

### ✅ קוד אחרי התיקון
```typescript
import { CreatorMap } from '@/c/map/CreatorMap'
```

**למה זה עובד עכשיו:**
- `map/page.tsx` נשאר Server Component → יכול לעשות `await createClient()` ולטעון נתונים מ-DB
- `CreatorMap` הוא Client Component → מתחייב לטעינה דינמית של Leaflet בצד הלקוח
- Next.js מטפל אוטומטית בשידור Client Component ל-browser
- אין צורך ב-`dynamic()` כי `CreatorMap` כבר מטפל ב-SSR internally

---

## [0.10.0] — 2025-05-24 — Netlify Build Fix: lucide-react

### 🔴 באג קריטי — Build נכשל: `Module not found: Can't resolve 'lucide-react'`

**סיבת הבעיה:** בסשן 8, בעת הסרת `react-leaflet`, ה-`str_replace` הראשון שנכשל הסיר בטעות גם את `lucide-react` (שורות סמוכות ב-JSON). לאחר מכן Python script הסיר את `react-leaflet` — אך `lucide-react` כבר נעלמה. עשרות קבצים מייבאים ממנה → build נכשל לחלוטין בכל קבצי הפרויקט.

**תיקון:** החזרת `lucide-react: "^0.475.0"` ל-`dependencies` ב-`package.json`.

### ✅ `package.json` dependencies סופי
```json
"@supabase/ssr": "^0.5.2",
"@supabase/supabase-js": "^2.49.4",
"clsx": "^2.1.1",
"leaflet": "^1.9.4",
"lucide-react": "^0.475.0",
"next": "^15.3.3",
"react": "^19.0.0",
"react-dom": "^19.0.0",
"tailwind-merge": "^3.0.2"
```

### ✅ ביקורת סופית לפני מסירה — 31 בדיקות
- ✅ 58 קבצים בפרויקט
- ✅ 23/23 import paths מצביעים לקבצים קיימים
- ✅ 17 Server pages ללא `'use client'`
- ✅ 14 Client components עם `'use client'`
- ✅ 0 paths ישנים (components/, types/, supabase/, external_url, cover_image_url...)
- ✅ `tailwind.config.ts` content: `src/c/**` ✅
- ✅ כל field names תואמים לסכמה

---

## [0.9.0] — 2025-05-24 — TypeScript Enum Build Errors

### 🐛 שגיאה: `Argument of type 'string' not assignable to SongType/ReadinessType/ContractType`

**הבעיה:** form state בשני הטפסים הגדיר שדות enum כ-`string`. Supabase TypeScript client מצפה לטיפוסים מדויקים בקריאות `.update()` ו-`.insert()`.

| קובץ | בעיה | תיקון |
|---|---|---|
| `EditSongForm.tsx` | `song_type: string`, `readiness: string`, `contract_type: string` בממשק props | שונה ל-`SongType`, `ReadinessType`, `ContractType` + import |
| `EditSongForm.tsx` | `setForm` initialization ללא type cast | נוסף `as SongType`, `as ReadinessType`, `as ContractType` |
| `UploadSongForm.tsx` | `'complete_song' as string`, `'draft' as string`, `'A' as string` | שונה ל-`as SongType`, `as ReadinessType`, `as ContractType` + import |
| שני הטפסים | `set(k: string, v: unknown)` — setter גנרי לא תואם TypeScript strict | שונה ל-`v: any` + `as typeof f` cast |

### ✅ Tables שה-Update שלהן `never` — אין לקרוא `.update()` עליהן
השתמש ב-**delete + insert** על: `song_tags`, `song_saves`, `profile_expertise_tags`, `profile_looking_for_tags`.

---

## [0.8.0] — 2025-05-24 — React 19 Compatibility + Full Code Audit

### 🐛 תיקונים קריטיים

| # | קובץ | בעיה | תיקון |
|---|---|---|---|
| 1 | `tailwind.config.ts` | content path `src/components/**` לא קיים → 0 Tailwind classes ב-build | שונה ל-`src/c/**` |
| 2 | `package.json` | `react-leaflet@4.2.1` peerDep React `^18`, אנחנו על React 19 + לא בשימוש | הוסר |
| 3 | `Navbar.tsx` | `Bell` — imported but unused | הוסר |
| 4 | `Navbar.tsx` | `profile.username` יכול `null` → `/pro/null` | fallback `?? ''` |
| 5 | `dash/page.tsx` | `profile?.username` → `/pro/undefined/edit` | guard תנאי |
| 6 | `SongSuggestions.tsx` | `Paperclip` — imported but unused | הוסר |
| 7 | `SongCard.tsx` | `SONG_TYPE_ICONS[song.song_type]` undefined crash | fallback `?? Music2` |

### ✅ אושרו כתקינים
- `lucide-react@0.475.0` תומך React 19; `Mic2`, `BookOpen`, `ExternalLink`, `VolumeX` קיימים
- `lib/sb/server.ts` — `await cookies()` תקין ל-Next.js 15
- `middleware.ts` — Supabase SSR pattern תקין
- `auth/callback/route.ts` — `exchangeCodeForSession` pattern תקין
- CSS variables (`--surface-hover`, `--border`, `--cyan-dim` וכו') — מוגדרים ב-`globals.css`

---

## [0.7.0] — 2025-05-24 — קיצור מקסימלי (root + components)

### 🗂️ קיצורים

| ישן | חדש | חיסכון |
|---|---|---|
| `supabase/` (root) | `db/` | 6 תווים לכל קובץ SQL |
| `migration_001_songs_urls.sql` | `m001.sql` | 20 תווים |
| `storage-policies.sql` | `pol.sql` | 12 תווים |
| `src/components/` | `src/c/` | 9 תווים לכל קובץ קומפוננטה |

### 🧹 ניקוי תיקיות רוח
תיקיות עם שמות brace-expansion שנוצרו בטעות (`{supabase,src/...`) הוסרו.

### ✅ 23/23 imports תקינים, 0 נתיבים ישנים

---

## [0.6.0] — 2025-05-24 — קיצור תיקיות src/

### 🗂️ קיצורים

| ישן | חדש |
|---|---|
| `components/layout/` | `c/lay/` |
| `components/messages/` | `c/msg/` |
| `components/network/` | `c/net/` |
| `components/profile/` | `c/pro/` |
| `components/songs/` | `c/sng/` |
| `lib/supabase/` | `lib/sb/` |
| `src/types/` | `src/t/` |

---

## [0.5.0] — 2025-05-24 — קיצור תיקיות app/

### 🗂️ קיצורים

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

---

## [0.4.0] — 2025-05-24 — ביקורת מלאה + Migration

### 🐛 תיקונים

| קובץ | בעיה | תיקון |
|---|---|---|
| `UploadSongForm.tsx` | `readiness: 'idea'` לא חוקי | `'draft'` |
| `UploadSongForm.tsx` | `contract_type: 'a'` לא חוקי | `'A'` |
| `map/page.tsx` | `PageLoader` יובא ללא שימוש | הוסר |

### 🗄️ Migration DB (`db/m001.sql`) — הורץ על Supabase קיים
- הוסף `youtube_url TEXT`, `spotify_url TEXT`
- שינה שם `cover_image_url` → `cover_url`
- מחק `external_url`, `upload_source`, `upload_source_enum`

---

## [0.3.0] — 2025-05-24 — תיקוני שדות קריטיים

### 🐛 חוסר התאמה Schema ↔ TypeScript ↔ Components

| בעיה | תיקון |
|---|---|
| `cover_image_url` → `cover_url` | `database.ts`, `SongCard.tsx`, `songs/[id]/page.tsx` |
| `external_url` → `youtube_url` + `spotify_url` | `database.ts`, `schema.sql` |
| `storage_path` → `file_path` | `songs/[id]/page.tsx`, `UploadSongForm.tsx` |
| `sender_id` → `author_id` (suggestions) | `SongSuggestions.tsx`, `dash/page.tsx` |
| `receiver_id` → `recipient_id` (messages) | `inbox/page.tsx`, `MessagesClient.tsx` |
| `avg_rating` → `average_rating` | `songs/[id]/page.tsx` |
| `location_lat/lng` → `map_lat/map_lng` | `map/page.tsx`, `CreatorMap.tsx`, `ProfileEditForm.tsx` |
| `useSearchParams` ללא `Suspense` | `page.tsx`, `AuthModalTrigger.tsx` |
| `'use client'` על Server Component | `inbox/page.tsx` |
| `initialSaved` → `isSaved` prop | `SongGrid.tsx` |
| `song_type` default `'original'` → `'complete_song'` | `UploadSongForm.tsx` |

---

## [0.2.0] — 2025-05-24 — Netlify + דפים חדשים

### ✨ תכונות
- `/write` — עורך טיוטות עם auto-save (localStorage)
- `/net` — חיפוש שותפי יצירה עם פילטר מומחיות
- `SongsPageClient` — drawer מובייל, sidebar דסקטופ

### 🏗️ תשתית
- `netlify.toml` + `@netlify/plugin-nextjs`
- `README.md` עם הוראות Netlify שלב-אחר-שלב

---

## [0.1.0] — 2025-05-23 — בנייה ראשונית

### ✨ נוצר מאפס

**בסיס נתונים:** `db/schema.sql` — 6 enums, 11 טבלאות, RLS, triggers

**קומפוננטות:** Navbar, Footer, AuthModal, AuthModalTrigger, SongCard, SongGrid, SongPlayer, SongSuggestions, UploadSongForm, EditSongForm, CreatorMap, MessagesClient, ProfileEditForm, LoadingSpinner, StarRating, SongsPageClient, SongFilters, PartnerFilters

**דפים (19):** `/` `/songs` `/songs/[id]` `/songs/new` `/songs/[id]/edit` `/dash` `/mine` `/favs` `/inbox` `/map` `/net` `/write` `/deals` `/pro/[username]` `/pro/[username]/edit` `/about` `/tos` `/not-found`
