'use client'

import { useId, useState } from 'react'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/i18n/I18nProvider'
import { NOTE_MAX, type ContractAnswers, type Question } from '@/lib/contractBuilder'

/**
 * src/c/deals/BuilderQuestion.tsx  (v0.11.111 — K-1)
 *
 * One question of the contract builder: a switch (`role="switch"`) or a
 * visible multiple choice (native radios styled as buttons, so arrow keys
 * work), plus the "+ note" box under it. No dropdowns and no typed values
 * — the operator's rule (docs/design/contract-builder.md §3).
 */

interface BuilderQuestionProps {
  question: Question
  answers: ContractAnswers
  onAnswer: (id: Question['id'], value: string | boolean) => void
  note: string
  onNote: (id: Question['id'], text: string) => void
}

export function BuilderQuestion({ question: q, answers, onAnswer, note, onNote }: BuilderQuestionProps) {
  const { t } = useTranslation()
  const base = useId()
  const labelId = `${base}-label`
  const noteId = `${base}-note`
  const [noteOpen, setNoteOpen] = useState(note !== '')
  const label = t(`builder.q.${q.id}`)
  const value = answers[q.id]

  return (
    <div className={cn('py-3 border-b border-white/[0.06]', q.sub && 'ms-4 ps-3 border-s-2 border-s-cyan-400/30')}>
      {q.kind === 'toggle' ? (
        <div className="flex items-center justify-between gap-3">
          <span id={labelId} className="text-sm text-white/85">{label}</span>
          <button
            type="button"
            role="switch"
            aria-checked={value === true}
            aria-labelledby={labelId}
            onClick={() => onAnswer(q.id, !value)}
            className={cn(
              'relative inline-flex h-7 w-12 flex-none items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400',
              value ? 'bg-cyan-400/30 border-cyan-400/70' : 'bg-white/[0.06] border-white/15',
            )}
          >
            <span className="sr-only">{value ? t('builder.on') : t('builder.off')}</span>
            <span
              aria-hidden="true"
              className={cn(
                'inline-block h-5 w-5 rounded-full transition-transform',
                value ? 'bg-cyan-200 translate-x-[1.45rem] rtl:-translate-x-[1.45rem]' : 'bg-white/60 translate-x-1 rtl:-translate-x-1',
              )}
            />
          </button>
        </div>
      ) : (
        <fieldset role="radiogroup" aria-labelledby={labelId}>
          <legend id={labelId} className="text-sm text-white/85 mb-2">{label}</legend>
          <div className="flex flex-wrap gap-2">
            {q.options.map((opt) => {
              const on = value === opt
              return (
                <label
                  key={opt}
                  className={cn(
                    'min-h-[36px] inline-flex items-center px-3 rounded-full border text-sm cursor-pointer transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-cyan-400',
                    on ? 'bg-cyan-400/20 border-cyan-400/60 text-white font-semibold' : 'bg-white/[0.04] border-white/10 text-white/70 hover:text-white',
                  )}
                >
                  <input
                    type="radio"
                    name={base}
                    value={opt}
                    checked={on}
                    onChange={() => onAnswer(q.id, opt)}
                    className="sr-only"
                  />
                  <span dir="auto">{t(`builder.opt.${q.id}.${opt}`)}</span>
                </label>
              )
            })}
          </div>
        </fieldset>
      )}

      {noteOpen ? (
        <div className="mt-2">
          <label htmlFor={noteId} className="sr-only">{t('builder.note_label').replace('{question}', label)}</label>
          <textarea
            id={noteId}
            value={note}
            maxLength={NOTE_MAX}
            rows={2}
            onChange={(e) => onNote(q.id, e.target.value)}
            aria-describedby={`${noteId}-count`}
            className="w-full rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2 text-sm text-white placeholder-white/40 focus:outline-none focus-visible:border-cyan-400/60"
          />
          <div className="flex justify-between text-[11px] text-white/50">
            <span id={`${noteId}-count`}>{t('builder.chars_left').replace('{count}', String(NOTE_MAX - note.length))}</span>
            <button type="button" onClick={() => { onNote(q.id, ''); setNoteOpen(false) }} className="underline hover:text-white">
              {t('builder.note_remove')}
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setNoteOpen(true)}
          className="mt-1.5 text-xs text-cyan-300/80 hover:text-cyan-100"
        >
          {t('builder.note_add')}
          <span className="sr-only"> — {label}</span>
        </button>
      )}
    </div>
  )
}
