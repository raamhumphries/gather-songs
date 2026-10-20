'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { createClient } from '@/lib/sb/client'
import { useTranslation } from '@/i18n/I18nProvider'
import type { CreatorTeamWithMembers, TeamColor } from '@/t/database'
import type { MapTeamHandlers } from './MapPageClient'

/**
 * src/c/map/useCreatorTeams.ts  (v0.11.105 — C-13)
 *
 * The /map page's team state and every write to `creator_teams` /
 * `creator_team_members`, moved verbatim out of `MapPageClient.tsx`:
 * create (default name, palette colour, next position), rename /
 * recolor / delete (optimistic, re-fetched on error), add / remove a
 * member, create-and-add from the map, and the re-fetch's row mapping.
 *
 * Behaviour lock: `src/test/map-page-client.render.test.tsx`.
 */

const DEFAULT_PALETTE: TeamColor[] = ['cyan', 'violet', 'lime', 'amber', 'pink']

interface UseCreatorTeamsArgs {
  currentUserId: string | null
  isAuthenticated: boolean
  initialTeams: CreatorTeamWithMembers[]
}

export function useCreatorTeams({ currentUserId, isAuthenticated, initialTeams }: UseCreatorTeamsArgs) {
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

  return {
    teams, creatingTeam, error, mapTeamHandlers,
    createEmptyTeam, renameTeam, recolorTeam, deleteTeam, removeCreatorFromTeam,
  }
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
