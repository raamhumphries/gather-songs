'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Plus, Edit3, Trash2, ChevronUp, ChevronDown, Music2, Link2 } from 'lucide-react'
import { createClient } from '@/lib/sb/client'
import { useTranslation } from '@/i18n/I18nProvider'
import { localePath } from '@/lib/seo'
import { formatAbsoluteDateIL, generateStoragePath } from '@/lib/utils'
import { reportSaveError } from '@/lib/saveError'
import {
  creditRows,
  creditUsernames,
  draftFromVersion,
  emptyVersionDraft,
  validateVersionDraft,
  versionRow,
  type EditableCredit,
  type VersionDraft,
} from '@/lib/songVersions'
import type { SongVersion } from '@/t/database'
import { STORAGE_FULL_KEY, checkStorageRoom, uploadBytes } from '@/lib/storageRoom'
import { VersionForm, type SongFileOption } from './VersionForm'

/**
 * src/c/sng/versions/SongVersionsManager.tsx  (v0.11.93 — song page S-2)
 *
 * The owner's list of versions for one song: add, edit, delete, move up
 * / down. Writes go straight to Supabase (RLS: only the song's owner);
 * after each write the server page is refreshed, and the list resyncs
 * from its props (Convention #3 — §0.11.90-B).
 *
 * Saving a version, in order:
 *   1. validate the draft (src/lib/songVersions.ts);
 *   2. a new upload goes to storage under the owner's folder and gets a
 *      `song_files` row (not primary) — the existing storage read policy
 *      then covers it for listeners of a public song;
 *   3. @usernames in the credits are looked up (unknown → error, nothing
 *      written);
 *   4. insert / update the version, then replace its credits.
 */

export interface ManagedVersion extends SongVersion {
  credits: (EditableCredit & { profile_id: string | null })[]
}

interface SongVersionsManagerProps {
  songId: string
  ownerId: string
  versions: ManagedVersion[]
  files: SongFileOption[]
}

export function SongVersionsManager({ songId, ownerId, versions: initialVersions, files }: SongVersionsManagerProps) {
  const { t, locale } = useTranslation()
  const router = useRouter()
  const [versions, setVersions] = useState(initialVersions)
  const [editing, setEditing] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [listError, setListError] = useState('')

  useEffect(() => { setVersions(initialVersions) }, [initialVersions])

  function fail(err: unknown, route: string) {
    return reportSaveError(t('versions.err_save'), err, { route, userId: ownerId })
  }

  async function save(draft: VersionDraft, upload: File | null) {
    const problem = validateVersionDraft(draft, upload ? { size: upload.size, type: upload.type } : null)
    if (problem) { setError(t(`versions.err_${problem}`)); return }
    setBusy(true)
    setError('')
    const supabase = createClient()
    try {
      // 1. Credits' usernames → profile ids (before anything is written).
      const names = creditUsernames(draft)
      const profileIds = new Map<string, string>()
      if (names.length > 0) {
        // Both spellings: what was typed and its lower case.
        const lookup = [...new Set([...names, ...names.map((n) => n.toLowerCase())])]
        const { data, error: err } = await supabase.from('profiles').select('id, username').in('username', lookup)
        if (err) { setError(fail(err, 'version_credit_lookup')); return }
        for (const p of (data ?? []) as { id: string; username: string }[]) profileIds.set(p.username.toLowerCase(), p.id)
      }
      const probe = creditRows(draft, 'probe', songId, profileIds)
      if (probe.unknown.length > 0) {
        setError(t('versions.err_unknown_user').replace('{username}', probe.unknown[0]))
        return
      }

      // 2. The audio file.
      let fileId: string | null = draft.file.mode === 'existing' ? draft.file.fileId : null
      if (draft.file.mode === 'upload' && upload) {
        // v0.11.135 (m032) — no room for the file: nothing is written.
        if ((await checkStorageRoom(supabase, uploadBytes(upload))) === 'full') { setError(t(STORAGE_FULL_KEY)); return }
        const path = generateStoragePath(ownerId, songId, upload.name)
        const { error: upErr } = await supabase.storage.from('song-files').upload(path, upload, { upsert: false })
        if (upErr) { setError(fail(upErr, 'version_upload')); return }
        const { data: fileRow, error: fileErr } = await supabase
          .from('song_files')
          .insert({
            song_id: songId, owner_id: ownerId, file_path: path, file_name: upload.name,
            file_type: upload.type, file_size_bytes: upload.size, is_primary: false,
          } as never)
          .select('id')
          .single()
        if (fileErr || !fileRow) { setError(fail(fileErr, 'version_file_row')); return }
        fileId = (fileRow as { id: string }).id
      }

      // 3. The version.
      let versionId = editing && editing !== 'new' ? editing : null
      const row = versionRow(draft, fileId)
      if (versionId) {
        const { error: err } = await supabase.from('song_versions').update(row as never).eq('id', versionId)
        if (err) { setError(fail(err, 'version_update')); return }
      } else {
        const position = versions.reduce((max, v) => Math.max(max, v.position + 1), 0)
        const { data, error: err } = await supabase
          .from('song_versions')
          .insert({ ...row, song_id: songId, position } as never)
          .select('id')
          .single()
        if (err || !data) { setError(fail(err, 'version_insert')); return }
        versionId = (data as { id: string }).id
      }

      // 4. Its credits — replaced as a whole.
      const { error: delErr } = await supabase.from('song_version_credits').delete().eq('version_id', versionId)
      if (delErr) { setError(fail(delErr, 'version_credits_clear')); return }
      const { rows } = creditRows(draft, versionId, songId, profileIds)
      if (rows.length > 0) {
        const { error: insErr } = await supabase.from('song_version_credits').insert(rows as never)
        if (insErr) { setError(fail(insErr, 'version_credits_insert')); return }
      }

      setEditing(null)
      router.refresh()
    } finally {
      setBusy(false)
    }
  }

  async function remove(version: ManagedVersion) {
    if (!confirm(t('versions.confirm_delete').replace('{title}', version.title))) return
    setListError('')
    const { error: err } = await createClient().from('song_versions').delete().eq('id', version.id)
    if (err) { setListError(fail(err, 'version_delete')); return }
    setVersions((list) => list.filter((v) => v.id !== version.id))
    router.refresh()
  }

  async function move(index: number, direction: -1 | 1) {
    const a = versions[index]
    const b = versions[index + direction]
    if (!a || !b) return
    setListError('')
    const supabase = createClient()
    // Distinct positions even if two rows shared one.
    const posA = b.position === a.position ? a.position + direction : b.position
    const r1 = await supabase.from('song_versions').update({ position: posA } as never).eq('id', a.id)
    const r2 = await supabase.from('song_versions').update({ position: a.position } as never).eq('id', b.id)
    if (r1.error || r2.error) { setListError(fail(r1.error ?? r2.error, 'version_reorder')); return }
    router.refresh()
  }

  const formFor = (version: ManagedVersion | null) => (
    <VersionForm
      key={version?.id ?? 'new'}
      initial={version ? draftFromVersion(version, version.credits) : emptyVersionDraft()}
      files={files}
      busy={busy}
      error={error}
      onSubmit={save}
      onCancel={() => { setEditing(null); setError('') }}
    />
  )

  return (
    <div className="space-y-4">
      {versions.length === 0 && editing !== 'new' && (
        <p className="glass rounded-2xl p-5 text-white/70 leading-relaxed">{t('versions.empty')}</p>
      )}

      <ol className="space-y-3">
        {versions.map((version, i) => (
          <li key={version.id}>
            {editing === version.id ? formFor(version) : (
              <div className="glass rounded-2xl p-4 flex flex-wrap items-center gap-3">
                <div className="flex-1 min-w-[200px]">
                  <p className="font-semibold text-white">{version.title}</p>
                  <p className="text-sm text-white/60">
                    {[t(`songpage.kind_${version.kind}`), version.recorded_on ? formatAbsoluteDateIL(version.recorded_on, locale) : null]
                      .filter(Boolean).join(' · ')}
                  </p>
                  <p className="text-xs text-white/55 mt-1 flex items-center gap-3">
                    {version.file_id && <span className="inline-flex items-center gap-1"><Music2 className="w-3 h-3" aria-hidden="true" />{t('versions.has_file')}</span>}
                    {(version.youtube_url || version.spotify_url || version.suno_url || version.suno_embed_url) && (
                      <span className="inline-flex items-center gap-1"><Link2 className="w-3 h-3" aria-hidden="true" />{t('versions.has_links')}</span>
                    )}
                    <span>{t('versions.credits_count').replace('{n}', String(version.credits.length))}</span>
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label={t('versions.move_up')} className="btn-ghost p-2 min-h-[44px] min-w-[44px] flex items-center justify-center disabled:opacity-40">
                    <ChevronUp className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button type="button" onClick={() => move(i, 1)} disabled={i === versions.length - 1} aria-label={t('versions.move_down')} className="btn-ghost p-2 min-h-[44px] min-w-[44px] flex items-center justify-center disabled:opacity-40">
                    <ChevronDown className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button type="button" onClick={() => { setEditing(version.id); setError('') }} disabled={editing !== null} aria-label={t('versions.edit').replace('{title}', version.title)} className="btn-ghost p-2 min-h-[44px] min-w-[44px] flex items-center justify-center">
                    <Edit3 className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button type="button" onClick={() => remove(version)} disabled={editing !== null} aria-label={t('versions.delete').replace('{title}', version.title)} className="btn-ghost p-2 min-h-[44px] min-w-[44px] flex items-center justify-center text-red-300">
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ol>

      {listError && <p role="alert" className="text-sm text-red-300">{listError}</p>}

      {editing === 'new' ? formFor(null) : (
        <div className="flex flex-wrap gap-3 items-center">
          <button
            type="button"
            onClick={() => { setEditing('new'); setError('') }}
            disabled={editing !== null}
            className="btn-cyan inline-flex items-center gap-2 min-h-[44px] px-5 rounded-xl"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            {t('versions.add')}
          </button>
          <Link href={localePath(`/songs/${songId}`, locale)} className="text-sm text-cyan-300 hover:text-cyan-100">
            {t('versions.back_to_song')}
          </Link>
        </div>
      )}
    </div>
  )
}
