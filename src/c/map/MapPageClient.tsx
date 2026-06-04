'use client'

/**
 * MapPageClient — the single client-side state owner for the /map page.
 *
 * The /map page has TWO sibling UIs that need to share state:
 *   1. <CreatorMap />   — renders the Leaflet map + the creator list on
 *                          the right. Each list row has a "+ לצוות"
 *                          button that needs to mutate the user's teams.
 *   2. The teams panel  — full-width section below the map, rendering
 *                          one card per team with rename / recolor /
 *                          delete / per-member-remove.
 *
 * If each component owned its own copy of `teams`, they'd drift. Hoist
 * the teams state up to this wrapper so both consume the same source of
 * truth. The page-level server component (`src/app/map/page.tsx`) does
 * the initial fetch and seeds this wrapper with `initialTeams`.
 *
 * Persistence + RLS:
 *   All writes go via the browser Supabase client. The RLS policies on
 *   `creator_teams` / `creator_team_members` (see db/m010_creator_teams.sql)
 *   enforce that only the owner can read or modify their own rows — the
 *   client doesn't need to add `.eq('owner_id', ...)` filters.
 *
 * Write convention:
 *   Project rules require `.update()` / `.insert()` / `.upsert()`
 *   payloads end with `as never` to work around supabase-js 2.49+
 *   type-inference. Every write below follows that.
 */

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Users, Loader2, Plus, Info } from 'lucide-react'
import { createClient } from '@/lib/sb/client'
import { GuestPrompt } from '@/c/ui/GuestPrompt'
import { CreatorMap } from './CreatorMap'
import { TeamCard } from './TeamCard'
import { useTranslation } from '@/i18n/I18nProvider'
import type {
  CreatorTeamWithMembers,
  TeamColor,
  MapCreator,
} from '@/t/database'

interface MapPageClientProps {
  creators: MapCreator[]
  currentUserId: string | null
  isAuthenticated: boolean
  currentUserMapLocation: {
    lat: number
    lng: number
    label: string | null
  } | null
  /** Server-fetched initial teams. Empty for guests. */
  initialTeams: CreatorTeamWithMembers[]
}

/**
 * Subset of team handlers exposed to <CreatorMap /> for the per-row
 * "+ לצוות" button. Kept narrow on purpose so the map component
 * doesn't accidentally become a god-component for team state.
 */
export interface MapTeamHandlers {
  teams: CreatorTeamWithMembers[]
  addCreatorToTeam: (teamId: string, creatorId: string) => Promise<void>
  removeCreatorFromTeam: (teamId: string, creatorId: string) => Promise<void>
  createTeamAndAddCreator: (
    teamName: string,
    creatorId: string,
  ) => Promise<void>
}

const DEFAULT_PALETTE: TeamColor[] = ['cyan', 'violet', 'lime', 'amber', 'pink']

export function MapPageClient({
  creators,
  currentUserId,
  isAuthenticated,
  currentUserMapLocation,
  initialTeams,
}: MapPageClientProps) {
  // v0.11.58 — every visible string routed through the dictionary
  // (`mappage.*` namespace). Default team names use the interpolated
  // `mappage.team_default_n` key so "Team 2" / "Team 3" reads in the
  // active language as soon as the user creates one. The pre-existing
  // first-team-special-case ("הצוות שלי") keeps that label distinct
  // via its own key.
  const { t } = useTranslation()
  const [teams, setTeams] = useState<CreatorTeamWithMembers[]>(initialTeams)
  const [creatingTeam, setCreatingTeam] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Sync from the server when the user is authenticated. (Guests always
  // see [] — we skip the sync so a stray prop change doesn't thrash.)
  useEffect(() => {
    if (isAuthenticated) {
      setTeams(initialTeams)
    }
  }, [initialTeams, isAuthenticated])

  const pickNextColor = useCallback(
    (existingCount: number): TeamColor =>
      DEFAULT_PALETTE[existingCount % DEFAULT_PALETTE.length],
    [],
  )

  const refreshTeams = useCallback(async () => {
    if (!currentUserId) return
    const supabase = createClient()
    const { data } = await supabase
      .from('creator_teams')
      .select(`
        *,
        members:creator_team_members(
          creator_id, added_at, note,
          profile:profiles(
            id, username, display_name, avatar_url, city,
            expertise_tags:profile_expertise_tags(tag)
          )
        )
      `)
      .order('position', { ascending: true })
      .order('created_at', { ascending: true })
    if (!data) return
    setTeams((data as unknown as RawTeamRow[]).map(normalizeTeam))
  }, [currentUserId])

  // ─── Empty-team creation ──────────────────────────────────
  const createEmptyTeam = useCallback(async (): Promise<string | null> => {
    if (!currentUserId) return null
    setCreatingTeam(true)
    setError(null)
    const supabase = createClient()
    const name = teams.length === 0
      ? t('mappage.team_default_first')
      : t('mappage.team_default_n').replace('{n}', String(teams.length + 1))
    const color = pickNextColor(teams.length)
    const position =
      teams.length > 0 ? Math.max(...teams.map((t) => t.position)) + 1 : 0
    const payload = { owner_id: currentUserId, name, color, position }
    const { data, error: insertError } = await supabase
      .from('creator_teams')
      .insert(payload as never)
      .select('*')
      .single()
    setCreatingTeam(false)
    if (insertError || !data) {
      setError(insertError?.message || t('mappage.error_create_team'))
      return null
    }
    // Optimistic append — empty members.
    setTeams((prev) => [
      ...prev,
      {
        ...(data as unknown as Omit<CreatorTeamWithMembers, 'members'>),
        members: [],
      },
    ])
    return (data as { id: string }).id
  }, [currentUserId, teams, pickNextColor])

  // ─── Rename / Recolor / Delete ────────────────────────────
  const renameTeam = useCallback(
    async (teamId: string, newName: string) => {
      if (!currentUserId) return
      const trimmed = newName.trim()
      if (!trimmed) return
      setTeams((prev) =>
        prev.map((t) => (t.id === teamId ? { ...t, name: trimmed } : t)),
      )
      const supabase = createClient()
      const { error: updateError } = await supabase
        .from('creator_teams')
        .update({ name: trimmed } as never)
        .eq('id', teamId)
      if (updateError) {
        setError(updateError.message)
        await refreshTeams()
      }
    },
    [currentUserId, refreshTeams],
  )

  const recolorTeam = useCallback(
    async (teamId: string, color: TeamColor) => {
      if (!currentUserId) return
      setTeams((prev) =>
        prev.map((t) => (t.id === teamId ? { ...t, color } : t)),
      )
      const supabase = createClient()
      const { error: updateError } = await supabase
        .from('creator_teams')
        .update({ color } as never)
        .eq('id', teamId)
      if (updateError) {
        setError(updateError.message)
        await refreshTeams()
      }
    },
    [currentUserId, refreshTeams],
  )

  const deleteTeam = useCallback(
    async (teamId: string) => {
      if (!currentUserId) return
      setTeams((prev) => prev.filter((t) => t.id !== teamId))
      const supabase = createClient()
      const { error: deleteError } = await supabase
        .from('creator_teams')
        .delete()
        .eq('id', teamId)
      if (deleteError) {
        setError(deleteError.message)
        await refreshTeams()
      }
    },
    [currentUserId, refreshTeams],
  )

  // ─── Membership mutations ─────────────────────────────────
  const addCreatorToTeam = useCallback(
    async (teamId: string, creatorId: string) => {
      if (!currentUserId) return
      const target = teams.find((t) => t.id === teamId)
      if (target && target.members.some((m) => m.creator_id === creatorId)) {
        return // already in — no-op
      }
      // Optimistic add (without joined profile yet — refresh will fill it).
      const nowIso = new Date().toISOString()
      setTeams((prev) =>
        prev.map((t) =>
          t.id === teamId
            ? {
                ...t,
                members: [
                  ...t.members,
                  {
                    creator_id: creatorId,
                    added_at: nowIso,
                    note: null,
                    profile: null,
                  },
                ],
              }
            : t,
        ),
      )
      const supabase = createClient()
      const payload = { team_id: teamId, creator_id: creatorId }
      const { error: insertError } = await supabase
        .from('creator_team_members')
        .insert(payload as never)
      if (insertError) {
        setError(insertError.message)
      }
      // Always refresh — either rehydrates the profile or rolls back.
      await refreshTeams()
    },
    [currentUserId, teams, refreshTeams],
  )

  const removeCreatorFromTeam = useCallback(
    async (teamId: string, creatorId: string) => {
      if (!currentUserId) return
      setTeams((prev) =>
        prev.map((t) =>
          t.id === teamId
            ? {
                ...t,
                members: t.members.filter((m) => m.creator_id !== creatorId),
              }
            : t,
        ),
      )
      const supabase = createClient()
      const { error: deleteError } = await supabase
        .from('creator_team_members')
        .delete()
        .eq('team_id', teamId)
        .eq('creator_id', creatorId)
      if (deleteError) {
        setError(deleteError.message)
        await refreshTeams()
      }
    },
    [currentUserId, refreshTeams],
  )

  const createTeamAndAddCreator = useCallback(
    async (teamName: string, creatorId: string) => {
      if (!currentUserId) return
      const trimmed = teamName.trim()
      if (!trimmed) return
      const supabase = createClient()
      const color = pickNextColor(teams.length)
      const position =
        teams.length > 0 ? Math.max(...teams.map((t) => t.position)) + 1 : 0
      const teamPayload = {
        owner_id: currentUserId,
        name: trimmed,
        color,
        position,
      }
      const { data: teamRow, error: teamErr } = await supabase
        .from('creator_teams')
        .insert(teamPayload as never)
        .select('*')
        .single()
      if (teamErr || !teamRow) {
        setError(teamErr?.message || t('mappage.error_create_team'))
        return
      }
      const newTeamId = (teamRow as { id: string }).id
      const memberPayload = { team_id: newTeamId, creator_id: creatorId }
      const { error: memberErr } = await supabase
        .from('creator_team_members')
        .insert(memberPayload as never)
      if (memberErr) {
        setError(memberErr.message)
      }
      await refreshTeams()
    },
    [currentUserId, teams, pickNextColor, refreshTeams],
  )

  // ─── Handlers exposed to <CreatorMap /> ───────────────────
  // Stable object so CreatorMap's memos don't churn on every render.
  // Only changes when one of the underlying handlers OR `teams` changes.
  const mapTeamHandlers = useMemo<MapTeamHandlers>(
    () => ({
      teams,
      addCreatorToTeam,
      removeCreatorFromTeam,
      createTeamAndAddCreator,
    }),
    [teams, addCreatorToTeam, removeCreatorFromTeam, createTeamAndAddCreator],
  )

  return (
    <div className="space-y-6">
      <CreatorMap
        creators={creators}
        currentUserId={currentUserId}
        isAuthenticated={isAuthenticated}
        currentUserMapLocation={currentUserMapLocation}
        teamHandlers={isAuthenticated ? mapTeamHandlers : null}
      />

      <TeamsPanel
        teams={teams}
        isAuthenticated={isAuthenticated}
        currentUserId={currentUserId}
        creatingTeam={creatingTeam}
        error={error}
        onCreateEmptyTeam={() => void createEmptyTeam()}
        onRenameTeam={renameTeam}
        onRecolorTeam={recolorTeam}
        onDeleteTeam={deleteTeam}
        onRemoveMember={removeCreatorFromTeam}
      />
    </div>
  )
}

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

function TeamsPanel({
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

// ─── Helpers — Supabase row normalization ────────────────────

interface RawTeamRow {
  id: string
  owner_id: string
  name: string
  color: TeamColor | null
  position: number
  created_at: string
  updated_at: string
  members?: Array<{
    creator_id: string
    added_at: string
    note: string | null
    profile: {
      id: string
      username: string
      display_name: string | null
      avatar_url: string | null
      city: string | null
      expertise_tags?: { tag: string }[] | null
    } | null
  }> | null
}

function normalizeTeam(row: RawTeamRow): CreatorTeamWithMembers {
  return {
    id: row.id,
    owner_id: row.owner_id,
    name: row.name,
    color: row.color,
    position: row.position,
    created_at: row.created_at,
    updated_at: row.updated_at,
    members: (row.members ?? []).map((m) => ({
      creator_id: m.creator_id,
      added_at: m.added_at,
      note: m.note,
      profile: m.profile
        ? {
            id: m.profile.id,
            username: m.profile.username,
            display_name: m.profile.display_name,
            avatar_url: m.profile.avatar_url,
            city: m.profile.city,
            expertise_tags: (m.profile.expertise_tags ?? []).map((t) => t.tag),
          }
        : null,
    })),
  }
}
