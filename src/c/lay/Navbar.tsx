'use client'

import { LLink as Link } from '@/c/ui/LLink'
import { useState, useEffect, useMemo } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import {
  Music2, Menu, X, Upload, LayoutDashboard,
  Map, BookOpen, Heart, MessageCircle,
  MicVocal, Users
} from 'lucide-react'
import { createClient } from '@/lib/sb/client'
import type { User } from '@supabase/supabase-js'
import type { Profile } from '@/t/database'
import { LanguageSelector } from '@/i18n/LanguageSelector'
import { useTranslation } from '@/i18n/I18nProvider'
import { localePath } from '@/lib/seo'
import { NavSearch } from '@/c/search/NavSearch'
import { PageGuideButton } from './PageGuideButton'
import { UserMenu } from './UserMenu'
import { MobileNavMenu } from './MobileNavMenu'
import type { NavItem, AuthNavItem } from './navTypes'

interface NavbarProps {
  user: User | null
  profile: Pick<Profile, 'id' | 'username' | 'display_name' | 'avatar_url'> | null
  /** Server-rendered initial count of unread incoming messages. The component
   *  keeps this in state and increments it on realtime INSERT events so the
   *  badge stays current without a page reload. Always non-negative. */
  unreadMessageCount?: number
  /** Same shape, for the `notifications` table. */
  unreadNotificationCount?: number
}

export function Navbar({
  user,
  profile,
  unreadMessageCount = 0,
  unreadNotificationCount = 0,
}: NavbarProps) {
  const { t, locale } = useTranslation()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  // Live unread counters. Initialised from server-rendered props; bumped by
  // realtime INSERTs; reset to 0 on navigation into /inbox or /dash because
  // those pages mark items read on view (server re-fetch then matches state).
  const [msgCount, setMsgCount] = useState(unreadMessageCount)
  const [notifCount, setNotifCount] = useState(unreadNotificationCount)
  const router = useRouter()
  const pathname = usePathname()
  const supabase = useMemo(() => createClient(), [])

  // If the server-rendered prop changes (navigation re-renders the layout),
  // resync — otherwise stale realtime increments could double-count.
  useEffect(() => {
    setMsgCount(unreadMessageCount)
  }, [unreadMessageCount])
  useEffect(() => {
    setNotifCount(unreadNotificationCount)
  }, [unreadNotificationCount])

  // When the user opens /inbox, optimistically zero the message badge — the
  // inbox marks messages as read on view, so this matches what the server
  // will report on the next navigation. Same idea for /dash + notifications.
  useEffect(() => {
    if (!pathname) return
    if (pathname.startsWith('/inbox')) setMsgCount(0)
    if (pathname.startsWith('/dash')) setNotifCount(0)
  }, [pathname])

  // Realtime: bump the badges live when something arrives while the user is
  // sitting on a non-inbox page. Skips while the user IS on /inbox (or /dash
  // for notifications) — the page itself will handle that case.
  useEffect(() => {
    if (!user) return

    const channel = supabase
      .channel(`navbar:${user.id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `recipient_id=eq.${user.id}`,
        },
        () => {
          if (pathname?.startsWith('/inbox')) return
          setMsgCount((n) => n + 1)
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${user.id}`,
        },
        () => {
          if (pathname?.startsWith('/dash')) return
          setNotifCount((n) => n + 1)
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
    // pathname is intentionally NOT in deps — re-subscribing on every route
    // change would drop in-flight events. Reading it via closure is correct
    // here because the conditional check happens at event time.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, supabase])

  async function handleLogout() {
    await supabase.auth.signOut()
    // v0.11.75 — locale-aware post-logout navigation.
    router.push(localePath('/', locale))
    router.refresh()
    setUserMenuOpen(false)
    setMobileOpen(false)
  }

  // Close the user menu / hamburger on Escape — standard expectation
  // for disclosure menus, and required for keyboard users to escape
  // without tabbing through every item.
  useEffect(() => {
    if (!userMenuOpen && !mobileOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setUserMenuOpen(false)
        setMobileOpen(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [userMenuOpen, mobileOpen])

  // v0.11.54 — labels routed through the i18n dictionary as a smoke test
  // for the new infrastructure. The keys live in src/i18n/translations.csv;
  // adding more languages or editing wording is a CSV-only change, no code
  // touch needed. We deliberately did NOT localize every visible string in
  // this patch — the infrastructure task scope was infrastructure only.
  const navLinks: NavItem[] = [
    { href: '/songs',     label: t('nav.discover_songs'),  icon: Music2 },
    { href: '/net',       label: t('nav.find_partners'),   icon: Users },
    { href: '/map',       label: t('nav.creator_map'),     icon: Map },
    { href: '/deals',     label: t('nav.contracts_guide'), icon: BookOpen },
  ]

  // Each auth link can carry an unread badge value. `badge` is computed
  // (rather than baked into the constant) so the realtime state above flows
  // through every render of the menu. v0.11.56 — labels routed through t().
  const authLinks: AuthNavItem[] = [
    { href: '/dash',  label: t('nav.my_area'),     icon: LayoutDashboard, badge: notifCount },
    { href: '/mine',  label: t('nav.my_songs'),    icon: Music2,          badge: 0 },
    { href: '/write', label: t('nav.songwriting'), icon: MicVocal,        badge: 0 },
    { href: '/favs',  label: t('nav.saved'),       icon: Heart,           badge: 0 },
    { href: '/inbox', label: t('nav.messages'),    icon: MessageCircle,   badge: msgCount },
  ]

  // True iff any badge is non-zero — used to put a dot on the avatar button
  // (visible without opening the menu).
  const hasAnyUnread = msgCount > 0 || notifCount > 0

  return (
    <header className="sticky top-0 z-50 w-full">
      {/* Glass navbar bar */}
      <div
        className="border-b"
        style={{
          background: 'rgba(6, 6, 10, 0.85)',
          borderColor: 'rgba(255,255,255,0.06)',
          backdropFilter: 'blur(24px)',
          WebkitBackdropFilter: 'blur(24px)',
        }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">

            {/* Logo */}
            <Link href="/" className="flex items-center gap-2.5 group">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center relative overflow-hidden"
                style={{ background: 'linear-gradient(135deg, rgba(0,229,255,0.2), rgba(168,85,247,0.2))', border: '1px solid rgba(0,229,255,0.3)' }}>
                <MicVocal className="w-4 h-4" style={{ color: 'var(--cyan)' }} />
              </div>
              {/* v0.11.57 — `lang="en"` on the wordmark so screen readers
                  pronounce "Gather Songs" with an English voice even when
                  the surrounding page is Hebrew. Matches the same treatment
                  already applied to the wordmark in Footer (v0.11.56) and
                  AuthModal. The product name is English regardless of
                  active locale — it's the brand, not a translatable term. */}
              <span lang="en" className="font-bold text-lg tracking-tight" style={{ color: 'var(--text-primary)' }}>
                Gather <span style={{ color: 'var(--cyan)' }}>Songs</span>
              </span>
              {/* BETA status pill — signals to users that the platform is in early
                  access and details may change. Kept compact so it doesn't crowd
                  the wordmark on mobile, but always visible (sits inside the
                  brand Link so it travels with the logo everywhere). */}
              <span
                className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[9px] font-extrabold tracking-widest leading-none"
                style={{
                  background: 'linear-gradient(135deg, rgba(0,229,255,0.18), rgba(168,85,247,0.18))',
                  border: '1px solid rgba(0,229,255,0.35)',
                  color: 'var(--cyan)',
                  letterSpacing: '0.12em',
                }}
                aria-label={t('common.beta_pill_label')}
                title={t('common.beta_pill_tooltip')}
              >
                BETA
              </span>
            </Link>

            {/* Desktop Nav Links */}
            <nav className="hidden md:flex items-center gap-1">
              {navLinks.map(link => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-all duration-150"
                  style={{ color: 'var(--text-secondary)' }}
                  onMouseEnter={e => {
                    (e.target as HTMLElement).style.color = 'var(--text-primary)';
                    (e.target as HTMLElement).style.background = 'var(--surface)';
                  }}
                  onMouseLeave={e => {
                    (e.target as HTMLElement).style.color = 'var(--text-secondary)';
                    (e.target as HTMLElement).style.background = 'transparent';
                  }}
                >
                  <link.icon className="w-3.5 h-3.5" />
                  {link.label}
                </Link>
              ))}
            </nav>

            {/* Desktop Right: Auth Actions */}
            <div className="hidden md:flex items-center gap-2">
              {/* v0.11.55 — LanguageSelector lifted OUT of the guest-only
                  branch. v0.11.54 placed it inside the `user && profile ?
                  ... : ...` else-branch, which meant logged-in users on
                  desktop never saw a way to switch language. Rendered here
                  unconditionally so it's always visible to every user. */}
              {/* v0.11.87 — site-wide search (songs + creators). */}
              <NavSearch />
              {/* v0.11.90 (U-6) — "?" reopens the page guide. */}
              <PageGuideButton />
              <LanguageSelector />
              {user && profile ? (
                <>
                  {/* Upload button */}
                  <Link href="/songs/new" className="btn-cyan text-sm px-4 py-2 rounded-lg">
                    <Upload className="w-3.5 h-3.5" />
                    {t('nav.upload_song')}
                  </Link>

                  {/* User menu — v0.11.88: moved to <UserMenu> (C-3). */}
                  <UserMenu
                    profile={profile}
                    authLinks={authLinks}
                    open={userMenuOpen}
                    onToggle={() => setUserMenuOpen(!userMenuOpen)}
                    onClose={() => setUserMenuOpen(false)}
                    onLogout={handleLogout}
                    hasAnyUnread={hasAnyUnread}
                    unreadTotal={msgCount + notifCount}
                  />
                </>
              ) : (
                <>
                  <Link
                    href="/?auth=login"
                    className="btn-ghost text-sm px-4 py-2 rounded-lg"
                  >
                    {t('nav.login')}
                  </Link>
                  <Link
                    href="/?auth=register"
                    className="btn-cyan text-sm px-4 py-2 rounded-lg"
                  >
                    {t('nav.register_free')}
                  </Link>
                </>
              )}
            </div>

            {/* Mobile: search + hamburger. v0.11.87 — NavSearch sits next
                to the hamburger so search is one tap away on phones too
                (the desktop cluster above is hidden below md). */}
            <div className="md:hidden flex items-center gap-1">
              <NavSearch />
              <PageGuideButton />
              <button
                type="button"
                onClick={() => setMobileOpen(!mobileOpen)}
                aria-expanded={mobileOpen}
                aria-controls="mobile-nav-menu"
                aria-label={mobileOpen ? t('nav.close_menu') : t('nav.open_menu')}
                className="p-2 rounded-lg relative"
                style={{ color: 'var(--text-secondary)' }}
              >
                {mobileOpen
                  ? <X className="w-6 h-6" aria-hidden="true" />
                  : <Menu className="w-6 h-6" aria-hidden="true" />}
                {/* Unread dot — also surfaces on the hamburger icon when the
                    user menu is collapsed, so notifications aren't hidden
                    behind a closed tray on mobile.
                    v0.11.57 — `top-1 left-1` → `top-1 start-1`. In RTL the
                    hamburger button sits at the LEFT edge of the navbar
                    (because the logo is first in source order and flex flips
                    visually), and `start-1` resolves to `left: 0.25rem` —
                    the dot ends up at the top-left of the button, near the
                    screen edge, visible at a glance. In LTR the button is
                    at the RIGHT edge and `start-1` resolves to `right`
                    (relative to the button) — top-right corner, still the
                    natural place for a notification dot. */}
                {hasAnyUnread && !mobileOpen && (
                  <span
                    aria-hidden="true"
                    className="absolute top-1 start-1 w-2 h-2 rounded-full"
                    style={{
                      background: 'var(--cyan)',
                      boxShadow: '0 0 8px rgba(0,229,255,0.7)',
                    }}
                  />
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile menu — v0.11.88: moved to <MobileNavMenu> (C-3). */}
        {mobileOpen && (
          <MobileNavMenu
            navLinks={navLinks}
            authLinks={authLinks}
            signedIn={!!(user && profile)}
            onClose={() => setMobileOpen(false)}
            onLogout={handleLogout}
          />
        )}
      </div>
    </header>
  )
}
