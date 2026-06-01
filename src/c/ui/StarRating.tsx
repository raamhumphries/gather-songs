'use client'

/**
 * StarRating — accessible 1-to-5 star rating control.
 *
 * v0.11.52 accessibility rewrite:
 *  - Each star is now a real <button> with an explicit aria-label
 *    ("דירוג N מתוך 5 כוכבים") so screen-reader users hear the
 *    value of every option, not just "button".
 *  - The current selection is marked with aria-pressed={true} so it
 *    can be heard as "selected" / "checked".
 *  - Empty stars are text-white/55 (WCAG AA, was text-white/20).
 *  - Hit area is now ≥24px on every size variant — WCAG 2.5.8
 *    Target Size (Minimum). Visual icon size stays unchanged via an
 *    inner span; the outer button gets padding to widen the click
 *    region without bloating the visual.
 *  - Read-only mode (display) renders a div+role="img" with a single
 *    aria-label like "דירוג 4.3 מתוך 5" — no individual buttons,
 *    no Tab stops, because there's nothing to interact with.
 *  - Mouse hover still gives a "preview fill" effect for sighted
 *    users; keyboard focus does the same via :focus-visible. The
 *    onFocus/onBlur handlers mirror onMouseEnter/onMouseLeave so the
 *    visual preview works for keyboard users (WCAG 1.4.13).
 */

import { useState } from 'react'
import { Star } from 'lucide-react'
import { cn } from '@/lib/utils'

interface StarRatingProps {
  value?: number
  onChange?: (v: number) => void
  readonly?: boolean
  size?: 'sm' | 'md' | 'lg'
  className?: string
  /** Optional override for the readonly aria-label. Defaults to a
   *  Hebrew "rating X out of 5" string when readonly. */
  ariaLabel?: string
}

// Icon visual sizes (the star glyph itself). The button outer size
// is always ≥24×24 via padding — see hitClass below.
const ICON_SIZE: Record<NonNullable<StarRatingProps['size']>, string> = {
  sm: 'w-3 h-3',
  md: 'w-5 h-5',
  lg: 'w-6 h-6',
}

// Outer hit-area padding — keeps the click target above 24×24 even
// when the visual is 12×12 (sm). Spacing-based exception to WCAG
// 2.5.8 is NOT used; we go for actual size instead because phone
// users can't reliably hit small stars.
const HIT_AREA: Record<NonNullable<StarRatingProps['size']>, string> = {
  sm: 'p-1.5', // 6px padding around a 12px icon → 24px
  md: 'p-1',   // 4px padding around a 20px icon → 28px
  lg: 'p-1',   // 4px padding around a 24px icon → 32px
}

export function StarRating({
  value = 0,
  onChange,
  readonly = false,
  size = 'md',
  className,
  ariaLabel,
}: StarRatingProps) {
  const [hovered, setHovered] = useState(0)

  // Read-only / display mode — single accessible label, no interactive
  // buttons. Screen readers announce the rating once instead of five
  // times.
  if (readonly) {
    const label = ariaLabel ?? `דירוג ${value.toFixed(1)} מתוך 5 כוכבים`
    return (
      <div
        className={cn('flex gap-0.5', className)}
        dir="ltr"
        role="img"
        aria-label={label}
      >
        {[1, 2, 3, 4, 5].map((star) => {
          const filled = value >= star
          return (
            <span key={star} className="inline-flex" aria-hidden="true">
              <Star
                className={cn(
                  ICON_SIZE[size],
                  filled ? 'fill-amber-400 text-amber-400' : 'text-white/55',
                )}
              />
            </span>
          )
        })}
      </div>
    )
  }

  // Interactive mode — each star is a button with its own label and
  // pressed state. Marked as role="radiogroup" so AT understands the
  // 1-of-5 nature.
  return (
    <div
      className={cn('flex gap-0.5', className)}
      dir="ltr"
      role="radiogroup"
      aria-label={ariaLabel ?? 'דירוג השיר'}
    >
      {[1, 2, 3, 4, 5].map((star) => {
        const filled = (hovered || value) >= star
        const isSelected = value === star
        return (
          <button
            key={star}
            type="button"
            role="radio"
            aria-checked={isSelected}
            aria-label={`דירוג ${star} מתוך 5 כוכבים`}
            onClick={() => onChange?.(star)}
            onMouseEnter={() => setHovered(star)}
            onMouseLeave={() => setHovered(0)}
            onFocus={() => setHovered(star)}
            onBlur={() => setHovered(0)}
            className={cn(
              HIT_AREA[size],
              'inline-flex items-center justify-center rounded transition-transform cursor-pointer hover:scale-110 focus-visible:scale-110',
            )}
          >
            <Star
              className={cn(
                ICON_SIZE[size],
                'transition-colors',
                filled ? 'fill-amber-400 text-amber-400' : 'text-white/55',
              )}
              aria-hidden="true"
            />
          </button>
        )
      })}
    </div>
  )
}
