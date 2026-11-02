import Link from 'next/link'
import { PenLine } from 'lucide-react'
import type { LocaleCode } from '@/i18n/config'
import { CONTRACT_COLORS, localizeContractDescription, localizeContractLabel } from '@/lib/constants'
import { localePath } from '@/lib/seo'
import type { ContractChange } from '@/lib/rightsRecord'
import type { ContractType } from '@/t/database'
import { ContractHistory } from '@/c/deals/ContractHistory'
import { RecordDownload } from '@/c/deals/RecordDownload'

/**
 * src/c/pro/ProfileContractDefault.tsx  (v0.11.125 — rights record R-1)
 *
 * "Partnership direction" on the profile: the person's default contract
 * type — public, so others know before reaching out — and every change
 * to it with its date and reason (operator: _"כן יהיה כתוב בפרופיל של
 * המשתמש מה הדיפולט שלו […] מתועד מה השתנה ומתי כדי שמשתמשים אחרים
 * ידעו אם הם רוצים ליצור איתו קשר"_). Notes only for the owner.
 *
 * Rendered only after m029 (OT-16). Visitors don't see the card when
 * there is nothing to show; the owner gets a prompt to choose.
 * No hooks — rendered by the server profile page.
 */

interface ProfileContractDefaultProps {
  username: string
  /** v0.11.130 — the owner can download their whole record. */
  profileId?: string
  value: ContractType | null
  history: ContractChange[]
  isOwnProfile: boolean
  locale: LocaleCode
  t: (key: string) => string
}

export function ProfileContractDefault({ username, profileId, value, history, isOwnProfile, locale, t }: ProfileContractDefaultProps) {
  if (!value && history.length === 0 && !isOwnProfile) return null

  return (
    <section className="glass rounded-2xl p-5 sm:p-6 mb-6 space-y-4" aria-labelledby="profile-contract-heading">
      <h2 id="profile-contract-heading" className="text-lg font-semibold text-white">{t('rights.profile_heading')}</h2>

      {value ? (
        <div>
          <span className={`inline-block rounded-full border px-3 py-1 text-sm font-medium ${CONTRACT_COLORS[value]}`}>
            {localizeContractLabel(value, locale)}
          </span>
          <p className="text-sm text-white/70 mt-2">{localizeContractDescription(value, locale)}</p>
        </div>
      ) : isOwnProfile ? (
        <div className="rounded-xl border border-dashed border-white/15 p-4 text-sm text-white/60">
          <p>{t('rights.profile_empty_own')}</p>
          <Link
            href={localePath(`/pro/${username}/edit#contract-default`, locale)}
            className="inline-flex items-center gap-1.5 mt-2 text-cyan-300 hover:text-cyan-200"
          >
            <PenLine className="w-4 h-4" aria-hidden="true" />
            {t('rights.profile_choose')}
          </Link>
        </div>
      ) : (
        <p className="text-sm text-white/60">{t('rights.profile_none')}</p>
      )}

      <p className="text-xs text-white/55">
        {t('rights.profile_note')}{' '}
        <Link href={localePath('/deals#intent', locale)} className="underline underline-offset-2 text-cyan-300 hover:text-cyan-100">
          {t('songpage.collab_what_contract')}
        </Link>
      </p>

      {history.length > 0 && (
        <details className="group">
          <summary className="cursor-pointer text-sm text-cyan-300 hover:text-cyan-100">
            {t('rights.profile_history').replace('{count}', String(history.length))}
          </summary>
          <div className="mt-3">
            <ContractHistory entries={history} locale={locale} t={t} showNotes={isOwnProfile} />
          </div>
        </details>
      )}

      {isOwnProfile && profileId && history.length > 0 && <RecordDownload scope={{ profileId }} />}
    </section>
  )
}
