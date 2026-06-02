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
 * Accessibility (v0.11.53):
 *   - The container is `role="menu"` (NOT dialog). The teams are
 *     `role="menuitemcheckbox"` with `aria-checked` reflecting membership.
 *   - Arrow keys (Up/Down) move focus between team items; Home/End jump
 *     to the first/last item. Enter/Space toggles membership. This is
 *     the standard menu pattern from WAI-ARIA Authoring Practices.
 *   - The "צוות חדש" footer is a `menuitem` (not menuitemcheckbox — it
 *     doesn't have a binary checked state).
 *   - The whole menu closes on Escape or outside click; focus returns
 *     to the trigger element via the parent's `onClose` handler.
 *   - Pure click/keyboard interactions (no drag-and-drop) — this is
 *     WCAG 2.2 Success Criterion 2.5.7 compliant by construction since
 *     there is no drag interaction to provide an alternative for.
 *   - All visible text is in Hebrew; aria-labels and titles included.
 *
 * Before v0.11.53 this component was wrongly `role="dialog"`. A menu
 * is the correct semantic — the items are short, single-click actions
 * and there's no extended form to fill in (the inline "new team" form
 * is a progressive enhancement that's only shown after explicit opt-in).
 */

import { useEffect, useRef, useState, useId } from 'react'
import { Plus, Check, Loader2, Users } from 'lucide-react'
import type { CreatorTeamWithMembers } from '@/t/database'
import { useTranslation } from '@/i18n/I18nProvider'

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
  // v0.11.58 — all visible labels + aria-labels + error messages routed
  // through the dictionary. `{name}`/`{role}` interpolation is done at
  // call site via `.replace()`.
  const { t } = useTranslation()
  const wrapperRef = useRef<HTMLDivElement | null>(null)
  const newTeamInputRef = useRef<HTMLInputElement | null>(null)
  // Refs to each focusable menuitem in DOM order. Used by the arrow-key
  // handler to move focus between items without leaving the menu.
  const itemRefs = useRef<Array<HTMLElement | null>>([])

  const [busyTeamId, setBusyTeamId] = useState<string | null>(null)
  const [isCreating, setIsCreating] = useState(false)
  const [showNewTeamInput, setShowNewTeamInput] = useState(false)
  const [newTeamName, setNewTeamName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [focusedIndex, setFocusedIndex] = useState(0)

  const baseId = useId()
  const titleId = `${baseId}-title`

  // Reset internal state if the creator anchor changes — e.g., the menu was
  // open for creator A and the parent reopened it for creator B without an
  // unmount in between. (React hygiene rule: reset state on prop change.)
  useEffect(() => {
    setShowNewTeamInput(false)
    setNewTeamName('')
    setError(null)
    setBusyTeamId(null)
    setIsCreating(false)
    setFocusedIndex(0)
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

  // Auto-focus the first item when the menu opens, so keyboard users
  // can immediately press Down to start navigating. We delay until next
  // tick to ensure the refs have populated.
  useEffect(() => {
    const t = setTimeout(() => {
      itemRefs.current[0]?.focus()
    }, 0)
    return () => clearTimeout(t)
    // Only run on initial mount; subsequent focus moves are handled by
    // the arrow-key navigation below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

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
      setError((e as Error).message || t('teammenu.error_update'))
    } finally {
      setBusyTeamId(null)
    }
  }

  const handleCreateTeam = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = newTeamName.trim()
    if (!trimmed) {
      setError(t('teammenu.error_name_missing'))
      return
    }
    if (trimmed.length > 60) {
      setError(t('teammenu.error_name_long'))
      return
    }
    setIsCreating(true)
    setError(null)
    try {
      await onCreateTeamAndAdd(trimmed, creatorId)
      onClose()
    } catch (err) {
      setError((err as Error).message || t('teammenu.error_create_fb'))
    } finally {
      setIsCreating(false)
    }
  }

  // Total focusable item count: each team + the "create new team" footer
  // button (when collapsed; when the inline form is open, focus management
  // is handled by the form's own elements).
  const itemCount = teams.length + (showNewTeamInput ? 0 : 1)

  // Standard WAI-ARIA menu keyboard pattern. Arrow keys cycle, Home/End
  // jump to bounds. Implemented at the container level so we don't have
  // to add a keydown handler to every menu item.
  const handleMenuKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    // Don't interfere when the "new team" inline form is open — that's a
    // text input that should own its own arrow-key behaviour.
    if (showNewTeamInput) return
    if (itemCount === 0) return

    let nextIndex = focusedIndex
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault()
        nextIndex = (focusedIndex + 1) % itemCount
        break
      case 'ArrowUp':
        e.preventDefault()
        nextIndex = (focusedIndex - 1 + itemCount) % itemCount
        break
      case 'Home':
        e.preventDefault()
        nextIndex = 0
        break
      case 'End':
        e.preventDefault()
        nextIndex = itemCount - 1
        break
      default:
        return
    }
    setFocusedIndex(nextIndex)
    itemRefs.current[nextIndex]?.focus()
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
      role="menu"
      aria-labelledby={titleId}
      onKeyDown={handleMenuKeyDown}
      className="glass-lg rounded-2xl p-3 flex flex-col gap-2 shadow-2xl"
      style={menuStyle}
    >
      <div id={titleId} className="px-1 pb-2 border-b border-white/10">
        <p className="text-xs text-white/65">{t('teammenu.add_short')}</p>
        <p className="text-sm font-semibold text-white truncate">{creatorName}</p>
      </div>

      {/* Teams list — each row is a menuitemcheckbox so AT users can hear
          "אדם להקה — selected" / "אדם להקה — not selected" instead of just
          "button, pressed". */}
      <div className="flex-1 overflow-y-auto space-y-1 -mx-1 px-1">
        {teams.length === 0 ? (
          <div className="px-2 py-3 text-center text-xs text-white/65" role="none">
            <Users className="w-5 h-5 mx-auto mb-1.5 opacity-60" aria-hidden="true" />
            {t('teammenu.empty_create_hint')}
          </div>
        ) : (
          teams.map((team, idx) => {
            const isMember = team.members.some((m) => m.creator_id === creatorId)
            const isBusy = busyTeamId === team.id
            return (
              <button
                key={team.id}
                ref={(el) => { itemRefs.current[idx] = el }}
                type="button"
                role="menuitemcheckbox"
                aria-checked={isMember}
                tabIndex={focusedIndex === idx ? 0 : -1}
                onClick={() => handleToggleTeam(team)}
                onFocus={() => setFocusedIndex(idx)}
                disabled={!!busyTeamId}
                className={`w-full text-start flex items-center gap-2 rounded-xl px-3 py-2 text-sm transition-colors border ${
                  isMember
                    ? 'bg-cyan-400/10 border-cyan-400/30 text-cyan-100 hover:bg-cyan-400/15'
                    : 'bg-white/[0.03] border-white/5 text-white/85 hover:bg-white/[0.07] hover:text-white'
                } disabled:opacity-50 disabled:cursor-not-allowed`}
                aria-label={
                  (isMember
                    ? t('teammenu.member_added_aria')
                    : t('teammenu.member_absent_aria'))
                    .replace('{role}', team.name)
                    .replace('{name}', creatorName)
                }
              >
                <span
                  className="w-3 h-3 rounded-full flex-shrink-0"
                  style={{ background: teamColorAccent(team.color) }}
                  aria-hidden="true"
                />
                <span className="flex-1 min-w-0 truncate">{team.name}</span>
                <span className="text-[10px] text-white/65 tabular-nums" aria-hidden="true">
                  {team.members.length}
                </span>
                {isBusy ? (
                  <Loader2 className="w-4 h-4 animate-spin flex-shrink-0" aria-hidden="true" />
                ) : isMember ? (
                  <Check className="w-4 h-4 text-cyan-300 flex-shrink-0" aria-hidden="true" />
                ) : (
                  <Plus className="w-4 h-4 text-white/65 flex-shrink-0" aria-hidden="true" />
                )}
              </button>
            )
          })
        )}
      </div>

      {/* Create new team — collapsed by default, expands to an inline form.
          When collapsed, the button is a menuitem so it participates in
          arrow-key navigation. When expanded, focus moves into the form
          and the menuitem dynamics are paused (input owns the keyboard). */}
      <div className="border-t border-white/10 pt-2">
        {showNewTeamInput ? (
          <form onSubmit={handleCreateTeam} className="space-y-2">
            <label htmlFor={`${baseId}-new-team`} className="block text-[11px] text-white/65">
              {t('teammenu.new_name_label')}
            </label>
            <input
              id={`${baseId}-new-team`}
              ref={newTeamInputRef}
              type="text"
              value={newTeamName}
              onChange={(e) => setNewTeamName(e.target.value)}
              placeholder={t('teammenu.new_name_placeholder')}
              maxLength={60}
              disabled={isCreating}
              className="input-glass text-sm py-2"
            />
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={isCreating || !newTeamName.trim()}
                className="btn-cyan flex-1 text-xs py-2 px-3 disabled:opacity-50"
              >
                {isCreating ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    {t('teammenu.creating')}
                  </>
                ) : (
                  <>
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    {t('teammenu.create_and_add')}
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
                {t('teammenu.new_team_cancel')}
              </button>
            </div>
          </form>
        ) : (
          <button
            ref={(el) => { itemRefs.current[teams.length] = el }}
            type="button"
            role="menuitem"
            tabIndex={focusedIndex === teams.length ? 0 : -1}
            onClick={() => setShowNewTeamInput(true)}
            onFocus={() => setFocusedIndex(teams.length)}
            className="w-full flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-violet-200 hover:text-violet-100 bg-violet-400/5 hover:bg-violet-400/10 border border-violet-400/20 hover:border-violet-400/40 transition-colors"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>{t('teammenu.new_team')}</span>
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
