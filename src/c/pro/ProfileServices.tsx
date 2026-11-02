import type { ReactNode } from 'react'
import Link from 'next/link'
import { PenLine } from 'lucide-react'
import type { LocaleCode } from '@/i18n/config'
import { localePath } from '@/lib/seo'
import type { Service } from '@/lib/services'

/**
 * src/c/pro/ProfileServices.tsx  (v0.11.126 — role-based profiles, stage 2b / P-3)
 *
 * "What I do" — the service cards of the approved design: each with its
 * name, the person's own line (or the service's default line), and chips
 * for the turnaround and remote work. Visitors see nothing when there are
 * no services; the owner gets a prompt to add them.
 * No hooks — rendered by the server profile page.
 */

interface ProfileServicesProps {
  username: string
  services: Service[]
  isOwnProfile: boolean
  /** The owner may add services (m028 has run and their roles offer some). */
  canAdd: boolean
  /** The "request a quote" form, under the cards (visitors only). */
  quote?: ReactNode
  locale: LocaleCode
  t: (key: string) => string
}

export function ProfileServices({ username, services, isOwnProfile, canAdd, quote = null, locale, t }: ProfileServicesProps) {
  if (services.length === 0 && !(isOwnProfile && canAdd)) return null

  return (
    <section id="services" aria-labelledby="profile-services-heading" className="scroll-mt-24 mb-8 space-y-3">
      <h2 id="profile-services-heading" className="text-xl font-semibold text-white">{t('services.heading')}</h2>
      {services.length === 0 ? (
        <div className="glass rounded-2xl border border-dashed border-white/15 p-4 text-sm text-white/60">
          <p>{t('services.empty_own')}</p>
          <Link
            href={localePath(`/pro/${username}/edit#services-editor`, locale)}
            className="inline-flex items-center gap-1.5 mt-2 text-cyan-300 hover:text-cyan-200"
          >
            <PenLine className="w-4 h-4" aria-hidden="true" />
            {t('services.add')}
          </Link>
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {services.map((s) => (
            <li key={s.code} className="glass rounded-2xl p-4 flex flex-col gap-2">
              <h3 className="text-base font-semibold text-white">{t(`services.kind.${s.code}`)}</h3>
              <p className="text-sm text-white/75" dir={s.note ? 'auto' : undefined}>{s.note ?? t(`services.desc.${s.code}`)}</p>
              {(s.turnaround || s.remote) && (
                <p className="flex flex-wrap gap-2 mt-auto">
                  {s.turnaround && (
                    <span className="text-xs px-2.5 py-1 rounded-full bg-white/[0.07] text-white/85">
                      {t('details.fact.turnaround').replace('{v}', t(`details.opt.turnaround.${s.turnaround}`))}
                    </span>
                  )}
                  {s.remote && (
                    <span className="text-xs px-2.5 py-1 rounded-full bg-white/[0.07] text-white/85">{t('details.fact.remote')}</span>
                  )}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
      {quote}
    </section>
  )
}
