import Link from 'next/link'
import { AlertTriangle, FileSignature } from 'lucide-react'
import { localizeContractDescription, localizeContractLabel } from '@/lib/constants'
import type { LocaleCode } from '@/i18n/config'
import { localePath } from '@/lib/seo'
import { formatAbsoluteDateIL } from '@/lib/utils'
import {
  clauseText, contractClauses, contractWarnings, deriveContractType, notesForClause, type ContractDraft,
} from '@/lib/contractBuilder'

/**
 * src/c/deals/AgreementView.tsx  (v0.11.120 — contract builder K-2)
 *
 * The agreement saved on a song, read-only, in the song page's
 * "agreement" tab: the type and its meaning, the background note, one
 * sentence per answer with its notes, the owner's own terms, warnings,
 * when it was saved and the disclaimer. The owner gets "edit". The same
 * sentences as the builder's live summary (BuilderSummary).
 *
 * No hooks — rendered by the server song page with its `t`.
 */

interface AgreementViewProps {
  draft: ContractDraft
  updatedAt: string | null
  songId: string
  isOwner: boolean
  locale: LocaleCode
  t: (key: string) => string
}

export function AgreementView({ draft, updatedAt, songId, isOwner, locale, t }: AgreementViewProps) {
  const type = deriveContractType(draft.answers)
  const clauses = contractClauses(draft.answers)
  const warnings = contractWarnings(draft.answers)
  const custom = draft.terms.filter((x) => x.title.trim() || x.details.trim())

  return (
    <section aria-labelledby="song-agreement-heading" className="glass rounded-2xl p-5 space-y-4 border border-violet-400/25">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="song-agreement-heading" className="text-sm text-white/60 flex items-center gap-2">
            <FileSignature className="w-4 h-4 text-violet-300" aria-hidden="true" />
            {t('agreement.heading')}
          </h2>
          <p className="text-xl font-bold text-white">
            {localizeContractLabel(type, locale)}
            {custom.length > 0 && <span className="ms-2 text-xs font-medium text-amber-200">{t('builder.custom_marker')}</span>}
          </p>
          <p className="text-sm text-violet-100/85">{localizeContractDescription(type, locale)}</p>
        </div>
        {isOwner && (
          <Link href={localePath(`/deals?song=${songId}#builder`, locale)} className="btn-ghost text-sm min-h-[40px] inline-flex items-center">
            {t('agreement.edit')}
          </Link>
        )}
      </div>

      {draft.generalNote.trim() && (
        <div>
          <h3 className="text-xs text-white/55 mb-1">{t('builder.general_note')}</h3>
          <p className="text-sm text-white/80 whitespace-pre-line" dir="auto">{draft.generalNote.trim()}</p>
        </div>
      )}

      <div>
        <h3 className="text-xs text-white/55 mb-1.5">{t('builder.clauses_heading')}</h3>
        <ul className="space-y-1.5 text-sm text-white/85 list-disc ps-5">
          {clauses.map((c) => (
            <li key={c.id}>
              {clauseText(c, t)}
              {notesForClause(c, draft.notes).map((n, i) => (
                <p key={i} className="text-xs text-white/60 whitespace-pre-line mt-0.5" dir="auto">↳ {n}</p>
              ))}
            </li>
          ))}
        </ul>
      </div>

      {custom.length > 0 && (
        <div>
          <h3 className="text-xs text-amber-200/90 mb-1.5">{t('builder.custom_heading')}</h3>
          <ul className="space-y-1.5 text-sm text-white/85 list-disc ps-5">
            {custom.map((x) => (
              <li key={x.id}>
                <span className="font-semibold" dir="auto">{x.title.trim() || t('builder.untitled_term')}</span>
                {x.details.trim() && <p className="text-white/70 whitespace-pre-line" dir="auto">{x.details.trim()}</p>}
              </li>
            ))}
          </ul>
        </div>
      )}

      {warnings.length > 0 && (
        <div className="rounded-xl bg-red-500/10 border border-red-500/25 p-3 space-y-1.5">
          <h3 className="text-xs font-semibold text-red-200">{t('builder.warnings_heading')}</h3>
          {warnings.map((w) => (
            <p key={w} className="flex items-start gap-2 text-sm text-red-200">
              <AlertTriangle className="w-4 h-4 flex-none mt-0.5" aria-hidden="true" />
              {t(`builder.warn.${w}`)}
            </p>
          ))}
        </div>
      )}

      {updatedAt && (
        <p className="text-xs text-white/55">{t('agreement.saved_on').replace('{date}', formatAbsoluteDateIL(updatedAt, locale))}</p>
      )}
      <p className="text-xs text-white/55">{t('builder.disclaimer')}</p>
    </section>
  )
}
