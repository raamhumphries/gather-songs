import Link from 'next/link'
import Image from 'next/image'
import { Award, Music2 } from 'lucide-react'
import type { LocaleCode } from '@/i18n/config'
import { localePath } from '@/lib/seo'
import { localizeRole } from '@/lib/constants'
import type { ProfileCredit } from '@/lib/profileCredits'

/**
 * src/c/pro/ProfileCredits.tsx  (v0.11.112)
 *
 * "Songs I worked on" on a profile: other people's songs where this
 * person is credited (production checklist / version credits), with the
 * roles they had and whose song it is. For producers, players and
 * mixers this is the real portfolio — before, a profile only listed the
 * songs its owner uploaded. Nothing to show → nothing rendered.
 *
 * No hooks — rendered by the server profile page.
 */

interface ProfileCreditsProps {
  credits: ProfileCredit[]
  /**
   * v0.11.123 — service providers: this is their portfolio, so it is
   * worded "work I did", and the owner sees how it fills up when empty.
   */
  asWork?: boolean
  isOwnProfile?: boolean
  locale: LocaleCode
  t: (key: string) => string
}

export function ProfileCredits({ credits, asWork = false, isOwnProfile = false, locale, t }: ProfileCreditsProps) {
  if (credits.length === 0 && !(asWork && isOwnProfile)) return null
  return (
    <section className="mb-8 scroll-mt-24" id="credits" aria-labelledby="profile-credits-heading">
      <h2 id="profile-credits-heading" className="text-xl font-semibold text-white mb-1 flex items-center gap-2">
        <Award className="w-5 h-5 text-violet-300" aria-hidden="true" />
        {t(asWork ? 'profile.works_heading' : 'profile.credits_heading').replace('{count}', String(credits.length))}
      </h2>
      <p className="text-sm text-white/60 mb-4">{t(asWork ? 'profile.works_sub' : 'profile.credits_sub')}</p>
      {credits.length === 0 && (
        <p className="rounded-xl border border-dashed border-white/15 p-4 text-sm text-white/60">{t('profile.works_empty_own')}</p>
      )}
      <ul className="grid gap-3 sm:grid-cols-2">
        {credits.map((c) => (
          <li key={c.songId} className="glass rounded-2xl p-3 flex items-center gap-3 min-w-0">
            {c.coverUrl ? (
              <Image src={c.coverUrl} alt="" width={56} height={56} className="w-14 h-14 rounded-xl object-cover flex-none" />
            ) : (
              <span className="w-14 h-14 rounded-xl bg-white/[0.06] flex items-center justify-center flex-none" aria-hidden="true">
                <Music2 className="w-5 h-5 text-white/50" />
              </span>
            )}
            <div className="min-w-0 flex-1">
              <Link href={localePath(`/songs/${c.songId}`, locale)} className="block font-semibold text-white truncate hover:text-cyan-200">
                {c.title}
              </Link>
              {c.ownerName && (
                <p className="text-xs text-white/60 truncate">
                  {t('profile.credits_by')}{' '}
                  {c.ownerUsername ? (
                    <Link href={localePath(`/pro/${c.ownerUsername}`, locale)} className="hover:text-white underline-offset-2 hover:underline">
                      {c.ownerName}
                    </Link>
                  ) : c.ownerName}
                </p>
              )}
              {c.roles.length > 0 && (
                <ul className="mt-1.5 flex flex-wrap gap-1" aria-label={t('profile.credits_roles_aria')}>
                  {c.roles.map((r) => (
                    <li key={r} className="text-[11px] px-2 py-0.5 rounded-full bg-violet-400/15 text-violet-100">
                      {localizeRole(r, locale)}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
