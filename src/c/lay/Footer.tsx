import Link from 'next/link'
import { MicVocal, Heart } from 'lucide-react'
import { getServerT } from '@/i18n/serverT'
import { localePath } from '@/lib/seo'

/**
 * Footer — sits below every page. Server-rendered so its string content
 * comes through the dictionary at the same render pass as the page itself
 * (no flash of Hebrew text on language change).
 *
 * v0.11.56 — all visible strings routed through the i18n dictionary via
 * `getServerT()`. Keys live in the `footer.*` namespace plus a few
 * cross-section nav/common keys.
 *
 * v0.11.75 — every `<Link href="…">` resolved through `localePath` so a
 * user on `/en/...` clicking a footer link lands on the English version
 * of the target page. Server components can't use the `<LLink>` client
 * wrapper, so we call `localePath(href, locale)` manually on each link
 * (the array entries already carry canonical paths; the loop interpolates
 * the resolved href into `<Link>`).
 */
export async function Footer() {
  const { t, locale } = await getServerT()
  const year = new Date().getFullYear()

  const navLinks = [
    { href: '/songs',  label: t('nav.discover_songs') },
    { href: '/net',    label: t('nav.find_partners') },
    { href: '/map',    label: t('nav.creator_map') },
    { href: '/deals',  label: t('nav.contracts_guide') },
    { href: '/about',  label: t('footer.link_about') },
  ]

  const accountLinks = [
    { href: '/dash',      label: t('nav.my_area') },
    { href: '/songs/new', label: t('nav.upload_song') },
    { href: '/mine',      label: t('nav.my_songs') },
    { href: '/favs',      label: t('nav.saved') },
  ]

  const legalLinks = [
    { href: '/tos',     label: t('footer.link_tos') },
    { href: '/deals',   label: t('footer.link_contracts') },
    { href: '/contact', label: t('footer.link_contact') },
  ]

  // Copyright uses {year} placeholder — interpolate in JS (same simple
  // approach we use elsewhere; no ICU MessageFormat needed yet).
  const copyright = t('footer.copyright').replace('{year}', String(year))

  return (
    <footer
      className="border-t mt-20"
      style={{ borderColor: 'rgba(255,255,255,0.06)', background: 'rgba(0,0,0,0.3)' }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10">

          {/* Brand */}
          <div className="md:col-span-1">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center"
                style={{ background: 'linear-gradient(135deg, rgba(0,229,255,0.2), rgba(168,85,247,0.2))', border: '1px solid rgba(0,229,255,0.3)' }}>
                <MicVocal className="w-4 h-4" style={{ color: 'var(--cyan)' }} />
              </div>
              <span className="font-bold text-lg" lang="en">
                Gather <span style={{ color: 'var(--cyan)' }}>Songs</span>
              </span>
              {/* BETA pill mirrors the navbar — same styling so the status is
                  consistent wherever the brand appears. The "BETA" word is
                  intentionally not localized (it's a recognized status pill
                  in the same way other product wordmarks are kept as-is). */}
              <span
                className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[9px] font-extrabold leading-none"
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
            </div>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {t('footer.brand_blurb')}
            </p>
            <p className="text-xs mt-3 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              {t('footer.beta_note')}
            </p>
          </div>

          {/* Navigation */}
          <div>
            <h4 className="font-semibold mb-4 text-sm" style={{ color: 'var(--text-primary)' }}>
              {t('footer.section_nav')}
            </h4>
            <ul className="space-y-2">
              {navLinks.map(link => (
                <li key={link.href}>
                  <Link href={localePath(link.href, locale)} className="text-sm transition-colors hover:text-white"
                    style={{ color: 'var(--text-secondary)' }}>
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Account */}
          <div>
            <h4 className="font-semibold mb-4 text-sm" style={{ color: 'var(--text-primary)' }}>
              {t('footer.section_account')}
            </h4>
            <ul className="space-y-2">
              {accountLinks.map(link => (
                <li key={link.href}>
                  <Link href={localePath(link.href, locale)} className="text-sm transition-colors hover:text-white"
                    style={{ color: 'var(--text-secondary)' }}>
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Legal */}
          <div>
            <h4 className="font-semibold mb-4 text-sm" style={{ color: 'var(--text-primary)' }}>
              {t('footer.section_legal')}
            </h4>
            <ul className="space-y-2">
              {legalLinks.map(link => (
                <li key={link.href}>
                  <Link href={localePath(link.href, locale)} className="text-sm transition-colors hover:text-white"
                    style={{ color: 'var(--text-secondary)' }}>
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div
          className="mt-10 pt-8 flex flex-col sm:flex-row items-center justify-between gap-4"
          style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}
        >
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
            {copyright}
          </p>
          <p className="text-sm flex items-center gap-1" style={{ color: 'var(--text-muted)' }}>
            {t('footer.made_in_israel_prefix')}{' '}
            <Heart className="w-3 h-3 text-red-400 mx-0.5" />{' '}
            {t('footer.made_in_israel_suffix')}
          </p>
        </div>
      </div>
    </footer>
  )
}
