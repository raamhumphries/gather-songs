'use client'

import { useEffect, useId, useState } from 'react'
import { createPortal } from 'react-dom'
import FocusTrap from 'focus-trap-react'
import { HelpCircle, X } from 'lucide-react'
import { localizeContractDescription, localizeContractLabel } from '@/lib/constants'
import { CONTRACT_TYPES } from '@/lib/rightsRecord'
import { localePath } from '@/lib/seo'
import { useTranslation } from '@/i18n/I18nProvider'

/**
 * src/c/deals/ContractTypesHelp.tsx  (v0.11.125 — rights record R-1)
 *
 * The "?" next to every contract-type choice (operator: _"כשמשתמש בוחר
 * סוג חוזה לשיר צריך להיות לו קישור / פופאפ להסבר על סוגי החוזים ויעזור
 * לו לבחור במידה וירצה"_). Opens a short window: the type is a declared
 * intent, the five types in one sentence each, and "help me choose" —
 * the questionnaire on /deals (new tab, so a half-filled form survives).
 *
 * A real dialog, like MobileFiltersDrawer: focus moves in and stays,
 * Escape and the backdrop close it, focus returns to the "?" button.
 * Rendered into <body> (a portal): the forms sit inside `.glass` cards,
 * whose backdrop-filter would otherwise trap a `position: fixed` window
 * inside the card (§0.11.125-A).
 */
export function ContractTypesHelp() {
  const { t, locale } = useTranslation()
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
        aria-label={t('rights.help_open')}
        className="inline-flex items-center justify-center w-8 h-8 rounded-full text-cyan-300 hover:text-cyan-100 hover:bg-white/5"
      >
        <HelpCircle className="w-5 h-5" aria-hidden="true" />
      </button>

      {open && createPortal(
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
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
              className="relative w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 max-h-[85vh] overflow-y-auto"
              style={{ background: 'rgba(12,12,20,0.98)', border: '1px solid rgba(255,255,255,0.08)' }}
            >
              <div className="flex items-center justify-between gap-3 mb-3">
                <h2 id={titleId} tabIndex={-1} className="font-semibold text-white">{t('rights.help_title')}</h2>
                <button type="button" onClick={() => setOpen(false)} className="btn-ghost p-2" aria-label={t('common.close')}>
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>
              <p className="text-sm text-white/70 leading-relaxed mb-4">{t('rights.help_intro')}</p>
              <ul className="space-y-3">
                {CONTRACT_TYPES.map((k) => (
                  <li key={k} className="rounded-xl border border-white/10 p-3">
                    <p className="text-sm font-medium text-white">{localizeContractLabel(k, locale)}</p>
                    <p className="text-xs text-white/65 mt-0.5">{localizeContractDescription(k, locale)}</p>
                    <a
                      href={localePath(`/deals#contract-${k.toLowerCase()}`, locale)}
                      target="_blank"
                      rel="noopener"
                      className="inline-block mt-1 text-xs underline underline-offset-2 text-cyan-300 hover:text-cyan-100"
                    >
                      {t('rights.help_more')}
                    </a>
                  </li>
                ))}
              </ul>
              <a
                href={localePath('/deals#builder', locale)}
                target="_blank"
                rel="noopener"
                className="btn-cyan w-full mt-5 inline-flex justify-center text-sm"
              >
                {t('rights.help_choose')}
              </a>
              <p className="text-xs text-white/50 mt-2 text-center">{t('rights.help_new_tab')}</p>
            </div>
          </FocusTrap>
        </div>,
        document.body,
      )}
    </>
  )
}
