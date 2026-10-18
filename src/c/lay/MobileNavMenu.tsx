'use client'

import { LLink as Link } from '@/c/ui/LLink'
import { Upload, LogOut } from 'lucide-react'
import { LanguageSelector } from '@/i18n/LanguageSelector'
import { useTranslation } from '@/i18n/I18nProvider'
import type { NavItem, AuthNavItem } from './navTypes'

/**
 * src/c/lay/MobileNavMenu.tsx  (v0.11.88)
 *
 * The mobile tray that opens under the hamburger (below `md`). Split
 * out of `Navbar.tsx` in v0.11.88 (status-board C-3). Markup moved
 * verbatim; Navbar mounts it only while the tray is open and passes
 * the link lists, the auth state and the close / logout handlers.
 *
 * Behaviour lock: `src/test/navbar.render.test.tsx`.
 */

interface MobileNavMenuProps {
  navLinks: NavItem[]
  authLinks: AuthNavItem[]
  /** Signed in with a profile row — shows the personal links + logout. */
  signedIn: boolean
  onClose: () => void
  onLogout: () => void
}

export function MobileNavMenu({ navLinks, authLinks, signedIn, onClose, onLogout }: MobileNavMenuProps) {
  const { t } = useTranslation()

  return (
    <div
      id="mobile-nav-menu"
      className="md:hidden border-t"
      style={{ borderColor: 'rgba(255,255,255,0.06)', background: 'rgba(6,6,10,0.98)' }}
    >
      <div className="px-4 py-4 space-y-1">
        {/* v0.11.54 — language selector at the top of the mobile
            menu so it's reachable regardless of auth state. Wrapped
            in a labelled row so the purpose is obvious; the
            selector itself has aria-label, but the visible label
            helps low-vision sighted users too. */}
        <div className="flex items-center justify-between px-4 pb-3 mb-2"
             style={{ borderBottom: '1px solid var(--border)' }}>
          <span className="text-xs font-semibold uppercase tracking-wider"
                style={{ color: 'var(--text-muted)' }}>
            {t('language.label')}
          </span>
          <LanguageSelector />
        </div>

        {navLinks.map(link => (
          <Link
            key={link.href}
            href={link.href}
            onClick={onClose}
            className="flex items-center gap-3 px-4 py-3 rounded-xl text-base font-medium transition-colors"
            style={{ color: 'var(--text-secondary)' }}
          >
            <link.icon className="w-5 h-5" />
            {link.label}
          </Link>
        ))}

        <div style={{ borderTop: '1px solid var(--border)', paddingTop: '12px', marginTop: '12px' }}>
          {signedIn ? (
            <>
              {authLinks.map(link => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={onClose}
                  className="flex items-center gap-3 px-4 py-3 rounded-xl text-base font-medium"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  <link.icon className="w-5 h-5" />
                  <span className="flex-1">{link.label}</span>
                  {link.badge > 0 && (
                    <span
                      className="text-xs font-bold rounded-full px-2 py-0.5 min-w-[22px] text-center"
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
              <Link
                href="/songs/new"
                onClick={onClose}
                className="flex items-center justify-center gap-2 w-full mt-3 py-3 rounded-xl text-base font-semibold"
                style={{ background: 'var(--cyan-dim)', border: '1px solid rgba(0,229,255,0.3)', color: 'var(--cyan)' }}
              >
                <Upload className="w-5 h-5" />
                {t('nav.upload_song')}
              </Link>
              <button
                onClick={onLogout}
                className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-base font-medium mt-2"
                style={{ color: 'var(--text-secondary)' }}
              >
                <LogOut className="w-5 h-5" />
                {t('nav.logout')}
              </button>
            </>
          ) : (
            <div className="flex flex-col gap-2">
              <Link
                href="/?auth=login"
                onClick={onClose}
                className="btn-ghost w-full text-center py-3 rounded-xl text-base"
              >
                {t('nav.login')}
              </Link>
              <Link
                href="/?auth=register"
                onClick={onClose}
                className="btn-cyan w-full text-center py-3 rounded-xl text-base"
              >
                {t('nav.register_free')}
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
