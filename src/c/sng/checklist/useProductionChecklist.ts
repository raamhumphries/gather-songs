'use client'

import { useCallback, useEffect, useState } from 'react'
import { createClient } from '@/lib/sb/client'
import { CHECKLIST_STATUS_NEXT } from '@/lib/constants'
import { useTranslation } from '@/i18n/I18nProvider'
import type {
  ChecklistStatus,
  SongProductionChecklistItemWithAssignee,
} from '@/t/database'
import { emptyDraft, draftFromItem, type ChecklistDraft } from './draft'

/**
 * src/c/sng/checklist/useProductionChecklist.ts  (v0.11.90)
 *
 * State + Supabase reads/writes for `<SongProductionChecklist>`. Split
 * out of the component in v0.11.90 (status-board C-5: it had reached
 * 958 lines). The fetch, the reset-on-song-change effect and every
 * mutation moved verbatim (same queries, same payloads, same order of
 * state updates); the add/edit open & cancel handlers that used to be
 * inline arrow functions in the JSX are named here.
 *
 * What this hook owns: the rows, loading / error, the add-form and
 * edit-row drafts + saving flags, and the per-row busy id.
 * What it does NOT own: any markup — the component renders from what
 * this returns.
 *
 * Behaviour lock: `src/test/song-production-checklist.render.test.tsx`.
 */

interface UseProductionChecklistArgs {
  songId: string
  ownerId: string
  /** undefined for unauthenticated visitors. */
  currentUserId?: string
}

export function useProductionChecklist({
  songId,
  ownerId,
  currentUserId,
}: UseProductionChecklistArgs) {
  const { t } = useTranslation()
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
      setError(t('checklist.err_load'))
      setItems([])
      return
    }
    setItems(
      (data as unknown as SongProductionChecklistItemWithAssignee[]) ?? [],
    )
    // `t` left out on purpose (v0.11.139): this callback drives the load
    // effect, and a new `t` must never trigger a refetch (behaviour lock C-5).
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
  // Add-form / edit-row open & cancel (were inline JSX handlers).
  // ──────────────────────────────────────────────────────────────

  function openAdd() {
    setIsAdding(true)
  }

  function cancelAdd() {
    setIsAdding(false)
    setNewDraft(emptyDraft())
    setError('')
  }

  function startEdit(item: SongProductionChecklistItemWithAssignee) {
    setEditingId(item.id)
    setEditingDraft(draftFromItem(item))
    setIsAdding(false)
    setError('')
  }

  function cancelEdit() {
    setEditingId(null)
    setEditingDraft(emptyDraft())
    setError('')
  }

  // ──────────────────────────────────────────────────────────────
  // Mutations — every write payload casts to `as never` per the
  // project's Supabase write convention.
  // ──────────────────────────────────────────────────────────────

  async function addItem() {
    if (!isOwner) return
    const titleTrimmed = newDraft.title.trim()
    if (!titleTrimmed) {
      setError(t('checklist.err_title_required'))
      return
    }
    setError('')
    setSavingNew(true)
    const nextPosition =
      items.length === 0 ? 0 : Math.max(...items.map((i) => i.position)) + 1
    const payload = {
      song_id: songId,
      title: titleTrimmed,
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
      setError(t('checklist.err_save_retry'))
      return
    }
    setNewDraft(emptyDraft())
    setIsAdding(false)
    await fetchItems()
  }

  async function saveEdit() {
    if (!isOwner || !editingId) return
    const titleTrimmed = editingDraft.title.trim()
    if (!titleTrimmed) {
      setError(t('checklist.err_title_empty'))
      return
    }
    setError('')
    setSavingEdit(true)
    const payload = {
      title: titleTrimmed,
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
      setError(t('checklist.err_save_retry'))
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
      setError(t('checklist.err_status_update'))
    }
  }

  async function deleteItem(item: SongProductionChecklistItemWithAssignee) {
    if (!isOwner) return
    const ok = confirm(t('checklist.confirm_delete_named').replace('{title}', item.title))
    if (!ok) return
    setActingRowId(item.id)
    const { error: delErr } = await supabase
      .from('song_production_checklist')
      .delete()
      .eq('id', item.id)
    setActingRowId(null)
    if (delErr) {
      setError(t('checklist.err_delete_short'))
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
    // v0.11.91 — refetch first: fetchItems() starts with setError(''),
    // which used to wipe this message before anyone could see it.
    await fetchItems()
    if (r1.error || r2.error) {
      setError(t('checklist.err_reorder_short'))
    }
  }

  return {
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
  }
}
