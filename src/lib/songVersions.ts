// ============================================================
// src/lib/songVersions.ts (v0.11.93 — song page S-2, m021)
//
// Pure helpers for the owner's "Versions" page: the editable draft of a
// version, validation (mirrors the m021 CHECKs so a bad value never
// reaches the database), and the exact rows written for a version and
// its credits. No React, no Supabase — tested in
// src/test/song-versions.test.ts.
// ============================================================

import type { SongVersionKind } from '@/t/database'
import { safeExternalUrl } from '@/lib/profile'
import { normalizeSunoEmbedInput } from '@/lib/utils'
import { FILE_LIMITS } from '@/lib/constants'

export const VERSION_KINDS: SongVersionKind[] = ['demo', 'acoustic', 'full', 'live', 'remix', 'instrumental', 'cover', 'other']

export const VERSION_LIMITS = { title: 80, about: 1000, name: 80, role: 60, credits: 20 } as const

export interface CreditDraft {
  name: string
  role: string
  /** Optional platform username (without @) — links the credit to a profile. */
  username: string
}

export type FileChoice = { mode: 'none' } | { mode: 'existing'; fileId: string } | { mode: 'upload' }

export interface VersionDraft {
  title: string
  kind: SongVersionKind
  recordedOn: string
  about: string
  file: FileChoice
  youtube: string
  spotify: string
  suno: string
  sunoEmbed: string
  credits: CreditDraft[]
}

export function emptyVersionDraft(): VersionDraft {
  return {
    title: '', kind: 'demo', recordedOn: '', about: '', file: { mode: 'none' },
    youtube: '', spotify: '', suno: '', sunoEmbed: '', credits: [],
  }
}

export interface EditableVersion {
  title: string
  kind: SongVersionKind
  recorded_on: string | null
  about: string | null
  file_id: string | null
  youtube_url: string | null
  spotify_url: string | null
  suno_url: string | null
  suno_embed_url: string | null
}

export interface EditableCredit {
  name: string | null
  role: string | null
  profile: { username: string } | null
}

export function draftFromVersion(version: EditableVersion, credits: EditableCredit[]): VersionDraft {
  return {
    title: version.title,
    kind: version.kind,
    recordedOn: version.recorded_on ?? '',
    about: version.about ?? '',
    file: version.file_id ? { mode: 'existing', fileId: version.file_id } : { mode: 'none' },
    youtube: version.youtube_url ?? '',
    spotify: version.spotify_url ?? '',
    suno: version.suno_url ?? '',
    sunoEmbed: version.suno_embed_url ?? '',
    credits: credits.map((c) => ({ name: c.name ?? '', role: c.role ?? '', username: c.profile?.username ?? '' })),
  }
}

const USERNAME_RE = /^[a-zA-Z0-9_.-]{2,40}$/

/** `@noa` / ` noa ` → `noa`; empty stays empty. */
export function cleanUsername(raw: string): string {
  return raw.trim().replace(/^@+/, '')
}

export type VersionDraftError =
  | 'title_required' | 'title_too_long' | 'about_too_long' | 'date_invalid'
  | 'link_invalid' | 'upload_missing' | 'upload_too_big' | 'upload_not_audio'
  | 'credit_empty' | 'credit_too_long' | 'credit_username_invalid' | 'too_many_credits'

/** The first problem with the draft, or null. `upload` is the picked file. */
export function validateVersionDraft(
  draft: VersionDraft,
  upload: { size: number; type: string } | null,
): VersionDraftError | null {
  const title = draft.title.trim()
  if (!title) return 'title_required'
  if (title.length > VERSION_LIMITS.title) return 'title_too_long'
  if (draft.about.length > VERSION_LIMITS.about) return 'about_too_long'
  if (draft.recordedOn && !/^\d{4}-\d{2}-\d{2}$/.test(draft.recordedOn)) return 'date_invalid'
  for (const link of [draft.youtube, draft.spotify, draft.suno]) {
    if (link.trim() && !safeExternalUrl(link)) return 'link_invalid'
  }
  const embed = normalizeSunoEmbedInput(draft.sunoEmbed)
  if (embed && !safeExternalUrl(embed)) return 'link_invalid'
  if (draft.file.mode === 'upload') {
    if (!upload) return 'upload_missing'
    if (upload.size > FILE_LIMITS.AUDIO_MAX_BYTES) return 'upload_too_big'
    if (!upload.type.startsWith('audio/')) return 'upload_not_audio'
  }
  if (draft.credits.length > VERSION_LIMITS.credits) return 'too_many_credits'
  for (const c of draft.credits) {
    const username = cleanUsername(c.username)
    if (!c.name.trim() && !username) return 'credit_empty'
    if (c.name.trim().length > VERSION_LIMITS.name || c.role.trim().length > VERSION_LIMITS.role) return 'credit_too_long'
    if (username && !USERNAME_RE.test(username)) return 'credit_username_invalid'
  }
  return null
}

/** The song_versions columns for a valid draft (`fileId` already resolved). */
export function versionRow(draft: VersionDraft, fileId: string | null) {
  const link = (raw: string) => (raw.trim() ? safeExternalUrl(raw) : null)
  const embed = normalizeSunoEmbedInput(draft.sunoEmbed)
  return {
    title: draft.title.trim(),
    kind: draft.kind,
    recorded_on: draft.recordedOn || null,
    about: draft.about.trim() || null,
    file_id: fileId,
    youtube_url: link(draft.youtube),
    spotify_url: link(draft.spotify),
    suno_url: link(draft.suno),
    suno_embed_url: embed ? safeExternalUrl(embed) : null,
  }
}

/** Usernames the credits refer to (cleaned, unique). */
export function creditUsernames(draft: VersionDraft): string[] {
  return [...new Set(draft.credits.map((c) => cleanUsername(c.username)).filter(Boolean))]
}

/**
 * song_version_credits rows, in order. `profileIds` maps lower-cased
 * username → profile id; a username missing from it is returned in
 * `unknown` so the form can say which one.
 */
export function creditRows(
  draft: VersionDraft,
  versionId: string,
  songId: string,
  profileIds: Map<string, string>,
): { rows: { version_id: string; song_id: string; profile_id: string | null; name: string | null; role: string | null; position: number }[]; unknown: string[] } {
  const unknown: string[] = []
  const rows = draft.credits.map((c, i) => {
    const username = cleanUsername(c.username)
    const profileId = username ? profileIds.get(username.toLowerCase()) ?? null : null
    if (username && !profileId) unknown.push(username)
    return {
      version_id: versionId,
      song_id: songId,
      profile_id: profileId,
      name: c.name.trim() || null,
      role: c.role.trim() || null,
      position: i,
    }
  })
  return { rows, unknown }
}
