import { Globe, Youtube, Music2, Instagram, Cloud, type LucideIcon } from 'lucide-react'
import { SOCIAL_LINKS, safeExternalUrl, type SocialLinkKey } from '@/lib/profile'

/**
 * src/c/pro/SocialLinks.tsx  (v0.11.89 — status-board U-2)
 *
 * The creator's external links as icon pills. Until v0.11.89 these
 * five columns were fetched for JSON-LD but never shown on the page.
 *
 * Every href goes through `safeExternalUrl()` again at render time —
 * the edit form normalises on save, but rows saved before v0.11.89 (or
 * written another way) are user-controlled text, and this is a public
 * page. External links open in a new tab with `noopener noreferrer`
 * and `nofollow ugc` (user-generated links shouldn't pass SEO weight).
 *
 * No hooks — rendered by the server profile page.
 */

const ICONS: Record<SocialLinkKey, LucideIcon> = {
  website_url: Globe,
  youtube_url: Youtube,
  spotify_url: Music2,
  instagram_url: Instagram,
  soundcloud_url: Cloud,
}

interface SocialLinksProps {
  /** The profile row (or any object carrying the five link columns). */
  links: Partial<Record<SocialLinkKey, string | null>>
  t: (key: string) => string
}

/** The links that would render — exported so callers can skip an empty section. */
export function visibleSocialLinks(links: SocialLinksProps['links']) {
  return SOCIAL_LINKS.flatMap(({ key, labelKey }) => {
    const href = safeExternalUrl(links[key])
    return href ? [{ key, labelKey, href }] : []
  })
}

export function SocialLinks({ links, t }: SocialLinksProps) {
  const items = visibleSocialLinks(links)
  if (items.length === 0) return null
  return (
    <ul className="flex flex-wrap gap-2">
      {items.map(({ key, labelKey, href }) => {
        const Icon = ICONS[key]
        return (
          <li key={key}>
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer nofollow ugc"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm border border-white/10 bg-white/5 text-white/80 hover:text-white hover:border-cyan-400/40 transition-colors"
            >
              <Icon className="w-4 h-4" aria-hidden="true" />
              {t(labelKey)}
            </a>
          </li>
        )
      })}
    </ul>
  )
}
