'use client'

import { useId, useState } from 'react'
import Link from 'next/link'
import { Pencil, Plus } from 'lucide-react'
import { useTranslation } from '@/i18n/I18nProvider'
import { cn } from '@/lib/utils'
import { parseStoryImages, type BehindLineView, type BehindView, type OwnerLines } from '@/lib/songBehind'

/**
 * src/c/sng/behind/SongBehind.tsx  (v0.11.141 — BH-1)
 *
 * The "Behind the song" tab: the story (how it was born, the line of
 * thought, images and symbols) and the lyrics with explained lines.
 *
 * The tab sits in the song page's centre column, which is too narrow for
 * a side panel, so an explanation opens INSIDE the lyrics, right under
 * its lines (a disclosure: the lines are a button with aria-expanded).
 * Closed explanations stay in the HTML (`hidden`) for search engines,
 * like the closed tabs (SongTabs).
 *
 * Shown to visitors only when there is something to read; the owner also
 * sees it empty, with a way in to the "Behind the song" page.
 */

interface SongBehindProps {
  view: BehindView
  /** The song's creator — wrote the story (and the line notes, by default). */
  authorName: string
  /** The lyrics' writer, for a version of someone else's lyrics (m023). */
  notesAuthorName?: string | null
  lang?: string | null
  isOwner: boolean
  manageHref: string
  /** v0.11.142 — for the owner's empty state: can they explain lines here? */
  lines?: OwnerLines
  /** The edit page, where lyrics are added (`lines === 'no_lyrics'`). */
  editHref?: string
}

interface Run {
  noteId: string | null
  lines: BehindLineView[]
}

/** Consecutive lines with the same note become one run. */
function toRuns(stanza: BehindLineView[]): Run[] {
  const runs: Run[] = []
  for (const line of stanza) {
    const last = runs[runs.length - 1]
    if (last && line.noteId && last.noteId === line.noteId) last.lines.push(line)
    else runs.push({ noteId: line.noteId, lines: [line] })
  }
  return runs
}

export function SongBehind({ view, authorName, notesAuthorName = null, lang, isOwner, manageHref, lines = 'ok', editHref }: SongBehindProps) {
  const { t } = useTranslation()
  const baseId = useId()
  const hasStory = !!view.story
  const hasNotes = view.notes.length > 0
  const [mode, setMode] = useState<'story' | 'lines'>(hasStory ? 'story' : 'lines')
  const [open, setOpen] = useState<Set<string>>(() => new Set())

  if (!hasStory && !hasNotes) {
    if (!isOwner) return null
    return (
      <section className="glass rounded-2xl p-5 space-y-3 border border-dashed border-white/15">
        <h2 className="font-semibold text-white">{t('behind.empty_owner_title')}</h2>
        <p className="text-sm text-white/70 leading-relaxed">
          {lines === 'ok' ? t('behind.empty_owner_body') : t('behind.empty_owner_body_story')}
        </p>
        {lines === 'no_lyrics' && (
          <p className="text-sm text-white/60 leading-relaxed">
            {t('behind.empty_owner_no_lyrics')}{' '}
            {editHref && <Link href={editHref} className="text-cyan-300 hover:text-cyan-200 underline underline-offset-2">{t('behind.add_lyrics')}</Link>}
          </p>
        )}
        <Link href={manageHref} className="btn-cyan inline-flex items-center gap-2 text-sm min-h-[44px]">
          <Plus className="w-4 h-4" aria-hidden="true" />
          {t('behind.empty_owner_cta')}
        </Link>
      </section>
    )
  }

  const notesById = new Map(view.notes.map((n) => [n.id, n]))
  const allOpen = open.size === view.notes.length
  const toggle = (id: string) =>
    setOpen((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const segment = (key: 'story' | 'lines', label: string) => (
    <button
      type="button"
      aria-pressed={mode === key}
      onClick={() => setMode(key)}
      className={cn(
        'min-h-[40px] px-4 rounded-xl text-sm transition-colors',
        mode === key ? 'bg-cyan-400/15 text-white font-semibold' : 'text-white/65 hover:text-white',
      )}
    >
      {label}
    </button>
  )

  return (
    <section aria-labelledby={`${baseId}-h`} className="glass rounded-2xl p-5 space-y-5">
      <h2 id={`${baseId}-h`} className="sr-only">{t('behind.tab')}</h2>

      <div className="flex flex-wrap items-center justify-between gap-3">
        {hasStory && hasNotes ? (
          <div role="group" aria-label={t('behind.mode_aria')} className="flex gap-1 p-1 rounded-2xl bg-white/[0.05]">
            {segment('story', t('behind.mode_story'))}
            {segment('lines', `${t('behind.mode_lines')} · ${view.notes.length}`)}
          </div>
        ) : (
          <span className="text-sm font-semibold text-white/85">
            {hasStory ? t('behind.mode_story') : t('behind.mode_lines')}
          </span>
        )}
        <div className="flex flex-wrap items-center gap-3 text-xs text-white/60">
          <span>{t('behind.written_by').replace('{name}', mode === 'lines' && notesAuthorName ? notesAuthorName : authorName)}</span>
          {isOwner && (
            <Link href={manageHref} className="inline-flex items-center gap-1.5 min-h-[32px] text-cyan-300 hover:text-cyan-200">
              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
              {t('behind.edit')}
            </Link>
          )}
        </div>
      </div>

      {/* Both parts stay in the HTML; the one not chosen is `hidden`. */}
      {view.story && (
        <div hidden={mode !== 'story'} className="space-y-6">
          {view.story.origin && (
            <div className="space-y-2">
              <h3 className="font-bold text-cyan-200">{t('behind.story_origin')}</h3>
              <p dir="auto" className="text-white/80 leading-relaxed whitespace-pre-line">{view.story.origin}</p>
            </div>
          )}
          {view.story.meaning && (
            <div className="space-y-2">
              <h3 className="font-bold text-cyan-200">{t('behind.story_meaning')}</h3>
              <p dir="auto" className="text-white/80 leading-relaxed whitespace-pre-line">{view.story.meaning}</p>
            </div>
          )}
          {view.story.images && (
            <div className="space-y-3">
              <h3 className="font-bold text-cyan-200">{t('behind.story_images')}</h3>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {parseStoryImages(view.story.images).map((img, i) => (
                  <li key={i} className="rounded-xl bg-white/[0.04] border border-white/10 p-3">
                    <p dir="auto" className="font-semibold text-white">{img.name}</p>
                    {img.meaning && <p dir="auto" className="text-sm text-white/65 mt-0.5">{img.meaning}</p>}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {hasNotes && (
            <button
              type="button"
              onClick={() => setMode('lines')}
              className="btn-ghost text-sm min-h-[44px]"
            >
              {t('behind.to_lines')}
            </button>
          )}
        </div>
      )}

      {hasNotes && (
        <div hidden={mode !== 'lines'} className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-white/60">{t('behind.lines_hint')}</p>
            <button
              type="button"
              onClick={() => setOpen(allOpen ? new Set() : new Set(view.notes.map((n) => n.id)))}
              className="text-xs text-cyan-300 hover:text-cyan-200 min-h-[32px]"
            >
              {allOpen ? t('behind.close_all') : t('behind.open_all')}
            </button>
          </div>

          <div dir="auto" lang={lang || undefined} className="space-y-5">
            {view.stanzas.map((stanza, sIdx) => (
              <div key={sIdx} className="space-y-0.5">
                {toRuns(stanza).map((run) => {
                  if (!run.noteId) {
                    return (
                      <p key={run.lines[0].index} className="m-0 px-2 py-1 text-[17px] leading-relaxed text-white/75">
                        {run.lines[0].text}
                      </p>
                    )
                  }
                  const note = notesById.get(run.noteId)
                  if (!note) return null
                  const isOpen = open.has(note.id)
                  const panelId = `${baseId}-note-${note.id}`
                  return (
                    <div key={run.lines[0].index}>
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        aria-controls={panelId}
                        onClick={() => toggle(note.id)}
                        className={cn(
                          'block w-full text-start px-2 py-1 rounded-lg text-[17px] leading-relaxed text-white transition-colors',
                          'underline decoration-dotted decoration-cyan-300/70 underline-offset-[6px]',
                          isOpen ? 'bg-cyan-400/15 ring-1 ring-cyan-300/50' : 'bg-cyan-400/[0.06] hover:bg-cyan-400/[0.12]',
                        )}
                      >
                        {run.lines.map((line) => (
                          <span key={line.index} className="block">{line.text}</span>
                        ))}
                      </button>
                      <div
                        id={panelId}
                        hidden={!isOpen}
                        className="mt-1.5 mb-3 rounded-xl border border-cyan-300/30 bg-cyan-400/[0.05] p-4 space-y-1.5"
                      >
                        {note.title && <p dir="auto" className="font-bold text-white">{note.title}</p>}
                        <p dir="auto" className="text-[15px] text-white/80 leading-relaxed whitespace-pre-line">{note.body}</p>
                      </div>
                    </div>
                  )
                })}
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}
