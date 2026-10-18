import Link from 'next/link'
import { Sparkles } from 'lucide-react'
import type { LocaleCode } from '@/i18n/config'
import { localePath } from '@/lib/seo'
import type { CompletenessItem } from '@/lib/profile'

/**
 * src/c/pro/ProfileCompleteness.tsx  (v0.11.89 — status-board U-2)
 *
 * Shown only on your OWN profile: "Your profile is X% complete", a
 * progress bar, and what's still missing, each linking to the editor.
 * Hidden at 100%. The numbers come from `profileCompleteness()`
 * (src/lib/profile.ts, unit-tested).
 *
 * No hooks — rendered by the server profile page.
 */

interface ProfileCompletenessProps {
  username: string
  percent: number
  missing: CompletenessItem[]
  locale: LocaleCode
  t: (key: string) => string
}

export function ProfileCompleteness({ username, percent, missing, locale, t }: ProfileCompletenessProps) {
  if (missing.length === 0) return null
  const editHref = localePath(`/pro/${username}/edit`, locale)

  return (
    <section className="glass rounded-2xl p-5 mb-6 border border-cyan-400/20" aria-labelledby="profile-completeness-heading">
      <div className="flex items-center gap-2 mb-2">
        <Sparkles className="w-4 h-4 text-cyan-300" aria-hidden="true" />
        <h2 id="profile-completeness-heading" className="text-sm font-semibold text-white">
          {t('profile.completeness_title').replace('{percent}', String(percent))}
        </h2>
      </div>
      <div
        className="h-2 rounded-full bg-white/10 overflow-hidden"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-labelledby="profile-completeness-heading"
      >
        <div className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-violet-500" style={{ width: `${percent}%` }} />
      </div>
      <p className="text-xs text-white/60 mt-2">{t('profile.completeness_hint')}</p>
      <ul className="mt-3 flex flex-wrap gap-2">
        {missing.map((item) => (
          <li key={item}>
            <Link
              href={editHref}
              className="inline-block px-3 py-1.5 rounded-full text-xs border border-dashed border-white/20 text-white/75 hover:text-white hover:border-cyan-400/50 transition-colors"
            >
              + {t(`profile.completeness_item_${item}`)}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
