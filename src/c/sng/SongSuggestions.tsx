'use client'

import { useState, useEffect, useCallback } from 'react'
import { usePathname } from 'next/navigation'
import {
  MessageSquare,
  Send,
  Paperclip,
  Link2,
  X,
  FileText,
  Music2,
  Video,
  Lock,
  Download,
} from 'lucide-react'
import { createClient } from '@/lib/sb/client'
import { formatRelativeDate, formatFileSize, generateStoragePath } from '@/lib/utils'
import { GuestPrompt } from '@/c/ui/GuestPrompt'
import { useTranslation } from '@/i18n/I18nProvider'
import { localePath } from '@/lib/seo'
import { STORAGE_FULL_KEY, checkStorageRoom, uploadBytes } from '@/lib/storageRoom'
import {
  FILE_LIMITS,
  ALLOWED_AUDIO_TYPES,
  ALLOWED_VIDEO_TYPES,
  ALLOWED_TEXT_TYPES,
} from '@/lib/constants'

type SuggestionKind = 'text' | 'audio' | 'video' | 'link' | 'file'

interface Suggestion {
  id: string
  content: string | null
  suggestion_type: SuggestionKind
  file_path: string | null
  file_name: string | null
  file_type: string | null
  file_size_bytes: number | null
  created_at: string
  profiles: { username: string; display_name: string | null; avatar_url?: string | null }
}

interface SongSuggestionsProps {
  songId: string
  currentUserId?: string
  isAuthenticated?: boolean
}

const SUGGESTION_BUCKET = 'suggestion-files'

// v0.11.56 — TYPE_LABELS removed; per-type Hebrew labels now live in the
// CSV under `suggestion.type_*`. The badge below builds the key from the
// kind: t(`suggestion.type_${kind}`).

// Decide the suggestion_type + which size/MIME rule applies, from a File.
function classifyFile(file: File): { kind: SuggestionKind; maxBytes: number } | null {
  if (ALLOWED_AUDIO_TYPES.includes(file.type) || file.type.startsWith('audio/')) {
    return { kind: 'audio', maxBytes: FILE_LIMITS.AUDIO_MAX_BYTES }
  }
  if (ALLOWED_VIDEO_TYPES.includes(file.type) || file.type.startsWith('video/')) {
    return { kind: 'video', maxBytes: FILE_LIMITS.VIDEO_MAX_BYTES }
  }
  if (ALLOWED_TEXT_TYPES.includes(file.type) || file.type.startsWith('text/')) {
    return { kind: 'file', maxBytes: FILE_LIMITS.TEXT_MAX_BYTES }
  }
  return null
}

// Render text with clickable URLs (no raw HTML injection).
function renderTextWithLinks(text: string) {
  const parts = text.split(/(https?:\/\/[^\s]+)/g)
  return parts.map((part, i) =>
    /^https?:\/\//.test(part) ? (
      <a
        key={i}
        href={part}
        target="_blank"
        rel="noopener noreferrer"
        className="text-cyan-300 underline break-all hover:text-cyan-200"
      >
        {part}
      </a>
    ) : (
      <span key={i}>{part}</span>
    )
  )
}

export function SongSuggestions({ songId, currentUserId, isAuthenticated }: SongSuggestionsProps) {
  const { t, locale } = useTranslation()
  const pathname = usePathname()
  const [suggestions, setSuggestions] = useState<Suggestion[]>([])
  const [loading, setLoading] = useState(true)
  const [content, setContent] = useState('')
  const [linkUrl, setLinkUrl] = useState('')
  const [showLink, setShowLink] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [fileError, setFileError] = useState('')
  const [submitError, setSubmitError] = useState('')
  const [sending, setSending] = useState(false)
  // Signed URLs for file attachments, keyed by suggestion id.
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({})
  const supabase = createClient()

  const canPost = (isAuthenticated ?? !!currentUserId) && !!currentUserId

  // v0.11.68 — guest attachment-access href. Was a bare
  // `/?auth=login&reason=attachment` literal until v0.11.67's
  // "Identified but deferred" list flagged that `reason=attachment`
  // fell through `AuthModalTrigger.mapAuthReason()` to null
  // (no case existed) AND there was no `returnTo` to bring the
  // user back to the song page after sign-in.
  //
  // v0.11.68 added the `attachment` legacy single-word reason
  // alongside `contact`/`rate`/`save`/etc. (legacy convention
  // since this is a client-side `<a href>`; hyphenated reasons in
  // the `AuthRedirectReason` union are reserved for server-component
  // `redirect(buildAuthRedirectUrl(...))` callers).
  //
  // `usePathname()` instead of `window.location.pathname`: pathname
  // is reactive (updates on client-side navigation) and SSR-safe,
  // and gives us exactly what we need — the song-detail route the
  // user was on when they clicked the attachment lock icon.
  const safeReturnTo = pathname.startsWith('/') && !pathname.startsWith('//') ? pathname : '/'
  // v0.11.106 (§0.11.106-A) — the sign-in host follows the language.
  const authPromptHref = localePath(`/?auth=login&reason=attachment&returnTo=${encodeURIComponent(safeReturnTo)}`, locale)

  const loadSuggestions = useCallback(async () => {
    const { data } = await supabase
      .from('song_suggestions')
      .select(
        'id, content, suggestion_type, file_path, file_name, file_type, file_size_bytes, created_at, profiles:author_id (username, display_name, avatar_url)'
      )
      .eq('song_id', songId)
      .order('created_at', { ascending: false })
    setSuggestions((data as unknown as Suggestion[]) ?? [])
    setLoading(false)
  }, [songId, supabase])

  useEffect(() => {
    loadSuggestions()
  }, [loadSuggestions])

  // Resolve signed URLs for any file attachments (requires auth — guests
  // see the text but a locked-attachment note).
  useEffect(() => {
    if (!isAuthenticated) return
    const withFiles = suggestions.filter((s) => s.file_path && !signedUrls[s.id])
    if (withFiles.length === 0) return

    let cancelled = false
    ;(async () => {
      const entries: Record<string, string> = {}
      for (const s of withFiles) {
        const { data } = await supabase.storage
          .from(SUGGESTION_BUCKET)
          .createSignedUrl(s.file_path as string, 3600)
        if (data?.signedUrl) entries[s.id] = data.signedUrl
      }
      if (!cancelled && Object.keys(entries).length > 0) {
        setSignedUrls((prev) => ({ ...prev, ...entries }))
      }
    })()

    return () => {
      cancelled = true
    }
  }, [suggestions, isAuthenticated, supabase, signedUrls])

  function onPickFile(e: React.ChangeEvent<HTMLInputElement>) {
    setFileError('')
    const f = e.target.files?.[0]
    if (!f) return
    const classified = classifyFile(f)
    if (!classified) {
      setFileError(t('suggestion.error_file_type'))
      return
    }
    if (f.size > classified.maxBytes) {
      const mb = Math.round(classified.maxBytes / (1024 * 1024))
      setFileError(t('suggestion.error_file_size').replace('{mb}', String(mb)))
      return
    }
    setFile(f)
  }

  function resetComposer() {
    setContent('')
    setLinkUrl('')
    setShowLink(false)
    setFile(null)
    setFileError('')
    setSubmitError('')
  }

  async function submit() {
    if (!currentUserId) return
    const text = content.trim()
    const link = linkUrl.trim()
    if (!text && !link && !file) {
      setSubmitError(t('suggestion.error_empty'))
      return
    }

    setSending(true)
    setSubmitError('')
    try {
      let suggestion_type: SuggestionKind = 'text'
      let file_path: string | null = null
      let file_name: string | null = null
      let file_type: string | null = null
      let file_size_bytes: number | null = null

      // 1. Upload the attachment if present.
      if (file) {
        const classified = classifyFile(file)
        if (!classified) throw new Error(t('suggestion.error_file_type'))
        // v0.11.135 (m032) — no room for the attachment: nothing is sent.
        if ((await checkStorageRoom(supabase, uploadBytes(file))) === 'full') throw new Error(t(STORAGE_FULL_KEY))
        suggestion_type = classified.kind
        const path = generateStoragePath(currentUserId, songId, file.name)
        const { error: upErr } = await supabase.storage
          .from(SUGGESTION_BUCKET)
          .upload(path, file, { upsert: false })
        if (upErr) throw new Error(t('suggestion.error_upload').replace('{message}', upErr.message))
        file_path = path
        file_name = file.name
        file_type = file.type
        file_size_bytes = file.size
      } else if (link) {
        suggestion_type = 'link'
      }

      // 2. Compose the text content (fold the link into content if given).
      let finalContent: string | null = text || null
      if (link) finalContent = finalContent ? `${finalContent}\n${link}` : link

      // 3. Insert the suggestion row.
      const { error: insErr } = await supabase.from('song_suggestions').insert({
        song_id: songId,
        author_id: currentUserId,
        suggestion_type,
        content: finalContent,
        file_path,
        file_name,
        file_type,
        file_size_bytes,
      } as never)
      if (insErr) throw new Error(insErr.message)

      resetComposer()
      await loadSuggestions()
    } catch (e: unknown) {
      setSubmitError(e instanceof Error ? e.message : t('suggestion.error_send'))
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="space-y-6">
      {/*
        v0.11.66 — h3 → h2. Suggestions is a top-level section
        of the song detail page, a sibling of About / Lyrics /
        Production Checklist / Creator. With the page's only h1
        being the song title, h2 is the correct level here.
        Pre-0.11.66 this was h3, contributing to the page-wide
        h1 → h3 outline skip.
      */}
      <h2 className="font-semibold text-white flex items-center gap-2">
        <MessageSquare className="w-5 h-5 text-cyan-400" />
        {t('suggestion.section_title').replace('{count}', String(suggestions.length))}
      </h2>

      {canPost ? (
        <div className="glass rounded-2xl p-4 space-y-3">
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={t('suggestion.composer_placeholder')}
            rows={3}
            className="input-glass w-full resize-none"
            aria-label={t('suggestion.composer_aria')}
          />

          {/* Optional link input */}
          {showLink && (
            <div className="relative">
              <Link2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/55" />
              <input
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="https://..."
                dir="ltr"
                className="input-glass w-full pr-9"
                aria-label={t('suggestion.link_aria')}
              />
            </div>
          )}

          {/* Selected file chip */}
          {file && (
            <div className="flex items-center justify-between gap-2 rounded-xl bg-cyan-400/5 border border-cyan-400/20 px-3 py-2">
              <span className="flex items-center gap-2 text-sm text-white/70 truncate">
                <Paperclip className="w-4 h-4 text-cyan-400 flex-shrink-0" />
                <span className="truncate">{file.name}</span>
                <span className="text-white/55 text-xs flex-shrink-0">
                  ({formatFileSize(file.size)})
                </span>
              </span>
              <button
                type="button"
                onClick={() => setFile(null)}
                className="text-white/60 hover:text-white"
                aria-label={t('suggestion.remove_file')}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {fileError && <p className="text-red-400 text-xs">{fileError}</p>}
          {submitError && <p className="text-red-400 text-xs">{submitError}</p>}

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              <label
                className="btn-ghost p-2 cursor-pointer flex items-center gap-1.5 text-xs"
                title={t('suggestion.attach_file_title')}
              >
                <Paperclip className="w-4 h-4" />
                {t('suggestion.attach_file')}
                <input
                  type="file"
                  accept="audio/*,video/*,text/plain,application/pdf,.doc,.docx"
                  onChange={onPickFile}
                  className="hidden"
                />
              </label>
              <button
                type="button"
                onClick={() => setShowLink((v) => !v)}
                className={`btn-ghost p-2 flex items-center gap-1.5 text-xs ${
                  showLink ? 'text-cyan-300' : ''
                }`}
                title={t('suggestion.add_link_title')}
              >
                <Link2 className="w-4 h-4" />
                {t('suggestion.link_label')}
              </button>
            </div>

            <button
              type="button"
              onClick={submit}
              disabled={sending || (!content.trim() && !linkUrl.trim() && !file)}
              className="btn-cyan flex items-center gap-2 disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              {sending ? t('common.sending') : t('suggestion.submit')}
            </button>
          </div>
          <p className="text-[11px] text-white/55">
            {t('suggestion.limits')
              .replace('{audio}', String(FILE_LIMITS.AUDIO_MAX_MB))
              .replace('{video}', String(FILE_LIMITS.VIDEO_MAX_MB))
              .replace('{text}', String(FILE_LIMITS.TEXT_MAX_MB))}
          </p>
        </div>
      ) : (
        <GuestPrompt
          action="guest.action.add_suggestion_full"
          variant="banner"
          icon={<MessageSquare className="w-4 h-4 text-cyan-300" aria-hidden="true" />}
          reason="suggest"
        />
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2].map((i) => (
            <div key={i} className="glass rounded-xl p-4 space-y-2">
              <div className="skeleton h-4 w-1/3 rounded" />
              <div className="skeleton h-3 w-full rounded" />
            </div>
          ))}
        </div>
      ) : suggestions.length === 0 ? (
        <p className="text-white/60 text-center py-8">{t('suggestion.empty')}</p>
      ) : (
        <div className="space-y-3">
          {suggestions.map((s) => {
            const url = signedUrls[s.id]
            const hasFile = !!s.file_path
            return (
              <div key={s.id} className="glass rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-full bg-gradient-to-br from-cyan-400 to-violet-500 flex items-center justify-center text-xs font-bold text-white">
                      {(s.profiles?.display_name || s.profiles?.username)?.[0]?.toUpperCase() || '?'}
                    </div>
                    <span className="text-sm font-medium text-white/80">
                      {s.profiles?.display_name || s.profiles?.username}
                    </span>
                    <span className="badge text-xs">
                      {t(`suggestion.type_${s.suggestion_type}`)}
                    </span>
                  </div>
                  <span className="text-xs text-white/55">{formatRelativeDate(s.created_at, locale)}</span>
                </div>

                {s.content && (
                  <p className="text-white/70 text-sm leading-relaxed whitespace-pre-wrap">
                    {renderTextWithLinks(s.content)}
                  </p>
                )}

                {/* Attachment */}
                {hasFile && (
                  <div className="rounded-xl bg-white/[0.03] border border-white/5 p-3">
                    {!isAuthenticated ? (
                      <a
                        href={authPromptHref}
                        className="flex items-center gap-2 text-sm text-cyan-300 hover:text-cyan-200"
                      >
                        <Lock className="w-4 h-4" />
                        {t('guest.action.access_attachment').replace('{file}', s.file_name || '')}
                      </a>
                    ) : s.suggestion_type === 'audio' ? (
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 text-xs text-white/50">
                          <Music2 className="w-4 h-4 text-cyan-400" />
                          {s.file_name}
                        </div>
                        {url ? (
                          // eslint-disable-next-line jsx-a11y/media-has-caption
                          <audio controls src={url} className="w-full mt-1" />
                        ) : (
                          <p className="text-xs text-white/55">{t('suggestion.loading_file')}</p>
                        )}
                      </div>
                    ) : s.suggestion_type === 'video' ? (
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 text-xs text-white/50">
                          <Video className="w-4 h-4 text-violet-400" />
                          {s.file_name}
                        </div>
                        {url ? (
                          // eslint-disable-next-line jsx-a11y/media-has-caption
                          <video controls src={url} className="w-full rounded-lg mt-1 max-h-72" />
                        ) : (
                          <p className="text-xs text-white/55">{t('suggestion.loading_file')}</p>
                        )}
                      </div>
                    ) : (
                      <a
                        href={url || '#'}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`flex items-center justify-between gap-2 text-sm ${
                          url ? 'text-cyan-300 hover:text-cyan-200' : 'text-white/60 pointer-events-none'
                        }`}
                      >
                        <span className="flex items-center gap-2 truncate">
                          <FileText className="w-4 h-4 flex-shrink-0" />
                          <span className="truncate">{s.file_name}</span>
                          {s.file_size_bytes ? (
                            <span className="text-white/55 text-xs flex-shrink-0">
                              ({formatFileSize(s.file_size_bytes)})
                            </span>
                          ) : null}
                        </span>
                        {url && <Download className="w-4 h-4 flex-shrink-0" />}
                      </a>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
