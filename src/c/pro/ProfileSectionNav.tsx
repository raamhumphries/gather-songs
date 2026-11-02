import type { ProfileLayout, ProfileSection } from '@/lib/profileRoles'

/**
 * src/c/pro/ProfileSectionNav.tsx  (v0.11.126 — role-based profiles, stage 2b / P-3)
 *
 * The design's "תפקיד כפול? לשונית": a person in both families (a singer
 * who also coaches, a producer who also releases songs) gets a bar of
 * links to each part of their page — services, songs, work, reviews — in
 * the page's order. Plain in-page links (no hidden panels), so search
 * engines and screen readers see the whole page.
 * No hooks — rendered by the server profile page.
 */

export interface SectionLink {
  id: string
  label: string
}

/**
 * The links for a person in both families (none otherwise): the parts
 * that are shown, in the page's order. A service provider's credits read
 * as "work".
 */
export function profileNavLinks(
  layout: Pick<ProfileLayout, 'mixed' | 'sections' | 'family'>,
  shown: Record<ProfileSection, boolean>,
  t: (key: string) => string,
): SectionLink[] {
  if (!layout.mixed) return []
  const label: Record<ProfileSection, string> = {
    songs: t('profile.nav.songs'),
    services: t('services.heading'),
    credits: layout.family === 'service' ? t('profile.nav.work') : t('profile.nav.credits'),
    reviews: t('profile.section_reviews'),
  }
  return layout.sections.filter((s) => shown[s]).map((s) => ({ id: s, label: label[s] }))
}

export function ProfileSectionNav({ links, label }: { links: SectionLink[]; label: string }) {
  if (links.length < 2) return null
  return (
    <nav aria-label={label} className="mb-6 flex flex-wrap gap-2">
      {links.map((l) => (
        <a
          key={l.id}
          href={`#${l.id}`}
          className="px-3.5 py-2 rounded-xl text-sm bg-white/[0.06] text-white/85 hover:bg-violet-400/20 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
        >
          {l.label}
        </a>
      ))}
    </nav>
  )
}
