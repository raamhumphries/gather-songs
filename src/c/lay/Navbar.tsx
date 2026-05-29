'use client'

import Link from 'next/link'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  Music2, Menu, X, Upload, LayoutDashboard,
  Map, BookOpen, LogOut, Heart, MessageCircle,
  User as UserIcon, ChevronDown, MicVocal, Users
} from 'lucide-react'
import { createClient } from '@/lib/sb/client'
import { cn } from '@/lib/utils'
import type { User } from '@supabase/supabase-js'
import type { Profile } from '@/t/database'

interface NavbarProps {
  user: User | null
  profile: Pick<Profile, 'id' | 'username' | 'display_name' | 'avatar_url'> | null
}

export function Navbar({ user, profile }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const router = useRouter()
  const supabase = createClient()

  async function handleLogout() {
    await supabase.auth.signOut()
    router.push('/')
    router.refresh()
    setUserMenuOpen(false)
    setMobileOpen(false)
  }

  const navLinks = [
    { href: '/songs',     label: 'גלה שירים',    icon: Music2 },
    { href: '/net',   label: 'חפש שותפים',   icon: Users },
    { href: '/map',       label: 'מפת יוצרים',   icon: Map },
    { href: '/deals', label: 'מדריך חוזים',  icon: BookOpen },
  ]

  const authLinks = [
    { href: '/dash',    label: 'אזור אישי',    icon: LayoutDashboard },
    { href: '/mine',     label: 'השירים שלי',   icon: Music2 },
    { href: '/write',  label: 'כתיבת שירים',  icon: MicVocal },
    { href: '/favs',        label: 'שמורים',       icon: Heart },
    { href: '/inbox',     label: 'הודעות',       icon: MessageCircle },
  ]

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
              <span className="font-bold text-lg tracking-tight" style={{ color: 'var(--text-primary)' }}>
                Gather <span style={{ color: 'var(--cyan)' }}>Songs</span>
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
              {user && profile ? (
                <>
                  {/* Upload button */}
                  <Link href="/songs/new" className="btn-cyan text-sm px-4 py-2 rounded-lg">
                    <Upload className="w-3.5 h-3.5" />
                    העלה שיר
                  </Link>

                  {/* User menu */}
                  <div className="relative">
                    <button
                      onClick={() => setUserMenuOpen(!userMenuOpen)}
                      className="flex items-center gap-2 px-3 py-2 rounded-lg transition-all duration-150"
                      style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}
                    >
                      {profile.avatar_url ? (
                        <img src={profile.avatar_url} alt="" className="w-6 h-6 rounded-full object-cover" />
                      ) : (
                        <div className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold"
                          style={{ background: 'var(--violet-dim)', color: 'var(--violet)' }}>
                          {(profile.display_name || profile.username || 'U')[0]}
                        </div>
                      )}
                      <span className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                        {profile.display_name || profile.username}
                      </span>
                      <ChevronDown className="w-3.5 h-3.5" style={{ color: 'var(--text-muted)' }} />
                    </button>

                    {/* Dropdown */}
                    {userMenuOpen && (
                      <div
                        className="absolute left-0 top-full mt-2 w-52 rounded-xl overflow-hidden z-50"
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
                            {link.label}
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
                            הפרופיל שלי
                          </Link>
                          <button
                            onClick={handleLogout}
                            className="w-full flex items-center gap-3 px-4 py-3 text-sm transition-colors"
                            style={{ color: 'var(--text-secondary)' }}
                            onMouseEnter={e => (e.currentTarget.style.background = 'rgba(255,80,80,0.08)', e.currentTarget.style.color = '#FF5050')}
                            onMouseLeave={e => (e.currentTarget.style.background = 'transparent', e.currentTarget.style.color = 'var(--text-secondary)')}
                          >
                            <LogOut className="w-4 h-4" />
                            התנתקות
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
                    כניסה
                  </Link>
                  <Link
                    href="/?auth=register"
                    className="btn-cyan text-sm px-4 py-2 rounded-lg"
                  >
                    הצטרפות חינם
                  </Link>
                </>
              )}
            </div>

            {/* Mobile hamburger */}
            <button
              onClick={() => setMobileOpen(!mobileOpen)}
              className="md:hidden p-2 rounded-lg"
              style={{ color: 'var(--text-secondary)' }}
              aria-label="תפריט"
            >
              {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>

        {/* Mobile menu */}
        {mobileOpen && (
          <div
            className="md:hidden border-t"
            style={{ borderColor: 'rgba(255,255,255,0.06)', background: 'rgba(6,6,10,0.98)' }}
          >
            <div className="px-4 py-4 space-y-1">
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
                        {link.label}
                      </Link>
                    ))}
                    <Link
                      href="/songs/new"
                      onClick={() => setMobileOpen(false)}
                      className="flex items-center justify-center gap-2 w-full mt-3 py-3 rounded-xl text-base font-semibold"
                      style={{ background: 'var(--cyan-dim)', border: '1px solid rgba(0,229,255,0.3)', color: 'var(--cyan)' }}
                    >
                      <Upload className="w-5 h-5" />
                      העלה שיר
                    </Link>
                    <button
                      onClick={handleLogout}
                      className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-base font-medium mt-2"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      <LogOut className="w-5 h-5" />
                      התנתקות
                    </button>
                  </>
                ) : (
                  <div className="flex flex-col gap-2">
                    <Link
                      href="/?auth=login"
                      onClick={() => setMobileOpen(false)}
                      className="btn-ghost w-full text-center py-3 rounded-xl text-base"
                    >
                      כניסה
                    </Link>
                    <Link
                      href="/?auth=register"
                      onClick={() => setMobileOpen(false)}
                      className="btn-cyan w-full text-center py-3 rounded-xl text-base"
                    >
                      הצטרפות חינם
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
