# SEO and Metadata Conventions

> Conventions #14–#18 cover the search-engine + social-share surface: per-route document titles, per-route metadata (canonical / OG / robots), JSON-LD structured data, hreflang via middleware rewrite, dynamic OG images via File Convention + embedded fonts. Read before touching anything under `src/lib/seo.ts` or any `opengraph-image.tsx` / `robots.ts` / `sitemap.ts`.

> _Extracted from `.ai-context.md` during v0.11.82 docs reorg. Numbers preserved from the original for stable cross-references._

---


## 14. Per-route document titles via `generateMetadata` + `title.template` (v0.11.59)

Every page route exports its own `generateMetadata` so the browser tab shows a unique, locale-aware title. The pattern:

```tsx
// In src/app/layout.tsx — defined ONCE
export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getServerT()
  return {
    title: {
      template: `%s | ${t('meta.brand_suffix')}`,
      default: t('meta.root_default.title'),
    },
    // ...openGraph etc.
  }
}

// In each src/app/<route>/page.tsx — declares ONLY the unique segment
export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getServerT()
  return { title: t('meta.<page>.title') }
}
```

Next.js composes the final string as `"<Page Name> | Gather Songs"`.

**Three rules**:

1. **Browser document title ≠ visible H1.** They are conceptually different. The H1 is the page's heading (often verbose, often decorative). The `<title>` is the tab label (must be terse, distinctive, scannable). Keep them as separate dictionary keys. The H1 uses keys like `tos.title`, `mine.title`, etc. The browser `<title>` uses keys under the dedicated `meta.*` namespace. Do not collapse them — the requirement was specifically called out by the original spec.

2. **`title.template` does NOT apply to the same route segment that defines it.** The home page (`src/app/page.tsx`) shares the root segment with the root layout (`src/app/layout.tsx`), so the template won't render there. Use `title.absolute` on `src/app/page.tsx`:
   ```tsx
   return { title: { absolute: `${t('meta.home.title')} | ${t('meta.brand_suffix')}` } }
   ```
   Every other page is a child segment and gets the template normally. If you ever add another `app/<file>.tsx` in the root segment (e.g. a special `error.tsx`), use `title.absolute` there too. See Root-Cause Log §0.11.59-A.

3. **Dynamic routes must respect privacy gates.** A `generateMetadata({ params })` function for `/songs/[id]` or `/pro/[username]` runs BEFORE the page body and is NOT subject to the page's own auth/visibility checks. If a guest hits a private song's URL, the page body redirects them, but the generated `<title>` would still expose the song's title in the browser tab — and worse, in URL bar history sync — unless the metadata function does its own check. The convention:
   ```tsx
   // Pseudo-pattern. See src/app/songs/[id]/page.tsx for the real version.
   const { data } = await supabase.from('songs').select('title, is_public, owner_id').eq('id', id).maybeSingle()
   if (!data) return { title: t('meta.notfound.title') }
   if (!data.is_public) {
     const { data: { user } } = await supabase.auth.getUser()
     if (data.owner_id !== user?.id) return { title: t('meta.notfound.title') }
   }
   return { title: data.title || t('meta.song_detail.fallback_title') }
   ```
   Select only the columns needed for the title plus the privacy gate — no joins, no full row reads.

**Client-component pages cannot export `generateMetadata`.** If a page is `'use client'` (e.g. `/write` before v0.11.59 was), split it: the `page.tsx` becomes a server component exporting metadata, and the entire UI moves to a `<Name>Client.tsx` under `src/c/<folder>/`. Naming follows the existing pattern (`MapPageClient`, `MessagesClient`, `DashboardClient`, `SongwritingClient`). The `src/c/wrt/` folder was added in v0.11.59 specifically for this split.


## 15. Per-route SEO metadata via `buildPageMetadata()` (v0.11.69)

v0.11.59 shipped the `<title>` layer; v0.11.69 ships the rest (description, canonical, OpenGraph, Twitter Cards, robots, social-card images). Every route uses the shared helper in `src/lib/seo.ts`:

```tsx
import { buildPageMetadata } from '@/lib/seo'

export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getServerT()
  return buildPageMetadata({
    title: t('meta.<route>.title'),
    description: t('meta.<route>.description'),
    brand: t('meta.brand_suffix'),
    canonical: '/<route>',
    locale,
    // Optional: ogType ('music.song' | 'profile' | 'website' | 'article'),
    // imageUrl (per-content asset URL), imageAlt, noindex (true for private/owner-only).
  })
}
```

**Three rules**:

1. **`openGraph` and `twitter` are NOT deep-merged across layouts.** This is the §0.11.69-A root-cause. Setting `siteName`/`locale`/`images` in the root layout does NOT cascade — a child page's `openGraph: { title, description, type, url }` REPLACES the root's entire `openGraph` block. The helper re-emits every "default" field on every page so the rendered tag set is identical across routes. If you ever add a new `og:` or `twitter:` field as a "default", the helper MUST also emit it for every child page — verify with `curl http://localhost:3000/<route>` against `next start`.

2. **Two helpers, two purposes**:
   - `src/lib/seo.ts` — `buildPageMetadata({ ... })` is the per-route metadata composer.
   - `src/lib/utils.ts` — `truncateDescription(text, maxLen=160)` for user-content descriptions (`song.description`, `profile.bio`). Word-boundary cut, typographic `…` (one char, distinct from the existing `truncate()` which uses three ASCII dots and is word-blind).

3. **Privacy gate on dynamic routes** — when a dynamic page (`/songs/[id]`, `/pro/[username]`) returns 404 for non-owners, the metadata function MUST mirror that gate:
   ```tsx
   if (!song.is_public) {
     const { data: { user } } = await supabase.auth.getUser()
     if (song.owner_id !== user?.id) {
       return buildPageMetadata({
         title: t('meta.notfound.title'),
         description: t('meta.notfound.description'),
         brand, canonical: null, locale, noindex: true,
       })
     }
   }
   ```
   The page body's `notFound()` happens AFTER metadata renders — without the metadata-side gate, the song title leaks via `<title>`, `og:title`, etc. Even the owner's view of a private song gets `noindex: true` so search engines don't try to surface the URL.

**Exceptions to the helper**:

- **`/` (home page)** does NOT call `buildPageMetadata`. The root segment needs `title.absolute` because `title.template` from the root layout doesn't apply to same-segment pages (per §0.11.59-A). The home page emits the full `openGraph` / `twitter` block inline, mirroring the helper's output shape so the rendered tag set is identical.
- **`/_not-found` and `/auth/callback`** emit no canonical (`canonical: null` argument) and `noindex: true` — they're not stable URL identities. The 404 page uses the helper; `/auth/callback` is a route handler with no exported metadata.

**`/og-default.png`** is referenced by every page's `og:image` tag (resolved against `metadataBase` to the absolute URL). The asset itself MUST be uploaded to `public/og-default.png` before production deploy — see `INSTALL_GUIDE_v0.11.69.md`. Until uploaded, share-link previews render without a thumbnail (still valid; just no image).

**`src/app/robots.ts`** is a Next.js File Convention — its default export emits `/robots.txt` at build time. Allow `/`, Disallow the auth-gated routes (`/inbox`, `/dash`, `/mine`, `/favs`, `/write`, `/songs/new`, `/songs/*/edit`, `/pro/*/edit`, `/auth/callback`). The sitemap reference `${SITE_URL}/sitemap.xml` is composed via the `SITE_URL` constant exported from `src/lib/seo.ts` (added v0.11.70 — single source of truth for the canonical origin, also used by `metadataBase` in layout.tsx and by every entry in sitemap.ts).

**`src/app/sitemap.ts`** is the sibling Next.js File Convention added in v0.11.70 — its default export returns `MetadataRoute.Sitemap` and is auto-wired to `/sitemap.xml`. Includes 8 indexable static routes plus every public song (`/songs/[id]` for `songs.is_public=true`) plus every profile with a username. `export const revalidate = 3600` so the rendered XML is ISR-cached for an hour; the route uses a cookieless `@supabase/supabase-js` client (NOT the standard `createClient()` from `@/lib/sb/server` — that one reads cookies, which would force the route dynamic-per-request and disable the cache). Routes blocked in `robots.ts` are also excluded from the sitemap (consistency: no point advertising URLs that 302 to login). Priority/`changeFrequency` table lives in the docstring at the top of the file — if you tune the priorities later, update both the array AND the docstring table. 50,000-entry cap with a `console.error` overflow guard (sitemap-index migration would be a follow-up brief; not needed at current content scale).


## 16. JSON-LD structured data on three pages (v0.11.71)

v0.11.71 closes the SEO Foundation with schema.org JSON-LD on `/`, `/songs/[id]`, and `/pro/[username]`. The `<head>` metadata + `robots.txt` + `sitemap.xml` layers say *"these URLs exist and here's how to describe them"*; the JSON-LD layer says *"this content is semantically a music recording / a person / a website + organization"* — which is what unlocks rich-result eligibility, music-specific search experiences, and structured knowledge-panel data.

Architecture:

| Module | Role |
|---|---|
| `src/c/seo/JsonLd.tsx` | Presentational component. Server-rendered `<script type="application/ld+json">` with `dangerouslySetInnerHTML` and the `<` → `\u003c` safety escape. Takes `data: Record<string, unknown>`. No hooks, no client JS. Rendered inline in the page body — modern crawlers parse JSON-LD anywhere in the document. |
| `src/lib/seoSchema.ts::buildSongSchema(input)` | Builds `MusicRecording`. **Returns `null` for `is_public=false`** (privacy gate — caller guards render with `{schema && <JsonLd…/>}`). Conditional fields for description/image/duration/genre/inLanguage. **`aggregateRating` only when `rating_count > 0`** (Google rejects MusicRecording with aggregateRating lacking ratingValue). PostgREST DECIMAL string-numeric coerced via `Number()` + finite-check. `byArtist` is a `Person` with `${SITE_URL}/pro/${owner.username}`. |
| `src/lib/seoSchema.ts::buildProfileSchema(input)` | Builds `Person`. No privacy gate (profiles are public-by-default). `alternateName` only when display_name differs from username. `knowsAbout` from expertise_tags **kept in source-form Hebrew** (NOT routed through `localizeRole(tag, locale)` — would mean en/he views of the same creator emit different `knowsAbout` arrays, which is semantically wrong). `sameAs` filters non-null socials; omitted entirely when all are null. `aggregateRating` only when `review_count > 0`. |
| `src/lib/seoSchema.ts::buildWebsiteSchema(brand, tagline)` | Builds combined `WebSite` + `Organization` via `@graph`. `inLanguage: ['he-IL', 'en-US']`. Organization logo references `${SITE_URL}/og-default.png` (same asset OG uses; when a dedicated square logo ships, this is the swap point). **No `potentialAction: SearchAction`** — there's no sitewide search yet; declaring one Google can't find triggers a Rich Results warning. When global search ships, this is where the SearchAction goes. |
| `src/lib/seo.ts::formatIsoDuration(seconds)` | Helper: seconds → ISO 8601 duration (`PT3M45S`). Handles 0, sub-minute, exact-hour, composite. |

**Three rules for new JSON-LD work**:

1. **Always go through the builders.** Don't hand-roll `Record<string, unknown>` literals in pages. The builders enforce the privacy gates, the conditional-field logic, the SITE_URL composition, and the PostgREST coercion in one place. If a new page needs JSON-LD with a new `@type`, add a builder to `src/lib/seo.ts` rather than inlining the shape.

2. **Privacy gates are MANDATORY for any builder reading non-public columns.** `buildSongSchema` returns `null` for `is_public=false`. If you write `buildXyzSchema` for any other type that has a privacy flag, do the same — even an OWNER viewing their own private content should not receive a structured-data block (structured data is a rich-results eligibility signal; drafts aren't eligible). The caller guards with `{schema && <JsonLd…/>}`.

3. **Conditional fields, not empty fields.** Never emit `description: ''`, `image: null`, `sameAs: []`, or `aggregateRating: { ratingCount: 0 }`. Google's structured-data validator treats empty fields as errors. The builders' pattern is: build a base object with required fields, then `if (X) schema.X = …` for each optional. Empty arrays are omitted, not emitted. Test in [Google Rich Results Test](https://search.google.com/test/rich-results) after any change.

**Folder convention**: `src/c/seo/` (new in v0.11.71) holds presentational SEO components. Currently just `JsonLd.tsx`. Future SEO presentational components (e.g. a future `BreadcrumbList` JSON-LD emitter, a future `<MetaImage>` helper) go here too. The `src/app/robots.ts` and `src/app/sitemap.ts` File Conventions stay under `app/` (Next.js wiring); the `src/lib/seo.ts` helpers stay there (they return plain values, not JSX).


## 17. hreflang via URL-prefix middleware rewrite (v0.11.72)

v0.11.72 added URL-prefix-based locale routing for hreflang Phase 4. Hebrew lives at un-prefixed paths (`/about`, `/songs/[id]`); English lives at `/en/`-prefixed paths (`/en/about`, `/en/songs/[id]`). The implementation choice was a **middleware rewrite** rather than the standard `app/[locale]/...` segment refactor — the SEO outcome is equivalent (Google sees `/en/about` as a distinct URL from `/about`) but the refactor footprint is ~10 files instead of ~70-100.

**The middleware contract** (`src/middleware.ts`):

```
Request                Middleware action                 Page handler sees
──────────────────────────────────────────────────────────────────────────
/about                 No prefix → set he locale         /about (he)
/en/about              Detect /en prefix → rewrite       /about (en, via header)
                         + set gather_locale=en cookie
                         + set x-gather-locale: en
                         + set x-gather-pathname: /en/about
/he/about              Detect /he prefix → 308 redirect  (redirect, not rewrite)
                         to /about (Hebrew lives at the
                         un-prefixed canonical path)
/sitemap.xml,          LOCALE_INELIGIBLE_PATHS set →     /sitemap.xml as-is
/robots.txt,           skip the prefix logic entirely
/favicon.ico,
/og-default.png
```

The `x-gather-locale` and `x-gather-pathname` headers are middleware-controlled (set, never request-read) so they can't be spoofed. The cookie is also set on `/en/...` responses for back-compat with OAuth callbacks (which are matcher-excluded from the prefix logic but still need to know the user's locale).

**Server-side locale resolution** (`src/i18n/getLocale.ts`):

Priority order:
1. `x-gather-locale` header (set by middleware on every locale-routed request)
2. `gather_locale` cookie (fallback for matcher-excluded routes like `/auth/callback` or `/sitemap.xml`)
3. Default locale (Hebrew)

The new `getRequestPathname()` helper returns `x-gather-pathname` so `generateMetadata` functions and JSON-LD builders can compose the correct user-visible URL even though Next.js's internal router sees the no-prefix path.

**LanguageSelector contract** (`src/i18n/I18nProvider.tsx`):

When the user clicks the language switch, `setLocale` does TWO things in one transition:
1. `setLocaleAction(next)` — writes the `gather_locale` cookie (back-compat for OAuth flow).
2. `router.push(localePath(currentPath, next))` — navigates to the locale-specific URL.

The push is the SEO-meaningful action — it changes the URL Google sees. The cookie write is belt-and-braces for the auth-callback path.

**For new pages with custom metadata**, use the existing `buildPageMetadata` helper — it now emits `alternates.languages` automatically when `canonical` is non-null. If you write metadata inline (like the home page does for its `title.absolute` special case), call `buildLanguageAlternates(canonicalPath)` from `src/lib/seo.ts` to compose the hreflang block.

**For new JSON-LD builders**, accept a `locale` parameter and compose URLs via `localeAbsoluteUrl(path, locale)`. The `buildSongSchema`, `buildProfileSchema`, and `buildWebsiteSchema` builders all do this as of v0.11.72.

**Don't** add a `/he/...` URL to the indexable surface — Hebrew lives at the un-prefixed canonical. If a user (or crawler) requests `/he/about`, middleware 308-redirects to `/about`. This is deliberate: indexing two URLs for the same Hebrew content (`/about` AND `/he/about`) would be duplicate content from Google's perspective. The convention is "default locale = no prefix; explicit locales = explicit prefix".

**Adding a new locale** (e.g. Arabic) requires:
1. Add the locale to `LOCALES` array in `src/i18n/config.ts`.
2. Add a column to `translations.csv` and run `build:i18n`.
3. Middleware automatically picks up the new locale via the `LOCALES` iteration (it doesn't have any hardcoded locale codes).
4. `buildLanguageAlternates()` in `src/lib/seo.ts` currently hardcodes the he-IL + en-US pair — update it to iterate `LOCALES` if you add a third (or just hardcode the new pair manually; it's two lines).

---


## 18. Dynamic OG images via Next.js File Convention + embedded fonts (v0.11.73)

v0.11.73 added a `src/app/songs/[id]/opengraph-image.tsx` File Convention that renders a 1200×630 brand-styled card per public song via `next/og`'s `ImageResponse`. Use this same pattern for any future per-content dynamic OG image (profiles, contracts, etc.).

**The contract**:

```
File location           File Convention exports                Effect
─────────────────────────────────────────────────────────────────────────────
app/<route>/            export default async Image(            Renders the
  opengraph-image.tsx     { params }) → ImageResponse(...)     image
                        export const size = { w: 1200,         Tells Next.js
                          h: 630 }                             the dimensions
                        export const contentType =             Sent as HTTP
                          'image/png'                          Content-Type
                        export const alt = '...'               Used as image
                                                               alt text in
                                                               the auto-
                                                               injected meta
```

Next.js auto-injects `<meta property="og:image" content="/<route>/opengraph-image">` AND `<meta name="twitter:image" content="...">` (the same URL serves both unless you also drop a `twitter-image.tsx`). The auto-injection is silently suppressed if `generateMetadata` on the same route also sets `openGraph.images` — see §0.11.73-A in the Root-Cause Log. Use `useFileConventionImage: true` on `buildPageMetadata` to opt OUT of emitting the explicit `openGraph.images` array.

**Privacy gate goes INSIDE the File Convention**. The OG image route is a public read endpoint regardless of what the page-body's `notFound()` / auth-redirect does. Any "this row shouldn't be visible" logic must be duplicated inside `opengraph-image.tsx`. The canonical three-layer gate for songs is:

```tsx
// 1. Missing env vars (CI build without secrets) → brand default
const haveEnv = !!process.env.NEXT_PUBLIC_SUPABASE_URL && ...
if (!haveEnv) return new ImageResponse(brandDefaultElement(), { ...size, fonts })

// 2. DB fetch — same cookieless client pattern as sitemap.ts (v0.11.70)
let song: SongRow | null = null
try {
  const supabase = ogSupabase()
  const { data } = await supabase.from('songs').select(...).eq('id', id).maybeSingle()
  song = data as SongRow ?? null
} catch { /* fall through to brand default */ }

// 3. Privacy gate — missing row OR not public OR missing title → brand default
if (!song || !song.is_public || !song.title?.trim()) {
  return new ImageResponse(brandDefaultElement(), { ...size, fonts })
}
```

**Fonts must be embedded** — Cloudflare Workers can't `fetch()` Google Fonts at request time (added latency + cross-origin dependency). Use the `src/lib/og/fonts.ts` `getHeeboFontData(weight)` helper which returns `ArrayBuffer` (NOT `Uint8Array` — see §0.11.73-B). Currently provides Heebo 400 and 700; if you need another weight, regenerate `fonts.ts` from the codegen script (see file's docstring for the woff2 → ttf → merge → base64 pipeline).

**Runtime restrictions on Cloudflare**:

- NO `export const runtime = 'edge'` — that directive is unsupported on `@opennextjs/cloudflare`. The default Node-ish runtime works.
- NO `Buffer.from(b64, 'base64')` — use `atob()` for base64 decode (universal, no `nodejs_compat` dependency).
- The WASM files (`resvg.wasm`, `yoga.wasm`) are auto-bundled into the worker by OpenNext at `.open-next/server-functions/default/node_modules/next/dist/compiled/@vercel/og/*.wasm`. Confirm with `find .open-next -name "*.wasm"` post-build.

**Satori (the layout engine) quirks worth knowing**:

- `dir="auto"` isn't resolved reliably for wrapping — detect RTL yourself (`isRtlScript()` in the songs OG file) and set `direction: 'rtl' | 'ltr'` + `textAlign` explicitly per element.
- Only a subset of CSS works. Stick to flexbox, basic colors, `background: linear-gradient(...)`, `borderRadius`, `padding`, `margin`, `fontSize`, `fontWeight`, `lineHeight`. NO grid, NO transforms with backface, NO @media, NO ::before/::after.
- `<img src="...">` accepts a URL string. Satori fetches it server-side. A failing fetch makes the entire ImageResponse fail — guard around the `<img>` (check the URL is non-null in the component) and provide a no-image fallback decoration.
- Font registrations under the same family name are NOT used as fallbacks for missing glyphs. If a glyph is missing from the registered font, Satori draws a tofu (□). Merge Hebrew + Latin into ONE TTF per weight.

**Locale handling — OG images are locale-INSENSITIVE in this project**. The same image URL is auto-injected into both `/songs/<id>` and `/en/songs/<id>`. This matches the platform contract (the song title is the actual content, not a translation of it). If you ever build an OG image whose content DOES need to differ per language (e.g. a marketing page with a localized tagline), the per-route pattern is to put the image generator in `app/[locale]/opengraph-image.tsx` instead — but that would require the parent route to also be `[locale]`-segmented, which clashes with v0.11.72's middleware-rewrite approach. Stick to locale-insensitive content for now.

**Bundle size**: ~88 KB of base64 font + ~11 KB of code per OG route = ~99 KB compiled. The Workers compressed limit is 1 MB (free tier); we have plenty of headroom for 2-3 more OG routes.

---
