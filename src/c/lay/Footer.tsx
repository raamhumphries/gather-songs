import Link from 'next/link'
import { MicVocal, Heart } from 'lucide-react'

export function Footer() {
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
              <span className="font-bold text-lg">
                Gather <span style={{ color: 'var(--cyan)' }}>Songs</span>
              </span>
              {/* BETA pill mirrors the navbar — same styling so the status is
                  consistent wherever the brand appears. */}
              <span
                className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[9px] font-extrabold leading-none"
                style={{
                  background: 'linear-gradient(135deg, rgba(0,229,255,0.18), rgba(168,85,247,0.18))',
                  border: '1px solid rgba(0,229,255,0.35)',
                  color: 'var(--cyan)',
                  letterSpacing: '0.12em',
                }}
              >
                BETA
              </span>
            </div>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              פלטפורמת יוצרי המוזיקה הישראלית. שתפו שירים, מצאו שותפים, בנו קריירה.
            </p>
            <p className="text-xs mt-3 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              האתר בגרסת BETA — פיצ&apos;רים, ממשק ותהליכים עשויים להשתנות. תודה על הסבלנות וההשתתפות.
            </p>
          </div>

          {/* Navigation */}
          <div>
            <h4 className="font-semibold mb-4 text-sm" style={{ color: 'var(--text-primary)' }}>ניווט</h4>
            <ul className="space-y-2">
              {[
                { href: '/songs', label: 'גלה שירים' },
                { href: '/net', label: 'חפש שותפים' },
                { href: '/map', label: 'מפת יוצרים' },
                { href: '/deals', label: 'מדריך חוזים' },
                { href: '/about', label: 'אודות' },
              ].map(link => (
                <li key={link.href}>
                  <Link href={link.href} className="text-sm transition-colors hover:text-white"
                    style={{ color: 'var(--text-secondary)' }}>
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Account */}
          <div>
            <h4 className="font-semibold mb-4 text-sm" style={{ color: 'var(--text-primary)' }}>החשבון שלך</h4>
            <ul className="space-y-2">
              {[
                { href: '/dash', label: 'אזור אישי' },
                { href: '/songs/new', label: 'העלה שיר' },
                { href: '/mine', label: 'השירים שלי' },
                { href: '/favs', label: 'שמורים' },
              ].map(link => (
                <li key={link.href}>
                  <Link href={link.href} className="text-sm transition-colors hover:text-white"
                    style={{ color: 'var(--text-secondary)' }}>
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Legal */}
          <div>
            <h4 className="font-semibold mb-4 text-sm" style={{ color: 'var(--text-primary)' }}>משפטי</h4>
            <ul className="space-y-2">
              {[
                { href: '/tos', label: 'תנאי שימוש' },
                { href: '/deals', label: 'סוגי חוזים' },
                { href: '/contact', label: 'צרו קשר' },
              ].map(link => (
                <li key={link.href}>
                  <Link href={link.href} className="text-sm transition-colors hover:text-white"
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
            © {new Date().getFullYear()} Gather Songs. כל הזכויות שמורות.
          </p>
          <p className="text-sm flex items-center gap-1" style={{ color: 'var(--text-muted)' }}>
            נבנה עם <Heart className="w-3 h-3 text-red-400 mx-0.5" /> בישראל
          </p>
        </div>
      </div>
    </footer>
  )
}
