import Link from 'next/link'
import type { LucideIcon } from 'lucide-react'

/**
 * src/c/home/SectionTile.tsx  (v0.11.84)
 *
 * One tile in the landing composition. Server component — no client state,
 * because the hover-reveal behaviour is pure CSS and the click is a link
 * navigation.
 *
 * # Visual model
 *
 * A glass card with:
 *   - Icon chip in the accent colour at the top.
 *   - Title (H2 for primary tone, H3 for secondary tone — preserves the
 *     heading hierarchy under the page's H1 "Gather-Songs").
 *   - Short one-line description always visible.
 *   - Extended "how to use this area" detail that is hidden on
 *     hover-capable devices and revealed on hover/focus; on touch
 *     devices (no hover), always visible.
 *
 * The device-capability gate uses the `.landing-tile-detail` class defined
 * once in `LandingComposition` (inline <style> at the composition level).
 * Doing it there instead of per-tile keeps a single style declaration
 * shared across all 8 tiles.
 *
 * # Accents
 *
 * Five accent options map to the design tokens in `globals.css`:
 *   cyan   — --cyan (#00E5FF)
 *   violet — --violet (#A855F7)
 *   lime   — --lime (#AAFF00)
 *   amber  — --amber (#FFB800)
 *   muted  — no accent colour; uses --text-muted (for secondary tiles)
 *
 * # Tone
 *
 * `primary`   — full-size tile, H2 title, prominent accent glow.
 * `secondary` — smaller footprint (smaller icon, smaller padding, smaller
 *               title, muted accent). H3 title. Meant for de-emphasised
 *               entries like About / Contact.
 */

// Accent-token maps. Kept as const objects (not inline expressions) so the
// TypeScript type checks the key set at every call site.
type Accent = 'cyan' | 'violet' | 'lime' | 'amber' | 'muted'

const ACCENT_COLOR: Record<Accent, string> = {
  cyan: 'var(--cyan)',
  violet: 'var(--violet)',
  lime: 'var(--lime)',
  amber: 'var(--amber)',
  muted: 'var(--text-muted)',
}

const ACCENT_DIM: Record<Accent, string> = {
  cyan: 'var(--cyan-dim)',
  violet: 'var(--violet-dim)',
  lime: 'var(--lime-dim)',
  amber: 'var(--amber-dim)',
  muted: 'rgba(255, 255, 255, 0.05)',
}

const ACCENT_BORDER: Record<Accent, string> = {
  cyan: 'rgba(0, 229, 255, 0.25)',
  violet: 'rgba(168, 85, 247, 0.25)',
  lime: 'rgba(170, 255, 0, 0.25)',
  amber: 'rgba(255, 184, 0, 0.25)',
  muted: 'rgba(255, 255, 255, 0.10)',
}

const ACCENT_GLOW: Record<Accent, string> = {
  cyan: '0 0 32px rgba(0, 229, 255, 0.18)',
  violet: '0 0 32px rgba(168, 85, 247, 0.18)',
  lime: '0 0 32px rgba(170, 255, 0, 0.18)',
  amber: '0 0 32px rgba(255, 184, 0, 0.18)',
  muted: '0 0 24px rgba(255, 255, 255, 0.06)',
}

interface SectionTileProps {
  /** Resolved locale-aware URL. Compute with `localePath(...)` in the caller. */
  href: string
  /** Lucide icon component (e.g. `Map`, `Users`). */
  Icon: LucideIcon
  /** Localised section name — rendered as the tile heading. */
  title: string
  /** One-line description always visible on the tile face. */
  desc: string
  /** Extended "how to use this area" text revealed on hover / on touch. */
  detail: string
  /** Colour palette for the icon chip and hover glow. */
  accent: Accent
  /**
   * `primary` — full-size (used for the 6 main tiles).
   * `secondary` — smaller / muted (used for About & Contact).
   * Defaults to `primary`.
   */
  tone?: 'primary' | 'secondary'
}

export function SectionTile({
  href,
  Icon,
  title,
  desc,
  detail,
  accent,
  tone = 'primary',
}: SectionTileProps) {
  const isPrimary = tone === 'primary'
  const HeadingTag = isPrimary ? 'h2' : 'h3'

  return (
    <Link
      href={href}
      className={
        'landing-tile group glass relative flex flex-col overflow-hidden ' +
        'transition-all duration-200 ' +
        (isPrimary ? 'p-6 gap-3' : 'p-4 gap-2')
      }
      style={{
        // Custom-property hooks used by :hover in the shared <style> block:
        //   --tile-hover-border  → border colour on hover
        //   --tile-hover-shadow  → outer glow on hover
        // Setting them via `style` here keeps the composition's <style>
        // block generic (one rule for all tiles); the tile itself picks
        // its accent via CSS variables.
        ['--tile-hover-border' as string]: ACCENT_BORDER[accent],
        ['--tile-hover-shadow' as string]: ACCENT_GLOW[accent],
      }}
    >
      {/* Icon chip */}
      <div
        className={
          'rounded-xl flex items-center justify-center flex-shrink-0 ' +
          (isPrimary ? 'w-12 h-12' : 'w-10 h-10')
        }
        style={{
          background: ACCENT_DIM[accent],
          border: `1px solid ${ACCENT_BORDER[accent]}`,
        }}
        aria-hidden="true"
      >
        <Icon
          className={isPrimary ? 'w-6 h-6' : 'w-5 h-5'}
          style={{ color: ACCENT_COLOR[accent] }}
        />
      </div>

      {/* Title + short description — always visible */}
      <div className="flex flex-col gap-1">
        <HeadingTag
          className={
            'font-bold ' +
            (isPrimary ? 'text-lg' : 'text-base')
          }
          style={{ color: 'var(--text-primary)' }}
        >
          {title}
        </HeadingTag>
        <p
          className={isPrimary ? 'text-sm leading-relaxed' : 'text-xs leading-relaxed'}
          style={{ color: 'var(--text-secondary)' }}
        >
          {desc}
        </p>
      </div>

      {/* Extended "how to use this" — hidden on hover-capable devices until
          hover/focus; always visible on touch devices. Styles live in the
          composition's shared <style> block. */}
      <p
        className="landing-tile-detail text-sm leading-relaxed"
        style={{ color: 'var(--text-muted)' }}
      >
        {detail}
      </p>
    </Link>
  )
}
