'use client'

import { useId, useState } from 'react'
import { AlertTriangle, Copy, Printer, RotateCcw } from 'lucide-react'
import { localizeContractDescription, localizeContractLabel } from '@/lib/constants'
import { useTranslation } from '@/i18n/I18nProvider'
import type { LocaleCode } from '@/i18n/config'
import {
  GENERAL_NOTE_MAX, clauseText, contractClauses, contractWarnings, deriveContractType, notesForClause,
  type ContractDraft,
} from '@/lib/contractBuilder'

/**
 * src/c/deals/BuilderSummary.tsx  (v0.11.111 — K-1)
 *
 * The live summary next to (on phones: under) the questionnaire (§3.4):
 * the type and its one-line meaning, the background note, one plain
 * sentence per answer with its notes, the creator's own terms, warnings
 * on risky combinations, and copy / print / start over.
 */

type T = (key: string) => string

// v0.11.120 — moved to src/lib/contractBuilder.ts (the song page's server
// AgreementView uses it too); re-exported for existing callers.
export { clauseText }

/** The same summary as plain text, for "copy". */
export function summaryText(draft: ContractDraft, t: T, locale: LocaleCode): string {
  const type = deriveContractType(draft.answers)
  const custom = draft.terms.filter((x) => x.title.trim() || x.details.trim())
  const lines: string[] = [
    `${t('builder.summary_type')}: ${localizeContractLabel(type, locale)}${custom.length ? ` ${t('builder.custom_marker')}` : ''}`,
    localizeContractDescription(type, locale),
  ]
  if (draft.generalNote.trim()) lines.push('', `${t('builder.general_note')}:`, draft.generalNote.trim())
  lines.push('', `${t('builder.clauses_heading')}:`)
  for (const c of contractClauses(draft.answers)) {
    lines.push(`• ${clauseText(c, t)}`)
    for (const n of notesForClause(c, draft.notes)) lines.push(`  ↳ ${n}`)
  }
  if (custom.length) {
    lines.push('', `${t('builder.custom_heading')}:`)
    for (const x of custom) lines.push(`• ${x.title.trim() || t('builder.untitled_term')}${x.details.trim() ? ` — ${x.details.trim()}` : ''}`)
  }
  const warnings = contractWarnings(draft.answers)
  if (warnings.length) {
    lines.push('', `${t('builder.warnings_heading')}:`)
    for (const w of warnings) lines.push(`! ${t(`builder.warn.${w}`)}`)
  }
  lines.push('', t('builder.disclaimer'))
  return lines.join('\n')
}

interface BuilderSummaryProps {
  draft: ContractDraft
  onGeneralNote: (text: string) => void
  onReset: () => void
}

export function BuilderSummary({ draft, onGeneralNote, onReset }: BuilderSummaryProps) {
  const { t, locale } = useTranslation()
  const base = useId()
  const [status, setStatus] = useState<'' | 'copied' | 'failed'>('')
  const type = deriveContractType(draft.answers)
  const clauses = contractClauses(draft.answers)
  const warnings = contractWarnings(draft.answers)
  const custom = draft.terms.filter((x) => x.title.trim() || x.details.trim())

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(summaryText(draft, t, locale))
      setStatus('copied')
    } catch {
      setStatus('failed')
    }
  }

  return (
    <section aria-labelledby={`${base}-h`} className="glass rounded-2xl p-5 space-y-4 border border-violet-400/25">
      <h3 id={`${base}-h`} className="text-sm text-white/60">{t('builder.summary_heading')}</h3>

      {/* The type updates as answers change; screen readers hear it. */}
      <div aria-live="polite">
        <p className="text-xs text-white/55">{t('builder.summary_type')}</p>
        <p className="text-xl font-bold text-white">
          {localizeContractLabel(type, locale)}
          {custom.length > 0 && <span className="ms-2 text-xs font-medium text-amber-200">{t('builder.custom_marker')}</span>}
        </p>
        <p className="text-sm text-violet-100/85">{localizeContractDescription(type, locale)}</p>
      </div>

      <div className="print:hidden">
        <label htmlFor={`${base}-note`} className="block text-xs text-white/60 mb-1">{t('builder.general_note')}</label>
        <textarea
          id={`${base}-note`}
          value={draft.generalNote}
          maxLength={GENERAL_NOTE_MAX}
          rows={2}
          onChange={(e) => onGeneralNote(e.target.value)}
          className="w-full rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2 text-sm text-white focus:outline-none focus-visible:border-cyan-400/60"
        />
      </div>
      {draft.generalNote.trim() && (
        <p className="hidden print:block text-sm whitespace-pre-line">{draft.generalNote.trim()}</p>
      )}

      <div>
        <h4 className="text-xs text-white/55 mb-1.5">{t('builder.clauses_heading')}</h4>
        <ul className="space-y-1.5 text-sm text-white/85 list-disc ps-5">
          {clauses.map((c) => (
            <li key={c.id}>
              {clauseText(c, t)}
              {notesForClause(c, draft.notes).map((n, i) => (
                <p key={i} className="text-xs text-white/60 whitespace-pre-line mt-0.5">↳ {n}</p>
              ))}
            </li>
          ))}
        </ul>
      </div>

      {custom.length > 0 && (
        <div>
          <h4 className="text-xs text-amber-200/90 mb-1.5">{t('builder.custom_heading')}</h4>
          <ul className="space-y-1.5 text-sm text-white/85 list-disc ps-5">
            {custom.map((x) => (
              <li key={x.id}>
                <span className="font-semibold">{x.title.trim() || t('builder.untitled_term')}</span>
                {x.details.trim() && <p className="text-white/70 whitespace-pre-line">{x.details.trim()}</p>}
              </li>
            ))}
          </ul>
        </div>
      )}

      {warnings.length > 0 && (
        <div className="rounded-xl bg-red-500/10 border border-red-500/25 p-3 space-y-1.5">
          <h4 className="text-xs font-semibold text-red-200">{t('builder.warnings_heading')}</h4>
          {warnings.map((w) => (
            <p key={w} className="flex items-start gap-2 text-sm text-red-200">
              <AlertTriangle className="w-4 h-4 flex-none mt-0.5" aria-hidden="true" />
              {t(`builder.warn.${w}`)}
            </p>
          ))}
        </div>
      )}

      <p className="text-xs text-white/55">{t('builder.disclaimer')}</p>

      <div className="flex flex-wrap gap-2 print:hidden">
        <button type="button" onClick={copy} className="btn-ghost inline-flex items-center gap-1.5 text-sm min-h-[40px]">
          <Copy className="w-4 h-4" aria-hidden="true" />
          {t('builder.copy')}
        </button>
        <button type="button" onClick={() => window.print()} className="btn-ghost inline-flex items-center gap-1.5 text-sm min-h-[40px]">
          <Printer className="w-4 h-4" aria-hidden="true" />
          {t('builder.print')}
        </button>
        <button type="button" onClick={onReset} className="btn-ghost inline-flex items-center gap-1.5 text-sm min-h-[40px]">
          <RotateCcw className="w-4 h-4" aria-hidden="true" />
          {t('builder.reset')}
        </button>
      </div>
      <p role="status" className="text-xs text-cyan-200 min-h-[1em] print:hidden">
        {status === 'copied' ? t('builder.copied') : status === 'failed' ? t('builder.copy_failed') : ''}
      </p>
    </section>
  )
}
