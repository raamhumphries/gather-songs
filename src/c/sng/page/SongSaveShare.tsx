'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Heart, Share2, Check } from 'lucide-react'
import { createClient } from '@/lib/sb/client'
import { useTranslation } from '@/i18n/I18nProvider'
import { localePath } from '@/lib/seo'
import { reportSaveError } from '@/lib/saveError'

/**
 * src/c/sng/page/SongSaveShare.tsx  (v0.11.92 — song page redesign)
 *
 * The hero's "Save" and "Share" buttons.
 *   - Save: signed-in viewers toggle a `song_saves` row (same table and
 *     writes as SongCard); guests get a link to the sign-in modal that
 *     brings them back to the song (`returnTo`, as in GuestPrompt).
 *   - Share: the system share sheet when the browser has one, otherwise
 *     the page URL goes to the clipboard and the label says "Link copied".
 */

interface SongSaveShareProps {
  songId: string
  songTitle: string
  userId: string | null
  initialSaved: boolean
}

export function SongSaveShare({ songId, songTitle, userId, initialSaved }: SongSaveShareProps) {
  const { t, locale } = useTranslation()
  const [saved, setSaved] = useState(initialSaved)
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState('')

  async function toggleSave() {
    if (!userId || busy) return
    setBusy(true)
    setError('')
    const supabase = createClient()
    const { error: err } = saved
      ? await supabase.from('song_saves').delete().eq('song_id', songId).eq('user_id', userId)
      : await supabase.from('song_saves').insert({ song_id: songId, user_id: userId } as never)
    if (err) {
      setError(reportSaveError(t('songpage.save_error'), err, { route: 'song_save', userId }))
    } else {
      setSaved(!saved)
    }
    setBusy(false)
  }

  async function share() {
    const url = window.location.href.split('#')[0]
    try {
      if (typeof navigator.share === 'function') {
        await navigator.share({ title: songTitle, url })
        return
      }
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    } catch {
      /* the person closed the share sheet, or the clipboard is blocked */
    }
  }

  const buttonClass =
    'inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl bg-white/[0.08] border border-white/15 text-white/90 hover:bg-white/[0.12] transition-colors text-sm'

  return (
    <div className="flex flex-wrap items-center gap-2">
      {userId ? (
        <button type="button" onClick={toggleSave} disabled={busy} aria-pressed={saved} className={buttonClass}>
          <Heart className={`w-4 h-4 ${saved ? 'fill-pink-400 text-pink-400' : ''}`} aria-hidden="true" />
          {saved ? t('songpage.saved') : t('songpage.save')}
        </button>
      ) : (
        <Link href={localePath(`/?auth=login&reason=save&returnTo=${encodeURIComponent(`/songs/${songId}`)}`, locale)} className={buttonClass} title={t('songs.card_save_signin_title')}>
          <Heart className="w-4 h-4" aria-hidden="true" />
          {t('songpage.save')}
        </Link>
      )}
      <button type="button" onClick={share} className={buttonClass}>
        {copied ? <Check className="w-4 h-4" aria-hidden="true" /> : <Share2 className="w-4 h-4" aria-hidden="true" />}
        {copied ? t('songpage.link_copied') : t('songpage.share')}
      </button>
      {error && <p role="alert" className="w-full text-sm text-red-300">{error}</p>}
    </div>
  )
}
