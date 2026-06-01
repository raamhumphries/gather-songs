'use client'

import { useState, useEffect, useCallback, useId } from 'react'
import { Save, Trash2, Plus, FileText, Clock } from 'lucide-react'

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

export default function SongwritingPage() {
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
      title: 'שיר חדש',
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
    if (!confirm('למחוק את הטיוטה?')) return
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

  return (
    <div className="h-[calc(100vh-4rem)] flex overflow-hidden">
      {/* Drafts sidebar */}
      <aside
        className="w-60 flex-shrink-0 border-l flex flex-col"
        style={{ background: 'rgba(6,6,10,0.9)', borderColor: 'rgba(255,255,255,0.06)' }}
        aria-label="רשימת טיוטות"
      >
        <div className="p-4 border-b flex items-center justify-between" style={{ borderColor: 'rgba(255,255,255,0.06)' }}>
          <span className="text-sm font-semibold text-white/70">טיוטות</span>
          <button
            type="button"
            onClick={newDraft}
            aria-label="טיוטה חדשה"
            title="טיוטה חדשה"
            className="btn-ghost p-1.5"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto" role="list">
          {drafts.length === 0 && (
            <div className="p-4 text-center text-white/65 text-sm">
              <FileText className="w-8 h-8 mx-auto mb-2 opacity-30" aria-hidden="true" />
              אין טיוטות
            </div>
          )}
          {drafts.map((d) => (
            <button
              key={d.id}
              type="button"
              role="listitem"
              onClick={() => selectDraft(d)}
              aria-current={selectedId === d.id ? 'true' : undefined}
              aria-label={`טיוטה: ${d.title || 'ללא כותרת'}`}
              className={`w-full text-right p-3 border-b group transition-colors ${
                selectedId === d.id
                  ? 'bg-cyan-400/10 border-l-2 border-l-cyan-400'
                  : 'hover:bg-white/5'
              }`}
              style={{ borderBottomColor: 'rgba(255,255,255,0.04)' }}
            >
              <div className="flex items-start justify-between gap-1">
                <p className="text-sm text-white truncate flex-1">{d.title || 'ללא כותרת'}</p>
                {/*
                  The delete affordance was visible only on hover, which
                  hid it from keyboard users entirely. group-focus-within
                  reveals it whenever any descendant of the draft button
                  has focus, but we also expose it permanently to screen
                  readers via the dedicated aria-label below.
                */}
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); deleteDraft(d.id) }}
                  aria-label={`מחק את הטיוטה: ${d.title || 'ללא כותרת'}`}
                  className="p-1 -m-1 rounded opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100 text-white/65 hover:text-red-400 focus-visible:text-red-400 transition-all flex-shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
              <p className="text-xs text-white/65 mt-1 flex items-center gap-1">
                <Clock className="w-2.5 h-2.5" aria-hidden="true" />
                {new Date(d.updatedAt).toLocaleDateString('he-IL')}
              </p>
            </button>
          ))}
        </div>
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
                <span>{wordCount} מילים</span>
                <span>{lineCount} שורות</span>
                {/* Save status — aria-live polite so SR users hear when
                    the autosaver finishes without it being intrusive. */}
                <span
                  id={statusId}
                  role="status"
                  aria-live="polite"
                  className={`flex items-center gap-1 transition-colors ${saved ? 'text-white/65' : 'text-amber-400'}`}
                >
                  <Save className="w-3 h-3" aria-hidden="true" />
                  {saved ? 'שמור' : 'שמירה...'}
                </span>
              </div>
              <button
                type="button"
                onClick={save}
                disabled={saved}
                className="btn-cyan py-1.5 px-4 text-sm flex items-center gap-2"
              >
                <Save className="w-3.5 h-3.5" aria-hidden="true" />
                שמור
              </button>
            </div>

            {/*
              Title input — the previous implementation had `outline-none
              border-none` and no label, so keyboard users had no visible
              focus indicator and screen-reader users had no field name.
              v0.11.52: add an sr-only label, and bring back a focus ring
              via a custom focus-visible (no border on idle, cyan ring on
              focus) so the minimal "writer's surface" aesthetic survives.
            */}
            <label htmlFor={titleInputId} className="sr-only">שם השיר</label>
            <input
              id={titleInputId}
              value={title}
              onChange={(e) => handleChange('title', e.target.value)}
              placeholder="שם השיר..."
              aria-describedby={statusId}
              className="mx-6 mt-6 px-2 py-2 text-2xl font-bold bg-transparent text-white placeholder-white/55 border-b border-transparent rounded-sm focus:outline-none focus-visible:border-cyan-400/60 focus-visible:bg-white/[0.02] transition-colors"
              style={{ fontFamily: 'Heebo, sans-serif' }}
            />

            {/* Content — same focus-state treatment as the title input. */}
            <label htmlFor={contentInputId} className="sr-only">מילים, רעיונות, מבנה השיר</label>
            <textarea
              id={contentInputId}
              value={content}
              onChange={(e) => handleChange('content', e.target.value)}
              placeholder={`כתוב כאן את המילים, הרעיונות, המבנה...

[בית 1]
...

[פזמון]
...

[בית 2]
...`}
              className="flex-1 mx-6 mt-3 mb-6 px-2 py-2 bg-transparent text-white/85 placeholder-white/55 resize-none leading-relaxed text-base border border-transparent rounded-md focus:outline-none focus-visible:border-cyan-400/60 focus-visible:bg-white/[0.02] transition-colors"
              style={{ fontFamily: 'Heebo, sans-serif' }}
            />
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-white/65 gap-4">
            <FileText className="w-16 h-16 opacity-30" aria-hidden="true" />
            <p>צור טיוטה חדשה כדי להתחיל לכתוב</p>
            <button type="button" onClick={newDraft} className="btn-cyan">
              <Plus className="w-4 h-4" aria-hidden="true" />
              טיוטה חדשה
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
