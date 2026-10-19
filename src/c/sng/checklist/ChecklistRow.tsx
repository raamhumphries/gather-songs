'use client'

import {
  CheckSquare,
  Circle,
  CircleDot,
  Edit3,
  Trash2,
  ChevronUp,
  ChevronDown,
  Calendar as CalendarIcon,
  FileText,
  Loader2,
} from 'lucide-react'
import {
  CHECKLIST_STATUS_COLORS,
  localizeChecklistStatus,
  localizeRole,
} from '@/lib/constants'
import { formatAbsoluteDateIL } from '@/lib/utils'
import { useTranslation } from '@/i18n/I18nProvider'
import type {
  ChecklistStatus,
  SongProductionChecklistItemWithAssignee,
} from '@/t/database'
import { AssigneeChip } from './AssigneeChip'

/**
 * src/c/sng/checklist/ChecklistRow.tsx  (v0.11.90)
 *
 * One checklist row in display mode (status pill, title, meta, notes)
 * plus the owner's reorder / edit / delete controls. Split out of
 * `SongProductionChecklist.tsx` in v0.11.90 (status-board C-5: the
 * component had reached 958 lines). Markup moved verbatim; the parent
 * still owns all state and passes the handlers in.
 *
 * Behaviour lock: `src/test/song-production-checklist.render.test.tsx`.
 */

// Status icon — same vocab as the Hebrew label.
function StatusIcon({ status }: { status: ChecklistStatus }) {
  if (status === 'done')
    return <CheckSquare className="w-4 h-4" aria-hidden="true" />
  if (status === 'in_progress')
    return <CircleDot className="w-4 h-4" aria-hidden="true" />
  return <Circle className="w-4 h-4" aria-hidden="true" />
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

export function ChecklistRow({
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
  // v0.11.58 — sub-component gets its own useTranslation() (cheap; just
  // reads context). `locale` flows into `localizeChecklistStatus` so the
  // status pill ("Pending" / "In progress" / "Done" / "Blocked") and the
  // related aria/title strings flip with the active language, even
  // though `item.status` itself stays the canonical enum code.
  const { t, locale } = useTranslation()
  const statusColor = CHECKLIST_STATUS_COLORS[item.status]
  const statusLabel = localizeChecklistStatus(item.status, locale)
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
          aria-label={t('checklist.status_change_aria').replace('{label}', statusLabel)}
          title={t('checklist.status_change_title').replace('{label}', statusLabel)}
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
          aria-label={t('checklist.status_label_aria').replace('{label}', statusLabel)}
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
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2 text-xs text-white/65">
          {item.role && (
            <span className="inline-flex items-center gap-1">
              <FileText className="w-3 h-3" aria-hidden="true" />
              {localizeRole(item.role, locale)}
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
              {t('checklist.due_date_prefix').replace('{date}', formatAbsoluteDateIL(item.due_date, locale))}
            </span>
          )}
        </div>

        {/* v0.11.91 — the form calls these "internal notes" (reminders,
            contacts), so only the owner sees them on the page. They are
            still readable through the API on public songs — moving them
            to an owner-only column needs a migration (status board F-5). */}
        {isOwner && item.notes && (
          <p className="text-white/60 text-xs mt-2 leading-relaxed whitespace-pre-wrap border-r-2 border-white/10 pr-2">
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
              aria-label={t('checklist.move_up')}
              title={t('checklist.move_up')}
            >
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onMoveDown}
              disabled={isLast || isBusy}
              className="btn-ghost p-1 disabled:opacity-30 disabled:cursor-not-allowed"
              aria-label={t('checklist.move_down')}
              title={t('checklist.move_down')}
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
              aria-label={t('checklist.edit_task')}
              title={t('checklist.edit_task')}
            >
              <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onDelete}
              disabled={isBusy}
              className="btn-ghost p-1 text-red-300 hover:text-red-200"
              aria-label={t('checklist.delete_task')}
              title={t('checklist.delete_task')}
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
