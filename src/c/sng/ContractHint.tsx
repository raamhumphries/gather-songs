'use client'

import { localizeContractDescription } from '@/lib/constants'
import { localePath } from '@/lib/seo'
import { useTranslation } from '@/i18n/I18nProvider'
import type { ContractType } from '@/t/database'

/**
 * src/c/sng/ContractHint.tsx  (v0.11.110 — K-0)
 *
 * The line under the "contract type" select in the upload and edit forms:
 * what the chosen type means in one sentence, and a link to its card in
 * the /deals guide. The select points at it with `aria-describedby`.
 */
export function ContractHint({ id, value }: { id: string; value: ContractType }) {
  const { t, locale } = useTranslation()
  return (
    <p id={id} className="text-xs text-white/60 mt-1.5 leading-relaxed">
      {localizeContractDescription(value, locale)}{' '}
      <a
        href={localePath(`/deals#contract-${value.toLowerCase()}`, locale)}
        target="_blank"
        rel="noopener"
        className="underline underline-offset-2 text-cyan-300 hover:text-cyan-100"
      >
        {t('songpage.collab_what_contract')}
      </a>
    </p>
  )
}
