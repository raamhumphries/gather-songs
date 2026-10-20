'use client'

import { useCallback, useState } from 'react'
import type { MapCreator } from '@/t/database'
import type { MapTeamHandlers } from './MapPageClient'

/**
 * src/c/map/useTeamMenu.ts  (v0.11.98 — C-8)
 *
 * The per-row "+ לצוות" menu (0.11.41), split out of `CreatorMap.tsx`
 * verbatim: which creator the menu is open for (+ the anchor's rect so
 * <AddToTeamMenu /> can position itself), and the bound handlers, which
 * no-op cleanly when there are no team handlers (guests).
 *
 * Behaviour lock: `src/test/creator-map.render.test.tsx`.
 */
export function useTeamMenu(teamHandlers: MapTeamHandlers | null | undefined) {
  const [teamMenuFor, setTeamMenuFor] = useState<{
    creator: MapCreator
    anchorRect: DOMRect
  } | null>(null)
  const handleCloseTeamMenu = useCallback(() => setTeamMenuFor(null), [])
  const handleAddToTeam = useCallback(
    async (teamId: string, creatorId: string) => {
      if (!teamHandlers) return
      await teamHandlers.addCreatorToTeam(teamId, creatorId)
    },
    [teamHandlers],
  )
  const handleRemoveFromTeam = useCallback(
    async (teamId: string, creatorId: string) => {
      if (!teamHandlers) return
      await teamHandlers.removeCreatorFromTeam(teamId, creatorId)
    },
    [teamHandlers],
  )
  const handleCreateTeamAndAdd = useCallback(
    async (teamName: string, creatorId: string) => {
      if (!teamHandlers) return
      await teamHandlers.createTeamAndAddCreator(teamName, creatorId)
    },
    [teamHandlers],
  )
  const handleOpenTeamMenu = useCallback((creator: MapCreator, anchorRect: DOMRect) => {
    setTeamMenuFor({ creator, anchorRect })
  }, [])

  return {
    teamMenuFor,
    handleOpenTeamMenu,
    handleCloseTeamMenu,
    handleAddToTeam,
    handleRemoveFromTeam,
    handleCreateTeamAndAdd,
  }
}
