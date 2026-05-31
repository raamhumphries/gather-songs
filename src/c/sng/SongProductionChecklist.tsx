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
 */

import { useCallback, useEffect, useState } from 'react'
import {
  CheckSquare,
  Circle,
  CircleDot,
  Plus,
  Edit3,
  Trash2,
  ChevronUp,
  ChevronDown,
  Save,
  UserCircle2,
  Calendar as CalendarIcon,
  FileText,
  ListChecks,
  Loader2,
} from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { createClient } from '@/lib/sb/client'
import {
  CHECKLIST_STATUS_LABELS,
  CHECKLIST_STATUS_COLORS,
  CHECKLIST_STATUS_NEXT,
  CHECKLIST_ROLE_SUGGESTIONS,
} from '@/lib/constants'
import { formatAbsoluteDateIL } from '@/lib/utils'
import type {
  ChecklistStatus,
  SongProductionChecklistItemWithAssignee,
} from '@/t/database'

interface SongProductionChecklistProps {
  songId: string
  ownerId: string
  /** undefined for unauthenticated visitors. */
  currentUserId?: string
}

// ──────────────────────────────────────────────────────────────
// Local draft type for the edit/add forms. We keep `position` out
// of the form (server-controlled / arrow-button-controlled).
// ──────────────────────────────────────────────────────────────
interface ChecklistDraft {
  title: string
  description: string
  role: string
  assignee_name: string
  due_date: string
  notes: string
}

function emptyDraft(): ChecklistDraft {
  return {
    title: '',
    description: '',
    role: '',
    assignee_name: '',
    due_date: '',
    notes: '',
  }
}

function draftFromItem(
  item: SongProductionChecklistItemWithAssignee,
): ChecklistDraft {
  return {
    title: item.title,
    description: item.description ?? '',
    role: item.role ?? '',
    assignee_name: item.assignee_name ?? '',
    due_date: item.due_date ?? '',
    notes: item.notes ?? '',
  }
}

// Status icon — same vocab as the Hebrew label.
function StatusIcon({ status }: { status: ChecklistStatus }) {
  if (status === 'done')
    return <CheckSquare className="w-4 h-4" aria-hidden="true" />
  if (status === 'in_progress')
    return <CircleDot className="w-4 h-4" aria-hidden="true" />
  return <Circle className="w-4 h-4" aria-hidden="true" />
}

// ──────────────────────────────────────────────────────────────
// Main component
// ──────────────────────────────────────────────────────────────

export function SongProductionChecklist({
  songId,
  ownerId,
  currentUserId,
}: SongProductionChecklistProps) {
  const supabase = createClient()
  const isOwner = !!currentUserId && currentUserId === ownerId

  const [items, setItems] = useState<SongProductionChecklistItemWithAssignee[]>(
    [],
  )
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Add-form state
  const [isAdding, setIsAdding] = useState(false)
  const [newDraft, setNewDraft] = useState<ChecklistDraft>(emptyDraft())
  const [savingNew, setSavingNew] = useState(false)

  // Edit-row state
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editingDraft, setEditingDraft] = useState<ChecklistDraft>(emptyDraft())
  const [savingEdit, setSavingEdit] = useState(false)

  // Per-row spinner / dialog state — keyed by row id.
  const [actingRowId, setActingRowId] = useState<string | null>(null)

  // ──────────────────────────────────────────────────────────────
  // Fetch
  // ──────────────────────────────────────────────────────────────
  const fetchItems = useCallback(async () => {
    setError('')
    const { data, error: fetchErr } = await supabase
      .from('song_production_checklist')
      .select(
        `
          *,
          assignee:profiles!assignee_profile_id(
            id, username, display_name, avatar_url, city
          )
        `,
      )
      .eq('song_id', songId)
      .order('position', { ascending: true })
      .order('created_at', { ascending: true })

    if (fetchErr) {
      setError('שגיאה בטעינת צ\'קליסט ההפקה.')
      setItems([])
      return
    }
    setItems(
      (data as unknown as SongProductionChecklistItemWithAssignee[]) ?? [],
    )
  }, [supabase, songId])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    fetchItems().finally(() => {
      if (!cancelled) setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [fetchItems])

  // Reset all transient UI when the song changes (e.g. user navigates
  // between songs without unmounting). Without this, an "editingId"
  // from the previous song would leak into the next.
  useEffect(() => {
    setIsAdding(false)
    setEditingId(null)
    setEditingDraft(emptyDraft())
    setNewDraft(emptyDraft())
    setActingRowId(null)
    setError('')
  }, [songId])

  // ──────────────────────────────────────────────────────────────
  // Mutations — every write payload casts to `as never` per the
  // project's Supabase write convention.
  // ──────────────────────────────────────────────────────────────

  async function addItem() {
    if (!isOwner) return
    const t = newDraft.title.trim()
    if (!t) {
      setError('יש להוסיף כותרת למשימה.')
      return
    }
    setError('')
    setSavingNew(true)
    const nextPosition =
      items.length === 0 ? 0 : Math.max(...items.map((i) => i.position)) + 1
    const payload = {
      song_id: songId,
      title: t,
      description: newDraft.description.trim() || null,
      role: newDraft.role.trim() || null,
      status: 'pending' as ChecklistStatus,
      assignee_name: newDraft.assignee_name.trim() || null,
      due_date: newDraft.due_date || null,
      notes: newDraft.notes.trim() || null,
      position: nextPosition,
    }
    const { error: insErr } = await supabase
      .from('song_production_checklist')
      .insert(payload as never)
    setSavingNew(false)
    if (insErr) {
      setError('שמירה נכשלה. נסה/י שוב.')
      return
    }
    setNewDraft(emptyDraft())
    setIsAdding(false)
    await fetchItems()
  }

  async function saveEdit() {
    if (!isOwner || !editingId) return
    const t = editingDraft.title.trim()
    if (!t) {
      setError('הכותרת לא יכולה להיות ריקה.')
      return
    }
    setError('')
    setSavingEdit(true)
    const payload = {
      title: t,
      description: editingDraft.description.trim() || null,
      role: editingDraft.role.trim() || null,
      assignee_name: editingDraft.assignee_name.trim() || null,
      due_date: editingDraft.due_date || null,
      notes: editingDraft.notes.trim() || null,
    }
    const { error: updErr } = await supabase
      .from('song_production_checklist')
      .update(payload as never)
      .eq('id', editingId)
    setSavingEdit(false)
    if (updErr) {
      setError('שמירה נכשלה. נסה/י שוב.')
      return
    }
    setEditingId(null)
    setEditingDraft(emptyDraft())
    await fetchItems()
  }

  // Status cycle — optimistic update so the click feels instant.
  async function cycleStatus(item: SongProductionChecklistItemWithAssignee) {
    if (!isOwner) return
    const nextStatus = CHECKLIST_STATUS_NEXT[item.status]
    // Optimistic mutation of local state.
    setItems((prev) =>
      prev.map((i) => (i.id === item.id ? { ...i, status: nextStatus } : i)),
    )
    setActingRowId(item.id)
    const { error: updErr } = await supabase
      .from('song_production_checklist')
      .update({ status: nextStatus } as never)
      .eq('id', item.id)
    setActingRowId(null)
    if (updErr) {
      // Revert on failure.
      setItems((prev) =>
        prev.map((i) =>
          i.id === item.id ? { ...i, status: item.status } : i,
        ),
      )
      setError('עדכון הסטטוס נכשל.')
    }
  }

  async function deleteItem(item: SongProductionChecklistItemWithAssignee) {
    if (!isOwner) return
    const ok = confirm(`למחוק את המשימה "${item.title}"?`)
    if (!ok) return
    setActingRowId(item.id)
    const { error: delErr } = await supabase
      .from('song_production_checklist')
      .delete()
      .eq('id', item.id)
    setActingRowId(null)
    if (delErr) {
      setError('מחיקה נכשלה.')
      return
    }
    await fetchItems()
  }

  // Reorder — swap positions with the adjacent row in the same
  // direction. NO drag-and-drop (WCAG 2.2 SC 2.5.7 — no
  // drag-to-alternative needed when there isn't a drag).
  async function moveItem(
    item: SongProductionChecklistItemWithAssignee,
    direction: 'up' | 'down',
  ) {
    if (!isOwner) return
    const idx = items.findIndex((i) => i.id === item.id)
    if (idx === -1) return
    const targetIdx = direction === 'up' ? idx - 1 : idx + 1
    if (targetIdx < 0 || targetIdx >= items.length) return

    const a = items[idx]
    const b = items[targetIdx]

    // Optimistic local reorder.
    setItems((prev) => {
      const copy = [...prev]
      copy[idx] = { ...a, position: b.position }
      copy[targetIdx] = { ...b, position: a.position }
      // Re-sort by the new positions.
      copy.sort(
        (x, y) =>
          x.position - y.position ||
          x.created_at.localeCompare(y.created_at),
      )
      return copy
    })
    setActingRowId(item.id)

    // Two sequential updates — Supabase doesn't have a single-statement
    // swap; both writes are RLS-checked so either both succeed or both
    // fail before commit isn't guaranteed. We accept the (rare) risk of
    // a half-swap and refetch at the end to reconcile.
    const r1 = await supabase
      .from('song_production_checklist')
      .update({ position: b.position } as never)
      .eq('id', a.id)
    const r2 = await supabase
      .from('song_production_checklist')
      .update({ position: a.position } as never)
      .eq('id', b.id)

    setActingRowId(null)
    if (r1.error || r2.error) {
      setError('שינוי הסדר נכשל.')
    }
    await fetchItems()
  }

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
          <h3
            id="checklist-heading"
            className="font-semibold text-white flex items-center gap-2"
          >
            <ListChecks
              className="w-5 h-5 text-cyan-400"
              aria-hidden="true"
            />
            צ&apos;קליסט הפקה
          </h3>
          {totalCount > 0 && (
            <p className="text-xs text-white/40 mt-1">
              {doneCount} מתוך {totalCount} משימות הושלמו
              {openCount > 0 && (
                <>
                  {' · '}
                  <span className="text-cyan-300/80">
                    {openCount} פתוחות
                  </span>
                </>
              )}
            </p>
          )}
        </div>

        {isOwner && !isAdding && !editingId && (
          <button
            type="button"
            onClick={() => setIsAdding(true)}
            className="btn-cyan inline-flex items-center gap-1.5 text-sm py-2 px-3 flex-shrink-0"
            aria-label="הוסף משימה חדשה"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            הוסף משימה
          </button>
        )}
      </div>

      {/* Owner-only intro: explain what this is for */}
      {isOwner && totalCount === 0 && !isAdding && (
        <div className="text-sm text-white/55 leading-relaxed bg-white/[0.02] rounded-xl p-3 border border-white/5">
          רכז/י כאן את כל המשימות והאנשים הדרושים כדי להפוך את השיר
          ליצירה גמורה לשחרור — מהקלטה והפקה ועד עיצוב קאבר, קליפ
          וידאו, שיווק, יחסי ציבור והפצה. רק את/ה (בעלי השיר) רואים את
          כפתורי העריכה.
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
          <h4 className="text-sm font-medium text-white">משימה חדשה</h4>
          <ChecklistForm
            draft={newDraft}
            setDraft={setNewDraft}
            disabled={savingNew}
          />
          <div className="flex gap-2 justify-end pt-1">
            <button
              type="button"
              onClick={() => {
                setIsAdding(false)
                setNewDraft(emptyDraft())
                setError('')
              }}
              className="btn-ghost text-sm py-2 px-3"
              disabled={savingNew}
            >
              ביטול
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
              {savingNew ? 'שומר...' : 'שמור משימה'}
            </button>
          </div>
        </div>
      )}

      {/* List */}
      {loading ? (
        <div className="flex items-center justify-center py-8 text-white/40 text-sm">
          <Loader2
            className="w-4 h-4 animate-spin me-2"
            aria-hidden="true"
          />
          טוען צ&apos;קליסט...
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
                    <h4 className="text-sm font-medium text-white">
                      עריכת משימה
                    </h4>
                    <ChecklistForm
                      draft={editingDraft}
                      setDraft={setEditingDraft}
                      disabled={savingEdit}
                    />
                    <div className="flex gap-2 justify-end pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(null)
                          setEditingDraft(emptyDraft())
                          setError('')
                        }}
                        className="btn-ghost text-sm py-2 px-3"
                        disabled={savingEdit}
                      >
                        ביטול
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
                        {savingEdit ? 'שומר...' : 'שמור שינויים'}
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
                    onEdit={() => {
                      setEditingId(item.id)
                      setEditingDraft(draftFromItem(item))
                      setIsAdding(false)
                      setError('')
                    }}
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

// ──────────────────────────────────────────────────────────────
// ChecklistRow — read-only display of one row + owner controls.
// ──────────────────────────────────────────────────────────────

interface ChecklistRowProps {
  item: SongProductionChecklistItemWithAssignee
  isOwner: boolean
  isFirst: boolean
  isLast: boolean
  isBusy: boolean
  onCycleStatus: () => void
  onEdit: () => void
  onDelete: () => void
  onMoveUp: () => void
  onMoveDown: () => void
}

function ChecklistRow({
  item,
  isOwner,
  isFirst,
  isLast,
  isBusy,
  onCycleStatus,
  onEdit,
  onDelete,
  onMoveUp,
  onMoveDown,
}: ChecklistRowProps) {
  const statusColor = CHECKLIST_STATUS_COLORS[item.status]
  const statusLabel = CHECKLIST_STATUS_LABELS[item.status]
  const titleStrike = item.status === 'done' ? 'line-through opacity-60' : ''

  return (
    <div className="flex items-start gap-3">
      {/* Status pill — interactive for owner, static badge for others */}
      {isOwner ? (
        <button
          type="button"
          onClick={onCycleStatus}
          disabled={isBusy}
          className={`badge inline-flex items-center gap-1 ${statusColor} hover:brightness-110 transition shrink-0`}
          aria-label={`שנה סטטוס — נוכחי: ${statusLabel}`}
          title={`לחץ/י לשינוי סטטוס · נוכחי: ${statusLabel}`}
        >
          {isBusy ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <StatusIcon status={item.status} />
          )}
          <span>{statusLabel}</span>
        </button>
      ) : (
        <span
          className={`badge inline-flex items-center gap-1 ${statusColor} shrink-0`}
          aria-label={`סטטוס: ${statusLabel}`}
        >
          <StatusIcon status={item.status} />
          <span>{statusLabel}</span>
        </span>
      )}

      <div className="flex-1 min-w-0">
        <p className={`text-white font-medium ${titleStrike}`}>{item.title}</p>

        {item.description && (
          <p className="text-white/55 text-sm mt-1 leading-relaxed whitespace-pre-wrap">
            {item.description}
          </p>
        )}

        {/* Meta row: role / assignee / due_date */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2 text-xs text-white/45">
          {item.role && (
            <span className="inline-flex items-center gap-1">
              <FileText className="w-3 h-3" aria-hidden="true" />
              {item.role}
            </span>
          )}
          {(item.assignee || item.assignee_name) && (
            <AssigneeChip
              profile={item.assignee}
              fallbackName={item.assignee_name}
            />
          )}
          {item.due_date && (
            <span className="inline-flex items-center gap-1">
              <CalendarIcon className="w-3 h-3" aria-hidden="true" />
              עד {formatAbsoluteDateIL(item.due_date)}
            </span>
          )}
        </div>

        {item.notes && (
          <p className="text-white/40 text-xs mt-2 leading-relaxed whitespace-pre-wrap border-r-2 border-white/10 pr-2">
            {item.notes}
          </p>
        )}
      </div>

      {/* Owner-only controls */}
      {isOwner && (
        <div className="flex flex-col items-center gap-1 shrink-0">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onMoveUp}
              disabled={isFirst || isBusy}
              className="btn-ghost p-1 disabled:opacity-30 disabled:cursor-not-allowed"
              aria-label="הזז למעלה"
              title="הזז למעלה"
            >
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onMoveDown}
              disabled={isLast || isBusy}
              className="btn-ghost p-1 disabled:opacity-30 disabled:cursor-not-allowed"
              aria-label="הזז למטה"
              title="הזז למטה"
            >
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onEdit}
              disabled={isBusy}
              className="btn-ghost p-1"
              aria-label="ערוך משימה"
              title="ערוך"
            >
              <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onDelete}
              disabled={isBusy}
              className="btn-ghost p-1 text-red-300 hover:text-red-200"
              aria-label="מחק משימה"
              title="מחק"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

// ──────────────────────────────────────────────────────────────
// AssigneeChip — shows the linked profile (avatar + name + link)
// when assignee_profile_id is set, or just the free-text name
// when only assignee_name is set.
// ──────────────────────────────────────────────────────────────

interface AssigneeChipProps {
  profile: SongProductionChecklistItemWithAssignee['assignee']
  fallbackName: string | null
}

function AssigneeChip({ profile, fallbackName }: AssigneeChipProps) {
  if (profile) {
    const name = profile.display_name || profile.username
    return (
      <Link
        href={`/pro/${profile.username}`}
        className="inline-flex items-center gap-1 hover:text-white/70 transition-colors"
        title={`פרופיל של ${name}`}
      >
        {profile.avatar_url ? (
          <Image
            src={profile.avatar_url}
            alt=""
            width={16}
            height={16}
            className="rounded-full object-cover"
          />
        ) : (
          <UserCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
        )}
        <span>{name}</span>
      </Link>
    )
  }
  if (fallbackName) {
    return (
      <span className="inline-flex items-center gap-1">
        <UserCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
        {fallbackName}
      </span>
    )
  }
  return null
}

// ──────────────────────────────────────────────────────────────
// ChecklistForm — shared add/edit form. Pure controlled component.
// ──────────────────────────────────────────────────────────────

interface ChecklistFormProps {
  draft: ChecklistDraft
  setDraft: React.Dispatch<React.SetStateAction<ChecklistDraft>>
  disabled: boolean
}

function ChecklistForm({ draft, setDraft, disabled }: ChecklistFormProps) {
  // Stable id for the datalist so multiple instances on the same page
  // (e.g. add-form + edit-form in flight) don't collide.
  const datalistId = 'checklist-role-suggestions'

  return (
    <div className="space-y-3">
      <div>
        <label
          htmlFor="checklist-title"
          className="block text-xs text-white/60 mb-1"
        >
          כותרת *
        </label>
        <input
          id="checklist-title"
          value={draft.title}
          maxLength={200}
          disabled={disabled}
          onChange={(e) =>
            setDraft((d) => ({ ...d, title: e.target.value }))
          }
          placeholder="לדוגמה: מאסטרינג סופי לסינגל"
          className="input-glass w-full"
          dir="rtl"
          autoFocus
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div>
          <label
            htmlFor="checklist-role"
            className="block text-xs text-white/60 mb-1"
          >
            תפקיד נדרש
          </label>
          <input
            id="checklist-role"
            list={datalistId}
            value={draft.role}
            maxLength={80}
            disabled={disabled}
            onChange={(e) =>
              setDraft((d) => ({ ...d, role: e.target.value }))
            }
            placeholder="לדוגמה: עורך/ת וידאו"
            className="input-glass w-full"
            dir="rtl"
          />
          <datalist id={datalistId}>
            {CHECKLIST_ROLE_SUGGESTIONS.map((r) => (
              <option key={r} value={r} />
            ))}
          </datalist>
        </div>

        <div>
          <label
            htmlFor="checklist-assignee"
            className="block text-xs text-white/60 mb-1"
          >
            שם האחראי/ת
          </label>
          <input
            id="checklist-assignee"
            value={draft.assignee_name}
            maxLength={100}
            disabled={disabled}
            onChange={(e) =>
              setDraft((d) => ({ ...d, assignee_name: e.target.value }))
            }
            placeholder="שם או כינוי"
            className="input-glass w-full"
            dir="rtl"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div>
          <label
            htmlFor="checklist-due"
            className="block text-xs text-white/60 mb-1"
          >
            תאריך יעד
          </label>
          <input
            id="checklist-due"
            type="date"
            value={draft.due_date}
            disabled={disabled}
            onChange={(e) =>
              setDraft((d) => ({ ...d, due_date: e.target.value }))
            }
            className="input-glass w-full"
            dir="ltr"
          />
        </div>
      </div>

      <div>
        <label
          htmlFor="checklist-description"
          className="block text-xs text-white/60 mb-1"
        >
          תיאור המשימה
        </label>
        <textarea
          id="checklist-description"
          value={draft.description}
          maxLength={500}
          disabled={disabled}
          onChange={(e) =>
            setDraft((d) => ({ ...d, description: e.target.value }))
          }
          rows={2}
          placeholder="פרטים על מה צריך להיעשות..."
          className="input-glass w-full resize-none"
          dir="rtl"
        />
      </div>

      <div>
        <label
          htmlFor="checklist-notes"
          className="block text-xs text-white/60 mb-1"
        >
          הערות פנימיות
        </label>
        <textarea
          id="checklist-notes"
          value={draft.notes}
          maxLength={500}
          disabled={disabled}
          onChange={(e) =>
            setDraft((d) => ({ ...d, notes: e.target.value }))
          }
          rows={2}
          placeholder="תזכורות לעצמך, פרטי קשר, קישורים..."
          className="input-glass w-full resize-none"
          dir="rtl"
        />
      </div>
    </div>
  )
}
