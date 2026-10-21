import Link from 'next/link'
import Image from 'next/image'
import { Megaphone, Music2 } from 'lucide-react'
import type { LocaleCode } from '@/i18n/config'
import { localePath } from '@/lib/seo'
import { localizeRole } from '@/lib/constants'
import type { OpenCallSong } from '@/lib/openCall'

/**
 * src/c/dash/DashOpenCalls.tsx  (v0.11.118 — the operator's pick #7)
 *
 * "Open calls for you" on the dashboard: other people's songs whose open
 * call asks for one of my roles (src/lib/openCall.ts → getOpenCallsFor).
 * Shown only when there is at least one, so it never nags.
 *
 * No hooks — rendered by the server dashboard.
 */

interface DashOpenCallsProps {
  calls: OpenCallSong[]
  locale: LocaleCode
  t: (key: string) => string
}

export function DashOpenCalls({ calls, locale, t }: DashOpenCallsProps) {
  if (!calls.length) return null
  return (
    <section aria-labelledby="dash-open-calls-heading" className="glass rounded-2xl p-5 mb-8 border border-amber-300/20">
      <h2 id="dash-open-calls-heading" className="text-base font-semibold text-white flex items-center gap-2">
        <Megaphone className="w-4 h-4 text-amber-200" aria-hidden="true" />
        {t('dash.open_calls_title')}
      </h2>
      <p className="text-xs text-white/55 mb-4">{t('dash.open_calls_sub')}</p>
      <ul className="grid gap-2 md:grid-cols-2">
        {calls.map((c) => (
          <li key={c.id} className="rounded-xl bg-white/[0.04] border border-white/[0.06] p-3 flex items-start gap-3 min-w-0">
            {c.coverUrl ? (
              <Image src={c.coverUrl} alt="" width={48} height={48} className="w-12 h-12 rounded-lg object-cover flex-none" />
            ) : (
              <span className="w-12 h-12 rounded-lg bg-gradient-to-br from-amber-300/40 to-violet-500/40 flex items-center justify-center flex-none" aria-hidden="true">
                <Music2 className="w-5 h-5 text-white/80" />
              </span>
            )}
            <div className="min-w-0 flex-1">
              <Link href={localePath(`/songs/${c.id}`, locale)} className="block font-semibold text-white truncate hover:text-amber-100">
                {c.title}
              </Link>
              {c.ownerName && <p className="text-xs text-white/55 truncate">{t('dash.open_calls_by').replace('{name}', c.ownerName)}</p>}
              <ul className="mt-1.5 flex flex-wrap gap-1" aria-label={t('open_call.looking_for')}>
                {c.call.roles.map((role) => (
                  <li
                    key={role}
                    className={c.matched.includes(role)
                      ? 'text-[11px] px-2 py-0.5 rounded-full bg-amber-300/20 text-amber-50 font-semibold'
                      : 'text-[11px] px-2 py-0.5 rounded-full bg-white/[0.06] text-white/70'}
                  >
                    {localizeRole(role, locale)}
                  </li>
                ))}
              </ul>
              {c.call.note && <p className="mt-1 text-xs text-white/65 line-clamp-2" dir="auto">{c.call.note}</p>}
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
