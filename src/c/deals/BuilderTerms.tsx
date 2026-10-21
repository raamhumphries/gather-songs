'use client'

import { useId } from 'react'
import { Trash2 } from 'lucide-react'
import { useTranslation } from '@/i18n/I18nProvider'
import { TERMS_MAX, TERM_DETAILS_MAX, TERM_TITLE_MAX, type CustomTerm } from '@/lib/contractBuilder'

/**
 * src/c/deals/BuilderTerms.tsx  (v0.11.111 — K-1)
 *
 * "Your own terms" at the end of the questionnaire: as many as wanted,
 * each a short title + details (§3.2). The only typed text in the
 * builder besides the notes.
 */

interface BuilderTermsProps {
  terms: CustomTerm[]
  onAdd: () => void
  onChange: (id: string, patch: Partial<Omit<CustomTerm, 'id'>>) => void
  onRemove: (id: string) => void
}

export function BuilderTerms({ terms, onAdd, onChange, onRemove }: BuilderTermsProps) {
  const { t } = useTranslation()
  const base = useId()
  return (
    <section aria-labelledby={`${base}-h`} className="pt-4">
      <h3 id={`${base}-h`} className="text-sm font-semibold text-white mb-2">{t('builder.terms_heading')}</h3>
      {terms.length > 0 && (
        <ul className="space-y-3 mb-3">
          {terms.map((term, i) => (
            <li key={term.id} className="rounded-xl border border-white/10 bg-white/[0.03] p-3 space-y-2">
              <div className="flex items-center gap-2">
                <label htmlFor={`${base}-t${i}`} className="sr-only">{t('builder.term_title')}</label>
                <input
                  id={`${base}-t${i}`}
                  value={term.title}
                  maxLength={TERM_TITLE_MAX}
                  placeholder={t('builder.term_title')}
                  onChange={(e) => onChange(term.id, { title: e.target.value })}
                  className="flex-1 min-w-0 rounded-lg bg-white/[0.04] border border-white/10 px-3 py-2 text-sm text-white placeholder-white/45 focus:outline-none focus-visible:border-cyan-400/60"
                />
                <button
                  type="button"
                  onClick={() => onRemove(term.id)}
                  aria-label={`${t('builder.term_remove')}: ${term.title || t('builder.untitled_term')}`}
                  className="p-2 rounded-lg text-white/60 hover:text-red-300"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
              <label htmlFor={`${base}-d${i}`} className="sr-only">{t('builder.term_details')}</label>
              <textarea
                id={`${base}-d${i}`}
                value={term.details}
                maxLength={TERM_DETAILS_MAX}
                rows={3}
                placeholder={t('builder.term_details')}
                onChange={(e) => onChange(term.id, { details: e.target.value })}
                className="w-full rounded-lg bg-white/[0.04] border border-white/10 px-3 py-2 text-sm text-white placeholder-white/45 focus:outline-none focus-visible:border-cyan-400/60"
              />
            </li>
          ))}
        </ul>
      )}
      {terms.length < TERMS_MAX ? (
        <button type="button" onClick={onAdd} className="text-sm text-cyan-300 hover:text-cyan-100 min-h-[40px]">
          {t('builder.term_add')}
        </button>
      ) : (
        <p className="text-xs text-white/55">{t('builder.terms_max').replace('{count}', String(TERMS_MAX))}</p>
      )}
    </section>
  )
}
