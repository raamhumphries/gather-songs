'use client'

import { Fragment, useId, useMemo, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/sb/client'
import { useTranslation } from '@/i18n/I18nProvider'
import { cn } from '@/lib/utils'
import { reportSaveError } from '@/lib/saveError'
import {
  NOTE_BODY_MAX,
  NOTE_TITLE_MAX,
  anchorFor,
  resolveLineNotes,
  splitLyrics,
  validateNoteDraft,
  type LineNote,
} from '@/lib/songBehind'

/**
 * src/c/sng/behind/BehindNotesEditor.tsx  (v0.11.141 — BH-1)
 *
 * Explanations of lines. The owner taps a line to pick it; tapping a
 * second line picks everything between them (a whole stanza, say).
 * The form opens right under the picked lines. Tapping a line that
 * already has an explanation opens it for editing.
 *
 * When the lyrics changed and a note's lines are gone, the note is listed
 * at the top ("the line changed"): re-attach it to other lines or delete
 * it. Listeners don't see it meanwhile (resolveLineNotes).
 *
 * Writes go straight to Supabase (RLS: only the song's owner, m033);
 * after each write the server page refreshes and the list resyncs.
 */

interface Range { start: number; end: number }

export function BehindNotesEditor({ songId, ownerId, lyrics, notes: initialNotes }: {
  songId: string
  ownerId: string
  lyrics: string
  notes: LineNote[]
}) {
  const { t } = useTranslation()
  const router = useRouter()
  const id = useId()
  const [notes, setNotes] = useState(initialNotes)
  const [selection, setSelection] = useState<Range | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  // Resync after router.refresh() (adjusting state during render — no effect).
  const [shownNotes, setShownNotes] = useState(initialNotes)
  if (initialNotes !== shownNotes) { setShownNotes(initialNotes); setNotes(initialNotes) }

  const stanzas = useMemo(() => splitLyrics(lyrics), [lyrics])
  const { placed, orphans, byLine } = useMemo(() => resolveLineNotes(stanzas, notes), [stanzas, notes])
  const placedById = useMemo(() => new Map(placed.map((n) => [n.id, n])), [placed])
  const editing = editingId ? notes.find((n) => n.id === editingId) ?? null : null

  function reset() {
    setSelection(null)
    setEditingId(null)
    setTitle('')
    setBody('')
    setError('')
  }

  function openNote(note: LineNote) {
    const at = placedById.get(note.id)
    setEditingId(note.id)
    setSelection(at ? { start: at.start, end: at.end } : null)
    setTitle(note.title ?? '')
    setBody(note.body)
    setError('')
  }

  /** Another note's line? (the note being edited may move over its own lines) */
  const takenByOther = (i: number) => {
    const owner = byLine.get(i)
    return !!owner && owner !== editingId
  }

  function pick(i: number) {
    const owner = byLine.get(i)
    if (owner && owner !== editingId) {
      const note = notes.find((n) => n.id === owner)
      if (note) openNote(note)
      return
    }
    setError('')
    if (selection && selection.start === selection.end && i !== selection.start) {
      const start = Math.min(i, selection.start)
      const end = Math.max(i, selection.start)
      for (let k = start; k <= end; k++) {
        if (takenByOther(k)) { setSelection({ start: i, end: i }); return }
      }
      setSelection({ start, end })
      return
    }
    setSelection({ start: i, end: i })
  }

  async function save(e: FormEvent) {
    e.preventDefault()
    const problem = validateNoteDraft({ title, body }, !!selection, notes.length, !editingId)
    if (problem) { setError(t(`behind.err_${problem}`)); return }
    const anchor = selection ? anchorFor(stanzas, selection.start, selection.end) : null
    if (!anchor) { setError(t('behind.err_no_lines')); return }
    setBusy(true)
    setError('')
    const row = { ...anchor, title: title.trim() || null, body: body.trim() }
    const supabase = createClient()
    const { error: err } = editingId
      ? await supabase.from('song_line_notes').update(row as never).eq('id', editingId)
      : await supabase.from('song_line_notes').insert({
          ...row,
          song_id: songId,
          position: notes.reduce((max, n) => Math.max(max, n.position + 1), 0),
        } as never)
    setBusy(false)
    if (err) { setError(reportSaveError(t('behind.err_save'), err, { route: 'behind_note_save', userId: ownerId })); return }
    reset()
    router.refresh()
  }

  async function remove(note: LineNote) {
    if (!confirm(t('behind.confirm_delete'))) return
    setBusy(true)
    const { error: err } = await createClient().from('song_line_notes').delete().eq('id', note.id)
    setBusy(false)
    if (err) { setError(reportSaveError(t('behind.err_save'), err, { route: 'behind_note_delete', userId: ownerId })); return }
    reset()
    router.refresh()
  }

  const lineText = (i: number) => stanzas.flat()[i]?.text ?? ''

  const form = (
    <form onSubmit={save} className="my-2 rounded-2xl border border-violet-400/40 bg-violet-500/[0.07] p-4 space-y-3">
      <p className="text-xs font-medium text-violet-200">
        {selection && selection.end > selection.start
          ? t('behind.picked_lines').replace('{n}', String(selection.end - selection.start + 1))
          : t('behind.picked_line')}
        {' · '}
        <span className="text-white/60">
          {selection && selection.end > selection.start ? t('behind.pick_reset_hint') : t('behind.pick_more_hint')}
        </span>
      </p>
      <div className="space-y-1">
        <label htmlFor={`${id}-title`} className="block text-sm text-white/90">
          {t('behind.note_title')} <span className="text-white/55">{t('behind.optional')}</span>
        </label>
        <input
          id={`${id}-title`}
          dir="auto"
          value={title}
          maxLength={NOTE_TITLE_MAX}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full min-h-[44px] rounded-xl bg-white/[0.04] border border-white/10 px-3 text-white focus:outline-none focus-visible:border-violet-300/60"
        />
      </div>
      <div className="space-y-1">
        <label htmlFor={`${id}-body`} className="block text-sm text-white/90">{t('behind.note_body')}</label>
        <textarea
          id={`${id}-body`}
          dir="auto"
          rows={4}
          value={body}
          maxLength={NOTE_BODY_MAX}
          placeholder={t('behind.note_body_placeholder')}
          onChange={(e) => setBody(e.target.value)}
          className="w-full rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2 text-white placeholder-white/40 leading-relaxed focus:outline-none focus-visible:border-violet-300/60"
        />
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={busy} className="btn-cyan text-sm min-h-[44px]">{busy ? t('behind.saving') : t('behind.save_note')}</button>
        <button type="button" onClick={reset} className="btn-ghost text-sm min-h-[44px]">{t('behind.cancel')}</button>
        {editing && (
          <button type="button" onClick={() => remove(editing)} disabled={busy} className="text-sm text-red-300 hover:text-red-200 min-h-[44px] px-2">
            {t('behind.delete_note')}
          </button>
        )}
      </div>
      {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
    </form>
  )

  return (
    <section aria-labelledby={`${id}-h`} className="glass rounded-2xl p-5 space-y-4">
      <div className="space-y-1">
        <h2 id={`${id}-h`} className="text-xl font-bold text-white">{t('behind.lines_heading')}</h2>
        <p className="text-sm text-white/65">{t('behind.lines_help')}</p>
        <p className="text-xs text-white/55">{t('behind.notes_count').replace('{n}', String(placed.length))}</p>
      </div>

      {orphans.length > 0 && (
        <div role="status" className="rounded-2xl border border-amber-300/40 bg-amber-400/[0.07] p-4 space-y-3">
          <p className="text-sm text-amber-100 leading-relaxed">{t('behind.orphans_body')}</p>
          <ul className="space-y-2">
            {orphans.map((note) => (
              <li key={note.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/[0.04] px-3 py-2">
                <span className="min-w-0">
                  <span dir="auto" className="block font-semibold text-white">{note.title || note.body.slice(0, 60)}</span>
                  <span dir="auto" className="block text-xs text-white/60 truncate">״{note.anchor.split('\n').join(' / ')}״</span>
                </span>
                <span className="flex gap-2">
                  <button type="button" onClick={() => openNote(note)} className="btn-ghost text-xs min-h-[40px]">{t('behind.relink')}</button>
                  <button type="button" onClick={() => remove(note)} disabled={busy} className="text-xs text-red-300 hover:text-red-200 min-h-[40px] px-2">{t('behind.delete_note')}</button>
                </span>
              </li>
            ))}
          </ul>
          {editing && !selection && (
            <p className="text-sm text-amber-200">{t('behind.relink_hint').replace('{title}', editing.title || editing.body.slice(0, 40))}</p>
          )}
        </div>
      )}

      <div className="space-y-4">
        {stanzas.map((stanza, sIdx) => (
          <div key={sIdx} className="space-y-0.5">
            {stanza.map((line) => {
              const i = line.index
              const selected = !!selection && i >= selection.start && i <= selection.end
              const owner = byLine.get(i)
              const note = owner ? placedById.get(owner) : undefined
              return (
                <Fragment key={i}>
                  <button
                    type="button"
                    aria-pressed={selected}
                    onClick={() => pick(i)}
                    className={cn(
                      'flex w-full items-center justify-between gap-3 text-start px-3 py-1.5 rounded-lg text-[17px] leading-relaxed transition-colors',
                      selected
                        ? 'bg-violet-500/20 ring-1 ring-violet-300/60 text-white'
                        : note
                          ? 'bg-cyan-400/[0.06] text-white hover:bg-cyan-400/[0.12]'
                          : 'text-white/80 hover:bg-white/[0.06]',
                    )}
                  >
                    <span dir="auto">{line.text}</span>
                    {note && note.start === i && !selected && (
                      <span className="shrink-0 text-xs text-cyan-300">{t('behind.has_note')}</span>
                    )}
                  </button>
                  {selection && selection.end === i && form}
                </Fragment>
              )
            })}
          </div>
        ))}
      </div>

      {!selection && error && <p role="alert" className="text-sm text-red-300">{error}</p>}
      <p className="sr-only" aria-live="polite">
        {selection ? `${lineText(selection.start)}${selection.end > selection.start ? ` … ${lineText(selection.end)}` : ''}` : ''}
      </p>
    </section>
  )
}
