'use client'

import { useEffect, useState } from 'react'
import { Info, X } from 'lucide-react'
import { localePath } from '@/lib/seo'
import { useTranslation } from '@/i18n/I18nProvider'

/**
 * src/c/sng/ContractNamesNotice.tsx  (v0.11.110 — K-0, §0.11.110-A)
 *
 * One-time note on the dashboard for people who already have songs: the
 * contract types got clear names, and an old song may have been filed
 * under the old meaning of its letter. Dismissed once per browser
 * (localStorage); shown only until NOTICE_UNTIL, after which every song
 * was picked with the new names in front of its owner.
 */

export const CONTRACT_NOTICE_KEY = 'gs_contract_names_notice_v0_11_110'
const NOTICE_UNTIL = Date.UTC(2026, 11, 31)

export function ContractNamesNotice({ now }: { now?: number }) {
  const { t, locale } = useTranslation()
  const [show, setShow] = useState(false)

  useEffect(() => {
    // v0.11.139 (QA-1) — the clock is read here, not during render.
    if ((now ?? Date.now()) > NOTICE_UNTIL) return
    try {
      if (localStorage.getItem(CONTRACT_NOTICE_KEY)) return
    } catch { /* storage blocked → still show; dismiss just won't stick */ }
    setShow(true)
  }, [now])

  if (!show) return null

  const dismiss = () => {
    setShow(false)
    try { localStorage.setItem(CONTRACT_NOTICE_KEY, '1') } catch { /* */ }
  }

  return (
    <div role="note" className="glass rounded-2xl p-4 mb-6 flex items-start gap-3 border border-cyan-400/30">
      <Info className="w-5 h-5 text-cyan-300 flex-shrink-0 mt-0.5" aria-hidden="true" />
      <p className="flex-1 text-sm text-white/80 leading-relaxed">
        {t('dash.contract_names_notice')}{' '}
        <a href={localePath('/mine', locale)} className="underline underline-offset-2 text-cyan-300 hover:text-cyan-100">
          {t('dash.contract_names_mine')}
        </a>
        {' · '}
        <a href={localePath('/deals', locale)} className="underline underline-offset-2 text-cyan-300 hover:text-cyan-100">
          {t('dash.contract_names_guide')}
        </a>
      </p>
      <button type="button" onClick={dismiss} aria-label={t('common.close')} className="p-1 rounded text-white/60 hover:text-white">
        <X className="w-4 h-4" aria-hidden="true" />
      </button>
    </div>
  )
}
