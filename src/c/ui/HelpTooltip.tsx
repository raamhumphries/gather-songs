'use client'

// ============================================================
// HelpTooltip (0.11.50)
//
// A tiny inline `?` icon that reveals an explanatory tooltip.
// Designed for putting next to form labels where users may not
// know what value belongs in a field — e.g. the two Suno URL
// fields on the upload/edit form where the user must paste
// distinctly-different URLs in each box.
//
// Behaviour:
//   - DESKTOP — hover shows the tooltip (mouseenter/mouseleave).
//   - TOUCH   — tap toggles. Tapping outside, or scrolling, or
//               opening another tooltip, dismisses.
//   - KEYBOARD — focus shows, blur hides; Esc dismisses.
//   - ACCESSIBILITY — the `?` is a real <button> with
//     `aria-label`, the tooltip carries `role="tooltip"` and
//     id-linked to the button via `aria-describedby`.
//
// Positioning is RTL-aware: the tooltip prefers to open on the
// LEFT in RTL layouts (matching where the user's eye is moving
// after reading the label), with a flip to RIGHT when the
// viewport edge is too close. Default placement is "bottom" so
// the tooltip never sits above the form field's label in a way
// that would crowd a tight form column.
//
// No portals (kept in-flow) to avoid stacking-context surprises
// inside the existing glass modals; the tooltip itself uses
// z-50 which is above modal contents but below the auth modal
// overlay, which matches the project's existing z-index layering.
// ============================================================

import { HelpCircle } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { cn } from '@/lib/utils'

interface HelpTooltipProps {
  /** The Hebrew explanation text. Multi-line is fine. */
  text: string
  /** Optional override for the trigger's aria-label. Defaults to "הסבר". */
  label?: string
  /** Optional className for the trigger button. */
  className?: string
}

export function HelpTooltip({ text, label = 'הסבר', className }: HelpTooltipProps) {
  const [open, setOpen] = useState(false)
  const buttonRef = useRef<HTMLButtonElement | null>(null)
  const tooltipId = useId()

  // Close on Escape (keyboard users) and on outside click (touch).
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    const onDocClick = (e: MouseEvent) => {
      const t = e.target as Node | null
      if (!t) return
      if (buttonRef.current && !buttonRef.current.contains(t)) {
        setOpen(false)
      }
    }
    window.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onDocClick)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onDocClick)
    }
  }, [open])

  return (
    <span className="relative inline-flex items-center align-middle">
      <button
        ref={buttonRef}
        type="button"
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onClick={(e) => {
          // For touch / fall-through click — toggle so tap reveals.
          e.preventDefault()
          setOpen((v) => !v)
        }}
        aria-label={label}
        aria-describedby={open ? tooltipId : undefined}
        aria-expanded={open}
        className={cn(
          // Outer hit area is 24×24 (w-6 h-6) — WCAG 2.5.8 Target Size.
          // The visible HelpCircle stays 14px so it doesn't dominate the
          // form field it sits next to; the surrounding padding is what
          // gives the touch/click target the needed minimum size.
          'inline-flex items-center justify-center w-6 h-6 rounded-full',
          'text-white/65 hover:text-cyan-300 focus:text-cyan-300',
          'transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/60 focus-visible:ring-offset-1 focus-visible:ring-offset-[#06060A]',
          className,
        )}
      >
        <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
      </button>
      {open && (
        <span
          id={tooltipId}
          role="tooltip"
          // v0.11.57 — tooltip positioning made direction-aware:
          //   • `right-0` → `end-0`. The tooltip's TRAILING edge aligns
          //     with the trigger's trailing edge so the tooltip extends
          //     toward the LEADING edge of reading. In RTL that means
          //     the tooltip opens to the LEFT of the trigger (where the
          //     user's eye is already moving after reading the label).
          //     In LTR it opens to the RIGHT (same logic, mirrored). The
          //     old hardcoded `right-0` only worked correctly in RTL.
          //   • `text-right` → `text-start` so the tooltip body reads in
          //     the natural alignment for the active language.
          //   • Removed `style={{ direction: 'rtl' }}`. The tooltip body
          //     now inherits direction from the page; with a Hebrew page
          //     the text is rendered RTL, and with an English page it's
          //     rendered LTR. Forcing RTL was producing punctuation
          //     misalignment on the English UI.
          className="absolute z-50 top-full mt-1.5 end-0 w-64 sm:w-72 max-w-[18rem] text-start pointer-events-none"
        >
          <span
            className="block rounded-lg px-3 py-2 text-[11.5px] leading-relaxed text-white/90 whitespace-pre-line"
            style={{
              background: 'rgba(15,15,22,0.96)',
              backdropFilter: 'blur(14px)',
              WebkitBackdropFilter: 'blur(14px)',
              border: '1px solid rgba(0,229,255,0.30)',
              boxShadow:
                '0 8px 28px rgba(0,0,0,0.55), 0 0 0 1px rgba(0,229,255,0.10) inset',
            }}
          >
            {text}
          </span>
        </span>
      )}
    </span>
  )
}
