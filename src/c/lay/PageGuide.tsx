'use client'

// ============================================================
// PageGuide (v0.11.90 — status-board U-6)
//
// The short "what's on this page, and what can I do here" popup.
// Mounted once in the root layout; it follows the current path.
//
// Behaviour:
//   • Opens by itself the FIRST time a browser visits a page that has
//     a guide (src/lib/pageGuides.ts), after a short delay so the page
//     paints first. Never while the sign-in modal is open (?auth=…).
//   • "Got it" closes it and remembers the page as seen.
//   • "Don't show these when I open pages" turns auto-open off for
//     every page — the "?" button in the Navbar (<PageGuideButton>)
//     still opens the current page's guide on demand.
//   • Remembered in localStorage, per browser; storage that is blocked
//     (private mode) just means the guide may show again.
//
// Dialog mechanics mirror NavSearch: FocusTrap (focus starts on "Got
// it"), Escape and backdrop click close, focus returns to where it was.
// Phone: a sheet from the bottom; desktop: a small centred card.
// Rendered only after mount — crawlers and the server HTML never see it.
// ============================================================

import { useEffect, useRef, useState, useId } from 'react'
import { usePathname } from 'next/navigation'
import FocusTrap from 'focus-trap-react'
import { X, Lightbulb } from 'lucide-react'
import { useTranslation } from '@/i18n/I18nProvider'
import {
  GUIDE_POINTS,
  OPEN_GUIDE_EVENT,
  guideKeyForPath,
  loadGuideState,
  saveGuideState,
  shouldAutoOpen,
  markSeen,
  turnOff,
  type GuideKey,
} from '@/lib/pageGuides'

/** Delay before a first-visit guide opens, so the page renders first. */
export const GUIDE_OPEN_DELAY_MS = 700

function browserStorage() {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

export function PageGuide() {
  const { t } = useTranslation()
  const pathname = usePathname()
  const key = guideKeyForPath(pathname)
  const [openKey, setOpenKey] = useState<GuideKey | null>(null)
  const gotItRef = useRef<HTMLButtonElement>(null)
  const titleId = `${useId()}-guide-title`

  // First visit → open after a short delay. Re-evaluated on navigation.
  useEffect(() => {
    setOpenKey(null)
    if (!key) return
    if (new URLSearchParams(window.location.search).has('auth')) return
    if (!shouldAutoOpen(loadGuideState(browserStorage()), key)) return
    const timer = setTimeout(() => setOpenKey(key), GUIDE_OPEN_DELAY_MS)
    return () => clearTimeout(timer)
  }, [key])

  // The Navbar "?" asks for the current page's guide, seen or not.
  useEffect(() => {
    const open = () => { if (key) setOpenKey(key) }
    window.addEventListener(OPEN_GUIDE_EVENT, open)
    return () => window.removeEventListener(OPEN_GUIDE_EVENT, open)
  }, [key])

  // Escape closes (FocusTrap also handles it; this is the fallback).
  useEffect(() => {
    if (!openKey) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openKey])

  function close() {
    if (!openKey) return
    const storage = browserStorage()
    saveGuideState(storage, markSeen(loadGuideState(storage), openKey))
    setOpenKey(null)
  }

  function closeAndTurnOff() {
    if (!openKey) return
    const storage = browserStorage()
    saveGuideState(storage, turnOff(markSeen(loadGuideState(storage), openKey)))
    setOpenKey(null)
  }

  if (!openKey) return null
  const points = Array.from({ length: GUIDE_POINTS[openKey] }, (_, i) => t(`guide.${openKey}.do${i + 1}`))

  return (
    <>
      <div className="fixed inset-0 z-[60] bg-black/50 backdrop-blur-[2px]" aria-hidden="true" />
      <FocusTrap
        focusTrapOptions={{
          escapeDeactivates: () => { close(); return true },
          allowOutsideClick: true,
          initialFocus: () => gotItRef.current ?? false,
        }}
      >
        {/* Click outside the card (on this full-screen layer) closes. */}
        <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center sm:p-4" onClick={close}>
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            className="w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl p-5 sm:p-6 animate-fade-in"
            style={{
              background: 'rgba(10, 10, 18, 0.97)',
              border: '1px solid rgba(255,255,255,0.1)',
              boxShadow: '0 24px 80px rgba(0,0,0,0.7), inset 0 1px 0 rgba(255,255,255,0.07)',
            }}
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <span
                className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
                style={{ background: 'var(--cyan-dim)', border: '1px solid rgba(0,229,255,0.25)' }}
                aria-hidden="true"
              >
                <Lightbulb className="w-4 h-4" style={{ color: 'var(--cyan)' }} />
              </span>
              <div className="flex-1 min-w-0">
                <h2 id={titleId} className="text-lg font-bold text-white">{t(`guide.${openKey}.title`)}</h2>
                <p className="text-sm text-white/75 mt-1 leading-relaxed">{t(`guide.${openKey}.what`)}</p>
              </div>
              <button
                type="button"
                onClick={close}
                aria-label={t('guide.close')}
                className="p-1.5 rounded-lg text-white/50 hover:text-white hover:bg-white/5 transition-colors"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {points.length > 0 && (
              <div className="mt-4">
                <p className="text-xs font-semibold text-white/50 mb-2">{t('guide.do_heading')}</p>
                <ul className="space-y-1.5">
                  {points.map(point => (
                    <li key={point} className="flex items-start gap-2 text-sm text-white/85">
                      <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-cyan-400 flex-shrink-0" aria-hidden="true" />
                      {point}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="mt-5 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3">
              <button
                type="button"
                onClick={closeAndTurnOff}
                className="text-xs text-white/50 hover:text-white/80 underline-offset-2 hover:underline text-center sm:text-start"
              >
                {t('guide.turn_off')}
              </button>
              <button ref={gotItRef} type="button" onClick={close} className="btn-cyan text-sm px-6 py-2.5 rounded-xl">
                {t('guide.got_it')}
              </button>
            </div>
          </div>
        </div>
      </FocusTrap>
    </>
  )
}
