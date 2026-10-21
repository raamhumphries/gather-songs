'use client'

import { useEffect, useId, useState } from 'react'
import FocusTrap from 'focus-trap-react'
import { SlidersHorizontal, X } from 'lucide-react'
import { useTranslation } from '@/i18n/I18nProvider'

/**
 * src/c/ui/MobileFiltersDrawer.tsx  (v0.11.117)
 *
 * A "Filter" button that opens the page's filters as a bottom sheet on
 * phones and tablets (below `lg`, where the filters sidebar is hidden).
 * First used on /net, whose filters had no way in on a phone.
 *
 * A real dialog: focus moves in and stays in, Escape and the backdrop
 * close it, focus returns to the button, the page behind does not
 * scroll. Filters soft-navigate, so the sheet stays open while `count`
 * updates; "Show results" closes it.
 */

interface MobileFiltersDrawerProps {
  /** Results for the current filters (the "Show results (n)" button). */
  count: number
  /** How many filters are on — shown on the button when > 0. */
  activeCount?: number
  children: React.ReactNode
}

export function MobileFiltersDrawer({ count, activeCount = 0, children }: MobileFiltersDrawerProps) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const titleId = useId()

  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = prev }
  }, [open])

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="lg:hidden btn-ghost inline-flex items-center gap-2 text-sm min-h-[40px]"
      >
        <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
        {t('common.filter')}
        {activeCount > 0 && (
          <span className="min-w-[1.25rem] h-5 px-1.5 rounded-full bg-violet-400/25 text-violet-100 text-xs font-semibold inline-flex items-center justify-center">
            {activeCount}
            <span className="sr-only"> {t('common.filters_active')}</span>
          </span>
        )}
      </button>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setOpen(false)} aria-hidden="true" />
          <FocusTrap
            focusTrapOptions={{
              escapeDeactivates: () => { setOpen(false); return true },
              allowOutsideClick: true,
              fallbackFocus: () => document.getElementById(titleId) ?? document.body,
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby={titleId}
              className="absolute bottom-0 inset-x-0 rounded-t-3xl p-6 max-h-[85vh] overflow-y-auto"
              style={{ background: 'rgba(12,12,20,0.98)', border: '1px solid rgba(255,255,255,0.08)' }}
            >
              <div className="flex items-center justify-between mb-6">
                <h2 id={titleId} className="font-semibold text-white">{t('songs.mobile_filters_title')}</h2>
                <button type="button" onClick={() => setOpen(false)} className="btn-ghost p-2" aria-label={t('common.close')}>
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>
              {children}
              <button type="button" onClick={() => setOpen(false)} className="btn-cyan w-full mt-6">
                {t('songs.show_results_count').replace('{count}', String(count))}
              </button>
            </div>
          </FocusTrap>
        </div>
      )}
    </>
  )
}
