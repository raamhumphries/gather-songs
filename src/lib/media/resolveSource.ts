// ============================================================
// resolveSource (0.11.49)
//
// Decides which media "driver" a song should be played through
// when it enters the Listening Mode queue. The single source of
// truth for the priority order between the four possible inputs:
//
//   1. Uploaded primary audio file (`song_files` row with
//      is_primary=true AND file_type LIKE 'audio/%').
//      Driver: NATIVE <audio>. Highest priority — our storage,
//      RLS-controlled, signed URL, full control over playback.
//
//   2. Suno URL (`song.suno_url`).
//      Driver: NATIVE <audio> via Suno's public CDN
//      (`https://cdn1.suno.ai/{id}.mp3`). Same chrome and same
//      `ended`/seek/volume behaviour as an uploaded MP3.
//      Documented in 0.11.47.
//
//   3. YouTube URL (`song.youtube_url`).
//      Driver: YOUTUBE IFRAME API. Real `onStateChange` with
//      state 0 (ENDED) drives auto-advance. By default the
//      video is hidden ("audio-only" radio feel); user can
//      toggle a small video panel from the player.
//
//   4. Spotify URL (`song.spotify_url`) — TRACK only.
//      Driver: SPOTIFY IFRAME API. Anonymous / non-Premium
//      visitors hear 30-second previews — that's a Spotify
//      policy we cannot bypass. The player surfaces this
//      explicitly and still auto-advances on the preview end.
//      Album / playlist Spotify URLs are deliberately filtered
//      out: they would compete with our own queue for "next
//      track" semantics.
//
// Songs with no playable source (e.g. lyrics_only with no media)
// return null and are dropped from the queue at the caller side.
//
// This module is intentionally synchronous and side-effect-free.
// Signing of native storage URLs happens in the Listening Mode
// component (which owns the Supabase client), not here.
// ============================================================

import { getSunoAudioUrl } from '@/lib/utils'
import { getYouTubeVideoId, getSpotifyEmbedUri } from '@/lib/utils'
import type { SongWithProfile } from '@/t/database'
import type { MediaSourceLabel } from '@/lib/constants'

export type MediaDriver = 'native' | 'youtube' | 'spotify'

/** Concrete driver assignment for one song. */
export type ResolvedSource =
  | {
      driver: 'native'
      song: SongWithProfile
      sourceLabel: MediaSourceLabel
      /** Storage path for owner-uploaded audio (needs signing). Mutually
       *  exclusive with `directAudioUrl`. */
      audioFilePath?: string
      /** Already-public URL (Suno CDN). No signing needed. */
      directAudioUrl?: string
    }
  | {
      driver: 'youtube'
      song: SongWithProfile
      sourceLabel: 'YouTube'
      youtubeVideoId: string
    }
  | {
      driver: 'spotify'
      song: SongWithProfile
      sourceLabel: 'Spotify'
      spotifyUri: string
    }

/**
 * Walk the four candidate sources in priority order and return the
 * first one the song actually has. Returns null if none.
 *
 * NB: `directAudioUrl` (Suno) is preferred over going off-platform
 * to YouTube even when both exist on the same song — full control
 * over the native `<audio>` element gives us reliable progress,
 * seek, volume, and `ended`, which matters more than the visual of
 * a YouTube embed for the radio-style player.
 */
export function resolveSource(song: SongWithProfile): ResolvedSource | null {
  // (1) Uploaded primary audio file
  const primaryAudio = song.song_files?.find(
    (f) =>
      f.is_primary &&
      (f.file_type ?? '').toLowerCase().startsWith('audio/'),
  )
  if (primaryAudio) {
    return {
      driver: 'native',
      song,
      sourceLabel: 'MP3',
      audioFilePath: primaryAudio.file_path,
    }
  }

  // (2) Suno — derive direct CDN URL
  if (song.suno_url) {
    const sunoAudio = getSunoAudioUrl(song.suno_url)
    if (sunoAudio) {
      return {
        driver: 'native',
        song,
        sourceLabel: 'Suno',
        directAudioUrl: sunoAudio,
      }
    }
  }

  // (3) YouTube
  if (song.youtube_url) {
    const videoId = getYouTubeVideoId(song.youtube_url)
    if (videoId) {
      return {
        driver: 'youtube',
        song,
        sourceLabel: 'YouTube',
        youtubeVideoId: videoId,
      }
    }
  }

  // (4) Spotify — tracks only
  if (song.spotify_url) {
    const sp = getSpotifyEmbedUri(song.spotify_url)
    if (sp && sp.kind === 'track') {
      return {
        driver: 'spotify',
        song,
        sourceLabel: 'Spotify',
        spotifyUri: sp.uri,
      }
    }
  }

  return null
}

/**
 * Convenience predicate: does this song produce any playable
 * source at all? Used to filter the queue pool before resolving
 * individual tracks.
 */
export function isPlayable(song: SongWithProfile): boolean {
  return resolveSource(song) !== null
}
