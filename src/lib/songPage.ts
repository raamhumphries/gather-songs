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
//
// No React, no Supabase — unit-tested in src/test/song-page.test.ts.
// ============================================================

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
    const role = row.role?.trim()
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
