import Link from 'next/link'
import { PenLine } from 'lucide-react'
import type { LocaleCode } from '@/i18n/config'
import { localePath } from '@/lib/seo'
import { localizeRole } from '@/lib/constants'
import { SocialLinks, visibleSocialLinks } from './SocialLinks'
import type { SocialLinkKey } from '@/lib/profile'

/**
 * src/c/pro/ProfileAbout.tsx  (v0.11.89 — status-board U-2)
 *
 * The "About" card: the creator's own text (paragraphs and line breaks
 * kept — until v0.11.89 `bio` was a single cramped line under the
 * name), their links, expertise and what they're looking for.
 *
 * Empty states:
 *   - visitor, nothing filled in → the card is not rendered;
 *   - owner, no text yet         → a short prompt + link to the editor.
 *
 * `dir="auto"` on the text: a Hebrew-UI creator may write in English
 * (and vice versa); the browser picks the paragraph direction.
 *
 * No hooks — rendered by the server profile page.
 */

interface ProfileAboutProps {
  username: string
  bio: string | null
  links: Partial<Record<SocialLinkKey, string | null>>
  expertiseTags: string[]
  lookingForTags: string[]
  isOwnProfile: boolean
  locale: LocaleCode
  t: (key: string) => string
}

export function ProfileAbout({
  username, bio, links, expertiseTags, lookingForTags, isOwnProfile, locale, t,
}: ProfileAboutProps) {
  const text = bio?.trim() ?? ''
  const hasLinks = visibleSocialLinks(links).length > 0
  const hasAnything = text !== '' || hasLinks || expertiseTags.length > 0 || lookingForTags.length > 0
  if (!hasAnything && !isOwnProfile) return null

  return (
    <section className="glass rounded-2xl p-5 sm:p-6 mb-6 space-y-5" aria-labelledby="profile-about-heading">
      <h2 id="profile-about-heading" className="text-lg font-semibold text-white">{t('profile.section_about')}</h2>

      {text ? (
        <p className="text-white/75 leading-relaxed whitespace-pre-line" dir="auto">{text}</p>
      ) : isOwnProfile ? (
        <div className="rounded-xl border border-dashed border-white/15 p-4 text-sm text-white/60">
          <p>{t('profile.about_empty_own')}</p>
          <Link
            href={localePath(`/pro/${username}/edit`, locale)}
            className="inline-flex items-center gap-1.5 mt-2 text-cyan-300 hover:text-cyan-200"
          >
            <PenLine className="w-4 h-4" aria-hidden="true" />
            {t('profile.about_add')}
          </Link>
        </div>
      ) : null}

      {hasLinks && (
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-white/50 mb-2">{t('profile.links_heading')}</h3>
          <SocialLinks links={links} t={t} />
        </div>
      )}

      {expertiseTags.length > 0 && (
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-white/50 mb-2">{t('profile.section_expertise')}</h3>
          <div className="flex flex-wrap gap-2">
            {expertiseTags.map((tag) => (
              <span key={tag} className="badge bg-cyan-400/10 text-cyan-300 border-cyan-400/20">{localizeRole(tag, locale)}</span>
            ))}
          </div>
        </div>
      )}

      {lookingForTags.length > 0 && (
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-white/50 mb-2">{t('profile.section_looking_for')}</h3>
          <div className="flex flex-wrap gap-2">
            {lookingForTags.map((tag) => (
              <span key={tag} className="badge bg-violet-400/10 text-violet-300 border-violet-400/20">{localizeRole(tag, locale)}</span>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}
