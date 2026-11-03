import { ImageResponse } from 'next/og'
import { createClient } from '@supabase/supabase-js'
import { getHeeboFontData } from '@/lib/og/fonts'
import { BidiText } from '@/lib/og/BidiText'
import {
  isRtlScript,
  truncateForOg,
  pickTopExpertiseTags,
  avatarFallbackGlyph,
} from '@/lib/og/text'
import type { Database } from '@/t/database'
import { canonicalTags } from '@/lib/constants'

/**
 * Per-profile dynamic Open Graph image — v0.11.81.
 *
 * Sibling of `src/app/songs/[id]/opengraph-image.tsx` (v0.11.73).
 * That file's docstring covers the shared architecture:
 *   - Next.js File Convention (auto-registration as og:image)
 *   - `next/og`'s `ImageResponse` (Satori → SVG → PNG)
 *   - Cookieless Supabase client + brand-default fallback
 *   - No `runtime = 'edge'` export (OpenNext incompatibility)
 *   - Design tokens locked to the platform's cyan/violet neon
 *
 * # What this file replaces
 *
 * Before v0.11.81, `/pro/[username]/page.tsx`'s `generateMetadata`
 * emitted `og:image = profile.avatar_url` when present, or fell
 * back to `/og-default.png`. A naked avatar preview has the
 * person's face but no brand markers or contextual copy. This route
 * generates a proper 1200×630 card with display name + @username +
 * up to three expertise pills + the avatar (or a gradient letter
 * fallback), matching the song OG's visual language.
 *
 * # Privacy gate — thinner than the song version
 *
 * Profiles have no `is_public` flag; every row is anon-SELECT-able
 * per the `profiles_select_public USING (true)` policy (unchanged
 * by m018 — sensitive columns moved to `profile_private`, this
 * SELECT touches only public-by-design columns). Three gate paths:
 *   1. Missing env → brand default.
 *   2. Row not found → brand default (mistyped username → no leak).
 *   3. Missing BOTH display_name AND username → brand default
 *      (defensive; `username` is `UNIQUE NOT NULL` in schema).
 *
 * The SELECT touches only `id, username, display_name, avatar_url`
 * on `profiles` and `tag` on `profile_expertise_tags`. The
 * `profile_private` table is NEVER touched — no phone, no lat/lng,
 * no email-public flag ever enters this route.
 *
 * # Locale-insensitive
 *
 * One image serves both `/pro/<u>` and `/en/pro/<u>`. Display name
 * and username are the creator's identity, not a translation.
 * Expertise tags are kept in source-form Hebrew (matches JSON-LD's
 * v0.11.71 choice + Convention #18). Hebrew tagline in the brand
 * default is hardcoded — same pattern as the song version.
 */

export const alt = 'Gather Songs — Israeli music creators platform'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

// Design tokens — locked to the platform's "Futuristic Glassmorphic
// Sonic Ecosystem" palette per the project brief. Hex literals rather
// than CSS vars because Satori only resolves a subset of CSS. Values
// intentionally match `songs/[id]/opengraph-image.tsx` — profile share
// cards and song share cards must read as the same brand.
const COLOR_BG_DEEP = '#06060A' // deep matte black, primary background
const COLOR_BG_GRADIENT_END = '#1A0B2E' // violet-tinted deep purple
const COLOR_CYAN = '#00E5FF' // neon cyan accent (brand primary)
const COLOR_VIOLET = '#9B5CFF' // electric violet accent (brand secondary)
const COLOR_TEXT_PRIMARY = '#F0F4FF' // near-white for the display name
const COLOR_TEXT_SECONDARY = '#A3ADC2' // cool grey for the @username

/** Number of expertise tag "pills" to render under the display name. */
const MAX_EXPERTISE_PILLS = 3

type ProfileRow = {
  id: string
  username: string | null
  display_name: string | null
  avatar_url: string | null
}

type ExpertiseTagRow = {
  tag: string
}

/**
 * Cookieless Supabase client — same pattern as `sitemap.ts` and
 * `songs/[id]/opengraph-image.tsx`. The OG image route reads only
 * `profiles` + `profile_expertise_tags` under the anon RLS policies
 * (public-safe rows / columns); a cookieless client both avoids the
 * cost of cookie propagation and avoids forcing the route
 * dynamic-per-cookie-jar.
 *
 * NOTE — env vars: in builds where `NEXT_PUBLIC_SUPABASE_URL` is not
 * configured (CI without secrets), the client constructor would
 * throw. Caller guards `haveEnv` before invoking this.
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
 * Build the default brand-card payload — used as both the 404 case
 * and the privacy-gate fallback. The card emits ONLY the brand
 * wordmark + tagline; no profile content can possibly leak through
 * it.
 *
 * Identical output to the song-OG brand default so shares of missing
 * songs and shares of missing profiles look the same.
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
      <BidiText
        text="פלטפורמת יוצרי המוזיקה הישראלית"
        style={{
          fontSize: 32,
          fontWeight: 400,
          marginTop: 24,
          color: COLOR_TEXT_SECONDARY,
        }}
      />
    </div>
  )
}

/**
 * Build the per-profile OG card payload — display name + @username +
 * up to 3 expertise pills + avatar + brand markers. Layout splits the
 * canvas: the left ~two-thirds host the text stack, the right ~one-
 * third hosts the avatar (or a gradient letter fallback when no
 * avatar_url is present).
 *
 * Length limits chosen so the rendered text reads cleanly at 1200×630
 * without overflowing even for narrow ascenders + tall descenders:
 * display name ≤34 chars, username ≤28 chars, expertise pill copy
 * ≤22 chars. Hebrew glyphs are roughly equal-width to Latin sans
 * at these point sizes.
 */
function profileElement(args: {
  displayName: string
  username: string
  expertiseTags: string[]
  avatarUrl: string | null
}): React.ReactElement {
  const { displayName, username, expertiseTags, avatarUrl } = args
  const displayDisplayName = truncateForOg(displayName, 34)
  const displayUsername = truncateForOg(username, 28)
  const displayNameRtl = isRtlScript(displayDisplayName)
  const hasAvatar = !!avatarUrl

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
      {/* Text column. Occupies the left ~two-thirds of the canvas. */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          paddingInlineEnd: '40px',
        }}
      >
        {/* Brand wordmark — small, sits above the display name.
            Always LTR ("Gather Songs" is an English brand name). */}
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

        {/* Display name — the primary text. Bold Heebo 700 reads
            legibly even when crawlers resize the preview to
            thumbnail sizes. Per-element direction so Hebrew names
            right-align and Latin names left-align independently of
            the container. */}
        <BidiText
          text={displayDisplayName}
          rtl={displayNameRtl}
          style={{
            fontSize: 76,
            fontWeight: 700,
            lineHeight: 1.05,
            letterSpacing: '-0.02em',
            color: COLOR_TEXT_PRIMARY,
            textAlign: displayNameRtl ? 'right' : 'left',
            direction: displayNameRtl ? 'rtl' : 'ltr',
            // Defensive max-width — keep the display name from
            // eating the whole canvas if the avatar branch falls
            // through unexpectedly.
            maxWidth: '640px',
          }}
        />

        {/* @username — smaller, secondary colour. Always LTR
            because usernames are ASCII by schema (validated in
            ProfileEditForm — matches /^[a-z0-9_]+$/i). Rendering
            LTR keeps the "@" glyph on the leading edge even when
            the display name above is RTL. */}
        <div
          style={{
            display: 'flex',
            fontSize: 36,
            fontWeight: 400,
            lineHeight: 1.2,
            color: COLOR_TEXT_SECONDARY,
            marginTop: 20,
            direction: 'ltr',
          }}
        >
          @{displayUsername}
        </div>

        {/* Expertise pills — up to 3, cyan-tinted glassmorphic
            style matching the profile page's expertise-tag badges.
            The row wraps only defensively (three ≤22-char tags fit
            side-by-side in the 640px column). Each pill's direction
            is independent — a Latin tag in a Hebrew-name profile
            still renders correctly. */}
        {expertiseTags.length > 0 ? (
          <div
            style={{
              display: 'flex',
              flexDirection: 'row',
              flexWrap: 'wrap',
              gap: 12,
              marginTop: 36,
              maxWidth: '640px',
            }}
          >
            {expertiseTags.map((tag, i) => {
              const displayTag = truncateForOg(tag, 22)
              const tagRtl = isRtlScript(displayTag)
              return (
                <div
                  key={i}
                  style={{
                    display: 'flex',
                    fontSize: 24,
                    fontWeight: 400,
                    padding: '10px 22px',
                    borderRadius: 999,
                    // Cyan-tinted glass — matches the profile page's
                    // expertise badge. Solid rgba because Satori
                    // doesn't compose alpha via shorthand hex reliably
                    // for text-adjacent backgrounds.
                    backgroundColor: 'rgba(0, 229, 255, 0.10)',
                    border: '1px solid rgba(0, 229, 255, 0.30)',
                    color: COLOR_CYAN,
                    direction: tagRtl ? 'rtl' : 'ltr',
                  }}
                >
                  <BidiText text={displayTag} rtl={tagRtl} style={{ fontSize: 24 }} />
                </div>
              )
            })}
          </div>
        ) : null}
      </div>

      {/* Avatar column — either the uploaded avatar in a circular
          frame with the same cyan border + violet glow as the song
          cover, or a gradient letter-fallback circle matching the
          profile page's avatar placeholder. */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          flexShrink: 0,
        }}
      >
        {hasAvatar ? (
          <div
            style={{
              display: 'flex',
              width: 380,
              height: 380,
              // Half of width/height → perfect circle.
              borderRadius: 190,
              overflow: 'hidden',
              border: `2px solid ${COLOR_CYAN}40`,
              boxShadow: `0 0 60px ${COLOR_VIOLET}30`,
            }}
          >
            {/* Satori's ReactNode-as-img accepts a string URL. It
                fetches at render time; failure fall-through would
                land here as a broken box — but the caller only
                passes `avatarUrl` when the DB row has one, so any
                network failure inside Satori's fetch surfaces as
                the same broken box the song cover has. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={avatarUrl!}
              alt=""
              width={380}
              height={380}
              style={{
                objectFit: 'cover',
                width: '100%',
                height: '100%',
              }}
            />
          </div>
        ) : (
          // Letter-fallback circle — same gradient the profile page
          // uses when profile.avatar_url is null. First letter of
          // display name (upper for Latin, as-is for Hebrew — no
          // case), or a middle-dot when the display name is empty.
          <div
            style={{
              display: 'flex',
              width: 380,
              height: 380,
              borderRadius: 190,
              alignItems: 'center',
              justifyContent: 'center',
              background: `linear-gradient(135deg, ${COLOR_CYAN} 0%, ${COLOR_VIOLET} 100%)`,
              boxShadow: `0 0 60px ${COLOR_VIOLET}30`,
              fontSize: 180,
              fontWeight: 700,
              color: COLOR_TEXT_PRIMARY,
              letterSpacing: '-0.02em',
            }}
          >
            {avatarFallbackGlyph(displayName)}
          </div>
        )}
      </div>
    </div>
  )
}

interface PageProps {
  params: Promise<{ username: string }>
}

export default async function Image({ params }: PageProps) {
  const { username } = await params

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
  // default. Don't `throw` — the route would 500 and break the
  // deploy pipeline.
  const haveEnv =
    !!process.env.NEXT_PUBLIC_SUPABASE_URL &&
    !!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!haveEnv) {
    return new ImageResponse(brandDefaultElement(), { ...size, fonts })
  }

  // Try to fetch the profile row + expertise tags. Any failure
  // falls through to the brand default. We deliberately don't
  // surface DB errors to crawlers.
  let profile: ProfileRow | null = null
  let expertiseTagStrings: string[] = []
  try {
    const supabase = ogSupabase()
    const { data: profileData } = await supabase
      .from('profiles')
      .select('id, username, display_name, avatar_url')
      .eq('username', username)
      .maybeSingle()
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    profile = (profileData as any) ?? null

    if (profile) {
      const { data: tagsData } = await supabase
        .from('profile_expertise_tags')
        .select('tag')
        // First-added tags come first — a reasonable proxy for
        // "primary expertise" when there's no explicit rank column.
        .order('created_at', { ascending: true })
        .eq('profile_id', profile.id)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const rows = (tagsData as any) as ExpertiseTagRow[] | null
      expertiseTagStrings = canonicalTags((rows ?? []).map((r) => r.tag).filter(Boolean))
    }
  } catch {
    // Swallow — fall through to brand default below.
  }

  // PRIVACY GATE — missing row OR missing both display_name and
  // username. Both paths emit the brand default so no user content
  // leaks through unexpected input.
  const displayName = profile?.display_name?.trim() || profile?.username?.trim() || ''
  const usernameForCard = profile?.username?.trim() || ''
  if (!profile || displayName.length === 0 || usernameForCard.length === 0) {
    return new ImageResponse(brandDefaultElement(), { ...size, fonts })
  }

  // Cap + dedupe expertise tags AFTER the privacy gate so the pure
  // helper only sees rows we've already committed to rendering.
  const expertiseTags = pickTopExpertiseTags(expertiseTagStrings, MAX_EXPERTISE_PILLS)

  return new ImageResponse(
    profileElement({
      displayName,
      username: usernameForCard,
      expertiseTags,
      avatarUrl: profile.avatar_url || null,
    }),
    { ...size, fonts },
  )
}
