'use client'

import { UserCircle2 } from 'lucide-react'
import Image from 'next/image'
import { LLink as Link } from '@/c/ui/LLink'
import { useTranslation } from '@/i18n/I18nProvider'
import type { SongProductionChecklistItemWithAssignee } from '@/t/database'

/**
 * src/c/sng/checklist/AssigneeChip.tsx  (v0.11.90)
 *
 * Split out of `SongProductionChecklist.tsx` in v0.11.90 (status-board
 * C-5). Markup moved verbatim.
 *
 * Behaviour lock: `src/test/song-production-checklist.render.test.tsx`.
 */

// ──────────────────────────────────────────────────────────────
// AssigneeChip — shows the linked profile (avatar + name + link)
// when assignee_profile_id is set, or just the free-text name
// when only assignee_name is set.
// ──────────────────────────────────────────────────────────────

interface AssigneeChipProps {
  profile: SongProductionChecklistItemWithAssignee['assignee']
  fallbackName: string | null
}

export function AssigneeChip({ profile, fallbackName }: AssigneeChipProps) {
  // v0.11.58 — sub-component gets its own useTranslation() (cheap; just
  // reads context).
  const { t } = useTranslation()
  if (profile) {
    const name = profile.display_name || profile.username
    return (
      <Link
        href={`/pro/${profile.username}`}
        className="inline-flex items-center gap-1 hover:text-white/70 transition-colors"
        title={t('checklist.profile_link_title').replace('{name}', name)}
      >
        {profile.avatar_url ? (
          <Image
            src={profile.avatar_url}
            alt=""
            width={16}
            height={16}
            className="rounded-full object-cover"
          />
        ) : (
          <UserCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
        )}
        <span>{name}</span>
      </Link>
    )
  }
  if (fallbackName) {
    return (
      <span className="inline-flex items-center gap-1">
        <UserCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
        {fallbackName}
      </span>
    )
  }
  return null
}
