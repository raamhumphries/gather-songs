'use client'

import { useId } from 'react'
import { localizeContractDescription, localizeContractLabel } from '@/lib/constants'
import { CONTRACT_TYPES } from '@/lib/rightsRecord'
import { useTranslation } from '@/i18n/I18nProvider'
import type { ContractType } from '@/t/database'
import { ContractTypesHelp } from './ContractTypesHelp'

/**
 * src/c/deals/ContractTypePicker.tsx  (v0.11.125 — rights record R-1)
 *
 * The contract type as visible choices (the operator's rule for every
 * contract question: no drop-down lists — v0.11.88), each with its one
 * sentence, and a "?" that explains all five and links to the
 * questionnaire. Used by the upload form, the song edit form and the
 * profile editor (the default, which may also be "not chosen yet").
 */

interface ContractTypePickerProps {
  legend: string
  value: ContractType | null
  onChange: (value: ContractType | null) => void
  /** The person's default — that option says so. */
  defaultType?: ContractType | null
  /** Offer "not chosen yet" (the profile default only). */
  allowNone?: boolean
  /** A line under the choices (e.g. "filled in from your default"). */
  hint?: string | null
}

export function ContractTypePicker({ legend, value, onChange, defaultType = null, allowNone = false, hint }: ContractTypePickerProps) {
  const { t, locale } = useTranslation()
  const name = useId()
  const hintId = `${name}-hint`
  const options: (ContractType | null)[] = allowNone ? [...CONTRACT_TYPES, null] : [...CONTRACT_TYPES]

  return (
    <fieldset aria-describedby={hint ? hintId : undefined}>
      <legend className="flex items-center gap-1 text-sm text-white/65 mb-1">
        {legend}
        <ContractTypesHelp />
      </legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {options.map((k) => {
          const checked = value === k
          return (
            <label
              key={k ?? 'none'}
              className={`flex items-start gap-3 rounded-xl border p-3 cursor-pointer transition-colors ${
                checked ? 'border-cyan-400/60 bg-cyan-400/10' : 'border-white/10 hover:border-white/25'
              }`}
            >
              <input
                type="radio"
                name={name}
                value={k ?? ''}
                checked={checked}
                onChange={() => onChange(k)}
                className="mt-1 accent-cyan-400"
              />
              <span className="min-w-0">
                <span className="flex flex-wrap items-center gap-x-2 text-sm font-medium text-white">
                  {k ? localizeContractLabel(k, locale) : t('rights.none')}
                  {k && k === defaultType && (
                    <span className="text-[11px] font-normal rounded-full px-2 py-0.5 bg-violet-400/20 text-violet-100">
                      {t('rights.your_default')}
                    </span>
                  )}
                </span>
                <span className="block text-xs text-white/60 mt-0.5">
                  {k ? localizeContractDescription(k, locale) : t('rights.none_desc')}
                </span>
              </span>
            </label>
          )
        })}
      </div>
      {hint && <p id={hintId} className="text-xs text-white/60 mt-2">{hint}</p>}
    </fieldset>
  )
}
