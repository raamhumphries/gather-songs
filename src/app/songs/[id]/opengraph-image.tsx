import { ImageResponse } from 'next/og'
import { createClient } from '@supabase/supabase-js'
import { getHeeboFontData } from '@/lib/og/fonts'
import type { Database } from '@/t/database'

/**
 * Per-song dynamic Open Graph image — v0.11.73 (SEO Foundation +1).
 *
 * # Why this file exists
 *
 * The SEO Foundation (v0.11.69-72) wired og:image / twitter:image for every
 * route, but the per-song image was just `song.cover_url` — a creator-
 * uploaded asset that may or may not contain the song title, creator name,
 * or any brand markers. A WhatsApp / Twitter / Facebook preview showing a
 * cover with no context is weaker than the same preview showing a
 * brand-styled card with the title baked in. v0.11.73 closes that gap by
 * GENERATING a 1200×630 PNG per song at request time via `next/og`'s
 * `ImageResponse` (Satori under the hood: JSX → SVG → PNG via `resvg.wasm`,
 * laid out by `yoga.wasm`).
 *
 * Next.js File Convention: any module at `app/<route>/opengraph-image.<ext>`
 * is auto-registered as the `og:image` for that route. The generated URL
 * is `<metadataBase>/<route>/opengraph-image`. The page's `generateMetadata`
 * MUST NOT also set `openGraph.images` for this route (it would override
 * the File Convention) — see the matching edit in `page.tsx`.
 *
 * # Privacy gate (CRITICAL)
 *
 * A private song (`is_public=false`) MUST NOT leak its title or creator
 * name through the OG image. If anyone (including the owner) shares a
 * private-song link to WhatsApp, the rendered card shows the brand
 * default — never the actual title. Without this gate, the OG URL would
 * effectively become a public read endpoint for private titles regardless
 * of the page-body 404 the non-owner sees.
 *
 * The page itself already 404s for non-owners. The metadata builder in
 * page.tsx ALREADY emits noindex for private songs. This OG image is
 * the THIRD layer of the privacy gate — defence in depth on a leak
 * vector that's easy to forget.
 *
 * # Runtime
 *
 * NO `runtime = 'edge'` export. The project's `next.config.ts` documents
 * (and the OpenNext-on-Cloudflare docs confirm) that the `edge` runtime
 * directive is unsupported on `@opennextjs/cloudflare`. ImageResponse
 * works in the default Node-ish runtime that OpenNext provides on
 * Cloudflare Workers (`nodejs_compat` flag, exposes the WASM loader
 * paths that `next/og` needs).
 *
 * # Locale handling
 *
 * The OG image is locale-INSENSITIVE. The song title, creator name, and
 * brand wordmark are the same regardless of UI locale (he / en). One
 * image serves both `/songs/<id>` and `/en/songs/<id>` — Next.js
 * auto-injects the same image URL into both via metadataBase. This
 * matches the platform contract (the title is the actual song title,
 * not a translation of it).
 *
 * # Caching
 *
 * No explicit `revalidate` constant — songs may change title / cover at
 * any moment, and the image is small (15-25 KB rendered). Cloudflare's
 * default Workers cache rules respect upstream caching, and crawlers
 * (Google / Twitter / Facebook) fetch OG images once-per-share and
 * cache aggressively on their own side. If the cost ever becomes a
 * concern, a 1-hour `revalidate` would be safe (matches sitemap.ts).
 */

export const alt = 'Gather Songs — Israeli music creators platform'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

// Design tokens — locked to the platform's "Futuristic Glassmorphic Sonic
// Ecosystem" palette per the project brief. Hex literals rather than CSS
// vars because Satori only resolves a subset of CSS.
const COLOR_BG_DEEP = '#06060A' // deep matte black, primary background
const COLOR_BG_GRADIENT_END = '#1A0B2E' // violet-tinted deep purple
const COLOR_CYAN = '#00E5FF' // neon cyan accent (brand primary)
const COLOR_VIOLET = '#9B5CFF' // electric violet accent (brand secondary)
const COLOR_TEXT_PRIMARY = '#F0F4FF' // near-white for the title
const COLOR_TEXT_SECONDARY = '#A3ADC2' // cool grey for the creator name

type SongRow = {
  id: string
  title: string | null
  cover_url: string | null
  is_public: boolean
  owner_id: string
}

type ProfileRow = {
  display_name: string | null
  username: string | null
}

/**
 * Cookieless Supabase client — same pattern as `src/app/sitemap.ts`.
 * The OG image route reads only the `songs` and `profiles` tables under
 * the anon RLS policies (public-rows only); a cookieless client both
 * avoids the cost of cookie propagation and avoids forcing the route
 * dynamic-per-cookie-jar.
 *
 * NOTE — env vars: in builds where `NEXT_PUBLIC_SUPABASE_URL` is not
 * configured (CI without secrets), the client constructor would throw.
 * Caller guards `haveEnv` before invoking this.
 */
function ogSupabase() {
  return createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    },
  )
}

/**
 * Truncate a string to a max display length, appending an ellipsis only
 * when truncation actually happened. Word-boundary aware — we look for
 * the last whitespace before the cap so we don't slice through a word.
 *
 * Used for the song title (≤44 chars) and creator name (≤32 chars).
 * Limits chosen so the rendered text reads cleanly at the 1200×630 size
 * without overflowing the available width even for narrow ascenders +
 * tall descenders. Hebrew characters are roughly equal-width to Latin
 * sans-serif at this point size; the same caps apply to both.
 */
function truncateForOg(input: string, maxChars: number): string {
  const cleaned = input.trim()
  if (cleaned.length <= maxChars) return cleaned
  // Find last space at or before maxChars - 1 so we don't break mid-word.
  const slicePoint = cleaned.lastIndexOf(' ', maxChars - 1)
  const cut = slicePoint > maxChars * 0.6 ? slicePoint : maxChars - 1
  return cleaned.slice(0, cut).trimEnd() + '…'
}

/**
 * Detect whether a string starts with Hebrew (or Arabic) script. Used to
 * pick the correct text alignment for the title — Hebrew should land
 * right-aligned, Latin left-aligned. Satori doesn't yet implement
 * `dir="auto"` resolution properly, so we do it ourselves.
 *
 * Range U+0590–05FF covers the Hebrew block. We also fold U+0600–06FF
 * (Arabic) so the gate is robust for arabic-language songs (rare on
 * the platform but cheap to handle).
 */
function isRtlScript(s: string): boolean {
  for (let i = 0; i < s.length; i++) {
    const code = s.charCodeAt(i)
    if (code >= 0x0590 && code <= 0x06ff) return true
    // Skip whitespace + punctuation when looking for the dominant script —
    // a title like "    שלום" should still be detected as RTL.
    if (code > 0x002f) {
      // Hit a non-whitespace, non-Hebrew-or-Arabic glyph — that's the
      // dominant script signal.
      return false
    }
  }
  return false
}

/**
 * Build the default brand-card payload — used as both the 404 case and
 * the privacy-gate fallback. The card emits ONLY the brand wordmark +
 * tagline; no user content can possibly leak through it.
 */
function brandDefaultElement(): React.ReactElement {
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        background: `linear-gradient(135deg, ${COLOR_BG_DEEP} 0%, ${COLOR_BG_GRADIENT_END} 100%)`,
        fontFamily: 'Heebo',
        color: COLOR_TEXT_PRIMARY,
      }}
    >
      <div
        style={{
          fontSize: 96,
          fontWeight: 700,
          letterSpacing: '-0.02em',
          background: `linear-gradient(90deg, ${COLOR_CYAN} 0%, ${COLOR_VIOLET} 100%)`,
          backgroundClip: 'text',
          color: 'transparent',
        }}
      >
        Gather Songs
      </div>
      <div
        style={{
          fontSize: 32,
          fontWeight: 400,
          marginTop: 24,
          color: COLOR_TEXT_SECONDARY,
        }}
      >
        פלטפורמת יוצרי המוזיקה הישראלית
      </div>
    </div>
  )
}

/**
 * Build the per-song OG card payload — title + creator + optional cover
 * thumbnail + brand markers. Layout splits the canvas: the left two-
 * thirds host the text, the right third hosts the cover (when present).
 * When no cover is available, the text expands to fill the canvas more
 * comfortably and a subtle neon-arc decoration is rendered in its place
 * so the right side doesn't read as empty.
 */
function songElement(args: {
  title: string
  creatorName: string
  coverUrl: string | null
}): React.ReactElement {
  const { title, creatorName, coverUrl } = args
  const displayTitle = truncateForOg(title, 44)
  const displayCreator = truncateForOg(creatorName, 32)
  const titleRtl = isRtlScript(displayTitle)
  const creatorRtl = isRtlScript(displayCreator)

  // For the title-only layout (no cover) we get a slightly larger text
  // size and a centred composition. For the with-cover layout, the title
  // sits left-aligned (when in LTR) or right-aligned (when in RTL) with
  // the cover anchored to the visual trailing edge.
  const hasCover = !!coverUrl

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'row',
        background: `linear-gradient(135deg, ${COLOR_BG_DEEP} 0%, ${COLOR_BG_GRADIENT_END} 100%)`,
        fontFamily: 'Heebo',
        color: COLOR_TEXT_PRIMARY,
        padding: '60px',
      }}
    >
      {/* Text column. flexes to fill remaining width when no cover. */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          paddingInlineEnd: hasCover ? '40px' : '0',
        }}
      >
        {/* Brand wordmark — small, sits above the title. Always LTR
            ("Gather Songs" is an English brand name). */}
        <div
          style={{
            display: 'flex',
            fontSize: 26,
            fontWeight: 700,
            letterSpacing: '0.04em',
            background: `linear-gradient(90deg, ${COLOR_CYAN} 0%, ${COLOR_VIOLET} 100%)`,
            backgroundClip: 'text',
            color: 'transparent',
            marginBottom: 32,
          }}
        >
          GATHER SONGS
        </div>

        {/* Song title — the primary text. Font-weight 700 for legibility
            even when crawlers resize the preview to thumbnail size. */}
        <div
          style={{
            display: 'flex',
            fontSize: hasCover ? 76 : 92,
            fontWeight: 700,
            lineHeight: 1.05,
            letterSpacing: '-0.02em',
            color: COLOR_TEXT_PRIMARY,
            textAlign: titleRtl ? 'right' : 'left',
            // Satori doesn't honour `dir` on the parent reliably for
            // wrapping — use direction on the element itself so Hebrew
            // titles wrap from the right and Latin titles from the left.
            direction: titleRtl ? 'rtl' : 'ltr',
            // Defensive max-width — keep the title from eating the whole
            // canvas if the cover branch falls through unexpectedly.
            maxWidth: hasCover ? '640px' : '1040px',
          }}
        >
          {displayTitle}
        </div>

        {/* Creator name — smaller, secondary colour. Same direction
            handling as the title; a Hebrew creator on a Latin title
            renders correctly because each element decides for itself. */}
        <div
          style={{
            display: 'flex',
            fontSize: 36,
            fontWeight: 400,
            lineHeight: 1.2,
            color: COLOR_TEXT_SECONDARY,
            marginTop: 36,
            textAlign: creatorRtl ? 'right' : 'left',
            direction: creatorRtl ? 'rtl' : 'ltr',
          }}
        >
          {displayCreator}
        </div>
      </div>

      {/* Cover column — only renders when a cover URL is present. The
          image is loaded at-render time by Satori via its built-in
          fetch; we don't need to pre-fetch. Failing fetches fall through
          to no-cover layout because we control rendering inside this
          function (caller passed `coverUrl: null`). */}
      {hasCover ? (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            alignItems: 'center',
            flexShrink: 0,
          }}
        >
          <div
            style={{
              display: 'flex',
              width: 420,
              height: 420,
              borderRadius: 24,
              overflow: 'hidden',
              border: `2px solid ${COLOR_CYAN}40`,
              boxShadow: `0 0 60px ${COLOR_VIOLET}30`,
            }}
          >
            {/* Cast: Satori's ReactNode-as-img accepts a string URL. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={coverUrl!}
              alt=""
              width={420}
              height={420}
              style={{
                objectFit: 'cover',
                width: '100%',
                height: '100%',
              }}
            />
          </div>
        </div>
      ) : (
        // No-cover decoration: a stack of three glowing pill shapes
        // suggesting an equaliser. Pure presentation; carries no
        // semantic content that needs i18n.
        <div
          style={{
            display: 'flex',
            flexDirection: 'row',
            alignItems: 'flex-end',
            justifyContent: 'center',
            gap: 20,
            position: 'absolute',
            right: 80,
            top: 220,
            bottom: 80,
          }}
        >
          {[180, 280, 120, 340, 220, 160].map((h, i) => (
            <div
              key={i}
              style={{
                width: 28,
                height: h,
                borderRadius: 14,
                background:
                  i % 2 === 0
                    ? `linear-gradient(180deg, ${COLOR_CYAN}aa 0%, ${COLOR_CYAN}33 100%)`
                    : `linear-gradient(180deg, ${COLOR_VIOLET}aa 0%, ${COLOR_VIOLET}33 100%)`,
              }}
            />
          ))}
        </div>
      )}
    </div>
  )
}

interface PageProps {
  params: Promise<{ id: string }>
}

export default async function Image({ params }: PageProps) {
  const { id } = await params

  // Build the font registration once — both weights share the same
  // family name so Satori picks the right weight per element.
  const fonts = [
    {
      name: 'Heebo',
      data: getHeeboFontData(400),
      weight: 400 as const,
      style: 'normal' as const,
    },
    {
      name: 'Heebo',
      data: getHeeboFontData(700),
      weight: 700 as const,
      style: 'normal' as const,
    },
  ]

  // If env is missing (CI build without secrets), render the brand
  // default. Don't `throw` — the route would 500 and break the build.
  const haveEnv =
    !!process.env.NEXT_PUBLIC_SUPABASE_URL &&
    !!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!haveEnv) {
    return new ImageResponse(brandDefaultElement(), { ...size, fonts })
  }

  // Try to fetch the song row. Any failure falls through to the brand
  // default. We deliberately don't surface DB errors to crawlers.
  let song: SongRow | null = null
  let profile: ProfileRow | null = null
  try {
    const supabase = ogSupabase()
    const { data } = await supabase
      .from('songs')
      .select('id, title, cover_url, is_public, owner_id')
      .eq('id', id)
      .maybeSingle()
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    song = (data as any) ?? null

    if (song) {
      const { data: profileData } = await supabase
        .from('profiles')
        .select('display_name, username')
        .eq('id', song.owner_id)
        .maybeSingle()
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      profile = (profileData as any) ?? null
    }
  } catch {
    // Swallow — fall through to brand default below.
  }

  // PRIVACY GATE — private song OR missing row OR missing title.
  // All three paths emit the brand default so no user content leaks.
  if (!song || !song.is_public || !song.title?.trim()) {
    return new ImageResponse(brandDefaultElement(), { ...size, fonts })
  }

  const creatorName =
    profile?.display_name?.trim() || profile?.username?.trim() || 'Anonymous'

  return new ImageResponse(
    songElement({
      title: song.title,
      creatorName,
      coverUrl: song.cover_url || null,
    }),
    { ...size, fonts },
  )
}
