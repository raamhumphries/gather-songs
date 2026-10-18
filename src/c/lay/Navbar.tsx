'use client'

import { LLink as Link } from '@/c/ui/LLink'
import { useState, useEffect, useMemo } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import {
  Music2, Menu, X, Upload, LayoutDashboard,
  Map, BookOpen, LogOut, Heart, MessageCircle,
  User as UserIcon, ChevronDown, MicVocal, Users
} from 'lucide-react'
import { createClient } from '@/lib/sb/client'
import type { User } from '@supabase/supabase-js'
import type { Profile } from '@/t/database'
import { LanguageSelector } from '@/i18n/LanguageSelector'
import { useTranslation } from '@/i18n/I18nProvider'
import { localePath } from '@/lib/seo'
import { NavSearch } from '@/c/search/NavSearch'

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
  const navLinks = [
    { href: '/songs',     label: t('nav.discover_songs'),  icon: Music2 },
    { href: '/net',       label: t('nav.find_partners'),   icon: Users },
    { href: '/map',       label: t('nav.creator_map'),     icon: Map },
    { href: '/deals',     label: t('nav.contracts_guide'), icon: BookOpen },
  ]

  // Each auth link can carry an unread badge value. `badge` is computed
  // (rather than baked into the constant) so the realtime state above flows
  // through every render of the menu. v0.11.56 — labels routed through t().
  const authLinks = [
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
              <LanguageSelector />
              {user && profile ? (
                <>
                  {/* Upload button */}
                  <Link href="/songs/new" className="btn-cyan text-sm px-4 py-2 rounded-lg">
                    <Upload className="w-3.5 h-3.5" />
                    {t('nav.upload_song')}
                  </Link>

                  {/* User menu */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setUserMenuOpen(!userMenuOpen)}
                      aria-haspopup="menu"
                      aria-expanded={userMenuOpen}
                      aria-controls="user-menu-dropdown"
                      aria-label={
                        hasAnyUnread
                          ? t('a11y.user_menu_with_updates').replace(
                              '{count}',
                              String(msgCount + notifCount)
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
                    {userMenuOpen && (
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
                            onClick={() => setUserMenuOpen(false)}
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
                            onClick={() => setUserMenuOpen(false)}
                            className="flex items-center gap-3 px-4 py-3 text-sm transition-colors"
                            style={{ color: 'var(--text-secondary)' }}
                            onMouseEnter={e => (e.currentTarget.style.background = 'var(--surface-hover)', e.currentTarget.style.color = 'var(--text-primary)')}
                            onMouseLeave={e => (e.currentTarget.style.background = 'transparent', e.currentTarget.style.color = 'var(--text-secondary)')}
                          >
                            <UserIcon className="w-4 h-4" />
                            {t('nav.my_profile')}
                          </Link>
                          <button
                            onClick={handleLogout}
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

        {/* Mobile menu */}
        {mobileOpen && (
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
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-3 px-4 py-3 rounded-xl text-base font-medium transition-colors"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  <link.icon className="w-5 h-5" />
                  {link.label}
                </Link>
              ))}

              <div style={{ borderTop: '1px solid var(--border)', paddingTop: '12px', marginTop: '12px' }}>
                {user && profile ? (
                  <>
                    {authLinks.map(link => (
                      <Link
                        key={link.href}
                        href={link.href}
                        onClick={() => setMobileOpen(false)}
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
                      onClick={() => setMobileOpen(false)}
                      className="flex items-center justify-center gap-2 w-full mt-3 py-3 rounded-xl text-base font-semibold"
                      style={{ background: 'var(--cyan-dim)', border: '1px solid rgba(0,229,255,0.3)', color: 'var(--cyan)' }}
                    >
                      <Upload className="w-5 h-5" />
                      {t('nav.upload_song')}
                    </Link>
                    <button
                      onClick={handleLogout}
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
                      onClick={() => setMobileOpen(false)}
                      className="btn-ghost w-full text-center py-3 rounded-xl text-base"
                    >
                      {t('nav.login')}
                    </Link>
                    <Link
                      href="/?auth=register"
                      onClick={() => setMobileOpen(false)}
                      className="btn-cyan w-full text-center py-3 rounded-xl text-base"
                    >
                      {t('nav.register_free')}
                    </Link>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </header>
  )
}
