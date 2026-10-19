import type { SongProductionChecklistItemWithAssignee } from '@/t/database'

/**
 * src/c/sng/checklist/draft.ts  (v0.11.90)
 *
 * Draft shape + helpers for the checklist's add / edit forms. Split
 * out of `SongProductionChecklist.tsx` in v0.11.90 (status-board C-5:
 * the component had reached 958 lines). Moved verbatim.
 *
 * Behaviour lock: `src/test/song-production-checklist.render.test.tsx`.
 */

// ──────────────────────────────────────────────────────────────
// Local draft type for the edit/add forms. We keep `position` out
// of the form (server-controlled / arrow-button-controlled).
// ──────────────────────────────────────────────────────────────
export interface ChecklistDraft {
  title: string
  description: string
  role: string
  assignee_name: string
  due_date: string
  notes: string
}

export function emptyDraft(): ChecklistDraft {
  return {
    title: '',
    description: '',
    role: '',
    assignee_name: '',
    due_date: '',
    notes: '',
  }
}

export function draftFromItem(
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
