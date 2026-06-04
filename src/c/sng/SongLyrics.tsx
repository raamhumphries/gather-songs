import { getServerT } from '@/i18n/serverT'
import { SongLyricsView } from './SongLyricsView'

type SongLyricsVariant = 'default' | 'prominent'

interface SongLyricsProps {
  lyrics: string | null | undefined
  lang?: string | null
  variant?: SongLyricsVariant
}

// ============================================================
// SongLyrics — async server wrapper around SongLyricsView
// ============================================================
//
// This is the canonical public entry-point for the SONG DETAIL
// PAGE and any other Server-Component caller. It does the
// dictionary lookup via `getServerT()` (async, server-only) and
// hands the JSX off to SongLyricsView — the shared presentational
// component that holds the actual ARIA shape + stanza-split logic.
//
// Public API has been STABLE since v0.11.63 (props: `lyrics`,
// `lang`, `variant`). v0.11.65 only moves the rendering body
// into SongLyricsView — every existing call site continues to
// work without source changes.
//
// Why the split (v0.11.65):
//
//   ListeningMode is a Client Component. A Client Component
//   cannot render an async Server Component. The lyrics
//   read-along panel (v0.11.65) inside ListeningMode therefore
//   cannot render `<SongLyrics>` directly; it renders
//   `<SongLyricsView>` directly and supplies translated labels
//   via its own client-side `useTranslation()` hook.
//
//   Keeping SongLyrics as an async wrapper means the song detail
//   page's existing `<SongLyrics lyrics={…}/>` call still works
//   AND the client-side panel gets a hook-free shared view —
//   both call sites share the same stanza-split regex, ARIA
//   shape, variant class set, and heading icon.
//
// Defaults forwarded to the view:
//   • `idPrefix` defaults to 'song-lyrics' inside SongLyricsView,
//     which is what the song detail page's `#song-lyrics`
//     deep-link anchor expects — unchanged from v0.11.62.
//   • `scrollable` defaults to false in the view, which means the
//     song detail page renders the same un-constrained, non-
//     focusable lyric block as v0.11.64.
// ============================================================
export async function SongLyrics({
  lyrics,
  lang,
  variant = 'default',
}: SongLyricsProps) {
  // Cheap early-out so we don't pay the dictionary lookup cost on
  // every song that has no lyrics body. SongLyricsView would also
  // return null, but this saves one async hop per render.
  if (!lyrics?.trim()) return null

  const { t } = await getServerT()

  return (
    <SongLyricsView
      lyrics={lyrics}
      lang={lang}
      variant={variant}
      headingLabel={t('songs.lyrics_section')}
      stanzaRoleLabel={t('lyrics.stanza_role')}
    />
  )
}
