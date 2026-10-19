'use client'

import { usePathname } from 'next/navigation'
import { HelpCircle } from 'lucide-react'
import { useTranslation } from '@/i18n/I18nProvider'
import { guideKeyForPath, OPEN_GUIDE_EVENT } from '@/lib/pageGuides'

/**
 * src/c/lay/PageGuideButton.tsx  (v0.11.90 — status-board U-6)
 *
 * The "?" in the Navbar: opens the current page's guide (<PageGuide>)
 * at any time — also after it was seen, or after first-visit guides
 * were turned off. Hidden on pages without a guide. Talks to
 * <PageGuide> through a window event, so neither has to own the other.
 */
export function PageGuideButton() {
  const { t } = useTranslation()
  const pathname = usePathname()
  if (!guideKeyForPath(pathname)) return null

  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event(OPEN_GUIDE_EVENT))}
      aria-haspopup="dialog"
      aria-label={t('guide.open_aria')}
      title={t('guide.open_aria')}
      className="p-2 rounded-lg transition-colors hover:bg-white/5"
      style={{ color: 'var(--text-secondary)' }}
    >
      <HelpCircle className="w-5 h-5" aria-hidden="true" />
    </button>
  )
}
