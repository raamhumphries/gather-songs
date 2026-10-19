// ============================================================
// src/lib/playCount.ts (v0.11.91 — status-board U-5)
//
// `songs.play_count` never moved: a listener cannot UPDATE another
// user's song, and nothing called anything. m020 adds the SECURITY
// DEFINER `record_song_play(p_song_id)` (operator task OT-7); this file
// is the client side.
//
// What counts as a play: the first time the site's own <audio> starts a
// song in this browser session (song page player for uploaded MP3 /
// legacy Suno audio, and Listening Mode). Plays inside YouTube / Spotify
// / Suno iframes can't be observed from our page and are not counted.
//
// Never throws and never reports: before m020 runs the RPC simply fails,
// and a counter is not worth an error toast or a Sentry event.
// ============================================================

import type { createClient } from '@/lib/sb/client'

export const PLAYED_STORAGE_KEY = 'gs.playedSongs.v1'

/** The subset of Storage these helpers touch — easy to fake in tests. */
export interface PlayedStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

/** The browser Supabase client (tests pass a fake cast to it). */
export type PlayRpcClient = ReturnType<typeof createClient>

/** Song ids already counted this session; anything malformed → none. */
export function parsePlayed(raw: string | null | undefined): string[] {
  if (!raw) return []
  try {
    const value: unknown = JSON.parse(raw)
    return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : []
  } catch {
    return []
  }
}

/** Songs counted in this tab — de-duplicates even when storage is blocked. */
const countedInThisTab = new Set<string>()

/** Remember `songId` as counted; false when it already was this session. */
export function claimPlay(storage: PlayedStorage | null | undefined, songId: string): boolean {
  if (countedInThisTab.has(songId)) return false
  countedInThisTab.add(songId)
  try {
    const played = parsePlayed(storage?.getItem(PLAYED_STORAGE_KEY))
    if (played.includes(songId)) return false
    // Keep the list short — a session rarely plays more than a few dozen.
    storage?.setItem(PLAYED_STORAGE_KEY, JSON.stringify([...played, songId].slice(-200)))
  } catch {
    /* storage unavailable — the in-memory set still de-duplicates */
  }
  return true
}

/** Count one play of `songId`, at most once per browser session. */
export async function recordSongPlay(
  client: PlayRpcClient,
  storage: PlayedStorage | null | undefined,
  songId: string,
): Promise<void> {
  if (!songId || !claimPlay(storage, songId)) return
  try {
    await client.rpc('record_song_play', { p_song_id: songId } as never)
  } catch {
    /* before m020, or offline — a missed count is fine */
  }
}

/** sessionStorage, or null where reading it throws (privacy modes). */
export function sessionStorageOrNull(): PlayedStorage | null {
  try {
    return typeof window === 'undefined' ? null : window.sessionStorage
  } catch {
    return null
  }
}

/** Test hook: forget the in-memory de-duplication. */
export function resetPlayCountMemory(): void {
  countedInThisTab.clear()
}
