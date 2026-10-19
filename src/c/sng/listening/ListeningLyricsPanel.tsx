'use client'

import { SongLyricsView } from '@/c/sng/SongLyricsView'
import { useTranslation } from '@/i18n/I18nProvider'
import type { SongWithProfile } from '@/t/database'

/**
 * src/c/sng/listening/ListeningLyricsPanel.tsx  (v0.11.97 — C-7)
 *
 * The read-along lyrics panel (v0.11.65), split out of
 * `ListeningMode.tsx` verbatim. Renders at the TOP of the player so it
 * "grows upward" from the compact strip. With lyrics: `SongLyricsView`,
 * keyed by song so the scroll resets on track change. Without: a small
 * empty state (otherwise the panel would just vanish after the toggle).
 *
 * Behaviour lock: `src/test/listening-mode.render.test.tsx`.
 */
export function ListeningLyricsPanel({ song }: { song: SongWithProfile }) {
  const { t } = useTranslation()
  return (
    <div
      className="px-3 sm:px-4 pt-3 pb-1"
      style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}
    >
      {song.lyrics?.trim() ? (
        <SongLyricsView
          key={song.id}
          lyrics={song.lyrics}
          lang={song.lyrics_lang}
          headingLabel={t('songs.lyrics_section')}
          stanzaRoleLabel={t('lyrics.stanza_role')}
          idPrefix="listening-lyrics"
          scrollable
        />
      ) : (
        <div
          role="status"
          className="glass rounded-2xl p-4 text-sm text-white/65 text-center"
        >
          {t('listening.lyrics_empty')}
        </div>
      )}
    </div>
  )
}
