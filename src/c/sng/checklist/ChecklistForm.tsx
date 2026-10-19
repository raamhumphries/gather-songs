'use client'

import { CHECKLIST_ROLE_SUGGESTIONS } from '@/lib/constants'
import { useTranslation } from '@/i18n/I18nProvider'
import type { ChecklistDraft } from './draft'

/**
 * src/c/sng/checklist/ChecklistForm.tsx  (v0.11.90)
 *
 * Split out of `SongProductionChecklist.tsx` in v0.11.90 (status-board
 * C-5). Markup moved verbatim.
 *
 * Behaviour lock: `src/test/song-production-checklist.render.test.tsx`.
 */

// ──────────────────────────────────────────────────────────────
// ChecklistForm — shared add/edit form. Pure controlled component.
// ──────────────────────────────────────────────────────────────

interface ChecklistFormProps {
  draft: ChecklistDraft
  setDraft: React.Dispatch<React.SetStateAction<ChecklistDraft>>
  disabled: boolean
}

export function ChecklistForm({ draft, setDraft, disabled }: ChecklistFormProps) {
  // v0.11.58 — sub-component gets its own useTranslation() (cheap; just
  // reads context).
  const { t } = useTranslation()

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
          {t('checklist.field_title')} *
        </label>
        <input
          id="checklist-title"
          value={draft.title}
          maxLength={200}
          disabled={disabled}
          onChange={(e) =>
            setDraft((d) => ({ ...d, title: e.target.value }))
          }
          placeholder={t('checklist.field_title_ph')}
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
            {t('checklist.field_role')}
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
            placeholder={t('checklist.field_role_ph')}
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
            {t('checklist.field_assignee')}
          </label>
          <input
            id="checklist-assignee"
            value={draft.assignee_name}
            maxLength={100}
            disabled={disabled}
            onChange={(e) =>
              setDraft((d) => ({ ...d, assignee_name: e.target.value }))
            }
            placeholder={t('checklist.field_assignee_ph')}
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
            {t('checklist.field_due')}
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
          {t('checklist.field_description')}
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
          placeholder={t('checklist.field_description_ph')}
          className="input-glass w-full resize-none"
          dir="rtl"
        />
      </div>

      <div>
        <label
          htmlFor="checklist-notes"
          className="block text-xs text-white/60 mb-1"
        >
          {t('checklist.field_internal_notes')}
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
          placeholder={t('checklist.field_internal_notes_ph')}
          className="input-glass w-full resize-none"
          dir="rtl"
        />
      </div>
    </div>
  )
}
