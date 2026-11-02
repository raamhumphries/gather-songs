'use client'

import { useId } from 'react'
import { RIGHTS_NOTE_MAX, type RightsReason } from '@/lib/rightsRecord'
import { useTranslation } from '@/i18n/I18nProvider'

/**
 * src/c/deals/ChangeReasonPicker.tsx  (v0.11.125 — rights record R-1)
 *
 * "Why are you changing it?" — asked when a contract type that was
 * already set changes (operator: _"מתועד מה שונה ולמה"_). Visible
 * choices (stable codes, see rightsRecord.ts) and an optional short
 * note. Both go into the record; the note is shown only to its writer.
 */

interface ChangeReasonPickerProps {
  reasons: readonly RightsReason[]
  value: RightsReason | null
  onChange: (value: RightsReason) => void
  note: string
  onNote: (note: string) => void
  /** Who sees the note — a translation key. */
  noteHelpKey: string
  /** Shown when saving was tried without a reason. */
  missing?: boolean
}

export function ChangeReasonPicker({ reasons, value, onChange, note, onNote, noteHelpKey, missing = false }: ChangeReasonPickerProps) {
  const { t } = useTranslation()
  const base = useId()
  const noteId = `${base}-note`
  const errId = `${base}-err`

  return (
    <fieldset
      className="rounded-xl border border-amber-400/30 bg-amber-400/[0.06] p-3 space-y-3"
      aria-describedby={missing ? errId : undefined}
    >
      <legend className="px-1 text-sm text-white">{t('rights.reason_legend')}</legend>
      <p className="text-xs text-white/65 -mt-1">{t('rights.reason_help')}</p>
      <div className="flex flex-wrap gap-2">
        {reasons.map((r) => (
          <label
            key={r}
            className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm cursor-pointer ${
              value === r ? 'border-amber-300/70 bg-amber-300/15 text-white' : 'border-white/15 text-white/75 hover:border-white/30'
            }`}
          >
            <input
              type="radio"
              name={`${base}-reason`}
              value={r}
              checked={value === r}
              onChange={() => onChange(r)}
              className="accent-amber-300"
            />
            {t(`rights.reason.${r}`)}
          </label>
        ))}
      </div>
      {missing && <p id={errId} role="alert" className="text-xs text-red-300">{t('rights.reason_missing')}</p>}
      <div>
        <label htmlFor={noteId} className="block text-xs text-white/65 mb-1">{t('rights.note_label')}</label>
        <textarea
          id={noteId}
          value={note}
          onChange={(e) => onNote(e.target.value.slice(0, RIGHTS_NOTE_MAX))}
          maxLength={RIGHTS_NOTE_MAX}
          rows={2}
          dir="auto"
          aria-describedby={`${noteId}-help`}
          className="input-glass w-full text-sm"
        />
        <p id={`${noteId}-help`} className="text-xs text-white/50 mt-1">
          {t(noteHelpKey)} · {note.length}/{RIGHTS_NOTE_MAX}
        </p>
      </div>
    </fieldset>
  )
}
