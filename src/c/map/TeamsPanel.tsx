'use client'

import { Users, Loader2, Plus, Info } from 'lucide-react'
import { GuestPrompt } from '@/c/ui/GuestPrompt'
import { TeamCard } from './TeamCard'
import { useTranslation } from '@/i18n/I18nProvider'
import type { CreatorTeamWithMembers, TeamColor } from '@/t/database'

/**
 * src/c/map/TeamsPanel.tsx  (v0.11.105 — C-13)
 *
 * The "my teams" section under the /map page (guest explainer, empty
 * state, one TeamCard per team), moved verbatim out of
 * `MapPageClient.tsx`.
 */

// ─── Internal — the teams panel section ──────────────────────
// Kept inside this file because it's tightly coupled to MapPageClient's
// state shape and has no separate consumers. Externalizing would be
// premature abstraction.

interface TeamsPanelProps {
  teams: CreatorTeamWithMembers[]
  isAuthenticated: boolean
  currentUserId: string | null
  creatingTeam: boolean
  error: string | null
  onCreateEmptyTeam: () => void
  onRenameTeam: (teamId: string, newName: string) => Promise<void>
  onRecolorTeam: (teamId: string, color: TeamColor) => Promise<void>
  onDeleteTeam: (teamId: string) => Promise<void>
  onRemoveMember: (teamId: string, creatorId: string) => Promise<void>
}

export function TeamsPanel({
  teams,
  isAuthenticated,
  currentUserId,
  creatingTeam,
  error,
  onCreateEmptyTeam,
  onRenameTeam,
  onRecolorTeam,
  onDeleteTeam,
  onRemoveMember,
}: TeamsPanelProps) {
  // v0.11.58 — TeamsPanel is a sibling sub-component in this file, so it
  // gets its own `useTranslation()` hook (rather than receiving `t` as
  // a prop). Cheap — the hook just reads context.
  const { t } = useTranslation()

  // Guest branch — explain the feature + invite to register.
  if (!isAuthenticated || !currentUserId) {
    return (
      <section className="glass rounded-2xl p-5" aria-labelledby="teams-heading-guest">
        <header className="flex items-center gap-2 mb-3">
          <Users className="w-5 h-5 text-cyan-300" aria-hidden="true" />
          <h2 id="teams-heading-guest" className="text-base font-bold text-white">
            {t('mappage.teams_title')}
          </h2>
        </header>
        <p className="text-sm text-white/55 leading-relaxed mb-3">
          {t('mappage.guest_intro')}
        </p>
        <GuestPrompt action={t('mappage.guest_cta')} variant="banner" reason="map" />
      </section>
    )
  }

  return (
    <section className="space-y-3" aria-labelledby="teams-heading">
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Users className="w-5 h-5 text-cyan-300" aria-hidden="true" />
          <h2 id="teams-heading" className="text-base font-bold text-white">
            {t('mappage.teams_title')}
          </h2>
          {teams.length > 0 && (
            <span
              className="text-[10px] tabular-nums px-2 py-0.5 rounded-full bg-white/5 text-white/60"
              aria-label={t('mappage.team_count_aria').replace('{count}', String(teams.length))}
            >
              {teams.length}
            </span>
          )}
        </div>

        {/* Section-level "new team" — also on every card per spec, but
            having it here means the empty state still has an obvious CTA. */}
        <button
          type="button"
          onClick={onCreateEmptyTeam}
          disabled={creatingTeam}
          className="btn-cyan text-xs py-1.5 px-3 disabled:opacity-50"
          aria-label={t('mappage.teams_new_btn')}
        >
          {creatingTeam ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Plus className="w-3.5 h-3.5" />
          )}
          <span>{t('mappage.teams_new_btn')}</span>
        </button>
      </header>

      <p className="text-xs text-white/65 leading-relaxed flex items-start gap-1.5">
        <Info
          className="w-3.5 h-3.5 text-cyan-300/70 flex-shrink-0 mt-0.5"
          aria-hidden="true"
        />
        <span>
          {t('mappage.section_help')}
        </span>
      </p>

      {error && (
        <div
          className="glass rounded-xl px-3 py-2 text-xs text-rose-200 border border-rose-500/30"
          role="alert"
        >
          {error}
        </div>
      )}

      {teams.length === 0 ? (
        <div className="glass-lg rounded-2xl p-6 text-center">
          <Users
            className="w-10 h-10 mx-auto text-white/55 mb-3"
            aria-hidden="true"
          />
          <h3 className="text-sm font-semibold text-white mb-1">
            {t('mappage.empty_title')}
          </h3>
          <p className="text-xs text-white/50 leading-relaxed mb-4 max-w-md mx-auto">
            {t('mappage.empty_hint')}
          </p>
          <button
            type="button"
            onClick={onCreateEmptyTeam}
            disabled={creatingTeam}
            className="btn-cyan text-sm py-2 px-4 disabled:opacity-50"
          >
            {creatingTeam ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Plus className="w-4 h-4" />
            )}
            <span>{t('mappage.empty_create_btn')}</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {teams.map((team) => (
            <TeamCard
              key={team.id}
              team={team}
              onCreateNewTeam={onCreateEmptyTeam}
              onRenameTeam={onRenameTeam}
              onRecolorTeam={onRecolorTeam}
              onDeleteTeam={onDeleteTeam}
              onRemoveMember={onRemoveMember}
            />
          ))}
        </div>
      )}
    </section>
  )
}
