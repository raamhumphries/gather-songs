import type { LucideIcon } from 'lucide-react'

/**
 * src/c/lay/navTypes.ts  (v0.11.88)
 *
 * Link shapes shared by `<Navbar>` and the two pieces split out of it
 * in v0.11.88 (`<UserMenu>`, `<MobileNavMenu>`). Navbar builds the
 * arrays (labels via `t()`, live badge counts from its realtime
 * state) and passes them down.
 */

export interface NavItem {
  href: string
  label: string
  icon: LucideIcon
}

/** A signed-in menu entry; `badge` is the live unread count (0 = none). */
export interface AuthNavItem extends NavItem {
  badge: number
}
