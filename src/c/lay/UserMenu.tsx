'use client'

import { LLink as Link } from '@/c/ui/LLink'
import { LogOut, User as UserIcon, ChevronDown } from 'lucide-react'
import type { Profile } from '@/t/database'
import { useTranslation } from '@/i18n/I18nProvider'
import type { AuthNavItem } from './navTypes'

/**
 * src/c/lay/UserMenu.tsx  (v0.11.88)
 *
 * The desktop user-menu button (avatar + name + unread dot) and its
 * dropdown. Split out of `Navbar.tsx` in v0.11.88 (status-board C-3:
 * Navbar had reached 551 lines). Markup moved verbatim; the only
 * changes are that open/close state, the logout handler and the link
 * list now arrive as props. Navbar keeps the state because its single
 * Escape handler closes this menu and the mobile tray together.
 *
 * Behaviour lock: `src/test/navbar.render.test.tsx`.
 */

interface UserMenuProps {
  profile: Pick<Profile, 'id' | 'username' | 'display_name' | 'avatar_url'>
  authLinks: AuthNavItem[]
  open: boolean
  onToggle: () => void
  onClose: () => void
  onLogout: () => void
  /** Any unread message or notification — drives the dot + aria label. */
  hasAnyUnread: boolean
  /** Messages + notifications, for the aria label. */
  unreadTotal: number
}

export function UserMenu({
  profile,
  authLinks,
  open,
  onToggle,
  onClose,
  onLogout,
  hasAnyUnread,
  unreadTotal,
}: UserMenuProps) {
  const { t } = useTranslation()

  return (
    <div className="relative">
      <button
        type="button"
        onClick={onToggle}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls="user-menu-dropdown"
        aria-label={
          hasAnyUnread
            ? t('a11y.user_menu_with_updates').replace(
                '{count}',
                String(unreadTotal)
              )
            : t('nav.user_menu')
        }
        className="flex items-center gap-2 px-3 py-2 rounded-lg transition-all duration-150 relative"
        style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}
      >
        {profile.avatar_url ? (
          <img src={profile.avatar_url} alt="" className="w-6 h-6 rounded-full object-cover" />
        ) : (
          <div className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold"
            style={{ background: 'var(--violet-dim)', color: 'var(--violet)' }}
            aria-hidden="true"
          >
            {(profile.display_name || profile.username || 'U')[0]}
          </div>
        )}
        <span className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
          {profile.display_name || profile.username}
        </span>
        <ChevronDown className="w-3.5 h-3.5" style={{ color: 'var(--text-muted)' }} aria-hidden="true" />
        {/* Unread dot — sits on the avatar, visible without
            opening the menu. Hidden as soon as both counters
            are zero. v0.11.57 — switched `-left-0.5` to
            `-start-0.5` (Tailwind logical property). In RTL
            the avatar button sits at the LEFT edge of the
            navbar (flex flips visually), so the dot belongs
            at top-LEFT (start of RTL). In LTR the button is
            at the RIGHT edge and the dot belongs at top-RIGHT
            (start of LTR). `start-*` resolves correctly in
            both directions. */}
        {hasAnyUnread && (
          <span
            aria-hidden="true"
            className="absolute -top-0.5 -start-0.5 w-2.5 h-2.5 rounded-full"
            style={{
              background: 'var(--cyan)',
              boxShadow: '0 0 8px rgba(0,229,255,0.7)',
            }}
          />
        )}
      </button>

      {/* Dropdown */}
      {open && (
        <div
          id="user-menu-dropdown"
          role="menu"
          aria-label={t('nav.user_menu')}
          // v0.11.57 — `left-0` → `end-0`. The dropdown must
          // align with the avatar button such that it never
          // overflows the viewport.
          //   • LTR: avatar is on the RIGHT edge → align the
          //     dropdown's RIGHT edge to the button's right
          //     edge so it extends LEFTWARD into the page.
          //     `end-0` = right-0 in LTR.
          //   • RTL: avatar is on the LEFT edge → align the
          //     dropdown's LEFT edge to the button's left
          //     edge so it extends RIGHTWARD into the page.
          //     `end-0` = left-0 in RTL.
          // The old `left-0` was correct in RTL but pushed
          // the dropdown off-screen to the right in LTR.
          className="absolute end-0 top-full mt-2 w-56 rounded-xl overflow-hidden z-50"
          style={{ background: '#111118', border: '1px solid rgba(255,255,255,0.1)', boxShadow: '0 16px 48px rgba(0,0,0,0.5)' }}
        >
          {authLinks.map(link => (
            <Link
              key={link.href}
              href={link.href}
              onClick={onClose}
              className="flex items-center gap-3 px-4 py-3 text-sm transition-colors"
              style={{ color: 'var(--text-secondary)' }}
              onMouseEnter={e => (e.currentTarget.style.background = 'var(--surface-hover)', e.currentTarget.style.color = 'var(--text-primary)')}
              onMouseLeave={e => (e.currentTarget.style.background = 'transparent', e.currentTarget.style.color = 'var(--text-secondary)')}
            >
              <link.icon className="w-4 h-4" />
              <span className="flex-1">{link.label}</span>
              {link.badge > 0 && (
                <span
                  className="text-[10px] font-bold rounded-full px-1.5 py-0.5 min-w-[18px] text-center"
                  style={{
                    background: 'var(--cyan)',
                    color: '#03161A',
                    boxShadow: '0 0 8px rgba(0,229,255,0.5)',
                  }}
                  aria-label={`${link.badge} ${t('a11y.new_items_suffix')}`}
                >
                  {link.badge > 99 ? '99+' : link.badge}
                </span>
              )}
            </Link>
          ))}
          <div style={{ borderTop: '1px solid var(--border)' }}>
            <Link
              href={`/pro/${profile.username ?? ''}`}
              onClick={onClose}
              className="flex items-center gap-3 px-4 py-3 text-sm transition-colors"
              style={{ color: 'var(--text-secondary)' }}
              onMouseEnter={e => (e.currentTarget.style.background = 'var(--surface-hover)', e.currentTarget.style.color = 'var(--text-primary)')}
              onMouseLeave={e => (e.currentTarget.style.background = 'transparent', e.currentTarget.style.color = 'var(--text-secondary)')}
            >
              <UserIcon className="w-4 h-4" />
              {t('nav.my_profile')}
            </Link>
            <button
              onClick={onLogout}
              className="w-full flex items-center gap-3 px-4 py-3 text-sm transition-colors"
              style={{ color: 'var(--text-secondary)' }}
              onMouseEnter={e => (e.currentTarget.style.background = 'rgba(255,80,80,0.08)', e.currentTarget.style.color = '#FF5050')}
              onMouseLeave={e => (e.currentTarget.style.background = 'transparent', e.currentTarget.style.color = 'var(--text-secondary)')}
            >
              <LogOut className="w-4 h-4" />
              {t('nav.logout')}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
