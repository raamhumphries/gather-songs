'use client'

/**
 * SongwritingClient — v0.11.59
 *
 * This is the client-side body of the /write page. It was moved here from
 * `src/app/write/page.tsx` so that `page.tsx` can become a server
 * component and export `generateMetadata` (which is illegal in a client
 * component).
 *
 * The component itself is byte-identical to v0.11.58's SongwritingPage
 * except for the export name. All drafts state lives in localStorage
 * under `gs_songwriting_drafts` — unchanged.
 *
 * Naming convention: matches the `MapPageClient` / `MessagesClient` /
 * `DashboardClient` pattern used elsewhere in `src/c/*`.
 */

import { useState, useEffect, useCallback, useId } from 'react'
import { Save, Trash2, Plus, FileText, Clock } from 'lucide-react'
import { useTranslation } from '@/i18n/I18nProvider'

interface Draft {
  id: string
  title: string
  content: string
  updatedAt: string
}

function getDrafts(): Draft[] {
  if (typeof window === 'undefined') return []
  try {
    return JSON.parse(localStorage.getItem('gs_songwriting_drafts') || '[]')
  } catch {
    return []
  }
}

function saveDrafts(drafts: Draft[]) {
  localStorage.setItem('gs_songwriting_drafts', JSON.stringify(drafts))
}

export function SongwritingClient() {
  const { t, locale } = useTranslation()
  const [drafts, setDrafts] = useState<Draft[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [saved, setSaved] = useState(true)

  const baseId = useId()
  const titleInputId = `${baseId}-title`
  const contentInputId = `${baseId}-content`
  const statusId = `${baseId}-status`

  useEffect(() => {
    const d = getDrafts()
    setDrafts(d)
    if (d.length > 0) {
      const first = d[0]
      setSelectedId(first.id)
      setTitle(first.title)
      setContent(first.content)
    }
  }, [])

  const save = useCallback(() => {
    if (!selectedId) return
    const updated = drafts.map((d) =>
      d.id === selectedId ? { ...d, title, content, updatedAt: new Date().toISOString() } : d
    )
    setDrafts(updated)
    saveDrafts(updated)
    setSaved(true)
  }, [selectedId, title, content, drafts])

  // Auto-save every 3 seconds when dirty
  useEffect(() => {
    if (saved) return
    const t = setTimeout(save, 3000)
    return () => clearTimeout(t)
  }, [saved, save])

  function newDraft() {
    const draft: Draft = {
      id: Date.now().toString(),
      title: t('write.default_title'),
      content: '',
      updatedAt: new Date().toISOString(),
    }
    const updated = [draft, ...drafts]
    setDrafts(updated)
    saveDrafts(updated)
    setSelectedId(draft.id)
    setTitle(draft.title)
    setContent(draft.content)
    setSaved(true)
  }

  function selectDraft(d: Draft) {
    if (!saved && selectedId) save()
    setSelectedId(d.id)
    setTitle(d.title)
    setContent(d.content)
    setSaved(true)
  }

  function deleteDraft(id: string) {
    if (!confirm(t('write.confirm_delete'))) return
    const updated = drafts.filter((d) => d.id !== id)
    setDrafts(updated)
    saveDrafts(updated)
    if (selectedId === id) {
      if (updated.length > 0) selectDraft(updated[0])
      else { setSelectedId(null); setTitle(''); setContent('') }
    }
  }

  function handleChange(field: 'title' | 'content', value: string) {
    if (field === 'title') setTitle(value)
    else setContent(value)
    setSaved(false)
  }

  const wordCount = content.trim() ? content.trim().split(/\s+/).length : 0
  const lineCount = content ? content.split('\n').length : 0
  const untitled = t('write.untitled')
  const dateLocale = locale === 'he' ? 'he-IL' : 'en-US'

  return (
    // v0.11.107 (§0.11.107-B) — phones stack the drafts above the editor
    // (a fixed 240px sidebar left the editor ~100px wide at 390px).
    <div className="h-[calc(100vh-4rem)] flex flex-col md:flex-row overflow-hidden">
      {/* v0.11.148 — the page's heading, for screen readers (every other page
          has a visible h1; here the editor fills the screen). */}
      <h1 className="sr-only">{t('meta.write.title')}</h1>
      {/* Drafts sidebar
          v0.11.57 — `border-l` → `border-e`. The aside contains the
          drafts list and sits next to the editor pane; the dividing
          border belongs on the side of the aside that faces the
          editor. In RTL the aside is on the right and the editor on
          the left, so the divider is on the LEFT (border-e = left in
          RTL). In LTR the aside is on the left and the editor on the
          right, so the divider is on the RIGHT (border-e = right in
          LTR). The old hardcoded `border-l` was correct in RTL but
          put the divider on the outer screen edge in LTR. */}
      <aside
        className="w-full md:w-60 max-h-[30vh] md:max-h-none flex-shrink-0 border-b md:border-b-0 md:border-e flex flex-col"
        style={{ background: 'rgba(6,6,10,0.9)', borderColor: 'rgba(255,255,255,0.06)' }}
        aria-label={t('write.drafts_aria')}
      >
        <div className="p-4 border-b flex items-center justify-between" style={{ borderColor: 'rgba(255,255,255,0.06)' }}>
          <span className="text-sm font-semibold text-white/70">{t('write.drafts_label')}</span>
          <button
            type="button"
            onClick={newDraft}
            aria-label={t('write.new_draft')}
            title={t('write.new_draft')}
            className="btn-ghost p-1.5"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* v0.11.107 (§0.11.107-A) — one <li> per draft holding two
            sibling buttons (open / delete). Before, the delete button sat
            inside the draft button (invalid HTML) and each draft button
            carried role="listitem", which hid its button role from screen
            readers; the empty state sat inside an empty role="list". */}
        {drafts.length === 0 ? (
          <div className="flex-1 overflow-y-auto">
            <div className="p-4 text-center text-white/65 text-sm">
              <FileText className="w-8 h-8 mx-auto mb-2 opacity-30" aria-hidden="true" />
              {t('write.no_drafts')}
            </div>
          </div>
        ) : (
          <ul className="flex-1 overflow-y-auto">
            {drafts.map((d) => {
              const draftTitle = d.title || untitled
              const isOn = selectedId === d.id
              return (
                <li
                  key={d.id}
                  className={`group flex items-start gap-1 border-b transition-colors ${
                    isOn
                      // v0.11.57 — accent stripe on the side facing the editor.
                      ? 'bg-cyan-400/10 border-e-2 border-e-cyan-400'
                      : 'hover:bg-white/5'
                  }`}
                  style={{ borderBottomColor: 'rgba(255,255,255,0.04)' }}
                >
                  <button
                    type="button"
                    onClick={() => selectDraft(d)}
                    aria-current={isOn ? 'true' : undefined}
                    aria-label={t('write.draft_label_aria').replace('{title}', draftTitle)}
                    className="flex-1 min-w-0 text-start p-3"
                  >
                    <p className="text-sm text-white truncate">{draftTitle}</p>
                    <p className="text-xs text-white/65 mt-1 flex items-center gap-1">
                      <Clock className="w-2.5 h-2.5" aria-hidden="true" />
                      {new Date(d.updatedAt).toLocaleDateString(dateLocale)}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteDraft(d.id)}
                    aria-label={t('write.delete_draft_aria').replace('{title}', draftTitle)}
                    className="m-2 ms-0 p-1 rounded opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100 text-white/65 hover:text-red-400 focus-visible:text-red-400 transition-all flex-shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </aside>

      {/* Editor */}
      <div className="flex-1 flex flex-col min-w-0">
        {selectedId ? (
          <>
            {/* Toolbar */}
            <div
              className="flex items-center justify-between px-6 py-3 border-b"
              style={{ borderColor: 'rgba(255,255,255,0.06)', background: 'rgba(6,6,10,0.7)' }}
            >
              <div className="flex items-center gap-4 text-xs text-white/65">
                <span>{t('write.words').replace('{count}', String(wordCount))}</span>
                <span>{t('write.lines').replace('{count}', String(lineCount))}</span>
                {/* Save status — aria-live polite so SR users hear when
                    the autosaver finishes without it being intrusive. */}
                <span
                  id={statusId}
                  role="status"
                  aria-live="polite"
                  className={`flex items-center gap-1 transition-colors ${saved ? 'text-white/65' : 'text-amber-400'}`}
                >
                  <Save className="w-3 h-3" aria-hidden="true" />
                  {saved ? t('write.status_saved') : t('write.status_saving')}
                </span>
              </div>
              <button
                type="button"
                onClick={save}
                disabled={saved}
                className="btn-cyan py-1.5 px-4 text-sm flex items-center gap-2"
              >
                <Save className="w-3.5 h-3.5" aria-hidden="true" />
                {t('write.btn_save')}
              </button>
            </div>

            <label htmlFor={titleInputId} className="sr-only">{t('write.title_label')}</label>
            <input
              id={titleInputId}
              value={title}
              onChange={(e) => handleChange('title', e.target.value)}
              placeholder={t('write.title_placeholder')}
              aria-describedby={statusId}
              className="mx-6 mt-6 px-2 py-2 text-2xl font-bold bg-transparent text-white placeholder-white/55 border-b border-transparent rounded-sm focus:outline-none focus-visible:border-cyan-400/60 focus-visible:bg-white/[0.02] transition-colors"
              style={{ fontFamily: 'Heebo, sans-serif' }}
            />

            <label htmlFor={contentInputId} className="sr-only">{t('write.content_label')}</label>
            <textarea
              id={contentInputId}
              value={content}
              onChange={(e) => handleChange('content', e.target.value)}
              placeholder={t('write.content_placeholder').replace(/\\n/g, '\n')}
              className="flex-1 mx-6 mt-3 mb-6 px-2 py-2 bg-transparent text-white/85 placeholder-white/55 resize-none leading-relaxed text-base border border-transparent rounded-md focus:outline-none focus-visible:border-cyan-400/60 focus-visible:bg-white/[0.02] transition-colors"
              style={{ fontFamily: 'Heebo, sans-serif' }}
            />
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-white/65 gap-4">
            <FileText className="w-16 h-16 opacity-30" aria-hidden="true" />
            <p>{t('write.empty_cta')}</p>
            <button type="button" onClick={newDraft} className="btn-cyan">
              <Plus className="w-4 h-4" aria-hidden="true" />
              {t('write.new_draft')}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
