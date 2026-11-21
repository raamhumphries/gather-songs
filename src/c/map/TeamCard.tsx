'use client'

/**
 * TeamCard — a single user-owned team rendered as a glass card.
 *
 * Layout (RTL):
 *   ┌──────────────────────────────────────────────────┐
 *   │ ● Team name • 4               [+] [⋯]            │  ← Header
 *   │ ────────────────────────────────────────────────── │
 *   │  [Member chip × N]                                 │  ← Members
 *   │  [Empty state if N=0]                              │
 *   └──────────────────────────────────────────────────┘
 *
 *   - The [+] button in the top-right (start, in RTL) corner creates a
 *     NEW team — per spec ("a plus button in the top-right corner of
 *     the team card"). Every team card carries it so the affordance is
 *     consistent regardless of which card the user is looking at.
 *   - The [⋯] button opens an inline action menu (rename / change
 *     color / delete) — kept tiny so the card header doesn't bloat.
 *   - Member chips have an × to remove the creator from this team
 *     without leaving the card.
 *
 * Accessibility:
 *   - Every actionable element has an aria-label or visible Hebrew text.
 *   - All interactions are click/keyboard — no drag-and-drop (WCAG 2.2
 *     SC 2.5.7 satisfied by absence of drag).
 *   - The card itself is NOT a single button; each member's chip and
 *     each header control is independently focusable.
 */

import { useEffect, useRef, useState } from 'react'
import {
  Plus,
  MoreVertical,
  Trash2,
  Pencil,
  Palette,
  X,
  Loader2,
  UserCircle2,
} from 'lucide-react'
import { LLink as Link } from '@/c/ui/LLink'
import type { CreatorTeamWithMembers, TeamColor } from '@/t/database'
import { useTranslation } from '@/i18n/I18nProvider'

interface TeamCardProps {
  team: CreatorTeamWithMembers
  /** Notify parent that the user wants to start a NEW (empty) team. */
  onCreateNewTeam: () => void
  /** Rename this team. */
  onRenameTeam: (teamId: string, newName: string) => Promise<void>
  /** Change this team's accent color. */
  onRecolorTeam: (teamId: string, color: TeamColor) => Promise<void>
  /** Delete this team. */
  onDeleteTeam: (teamId: string) => Promise<void>
  /** Remove a single member from this team. */
  onRemoveMember: (teamId: string, creatorId: string) => Promise<void>
}

const TEAM_COLORS: TeamColor[] = ['cyan', 'violet', 'lime', 'amber', 'pink']

const TEAM_COLOR_HEX: Record<TeamColor, string> = {
  cyan: '#00E5FF',
  violet: '#A855F7',
  lime: '#AAFF00',
  amber: '#FFB800',
  pink: '#EC4899',
}

// v0.11.58 — color labels are now dictionary keys. The lookup table is
// stable per locale; callers resolve the literal at render time via
// `t(TEAM_COLOR_KEY[color])`. The hex map above stays as-is (it's the
// canonical accent color, not a label).
const TEAM_COLOR_KEY: Record<TeamColor, string> = {
  cyan: 'team.color_cyan',
  violet: 'team.color_violet',
  lime: 'team.color_lime',
  amber: 'team.color_amber',
  pink: 'team.color_pink',
}

export function TeamCard({
  team,
  onCreateNewTeam,
  onRenameTeam,
  onRecolorTeam,
  onDeleteTeam,
  onRemoveMember,
}: TeamCardProps) {
  // v0.11.58 — every visible label + every aria-label routed through
  // the dictionary. `TEAM_COLOR_KEY` lookups happen here, not at
  // module scope, so the per-locale resolution stays inside the
  // component subtree that has the I18nProvider context.
  const { t } = useTranslation()
  const accent = TEAM_COLOR_HEX[team.color ?? 'cyan']

  // ─── Inline menu (rename / recolor / delete) ───
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement | null>(null)
  useEffect(() => {
    if (!menuOpen) return
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false)
      }
    }
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false)
    }
    document.addEventListener('mousedown', handler)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('mousedown', handler)
      document.removeEventListener('keydown', escape)
    }
  }, [menuOpen])

  // ─── Rename mode ───
  const [isRenaming, setIsRenaming] = useState(false)
  const [nameDraft, setNameDraft] = useState(team.name)
  const [renameBusy, setRenameBusy] = useState(false)
  const renameInputRef = useRef<HTMLInputElement | null>(null)
  // Keep the local draft in sync if the team is renamed elsewhere (e.g.,
  // a future realtime update). Without this, opening rename later would
  // show the previous draft, not the current name.
  useEffect(() => {
    if (!isRenaming) setNameDraft(team.name)
  }, [team.name, isRenaming])
  useEffect(() => {
    if (isRenaming) {
      renameInputRef.current?.focus()
      renameInputRef.current?.select()
    }
  }, [isRenaming])

  // ─── Recolor submenu ───
  const [showColorPicker, setShowColorPicker] = useState(false)

  // ─── Per-member busy state (so multiple removes don't race) ───
  const [removingCreatorId, setRemovingCreatorId] = useState<string | null>(null)

  // ─── Action handlers ───────────────────────────────────────
  const handleRenameSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    const trimmed = nameDraft.trim()
    if (!trimmed || trimmed === team.name) {
      setIsRenaming(false)
      setNameDraft(team.name)
      return
    }
    if (trimmed.length > 60) return
    setRenameBusy(true)
    try {
      await onRenameTeam(team.id, trimmed)
      setIsRenaming(false)
    } finally {
      setRenameBusy(false)
    }
  }

  const handleRecolor = async (color: TeamColor) => {
    setShowColorPicker(false)
    setMenuOpen(false)
    if (color === team.color) return
    await onRecolorTeam(team.id, color)
  }

  const handleDelete = async () => {
    setMenuOpen(false)
    if (
      !confirm(
        t('team.confirm_delete_named')
          .replace('{name}', team.name)
          .replace('{count}', String(team.members.length)),
      )
    ) {
      return
    }
    await onDeleteTeam(team.id)
  }

  const handleRemoveMember = async (creatorId: string) => {
    if (removingCreatorId) return
    setRemovingCreatorId(creatorId)
    try {
      await onRemoveMember(team.id, creatorId)
    } finally {
      setRemovingCreatorId(null)
    }
  }

  return (
    <div
      className="glass-lg rounded-2xl p-4 relative"
      style={{
        // Subtle accent — a thin gradient bar at the top of the card
        // and a tinted left border so each team is visually distinct
        // without competing for attention.
        backgroundImage: `linear-gradient(180deg, ${accent}10 0%, transparent 80px)`,
        borderColor: 'rgba(255,255,255,0.08)',
      }}
    >
      {/* Header */}
      <div className="flex items-center gap-2 mb-3">
        {/* Title block — fills the row, leaves room for the action buttons */}
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <span
            className="w-3 h-3 rounded-full flex-shrink-0"
            style={{
              background: accent,
              boxShadow: `0 0 8px ${accent}aa`,
            }}
            aria-hidden="true"
          />
          {isRenaming ? (
            <form onSubmit={handleRenameSubmit} className="flex-1 min-w-0">
              <input
                ref={renameInputRef}
                type="text"
                value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value)}
                onBlur={() => void handleRenameSubmit()}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setIsRenaming(false)
                    setNameDraft(team.name)
                  }
                }}
                maxLength={60}
                disabled={renameBusy}
                className="w-full bg-white/5 border border-cyan-400/30 rounded-lg px-2 py-1 text-sm font-semibold text-white outline-none focus:border-cyan-400/60"
                aria-label={t('team.rename_aria')}
              />
            </form>
          ) : (
            <h3 className="text-sm font-bold text-white truncate" title={team.name}>
              {team.name}
            </h3>
          )}
          <span
            className="text-[10px] tabular-nums px-2 py-0.5 rounded-full bg-white/5 text-white/60 flex-shrink-0"
            aria-label={t('team.member_count').replace('{count}', String(team.members.length))}
          >
            {team.members.length}
          </span>
        </div>

        {/* Action buttons — sit on the visually-end side (left in RTL).
            Per spec the "+" button is in the top-right corner of the
            card. In RTL, the top-right is the START position. We use
            absolute positioning so the + sits exactly there regardless
            of the rest of the header. */}
        <div className="relative flex items-center gap-1 flex-shrink-0">
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            className="w-7 h-7 rounded-lg flex items-center justify-center text-white/60 hover:text-white hover:bg-white/10 transition-colors"
            aria-label={t('team.menu_aria')}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
          >
            <MoreVertical className="w-4 h-4" />
          </button>

          {/* Inline action menu (rename / recolor / delete) */}
          {menuOpen && (
            <div
              ref={menuRef}
              role="menu"
              aria-label={t('team.menu_aria')}
              className="absolute top-9 left-0 z-20 glass-lg rounded-xl p-1 w-44 shadow-2xl"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setIsRenaming(true)
                  setMenuOpen(false)
                }}
                className="w-full text-start flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-white/80 hover:bg-white/10 hover:text-white"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>{t('team.rename_label')}</span>
              </button>

              <div className="relative">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => setShowColorPicker((v) => !v)}
                  className="w-full text-start flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-white/80 hover:bg-white/10 hover:text-white"
                  aria-haspopup="menu"
                  aria-expanded={showColorPicker}
                >
                  <Palette className="w-3.5 h-3.5" />
                  <span>{t('team.recolor_label')}</span>
                </button>
                {showColorPicker && (
                  <div className="absolute top-0 left-full ml-1 glass-lg rounded-xl p-1.5 flex flex-col gap-1 shadow-2xl z-30">
                    {TEAM_COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => void handleRecolor(c)}
                        className={`w-full flex items-center gap-2 rounded-lg px-2 py-1 text-[11px] hover:bg-white/10 transition-colors ${
                          team.color === c ? 'bg-white/10 text-white' : 'text-white/70'
                        }`}
                        aria-pressed={team.color === c}
                      >
                        <span
                          className="w-3 h-3 rounded-full flex-shrink-0"
                          style={{ background: TEAM_COLOR_HEX[c] }}
                          aria-hidden="true"
                        />
                        <span>{t(TEAM_COLOR_KEY[c])}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                role="menuitem"
                onClick={() => void handleDelete()}
                className="w-full text-start flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-rose-300 hover:bg-rose-500/10 hover:text-rose-200"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{t('team.delete_label')}</span>
              </button>
            </div>
          )}

          {/* The "+" button — explicit top-right placement per spec.
              Creates a brand-new empty team in the parent's list. */}
          <button
            type="button"
            onClick={onCreateNewTeam}
            className="w-7 h-7 rounded-lg flex items-center justify-center bg-cyan-400/10 border border-cyan-400/30 text-cyan-200 hover:bg-cyan-400/20 hover:text-cyan-100 transition-colors"
            title={t('team.create_new')}
            aria-label={t('team.create_new')}
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Member list — chips with a remove × on each.
          On mobile chips wrap into multiple rows; on wider screens they
          flow in a single row until they fill the width. */}
      {team.members.length === 0 ? (
        <div className="rounded-xl border border-dashed border-white/10 px-4 py-5 text-center">
          <UserCircle2 className="w-7 h-7 mx-auto text-white/55 mb-2" aria-hidden="true" />
          <p className="text-xs text-white/50 leading-relaxed">
            {t('team.empty_members_main')}
            <br />
            {t('team.empty_members_hint')}
          </p>
        </div>
      ) : (
        <ul
          className="flex flex-wrap gap-2"
          aria-label={t('team.member_list_aria').replace('{name}', team.name)}
        >
          {team.members.map((m) => {
            const profile = m.profile
            const name = profile?.display_name || profile?.username || t('team.creator_fallback')
            const isBusy = removingCreatorId === m.creator_id
            return (
              <li
                key={m.creator_id}
                className="group flex items-center gap-2 rounded-full bg-white/[0.04] border border-white/10 pr-3 pl-1 py-1 hover:bg-white/[0.07] hover:border-white/20 transition-colors"
                style={{ borderInlineStartColor: `${accent}66` }}
              >
                {profile ? (
                  <Link
                    href={`/pro/${encodeURIComponent(profile.username)}`}
                    target="_blank"
                    rel="noopener"
                    className="flex items-center gap-2 min-w-0"
                    title={t('team.profile_link_title').replace('{name}', name)}
                  >
                    {profile.avatar_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={profile.avatar_url}
                        alt=""
                        className="w-6 h-6 rounded-full object-cover flex-shrink-0"
                      />
                    ) : (
                      <span
                        className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold text-white flex-shrink-0"
                        style={{ background: accent }}
                        aria-hidden="true"
                      >
                        {name[0]?.toUpperCase() || '?'}
                      </span>
                    )}
                    <div className="flex flex-col leading-tight min-w-0">
                      <span className="text-xs font-semibold text-white truncate max-w-[140px]">
                        {name}
                      </span>
                      {profile.expertise_tags && profile.expertise_tags.length > 0 && (
                        <span className="text-[10px] text-white/60 truncate max-w-[140px]">
                          {/* v0.11.58 — tags persisted in Hebrew, displayed
                              localized so the chip reads naturally in the
                              active language. Note: TeamCard doesn't import
                              `useTranslation`-aware `locale` here; sibling
                              chips elsewhere already do. The expertise tags
                              are sliced to 2; we leave them in canonical
                              Hebrew for now since the parent's chip context
                              doesn't have a locale prop. Stage-3 work could
                              add a `locale` prop and run them through
                              `localizeRole()`. */}
                          {profile.expertise_tags.slice(0, 2).join(' · ')}
                        </span>
                      )}
                    </div>
                  </Link>
                ) : (
                  <span className="text-xs text-white/50 px-2">{t('team.creator_unavailable')}</span>
                )}
                <button
                  type="button"
                  onClick={() => void handleRemoveMember(m.creator_id)}
                  disabled={isBusy}
                  className="w-5 h-5 rounded-full flex items-center justify-center text-white/60 hover:text-rose-300 hover:bg-rose-500/15 transition-colors disabled:opacity-50"
                  title={t('team.remove_member_title').replace('{name}', name)}
                  aria-label={t('team.remove_member_title').replace('{name}', name)}
                >
                  {isBusy ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <X className="w-3.5 h-3.5" />
                  )}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
