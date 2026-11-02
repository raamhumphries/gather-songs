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
 *   type-inference. Every write follows that.
 *
 * v0.11.105 (C-13): the team state + writes → `useCreatorTeams.ts`, the
 * teams section → `TeamsPanel.tsx`. Behaviour lock:
 * `src/test/map-page-client.render.test.tsx`.
 */

import { CreatorMap } from './CreatorMap'
import { TeamsPanel } from './TeamsPanel'
import { useCreatorTeams } from './useCreatorTeams'
import type { CreatorTeamWithMembers, MapCreator } from '@/t/database'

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
  /** v0.11.119 — m025 has run: offer "only creators with an open call". */
  openCallSupported?: boolean
  /** v0.11.128 — m028 has run: offer the details / services filter. */
  detailsSupported?: boolean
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

export function MapPageClient({
  creators,
  currentUserId,
  isAuthenticated,
  currentUserMapLocation,
  initialTeams,
  openCallSupported = false,
  detailsSupported = false,
}: MapPageClientProps) {
  const {
    teams, creatingTeam, error, mapTeamHandlers,
    createEmptyTeam, renameTeam, recolorTeam, deleteTeam, removeCreatorFromTeam,
  } = useCreatorTeams({ currentUserId, isAuthenticated, initialTeams })

  return (
    <div className="space-y-6">
      <CreatorMap
        creators={creators}
        currentUserId={currentUserId}
        isAuthenticated={isAuthenticated}
        currentUserMapLocation={currentUserMapLocation}
        teamHandlers={isAuthenticated ? mapTeamHandlers : null}
        openCallSupported={openCallSupported}
        detailsSupported={detailsSupported}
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
