import {
  Map as MapIcon,
  Users,
  Upload,
  PenLine,
  Compass,
  FileText,
  Info,
  Mail,
} from 'lucide-react'
import { getServerT } from '@/i18n/serverT'
import { localePath } from '@/lib/seo'
import { SectionTile } from './SectionTile'

/**
 * src/c/home/LandingComposition.tsx  (v0.11.84)
 *
 * The landing page composition. Server component — reads translations
 * once at render time and passes localised strings to each `<SectionTile>`.
 *
 * # Layout
 *
 * Desktop (md and up): a 3-column grid arranged as:
 *
 *   ┌───────┬───────┬───────┐
 *   │  map  │  net  │upload │  ← primary row 1
 *   ├───────┴───────┴───────┤
 *   │      HERO band        │  ← "Gather-Songs" + slogan
 *   ├───────┬───────┬───────┤
 *   │ write │ songs │ deals │  ← primary row 2
 *   └───────┴───────┴───────┘
 *   ┌───────────┬───────────┐
 *   │  about    │  contact  │  ← secondary row (2 tiles, muted)
 *   └───────────┴───────────┘
 *
 * Mobile: everything stacks vertically. The hero rendering shrinks
 * (text-6xl → text-5xl) so the title never overflows on narrow phones.
 *
 * # Why the hero sits BETWEEN two rows of tiles instead of ABOVE them
 *
 * The operator picked "single composition, hero centred, tiles around"
 * (v0.11.84 planning). Placing 3 tiles above and 3 below the hero band
 * creates a symmetrical visual weight where the hero is the focal
 * centre — which is exactly what the "hero in the middle" brief asks
 * for. A hero-on-top arrangement would have been a scroll-story
 * (rejected during planning).
 *
 * # Hover reveal — device-capability gate
 *
 * The `.landing-tile-detail` element inside each `<SectionTile>` is
 * hidden by default on hover-capable devices (desktop) and revealed on
 * group-hover / group-focus-within. On touch devices (`@media (hover:
 * none)`) it's always visible — there is no hover event we could gate
 * on, and hiding it entirely would strip information from mobile users.
 *
 * The style block is inlined here (not in globals.css) because the
 * `.landing-tile-detail` selector is used only by this composition. If
 * a future landing variant needs the same behaviour, the CSS can move
 * to globals.css then.
 *
 * # Accessibility
 *
 * - The H1 sits inside the hero band ("Gather-Songs"). Slogan is a
 *   `<p>` immediately after so screen readers announce it as the
 *   tagline without inflating the heading structure.
 * - Each primary tile is an H2; each secondary tile is an H3. This
 *   gives screen-reader users a landmark to jump between tiles.
 * - The whole tile is the click target — no nested interactive
 *   elements — so keyboard focus + Enter navigates cleanly.
 */
export async function LandingComposition() {
  const { t, locale } = await getServerT()

  // Pre-resolve every href once. The tile prop is a plain string; keeping
  // the resolution in one block makes it trivial to audit which routes
  // the landing links to.
  const href = {
    map: localePath('/map', locale),
    net: localePath('/net', locale),
    upload: localePath('/songs/new', locale),
    write: localePath('/write', locale),
    songs: localePath('/songs', locale),
    deals: localePath('/deals', locale),
    about: localePath('/about', locale),
    contact: localePath('/contact', locale),
  }

  return (
    <>
      {/* Landing-tile hover reveal.

          Selector strategy:
            - On hover-capable devices, `.landing-tile-detail` starts at
              opacity 0 + max-height 0, transitions to full opacity /
              8rem on parent hover or focus-within.
            - On touch devices, `.landing-tile-detail` is always opacity
              1 / max-height none — no hover to gate the reveal.

          The parent tile also gets the accent-tinted border + glow on
          hover, driven by the two custom properties the tile sets on
          its inline style (--tile-hover-border, --tile-hover-shadow).

          `border-color` is transitioned via `transition-all` on the
          tile itself; `box-shadow` is added here so hover-only devices
          get the glow effect without touching resting shadow. */}
      <style>{`
        .landing-tile:hover,
        .landing-tile:focus-within {
          border-color: var(--tile-hover-border);
          box-shadow: var(--tile-hover-shadow);
        }
        @media (hover: hover) {
          .landing-tile-detail {
            opacity: 0;
            max-height: 0;
            margin-top: 0;
            transition: opacity 0.25s ease, max-height 0.3s ease, margin-top 0.3s ease;
            overflow: hidden;
          }
          .landing-tile:hover .landing-tile-detail,
          .landing-tile:focus-within .landing-tile-detail {
            opacity: 1;
            max-height: 8rem;
            margin-top: 0.25rem;
          }
        }
        @media (hover: none) {
          .landing-tile-detail {
            opacity: 1;
            max-height: none;
            margin-top: 0.25rem;
          }
        }
      `}</style>

      <div className="min-h-screen relative overflow-hidden pt-8 pb-16 px-4">
        {/* Ambient background glows — echoes the old hero's atmosphere. */}
        <div
          className="absolute top-24 right-1/4 w-96 h-96 rounded-full blur-3xl pointer-events-none"
          style={{ background: 'radial-gradient(circle, rgba(0,229,255,0.08), transparent 70%)' }}
          aria-hidden="true"
        />
        <div
          className="absolute top-1/2 left-1/4 w-96 h-96 rounded-full blur-3xl pointer-events-none"
          style={{ background: 'radial-gradient(circle, rgba(168,85,247,0.07), transparent 70%)' }}
          aria-hidden="true"
        />
        <div
          className="absolute bottom-24 right-1/3 w-80 h-80 rounded-full blur-3xl pointer-events-none"
          style={{ background: 'radial-gradient(circle, rgba(170,255,0,0.05), transparent 70%)' }}
          aria-hidden="true"
        />

        <div className="max-w-6xl mx-auto relative z-10">

          {/* ── PRIMARY ROW 1 ──────────────────────────────── */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <SectionTile
              href={href.map}
              Icon={MapIcon}
              title={t('landing.tile.map.title')}
              desc={t('landing.tile.map.desc')}
              detail={t('landing.tile.map.detail')}
              accent="cyan"
            />
            <SectionTile
              href={href.net}
              Icon={Users}
              title={t('landing.tile.net.title')}
              desc={t('landing.tile.net.desc')}
              detail={t('landing.tile.net.detail')}
              accent="violet"
            />
            <SectionTile
              href={href.upload}
              Icon={Upload}
              title={t('landing.tile.upload.title')}
              desc={t('landing.tile.upload.desc')}
              detail={t('landing.tile.upload.detail')}
              accent="lime"
            />
          </div>

          {/* ── HERO BAND ───────────────────────────────────
              The H1 sits here. Brand name in the hero-gradient,
              slogan in secondary text tone underneath.

              text-5xl on the smallest phones grows to text-8xl at
              md; the tracking is tightened at large sizes so the
              brand hyphen sits close to the letters instead of
              floating away. */}
          <section className="relative text-center py-16 md:py-24 mb-6">
            <h1
              className="text-5xl sm:text-6xl md:text-8xl font-black text-gradient-hero"
              style={{ letterSpacing: '-0.03em', lineHeight: '1.05' }}
            >
              {t('landing.hero_brand')}
            </h1>
            <p
              className="mt-6 text-xl sm:text-2xl md:text-3xl font-medium"
              style={{ color: 'var(--text-secondary)' }}
            >
              {t('landing.hero_slogan')}
            </p>
          </section>

          {/* ── PRIMARY ROW 2 ──────────────────────────────── */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
            <SectionTile
              href={href.write}
              Icon={PenLine}
              title={t('landing.tile.write.title')}
              desc={t('landing.tile.write.desc')}
              detail={t('landing.tile.write.detail')}
              accent="amber"
            />
            <SectionTile
              href={href.songs}
              Icon={Compass}
              title={t('landing.tile.songs.title')}
              desc={t('landing.tile.songs.desc')}
              detail={t('landing.tile.songs.detail')}
              accent="cyan"
            />
            <SectionTile
              href={href.deals}
              Icon={FileText}
              title={t('landing.tile.deals.title')}
              desc={t('landing.tile.deals.desc')}
              detail={t('landing.tile.deals.detail')}
              accent="violet"
            />
          </div>

          {/* ── SECONDARY ROW ───────────────────────────────
              About + Contact — muted styling, no accent glow, sits
              at the bottom in a narrower centred grid so it visually
              reads as a secondary access strip. */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl mx-auto">
            <SectionTile
              href={href.about}
              Icon={Info}
              title={t('landing.tile.about.title')}
              desc={t('landing.tile.about.desc')}
              detail={t('landing.tile.about.detail')}
              accent="muted"
              tone="secondary"
            />
            <SectionTile
              href={href.contact}
              Icon={Mail}
              title={t('landing.tile.contact.title')}
              desc={t('landing.tile.contact.desc')}
              detail={t('landing.tile.contact.detail')}
              accent="muted"
              tone="secondary"
            />
          </div>
        </div>
      </div>
    </>
  )
}
