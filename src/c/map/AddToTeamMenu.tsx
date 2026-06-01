'use client'

/**
 * AddToTeamMenu — small dropdown that appears when a user clicks
 * "+ לצוות" on a creator row in the Creator Map list.
 *
 * Lists all of the current user's teams + a "צוות חדש" footer that
 * creates a fresh team AND adds the current creator to it in one step.
 * Teams that already contain the creator are visually marked with a ✓
 * and clicking them REMOVES the creator from the team — so the same
 * menu is the single affordance for both "add to" and "remove from".
 *
 * Accessibility:
 *   - Pure click/keyboard interactions (no drag-and-drop) — this is
 *     WCAG 2.2 Success Criterion 2.5.7 compliant by construction since
 *     there is no drag interaction to provide an alternative for.
 *   - Closes on outside click and on Escape.
 *   - All visible text is in Hebrew; aria-labels and titles included.
 */

import { useEffect, useRef, useState } from 'react'
import { Plus, Check, Loader2, Users } from 'lucide-react'
import type { CreatorTeamWithMembers } from '@/t/database'

interface AddToTeamMenuProps {
  /** The creator being added/removed. */
  creatorId: string
  creatorName: string
  /** All of the current user's teams (with members joined). */
  teams: CreatorTeamWithMembers[]
  /** Close handler — called on outside click, escape, or after a successful op. */
  onClose: () => void
  /** Add the creator to a specific existing team. Returns when the write resolves. */
  onAddToTeam: (teamId: string, creatorId: string) => Promise<void>
  /** Remove the creator from a specific existing team. */
  onRemoveFromTeam: (teamId: string, creatorId: string) => Promise<void>
  /** Create a NEW team with the given name and immediately add the creator to it. */
  onCreateTeamAndAdd: (teamName: string, creatorId: string) => Promise<void>
  /** Anchor element rect — used to position the menu in the viewport. */
  anchorRect: DOMRect | null
}

export function AddToTeamMenu({
  creatorId,
  creatorName,
  teams,
  onClose,
  onAddToTeam,
  onRemoveFromTeam,
  onCreateTeamAndAdd,
  anchorRect,
}: AddToTeamMenuProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null)
  const newTeamInputRef = useRef<HTMLInputElement | null>(null)

  const [busyTeamId, setBusyTeamId] = useState<string | null>(null)
  const [isCreating, setIsCreating] = useState(false)
  const [showNewTeamInput, setShowNewTeamInput] = useState(false)
  const [newTeamName, setNewTeamName] = useState('')
  const [error, setError] = useState<string | null>(null)

  // Reset internal state if the creator anchor changes — e.g., the menu was
  // open for creator A and the parent reopened it for creator B without an
  // unmount in between. (React hygiene rule: reset state on prop change.)
  useEffect(() => {
    setShowNewTeamInput(false)
    setNewTeamName('')
    setError(null)
    setBusyTeamId(null)
    setIsCreating(false)
  }, [creatorId])

  // Outside click + Escape → close.
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        onClose()
      }
    }
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [onClose])

  // When the user picks "צוות חדש", focus the input right away so the
  // keyboard flow stays smooth.
  useEffect(() => {
    if (showNewTeamInput) {
      newTeamInputRef.current?.focus()
    }
  }, [showNewTeamInput])

  const handleToggleTeam = async (team: CreatorTeamWithMembers) => {
    if (busyTeamId) return
    setError(null)
    setBusyTeamId(team.id)
    const isMember = team.members.some((m) => m.creator_id === creatorId)
    try {
      if (isMember) {
        await onRemoveFromTeam(team.id, creatorId)
      } else {
        await onAddToTeam(team.id, creatorId)
      }
      onClose()
    } catch (e) {
      setError((e as Error).message || 'אירעה שגיאה בעת עדכון הצוות')
    } finally {
      setBusyTeamId(null)
    }
  }

  const handleCreateTeam = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = newTeamName.trim()
    if (!trimmed) {
      setError('הזינ/י שם לצוות החדש')
      return
    }
    if (trimmed.length > 60) {
      setError('שם הצוות ארוך מדי (עד 60 תווים)')
      return
    }
    setIsCreating(true)
    setError(null)
    try {
      await onCreateTeamAndAdd(trimmed, creatorId)
      onClose()
    } catch (err) {
      setError((err as Error).message || 'אירעה שגיאה ביצירת הצוות')
    } finally {
      setIsCreating(false)
    }
  }

  // Position the menu near the anchor — but always within the viewport.
  // Width is fixed at 280px; we flip to the left edge of the anchor when
  // the right edge would overflow. (`anchorRect` comes from getBoundingClientRect,
  // so values are already in viewport coordinates and work with `position:fixed`.)
  const MENU_WIDTH = 280
  const MENU_OFFSET = 8
  let menuStyle: React.CSSProperties = {
    position: 'fixed',
    zIndex: 1100,
    width: MENU_WIDTH,
    maxHeight: 'min(70vh, 480px)',
  }
  if (anchorRect) {
    const top = Math.min(
      anchorRect.bottom + MENU_OFFSET,
      window.innerHeight - 100, // never push the menu past the bottom edge
    )
    // RTL anchor strategy: try to align the menu's RIGHT edge with the
    // anchor's right edge first; if that pushes the LEFT edge off-screen
    // (the anchor is too close to the left edge of the viewport), align
    // the menu's LEFT edge with the anchor's left edge instead.
    let left = anchorRect.right - MENU_WIDTH
    if (left < 8) left = Math.min(anchorRect.left, window.innerWidth - MENU_WIDTH - 8)
    menuStyle = { ...menuStyle, top, left }
  }

  return (
    <div
      ref={wrapperRef}
      role="dialog"
      aria-label={`הוסף את ${creatorName} לצוות`}
      className="glass-lg rounded-2xl p-3 flex flex-col gap-2 shadow-2xl"
      style={menuStyle}
    >
      <div className="px-1 pb-2 border-b border-white/10">
        <p className="text-xs text-white/50">הוספה לצוות</p>
        <p className="text-sm font-semibold text-white truncate">{creatorName}</p>
      </div>

      {/* Teams list */}
      <div className="flex-1 overflow-y-auto space-y-1 -mx-1 px-1">
        {teams.length === 0 ? (
          <div className="px-2 py-3 text-center text-xs text-white/60">
            <Users className="w-5 h-5 mx-auto mb-1.5 opacity-60" />
            עדיין אין לך צוותים. צור/י צוות חדש למטה.
          </div>
        ) : (
          teams.map((team) => {
            const isMember = team.members.some((m) => m.creator_id === creatorId)
            const isBusy = busyTeamId === team.id
            return (
              <button
                key={team.id}
                type="button"
                onClick={() => handleToggleTeam(team)}
                disabled={!!busyTeamId}
                className={`w-full text-right flex items-center gap-2 rounded-xl px-3 py-2 text-sm transition-colors border ${
                  isMember
                    ? 'bg-cyan-400/10 border-cyan-400/30 text-cyan-100 hover:bg-cyan-400/15'
                    : 'bg-white/[0.03] border-white/5 text-white/80 hover:bg-white/[0.07] hover:text-white'
                } disabled:opacity-50 disabled:cursor-not-allowed`}
                title={isMember ? `הסר את ${creatorName} מהצוות` : `הוסף את ${creatorName} לצוות`}
                aria-pressed={isMember}
              >
                <span
                  className="w-3 h-3 rounded-full flex-shrink-0"
                  style={{ background: teamColorAccent(team.color) }}
                  aria-hidden="true"
                />
                <span className="flex-1 min-w-0 truncate">{team.name}</span>
                <span className="text-[10px] text-white/60 tabular-nums">
                  {team.members.length}
                </span>
                {isBusy ? (
                  <Loader2 className="w-4 h-4 animate-spin flex-shrink-0" />
                ) : isMember ? (
                  <Check className="w-4 h-4 text-cyan-300 flex-shrink-0" />
                ) : (
                  <Plus className="w-4 h-4 text-white/60 flex-shrink-0" />
                )}
              </button>
            )
          })
        )}
      </div>

      {/* Create new team — collapsed by default, expands to an inline form */}
      <div className="border-t border-white/10 pt-2">
        {showNewTeamInput ? (
          <form onSubmit={handleCreateTeam} className="space-y-2">
            <label className="block text-[11px] text-white/50">
              שם הצוות החדש
            </label>
            <input
              ref={newTeamInputRef}
              type="text"
              value={newTeamName}
              onChange={(e) => setNewTeamName(e.target.value)}
              placeholder="לדוגמה: להקה ראשית"
              maxLength={60}
              disabled={isCreating}
              className="input-glass text-sm py-2"
              aria-label="שם הצוות החדש"
            />
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={isCreating || !newTeamName.trim()}
                className="btn-cyan flex-1 text-xs py-2 px-3 disabled:opacity-50"
              >
                {isCreating ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    יוצר...
                  </>
                ) : (
                  <>
                    <Plus className="w-3.5 h-3.5" />
                    צור והוסף
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowNewTeamInput(false)
                  setNewTeamName('')
                  setError(null)
                }}
                disabled={isCreating}
                className="btn-ghost text-xs py-2 px-3"
              >
                ביטול
              </button>
            </div>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setShowNewTeamInput(true)}
            className="w-full flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-violet-200 hover:text-violet-100 bg-violet-400/5 hover:bg-violet-400/10 border border-violet-400/20 hover:border-violet-400/40 transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>צוות חדש</span>
          </button>
        )}
      </div>

      {error && (
        <p
          className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/20 rounded-lg px-2 py-1.5"
          role="alert"
        >
          {error}
        </p>
      )}
    </div>
  )
}

/** Map the optional team color name to the actual CSS color used on chips. */
function teamColorAccent(color: string | null | undefined): string {
  switch (color) {
    case 'violet':
      return '#A855F7'
    case 'lime':
      return '#AAFF00'
    case 'amber':
      return '#FFB800'
    case 'pink':
      return '#EC4899'
    case 'cyan':
    default:
      return '#00E5FF'
  }
}
