'use client'

// ============================================================
// CreatorList (v0.11.79)
//
// Right-side scrollable list of creators on the CreatorMap.
// Each row clicks-to-focus the corresponding marker via
// `onFocusCreator(creator)` (the CreatorMap shell wires this
// to the `focusCreator` action returned by useCreatorMarkers).
//
// Per-row tail (when teamHandlers !== null): a "+ לצוות" button
// that opens an <AddToTeamMenu /> (rendered at the page level,
// not in this list, so it can use position:fixed coordinates
// without being clipped by the scroller).
//
// For guests: the same row tail shows an inline guest-prompt
// link explaining why the team action is gated.
//
// For the current user's own row: the team-add UI is hidden
// (you can't add yourself to your own team).
//
// Extracted out of CreatorMap.tsx during the v0.11.79
// file-splitting refactor. Behaviour unchanged.
// ============================================================

import { useTranslation } from '@/i18n/I18nProvider'
import { localePath } from '@/lib/seo'
import { MapPin, User, Search, UserPlus, Lock, Megaphone } from 'lucide-react'
import { localizeRole } from '@/lib/constants'
import type { MapCreator } from '@/t/database'
import type { MapTeamHandlers } from './MapPageClient'
import { categoryOf, CATEGORY_GRADIENT } from './markerStyles'

interface CreatorListProps {
  filteredCreators: MapCreator[]
  totalCreators: number
  selectedCreatorId: string | null
  currentUserId: string | null | undefined
  isAuthenticated: boolean
  teamHandlers: MapTeamHandlers | null | undefined
  selectedExpertise: string[]
  selectedLookingFor: string[]
  onFocusCreator: (creator: MapCreator) => void
  onClearFilters: () => void
  onOpenTeamMenu: (creator: MapCreator, anchorRect: DOMRect) => void
  /** The creator id whose team menu is currently open; used for aria-expanded. */
  openTeamMenuCreatorId: string | null
}

export function CreatorList({
  filteredCreators,
  totalCreators,
  selectedCreatorId,
  currentUserId,
  isAuthenticated,
  teamHandlers,
  selectedExpertise,
  selectedLookingFor,
  onFocusCreator,
  onClearFilters,
  onOpenTeamMenu,
  openTeamMenuCreatorId,
}: CreatorListProps) {
  const { t, locale } = useTranslation()

  return (
    <div className="lg:col-span-1">
      <div
        className="glass rounded-2xl p-3 flex flex-col"
        style={{ height: '70vh', minHeight: 460 }}
      >
        <div className="flex items-center justify-between px-1 pb-3 mb-1 border-b border-white/5">
          <h2 className="text-sm font-semibold text-white flex items-center gap-2">
            <User className="w-4 h-4 text-cyan-400" />
            {(filteredCreators.length === 1 ? t('map.list_count_one') : t('map.list_count_many')).replace('{n}', String(filteredCreators.length))}
          </h2>
          {(selectedExpertise.length > 0 || selectedLookingFor.length > 0) && (
            <button
              onClick={onClearFilters}
              className="text-xs text-cyan-300 hover:text-cyan-200 transition-colors"
            >
              {t('map.list_clear_filters')}
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto space-y-2 pr-0.5">
          {filteredCreators.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-4 gap-3">
              <Search className="w-8 h-8 text-white/55" />
              <p className="text-sm text-white/50">
                {totalCreators === 0
                  ? t('map.list_empty_no_creators')
                  : t('map.list_empty_no_match')}
              </p>
            </div>
          ) : (
            filteredCreators.map((creator) => {
              const cat = categoryOf(creator.expertise_tags || [])
              const isSelected = selectedCreatorId === creator.id
              // Is the creator already in at least one of my teams?
              // Drives the look of the +לצוות button (cyan-filled
              // when already saved vs ghost when not).
              const inAnyTeam = !!teamHandlers?.teams.some((t) =>
                t.members.some((m) => m.creator_id === creator.id),
              )
              // Listing yourself doesn't make sense for "add to team".
              const isSelf = !!currentUserId && creator.id === currentUserId
              return (
                <div
                  key={creator.id}
                  className={`rounded-xl border transition-all ${
                    isSelected
                      ? 'bg-cyan-400/10 border-cyan-400/40'
                      : 'bg-white/[0.03] border-white/5 hover:bg-white/[0.06] hover:border-white/10'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onFocusCreator(creator)}
                    className="w-full text-start p-3 outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/40 rounded-xl"
                    aria-label={t('map.list_focus_aria').replace('{name}', creator.display_name || creator.username)}
                  >
                    <div className="flex items-center gap-3">
                      {creator.avatar_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={creator.avatar_url}
                          alt=""
                          className="w-10 h-10 rounded-full object-cover flex-shrink-0"
                        />
                      ) : (
                        <span
                          className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold text-white flex-shrink-0"
                          style={{ background: CATEGORY_GRADIENT[cat] }}
                        >
                          {(creator.display_name || creator.username)?.[0]?.toUpperCase() || '?'}
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-white truncate">
                          {creator.display_name || creator.username}
                        </p>
                        {(creator.city || creator.map_location_label) && (
                          <p className="text-xs text-white/60 flex items-center gap-1 truncate">
                            <MapPin className="w-3 h-3 flex-shrink-0" />
                            {creator.city || creator.map_location_label}
                          </p>
                        )}
                      </div>
                    </div>

                    {creator.expertise_tags && creator.expertise_tags.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-2">
                        {creator.expertise_tags.slice(0, 3).map((tag) => (
                          <span
                            key={tag}
                            className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-400/10 text-cyan-300"
                          >
                            {localizeRole(tag, locale)}
                          </span>
                        ))}
                      </div>
                    )}
                    {creator.looking_for_tags && creator.looking_for_tags.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-1">
                        {creator.looking_for_tags.slice(0, 3).map((tag) => (
                          <span
                            key={tag}
                            className="text-[10px] px-2 py-0.5 rounded-full bg-violet-400/10 text-violet-300"
                          >
                            {t('map.list_looking_for')} {localizeRole(tag, locale)}
                          </span>
                        ))}
                      </div>
                    )}
                    {/* v0.11.119 — open calls on this creator's songs (m025). */}
                    {creator.open_calls && creator.open_calls.length > 0 && (
                      <p className="mt-1.5 flex items-start gap-1 text-[11px] text-amber-100">
                        <Megaphone className="w-3 h-3 flex-none mt-0.5 text-amber-200" aria-hidden="true" />
                        <span className="line-clamp-2">
                          {t('open_call.card_looking').replace(
                            '{roles}',
                            [...new Set(creator.open_calls.flatMap((c) => c.roles))].slice(0, 3).map((r) => localizeRole(r, locale)).join(' · '),
                          )}
                        </span>
                      </p>
                    )}
                  </button>

                  {/*
                    Row footer — "+ לצוות" button. Rendered as a
                    SEPARATE button outside the main focus button
                    (HTML doesn't allow nested buttons). For guests
                    we render a small inline GuestPrompt-style link
                    explaining why the action is blocked + how to
                    unblock — never a silent disable (project rule).
                    For the user's OWN row we hide the button (you
                    can't add yourself to your own team).
                  */}
                  {!isSelf && (
                    <div className="px-3 pb-3 -mt-1 flex items-center justify-end">
                      {teamHandlers ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
                            onOpenTeamMenu(creator, rect)
                          }}
                          className={`inline-flex items-center gap-1.5 text-[11px] rounded-lg px-2.5 py-1 border transition-colors ${
                            inAnyTeam
                              ? 'bg-cyan-400/15 border-cyan-400/40 text-cyan-200 hover:bg-cyan-400/25'
                              : 'bg-white/[0.03] border-white/10 text-white/70 hover:bg-white/[0.08] hover:text-white hover:border-white/20'
                          }`}
                          title={
                            inAnyTeam
                              ? t('map.team_in_team_title').replace('{name}', creator.display_name || creator.username)
                              : t('map.team_add_title').replace('{name}', creator.display_name || creator.username)
                          }
                          aria-label={
                            inAnyTeam
                              ? t('map.team_manage_aria').replace('{name}', creator.display_name || creator.username)
                              : t('map.team_add_aria').replace('{name}', creator.display_name || creator.username)
                          }
                          aria-haspopup="menu"
                          aria-expanded={openTeamMenuCreatorId === creator.id}
                        >
                          <UserPlus className="w-3 h-3" />
                          <span>{inAnyTeam ? t('map.team_in_team_btn') : t('map.team_add_btn')}</span>
                        </button>
                      ) : !isAuthenticated ? (
                        <a
                          href={localePath('/?auth=login&reason=team', locale)}
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-1.5 text-[11px] text-white/65 hover:text-cyan-300 transition-colors"
                          title={t('map.team_guest_title')}
                          aria-label={t('map.team_guest_aria').replace('{name}', creator.display_name || creator.username)}
                        >
                          <Lock className="w-3 h-3" aria-hidden="true" />
                          <span>{t('map.team_guest_btn')}</span>
                        </a>
                      ) : null}
                    </div>
                  )}
                </div>
              )
            })
          )}
        </div>
      </div>
    </div>
  )
}
