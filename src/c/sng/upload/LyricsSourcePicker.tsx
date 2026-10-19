'use client'

import { useEffect, useMemo, useState } from 'react'
import { Search, X } from 'lucide-react'
import { createClient } from '@/lib/sb/client'
import { useTranslation } from '@/i18n/I18nProvider'
import { lyricsPreview, personName, searchLyricsSources, type LyricsSourceSong } from '@/lib/lyricsSource'
import type { UploadFieldIds } from './form'
import type { UploadSongState } from './useUploadSong'

/**
 * src/c/sng/upload/LyricsSourcePicker.tsx  (v0.11.95)
 *
 * Step 1 of a "version to someone's lyrics" upload: find the lyrics by
 * song title, or paste the link to their song page. Once picked, shows
 * the writer and the first lines, and reminds the uploader that the
 * lyrics belong to the writer (who gets a credit and a notification —
 * m023). Only rendered when m023 has run.
 */

const DEBOUNCE_MS = 300

export function LyricsSourcePicker({ id, upload }: { id: UploadFieldIds; upload: UploadSongState }) {
  const { t } = useTranslation()
  const supabase = useMemo(() => createClient(), [])
  const { lyricsSource, setLyricsSource } = upload
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<LyricsSourceSong[]>([])
  const [searching, setSearching] = useState(false)
  const [searched, setSearched] = useState(false)

  useEffect(() => {
    if (lyricsSource || query.trim().length < 2) {
      setResults([])
      setSearched(false)
      return
    }
    let cancelled = false
    setSearching(true)
    const timer = setTimeout(async () => {
      const found = await searchLyricsSources(supabase, query)
      if (cancelled) return
      setResults(found)
      setSearched(true)
      setSearching(false)
    }, DEBOUNCE_MS)
    return () => {
      cancelled = true
      clearTimeout(timer)
      setSearching(false)
    }
  }, [query, lyricsSource, supabase])

  const writerOf = (s: LyricsSourceSong) => personName(s.writer, t('upload.lyrics_source_writer_unknown'))

  if (lyricsSource) {
    return (
      <div className="space-y-2">
        <p className="block text-sm text-white/65">{t('upload.lyrics_source_label')}</p>
        <div className="rounded-xl border border-cyan-400/40 bg-cyan-400/5 p-3 space-y-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white truncate">{lyricsSource.title}</p>
              <p className="text-xs text-white/70">{t('upload.lyrics_source_by').replace('{name}', writerOf(lyricsSource))}</p>
            </div>
            <button type="button" onClick={() => setLyricsSource(null)} className="btn-ghost text-xs px-3 py-1.5 inline-flex items-center gap-1">
              <X className="w-3.5 h-3.5" aria-hidden="true" />
              {t('upload.lyrics_source_change')}
            </button>
          </div>
          <p className="text-xs text-white/60 truncate" dir="auto">{lyricsPreview(lyricsSource.lyrics)}</p>
        </div>
        <p className="text-xs text-amber-200/90">{t('upload.lyrics_source_note').replace('{name}', writerOf(lyricsSource))}</p>
      </div>
    )
  }

  return (
    <div className="space-y-2">
      <label htmlFor={id.lyricsSource} className="block text-sm text-white/65">
        {t('upload.lyrics_source_label')} <span aria-hidden="true">*</span>
      </label>
      <div className="relative">
        <Search className="absolute end-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/50" aria-hidden="true" />
        <input
          id={id.lyricsSource}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('upload.lyrics_source_ph')}
          aria-describedby={id.lyricsSourceHelp}
          aria-required="true"
          className="input-glass w-full pe-9"
        />
      </div>
      <p id={id.lyricsSourceHelp} className="text-xs text-white/65">{t('upload.lyrics_source_help')}</p>
      <div aria-live="polite" className="space-y-1">
        {searching && <p className="text-xs text-white/55">{t('upload.lyrics_source_searching')}</p>}
        {!searching && searched && results.length === 0 && (
          <p className="text-xs text-white/65">{t('upload.lyrics_source_none')}</p>
        )}
        {results.length > 0 && (
          <ul className="space-y-1" aria-label={t('upload.lyrics_source_results')}>
            {results.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => setLyricsSource(s)}
                  className="w-full text-start rounded-lg border border-white/10 bg-white/5 hover:border-cyan-400/50 p-2.5"
                >
                  <span className="block text-sm text-white">
                    {s.title} <span className="text-white/60">· {writerOf(s)}</span>
                  </span>
                  <span className="block text-xs text-white/55 truncate" dir="auto">{lyricsPreview(s.lyrics)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
