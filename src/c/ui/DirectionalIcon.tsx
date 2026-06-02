'use client'

/**
 * DirectionalIcon — picks the correct arrow / chevron based on the
 * active document direction.
 *
 * Why this exists (v0.11.57):
 * --------------------------
 * Arrow icons are direction-sensitive. A "forward" arrow in LTR
 * (English) points RIGHT; in RTL (Hebrew) it points LEFT. A "back"
 * arrow is the reverse. Hard-coding `<ArrowLeft />` for "see all"
 * worked in Hebrew but pointed BACKWARD in English. Same for the
 * incoming/outgoing message arrows on the dashboard.
 *
 * Rather than sprinkle `dir === 'rtl' ? <X /> : <Y />` ternaries
 * across every page, this component centralises the lookup. The
 * `intent` prop describes WHAT the arrow means (forward, back,
 * incoming, outgoing); the component picks the right concrete
 * icon for the current direction.
 *
 * Usage:
 *   <DirectionalIcon intent="forward" className="w-4 h-4" />
 *   <DirectionalIcon intent="back" className="w-3.5 h-3.5" />
 *   <DirectionalIcon intent="message-incoming" className="w-3 h-3 text-cyan-300" />
 *   <DirectionalIcon intent="message-outgoing" className="w-3 h-3 text-violet-300" />
 *
 * Implementation note: client component. The active direction is
 * read from the I18nProvider context, which is only available on the
 * client. For server components (e.g. `Footer`, `app/page.tsx`) that
 * also need a direction-aware arrow, pass the resolved icon as a
 * prop or use this component — server components can render client
 * components freely inside their tree.
 */

import {
  ArrowLeft,
  ArrowRight,
  ArrowDownLeft,
  ArrowDownRight,
  ArrowUpLeft,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  type LucideProps,
} from 'lucide-react'
import { useTranslation } from '@/i18n/I18nProvider'

/**
 * The semantic intent of the arrow — what direction the user
 * understands it to mean, regardless of physical direction.
 *
 *  - `forward` / `back`            — simple navigation (next page, back link).
 *  - `chevron-forward` / `chevron-back` — same, but rendered as a chevron
 *                                         (used in tight UI like dropdowns
 *                                         and breadcrumbs).
 *  - `message-incoming`            — diagonal arrow pointing toward "in"
 *                                    (down-and-toward-the-reading-edge).
 *  - `message-outgoing`            — diagonal arrow pointing toward "out"
 *                                    (up-and-away-from-the-reading-edge).
 */
export type ArrowIntent =
  | 'forward'
  | 'back'
  | 'chevron-forward'
  | 'chevron-back'
  | 'message-incoming'
  | 'message-outgoing'

interface DirectionalIconProps extends Omit<LucideProps, 'ref'> {
  intent: ArrowIntent
}

export function DirectionalIcon({ intent, ...iconProps }: DirectionalIconProps) {
  const { dir } = useTranslation()
  const isRtl = dir === 'rtl'

  // Mapping table. Reading "forward" intent:
  //   - LTR (English): forward is RIGHT  → ArrowRight
  //   - RTL (Hebrew):  forward is LEFT   → ArrowLeft
  // Reading "message-incoming" intent (diagonal arrow showing message
  // arriving at the reading edge):
  //   - LTR: arrives at lower-right       → ArrowDownRight
  //   - RTL: arrives at lower-left        → ArrowDownLeft
  // The intuition is: "incoming" means the arrow points INTO where
  // the user's text inputs traditionally are at the bottom of a chat —
  // bottom-right in LTR, bottom-left in RTL.
  let Icon

  switch (intent) {
    case 'forward':
      Icon = isRtl ? ArrowLeft : ArrowRight
      break
    case 'back':
      Icon = isRtl ? ArrowRight : ArrowLeft
      break
    case 'chevron-forward':
      Icon = isRtl ? ChevronLeft : ChevronRight
      break
    case 'chevron-back':
      Icon = isRtl ? ChevronRight : ChevronLeft
      break
    case 'message-incoming':
      Icon = isRtl ? ArrowDownLeft : ArrowDownRight
      break
    case 'message-outgoing':
      Icon = isRtl ? ArrowUpRight : ArrowUpLeft
      break
    default:
      // Exhaustiveness check — TS will complain if a new intent is
      // added to the union without a case here.
      const _exhaustive: never = intent
      void _exhaustive
      Icon = ArrowRight
  }

  return <Icon {...iconProps} />
}
