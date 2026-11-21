// ============================================================
// src/lib/songPage.ts (v0.11.92 — song page redesign, "combined" layout)
//
// Pure helpers behind the new song page (approved by the operator from
// the design canvas: hero band + versions on one side + player / tabs in
// the centre + creator, team and "keep listening" on the other side).
//
//   • songSources / pickSource — until real versions exist (0.11.93,
//     needs a migration), every way a song can be heard is one entry in
//     the "versions" column: the uploaded file, Suno, YouTube, Spotify.
//     The chosen one travels in `?v=` so the choice is a plain link —
//     works without JavaScript, can be shared, and the player only ever
//     renders ONE source (before, YouTube hid the uploaded file).
//   • teamFromChecklist — "who worked on this song" comes from the
//     production checklist people (profile or free-text name + role),
//     merged per person.
//   • v0.11.93 — real versions (m021): buildListenItems /
//     resolveListenSelection / listenHref, at the bottom.
//
// No React, no Supabase — unit-tested in src/test/song-page.test.ts.
// ============================================================

import type { SongVersionKind } from '@/t/database'
import { canonicalTag } from '@/lib/constants'

export type SongSourceKind = 'file' | 'suno' | 'youtube' | 'spotify'

export interface SongSource {
  kind: SongSourceKind
}

export interface SongSourceInput {
  audioUrl: string | null
  suno_url: string | null
  suno_embed_url: string | null
  youtube_url: string | null
  spotify_url: string | null
}

/** Order of preference: the site's own player first (it counts plays). */
const SOURCE_ORDER: SongSourceKind[] = ['file', 'suno', 'youtube', 'spotify']

function has(value: string | null | undefined): boolean {
  return !!value && value.trim() !== ''
}

/** Every playable source the song has, in display / default order. */
export function songSources(input: SongSourceInput): SongSource[] {
  const present: Record<SongSourceKind, boolean> = {
    file: has(input.audioUrl),
    suno: has(input.suno_url) || has(input.suno_embed_url),
    youtube: has(input.youtube_url),
    spotify: has(input.spotify_url),
  }
  return SOURCE_ORDER.filter((kind) => present[kind]).map((kind) => ({ kind }))
}

/** The `?v=` choice when the song has it, else the first source (or null). */
export function pickSource(sources: SongSource[], requested: string | null | undefined): SongSourceKind | null {
  if (sources.length === 0) return null
  const match = sources.find((s) => s.kind === requested)
  return (match ?? sources[0]).kind
}

/** Player props that keep only the chosen source. */
export function playerPropsFor(kind: SongSourceKind | null, input: SongSourceInput) {
  return {
    audioUrl: kind === 'file' ? input.audioUrl : null,
    sunoUrl: kind === 'suno' ? input.suno_url : null,
    sunoEmbedUrl: kind === 'suno' ? input.suno_embed_url : null,
    youtubeUrl: kind === 'youtube' ? input.youtube_url : null,
    spotifyUrl: kind === 'spotify' ? input.spotify_url : null,
  }
}

// ─── Team ──────────────────────────────────────────────────

export interface ChecklistPersonRow {
  role: string | null
  assignee_name: string | null
  assignee: {
    id: string
    username: string
    display_name: string | null
    avatar_url: string | null
  } | null
}

export interface TeamMember {
  /** Stable key: profile id, or the lower-cased free-text name. */
  key: string
  name: string
  username: string | null
  avatarUrl: string | null
  roles: string[]
}

/**
 * One entry per person named in the checklist (rows without anyone are
 * skipped). A profile wins over the free-text name; roles are merged in
 * first-seen order without duplicates.
 */
export function teamFromChecklist(rows: ChecklistPersonRow[]): TeamMember[] {
  const byKey = new Map<string, TeamMember>()
  for (const row of rows) {
    const profile = row.assignee
    const freeName = row.assignee_name?.trim() || ''
    if (!profile && !freeName) continue
    const key = profile ? `p:${profile.id}` : `n:${freeName.toLowerCase()}`
    let member = byKey.get(key)
    if (!member) {
      member = {
        key,
        name: profile ? profile.display_name?.trim() || profile.username : freeName,
        username: profile?.username ?? null,
        avatarUrl: profile?.avatar_url ?? null,
        roles: [],
      }
      byKey.set(key, member)
    }
    const role = row.role?.trim() ? canonicalTag(row.role.trim()) : ''
    if (role && !member.roles.includes(role)) member.roles.push(role)
  }
  return [...byKey.values()]
}

// ─── "Keep listening" lists ────────────────────────────────

export interface SongListItem {
  id: string
  title: string
  coverUrl: string | null
  byline: string | null
  /** v0.11.132 — for the generated cover when there is no `coverUrl`. */
  genre?: string | null
  /** v0.11.133 — the owner's cover choice (m031); absent / null = automatic. */
  coverStyle?: string | null
  coverVariant?: number | null
}

/** Merge candidate lists, dropping the current song and duplicates; keep `limit`. */
export function uniqueSongs(lists: SongListItem[][], excludeId: string, limit: number): SongListItem[] {
  const seen = new Set<string>([excludeId])
  const out: SongListItem[] = []
  for (const list of lists) {
    for (const song of list) {
      if (seen.has(song.id)) continue
      seen.add(song.id)
      out.push(song)
      if (out.length >= limit) return out
    }
  }
  return out
}

// ─── Versions (v0.11.93, m021) ─────────────────────────────
//
// With real versions the "ways to listen" column lists listen items:
// the song's own media as "the original" (when it has any) followed by
// each version. `?v=` names an item (`original` or a version id) and
// `?s=` one of that item's sources. A bare source kind in `?v=` (the
// v0.11.92 links: `?v=youtube`) still means the original + that source.

export type ListenItemKind = 'original' | SongVersionKind

export interface ListenItem {
  /** `original` or a version id. */
  id: string
  kind: ListenItemKind
  /** Version title; null for the original (the page names it). */
  title: string | null
  recordedOn: string | null
  about: string | null
  sources: SongSource[]
  /** Media fields; `audioUrl` is filled in only for the item being played. */
  input: SongSourceInput
  /** For a version: the song_files row to sign when it's played. */
  fileId: string | null
  team: TeamMember[]
}

export interface VersionRow {
  id: string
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

export interface CreditRow {
  version_id: string
  name: string | null
  role: string | null
  profile: ChecklistPersonRow['assignee']
}

const SOURCE_KINDS: SongSourceKind[] = ['file', 'suno', 'youtube', 'spotify']

/** Credits of one version as team members (same merging as the checklist). */
export function teamFromCredits(credits: CreditRow[]): TeamMember[] {
  return teamFromChecklist(credits.map((c) => ({ role: c.role, assignee_name: c.name, assignee: c.profile })))
}

/**
 * Items for the listen column: the original first (when it can be heard,
 * or when there are no versions), then versions in their stored order.
 * A version's file counts as a source only when its row exists.
 */
export function buildListenItems(
  original: { input: SongSourceInput; about: string | null; team: TeamMember[] },
  versions: VersionRow[],
  credits: CreditRow[],
): ListenItem[] {
  const items: ListenItem[] = []
  const originalSources = songSources(original.input)
  if (originalSources.length > 0 || versions.length === 0) {
    items.push({
      id: 'original', kind: 'original', title: null, recordedOn: null,
      about: original.about, sources: originalSources, input: original.input, fileId: null, team: original.team,
    })
  }
  for (const v of versions) {
    const input: SongSourceInput = {
      // Placeholder so the file counts as a source; the page swaps in a
      // signed URL for the item that is actually played.
      audioUrl: v.file_id ? `file:${v.file_id}` : null,
      suno_url: v.suno_url, suno_embed_url: v.suno_embed_url,
      youtube_url: v.youtube_url, spotify_url: v.spotify_url,
    }
    items.push({
      id: v.id, kind: v.kind, title: v.title, recordedOn: v.recorded_on, about: v.about,
      sources: songSources(input), input, fileId: v.file_id,
      team: teamFromCredits(credits.filter((c) => c.version_id === v.id)),
    })
  }
  return items
}

/** Which item and which of its sources `?v=` / `?s=` choose. */
export function resolveListenSelection(
  items: ListenItem[],
  v: string | null | undefined,
  s: string | null | undefined,
): { item: ListenItem | null; source: SongSourceKind | null } {
  if (items.length === 0) return { item: null, source: null }
  let item = items.find((i) => i.id === v) ?? null
  let wanted = s
  if (!item && v && (SOURCE_KINDS as string[]).includes(v)) {
    item = items.find((i) => i.id === 'original') ?? null
    wanted = v
  }
  item = item ?? items[0]
  return { item, source: pickSource(item.sources, wanted) }
}

/** How the versions column is shown (S-3, v0.11.94). */
export type VersionsView = 'list' | 'journey'

/** `?v=…&s=…` for an item / source (the source only when not the default). */
export function listenHref(songId: string, itemId: string, source?: SongSourceKind | null, view?: VersionsView): string {
  const params = new URLSearchParams({ v: itemId })
  if (source) params.set('s', source)
  if (view === 'journey') params.set('view', 'journey')
  return `/songs/${songId}?${params.toString()}`
}

/**
 * "The song's journey" (S-3): items in time order, oldest first. The
 * original counts from the song's upload date; a version from its
 * recording date; undated versions go last, in their stored order.
 */
export function journeyOrder(items: ListenItem[], originalDate: string): { item: ListenItem; date: string | null }[] {
  const dated = items.map((item, index) => ({
    item,
    index,
    date: item.id === 'original' ? originalDate.slice(0, 10) : item.recordedOn,
  }))
  return dated
    .sort((a, b) => {
      if (a.date && b.date) return a.date.localeCompare(b.date) || a.index - b.index
      if (a.date) return -1
      if (b.date) return 1
      return a.index - b.index
    })
    .map(({ item, date }) => ({ item, date }))
}
