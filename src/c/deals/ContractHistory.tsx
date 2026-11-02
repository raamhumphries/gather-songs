import type { LocaleCode } from '@/i18n/config'
import { localizeContractLabel } from '@/lib/constants'
import type { ContractChange } from '@/lib/rightsRecord'

/**
 * src/c/deals/ContractHistory.tsx  (v0.11.125 — rights record R-1)
 *
 * A list of rows from the rights record, newest first: when (Israel
 * time), what changed, why, the writer's note when the viewer may see
 * it, and the start of the row's hash (the full hash on hover / for
 * screen readers) — the code that ties the row to the chain.
 *
 * v0.11.130 (R-2): when an outside authority stamped the row, when and
 * which (the stamp itself is in the downloadable record).
 *
 * No hooks: rendered by server pages (the profile) and client forms.
 */

interface ContractHistoryProps {
  entries: ContractChange[]
  locale: LocaleCode
  t: (key: string) => string
  /** Show notes (the viewer is their writer). */
  showNotes?: boolean
}

export function formatRecordTime(iso: string, locale: LocaleCode): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return new Intl.DateTimeFormat(locale === 'he' ? 'he-IL' : 'en-GB', {
    dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jerusalem',
  }).format(d)
}

/** One line saying what happened, in the viewer's language. */
export function describeChange(e: ContractChange, locale: LocaleCode, t: (key: string) => string): string {
  const name = (k: ContractChange['from']) => (k ? localizeContractLabel(k, locale) : '')
  const fill = (key: string) => t(key).replace('{from}', name(e.from)).replace('{to}', name(e.to))
  switch (e.kind) {
    case 'default_set':
      if (!e.from) return fill('rights.ev.default_first')
      if (!e.to) return fill('rights.ev.default_cleared')
      return fill('rights.ev.changed')
    case 'song_baseline':
      return fill('rights.ev.baseline')
    case 'song_created':
      return fill(e.source === 'default' ? 'rights.ev.created_default' : 'rights.ev.created_chosen')
    case 'song_type_set':
      return fill('rights.ev.changed')
    case 'song_deleted':
      return fill('rights.ev.deleted')
  }
}

/** Rows that are a change (and so should carry a reason). */
const isChange = (e: ContractChange) =>
  (e.kind === 'default_set' && e.from !== null) || e.kind === 'song_type_set'

export function ContractHistory({ entries, locale, t, showNotes = false }: ContractHistoryProps) {
  return (
    <ol className="space-y-2">
      {entries.map((e) => (
        <li key={e.id} className="rounded-xl border border-white/10 p-3 text-sm">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <span className="text-white">{describeChange(e, locale, t)}</span>
            <time dateTime={e.at} className="text-xs text-white/55">{formatRecordTime(e.at, locale)}</time>
          </div>
          {isChange(e) && (
            <p className="text-xs text-white/65 mt-1">
              {e.reason ? `${t('rights.reason_label')}: ${t(`rights.reason.${e.reason}`)}` : t('rights.reason_none')}
            </p>
          )}
          {showNotes && e.note && (
            <p className="text-xs text-white/65 mt-1" dir="auto">
              {t('rights.note_shown')}: {e.note}
            </p>
          )}
          <p className="text-[11px] text-white/40 mt-1">
            {t('rights.code')}: <span dir="ltr" className="font-mono" title={e.hash}>{e.hash.slice(0, 12)}…</span>
          </p>
          {e.stampedAt && (
            <p className="text-[11px] text-emerald-300/80 mt-1">
              {t('rights.stamped')
                .replace('{time}', formatRecordTime(e.stampedAt, locale))
                .replace('{by}', e.stampedBy ?? '')}
            </p>
          )}
        </li>
      ))}
    </ol>
  )
}
