'use client'

/**
 * SongProductionChecklist (0.11.43)
 * ─────────────────────────────────
 * An owner-managed checklist of the professionals and production
 * steps needed to turn a song into a release-ready, finished
 * product.
 *
 * PERMISSION MODEL (matches db/m014_song_production_checklist.sql):
 *   - SELECT — anyone who can view the parent song. Public songs'
 *     checklists are publicly visible (transparency signal: other
 *     creators can see open roles and reach out offering to help);
 *     private songs' checklists are owner-only.
 *   - INSERT / UPDATE / DELETE — ONLY the song owner. RLS enforces
 *     this server-side via JOIN to songs.owner_id, so a malicious
 *     non-owner client can't bypass it by hand-crafting requests.
 *
 * GUEST UX (per project rules):
 *   The checklist itself is a READ-ONLY surface for everyone except
 *   the owner — no auth-gated action lives here, so no GuestPrompt
 *   is needed. The checklist mirrors how comments/profiles are
 *   guest-readable.
 *
 * EMPTY STATE:
 *   - Owner: always renders, with an "add first task" call-to-action.
 *   - Non-owner: hides the entire section when there are zero items.
 *     A reader visiting a song with no production tracking shouldn't
 *     see an empty box. Once the owner adds anything, the section
 *     appears for everyone.
 *
 * NOTE on `as never` casts (project convention):
 *   @supabase/supabase-js 2.49+ collapses payload type to `never`
 *   when used with a custom Database generic, so every .insert /
 *   .update / .upsert / .delete call must end its payload with
 *   `as never`. See .ai-context.md for the full background.
 *
 * FILE LAYOUT (v0.11.90, status-board C-5 — this file had reached
 * 958 lines): state + Supabase reads/writes live in
 * `checklist/useProductionChecklist.ts`; the display row, assignee
 * chip, shared add/edit form and draft helpers live alongside it in
 * `checklist/`. This file keeps the public export and the section
 * layout. Behaviour lock:
 * `src/test/song-production-checklist.render.test.tsx`.
 */

import { Plus, Save, ListChecks, Loader2 } from 'lucide-react'
import { useTranslation } from '@/i18n/I18nProvider'
import { useProductionChecklist } from './checklist/useProductionChecklist'
import { ChecklistRow } from './checklist/ChecklistRow'
import { ChecklistForm } from './checklist/ChecklistForm'

interface SongProductionChecklistProps {
  songId: string
  ownerId: string
  /** undefined for unauthenticated visitors. */
  currentUserId?: string
}

// ──────────────────────────────────────────────────────────────
// Main component
// ──────────────────────────────────────────────────────────────

export function SongProductionChecklist({
  songId,
  ownerId,
  currentUserId,
}: SongProductionChecklistProps) {
  // v0.11.58 — every visible string + every aria-label + confirm() + the
  // due-date formatter all routed through the dictionary. `locale` also
  // flows into the date formatter so dates render in the active locale.
  const { t } = useTranslation()
  const {
    isOwner,
    items,
    loading,
    error,
    isAdding,
    newDraft,
    setNewDraft,
    savingNew,
    editingId,
    editingDraft,
    setEditingDraft,
    savingEdit,
    actingRowId,
    openAdd,
    cancelAdd,
    startEdit,
    cancelEdit,
    addItem,
    saveEdit,
    cycleStatus,
    deleteItem,
    moveItem,
  } = useProductionChecklist({ songId, ownerId, currentUserId })

  // ──────────────────────────────────────────────────────────────
  // Derived counts
  // ──────────────────────────────────────────────────────────────
  const totalCount = items.length
  const doneCount = items.filter((i) => i.status === 'done').length
  const openCount = totalCount - doneCount

  // Empty + non-owner → hide the whole section per the empty-state
  // rule above.
  if (!loading && totalCount === 0 && !isOwner) {
    return null
  }

  return (
    <section
      className="glass rounded-2xl p-5"
      aria-labelledby="checklist-heading"
    >
      <div className="flex items-start justify-between gap-3 mb-4">
        <div className="min-w-0">
          {/*
            v0.11.66 — h3 → h2. The Production Checklist section
            sits inside the song detail page where the page's
            single h1 is the song title; the section is a
            top-level sibling of About / Lyrics / Suggestions /
            Creator and belongs at h2. (Pre-0.11.66 every section
            heading on the page was h3, producing an invalid
            h1 → h3 outline.) The child task headings inside this
            component are correspondingly demoted h4 → h3 below.
          */}
          <h2
            id="checklist-heading"
            className="font-semibold text-white flex items-center gap-2"
          >
            <ListChecks
              className="w-5 h-5 text-cyan-400"
              aria-hidden="true"
            />
            {t('checklist.heading')}
          </h2>
          {totalCount > 0 && (
            <p className="text-xs text-white/60 mt-1">
              {t('checklist.progress').replace('{done}', String(doneCount)).replace('{total}', String(totalCount))}
              {openCount > 0 && (
                <>
                  {' · '}
                  <span className="text-cyan-300/80">
                    {t('checklist.open_count').replace('{n}', String(openCount))}
                  </span>
                </>
              )}
            </p>
          )}
        </div>

        {isOwner && !isAdding && !editingId && (
          <button
            type="button"
            onClick={openAdd}
            className="btn-cyan inline-flex items-center gap-1.5 text-sm py-2 px-3 flex-shrink-0"
            aria-label={t('checklist.add_new_aria')}
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            {t('checklist.add_task')}
          </button>
        )}
      </div>

      {/* Owner-only intro: explain what this is for */}
      {isOwner && totalCount === 0 && !isAdding && (
        <div className="text-sm text-white/55 leading-relaxed bg-white/[0.02] rounded-xl p-3 border border-white/5">
          {t('checklist.intro')}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="bg-red-500/10 border border-red-500/30 rounded-xl p-3 text-red-300 text-sm mt-3"
        >
          {error}
        </div>
      )}

      {/* Add-form */}
      {isOwner && isAdding && (
        <div className="rounded-xl bg-cyan-400/[0.04] border border-cyan-400/20 p-4 space-y-3 mt-3">
          <h3 className="text-sm font-medium text-white">{t('checklist.new_task_heading')}</h3>
          <ChecklistForm
            draft={newDraft}
            setDraft={setNewDraft}
            disabled={savingNew}
          />
          <div className="flex gap-2 justify-end pt-1">
            <button
              type="button"
              onClick={cancelAdd}
              className="btn-ghost text-sm py-2 px-3"
              disabled={savingNew}
            >
              {t('checklist.cancel')}
            </button>
            <button
              type="button"
              onClick={addItem}
              disabled={savingNew || !newDraft.title.trim()}
              className="btn-cyan text-sm py-2 px-3 inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              {savingNew ? (
                <Loader2
                  className="w-4 h-4 animate-spin"
                  aria-hidden="true"
                />
              ) : (
                <Save className="w-4 h-4" aria-hidden="true" />
              )}
              {savingNew ? t('checklist.saving') : t('checklist.save_new')}
            </button>
          </div>
        </div>
      )}

      {/* List */}
      {loading ? (
        <div className="flex items-center justify-center py-8 text-white/60 text-sm">
          <Loader2
            className="w-4 h-4 animate-spin me-2"
            aria-hidden="true"
          />
          {t('checklist.loading')}
        </div>
      ) : (
        <ul className="mt-3 divide-y divide-white/5" role="list">
          {items.map((item, idx) => {
            const isEditing = editingId === item.id
            return (
              <li key={item.id} className="py-3">
                {isEditing ? (
                  /* ─── Inline edit mode ─── */
                  <div className="rounded-xl bg-violet-400/[0.04] border border-violet-400/20 p-4 space-y-3">
                    <h3 className="text-sm font-medium text-white">
                      {t('checklist.edit_heading')}
                    </h3>
                    <ChecklistForm
                      draft={editingDraft}
                      setDraft={setEditingDraft}
                      disabled={savingEdit}
                    />
                    <div className="flex gap-2 justify-end pt-1">
                      <button
                        type="button"
                        onClick={cancelEdit}
                        className="btn-ghost text-sm py-2 px-3"
                        disabled={savingEdit}
                      >
                        {t('checklist.cancel')}
                      </button>
                      <button
                        type="button"
                        onClick={saveEdit}
                        disabled={savingEdit || !editingDraft.title.trim()}
                        className="btn-cyan text-sm py-2 px-3 inline-flex items-center gap-1.5 disabled:opacity-50"
                      >
                        {savingEdit ? (
                          <Loader2
                            className="w-4 h-4 animate-spin"
                            aria-hidden="true"
                          />
                        ) : (
                          <Save className="w-4 h-4" aria-hidden="true" />
                        )}
                        {savingEdit ? t('checklist.saving') : t('checklist.save_edit')}
                      </button>
                    </div>
                  </div>
                ) : (
                  /* ─── Display mode ─── */
                  <ChecklistRow
                    item={item}
                    isOwner={isOwner}
                    isFirst={idx === 0}
                    isLast={idx === items.length - 1}
                    isBusy={actingRowId === item.id}
                    onCycleStatus={() => cycleStatus(item)}
                    onEdit={() => startEdit(item)}
                    onDelete={() => deleteItem(item)}
                    onMoveUp={() => moveItem(item, 'up')}
                    onMoveDown={() => moveItem(item, 'down')}
                  />
                )}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
