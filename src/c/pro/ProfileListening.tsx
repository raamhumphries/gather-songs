'use client'

import { useEffect, useState } from 'react'
import { Radio } from 'lucide-react'
import { ListeningMode } from '@/c/sng/ListeningMode'
import { useTranslation } from '@/i18n/I18nProvider'
import type { SongWithProfile } from '@/t/database'

/**
 * src/c/pro/ProfileListening.tsx  (v0.11.108 — §0.11.108-B)
 *
 * Listening mode on a creator's profile: the button beside the songs
 * heading opens the sticky player with ONLY this creator's public songs.
 * Before, the only way in was the song page's "listening mode" link,
 * which went to /songs and played everyone's songs.
 *
 * `initialOpen` comes from `?listen=1` (the song page's "listen to
 * <name>'s songs" link). Nothing plays until the visitor presses play.
 */

interface ProfileListeningProps {
  songs: SongWithProfile[]
  currentUserId: string | undefined
  creatorName: string
  initialOpen?: boolean
}

export function ProfileListening({ songs, currentUserId, creatorName, initialOpen = false }: ProfileListeningProps) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(initialOpen && songs.length > 0)

  // The button sits in the songs heading, so the room for the sticky
  // player (the /songs page's bottom spacer) goes on the page itself.
  useEffect(() => {
    if (!open) return
    const before = document.body.style.paddingBottom
    document.body.style.paddingBottom = '14rem'
    return () => { document.body.style.paddingBottom = before }
  }, [open])

  if (songs.length === 0) return null

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-pressed={open}
        className={
          open
            ? 'inline-flex items-center gap-2 text-sm font-medium px-3 min-h-[40px] rounded-xl border border-cyan-400/60 bg-cyan-400/15 text-cyan-200 transition-all'
            : 'inline-flex items-center gap-2 text-sm font-medium px-3 min-h-[40px] rounded-xl border border-white/10 bg-white/5 text-white/75 hover:text-white hover:border-white/30 hover:bg-white/10 transition-all'
        }
      >
        <Radio className="w-4 h-4" aria-hidden="true" />
        <span>{open ? t('songs.listening_mode_active') : t('profile.listen_btn')}</span>
      </button>

      {open && (
        <ListeningMode
          initialSongs={songs}
          currentUserId={currentUserId}
          onClose={() => setOpen(false)}
          creatorName={creatorName}
        />
      )}
    </>
  )
}
