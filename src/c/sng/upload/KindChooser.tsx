'use client'

import { FileText, Music2, SlidersHorizontal } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/i18n/I18nProvider'
import type { UploadKind } from './form'
import type { UploadSongState } from './useUploadSong'

/**
 * src/c/sng/upload/KindChooser.tsx  (v0.11.95)
 *
 * "What are you uploading?" — the first choice on step 1, so writers,
 * performers and producers each get the form they need. A radio group
 * styled as cards (real radios: arrow keys move, Space picks). The
 * third card — a version of another member's lyrics — appears only
 * once m023 has run (OT-10): who can't use it doesn't see it.
 */

const KINDS: { kind: UploadKind; icon: typeof Music2 }[] = [
  { kind: 'song', icon: Music2 },
  { kind: 'lyrics', icon: FileText },
  { kind: 'lyrics_version', icon: SlidersHorizontal },
]

export function KindChooser({ upload, name }: { upload: UploadSongState; name: string }) {
  const { t } = useTranslation()
  const { kind, setKind, lyricsSourceSupported } = upload
  const shown = KINDS.filter((k) => k.kind !== 'lyrics_version' || lyricsSourceSupported)

  return (
    <fieldset className="space-y-2">
      <legend className="block text-sm text-white/65 mb-2">{t('upload.kind_legend')}</legend>
      <div className={cn('grid gap-2', shown.length === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2')}>
        {shown.map(({ kind: k, icon: Icon }) => (
          <label
            key={k}
            className={cn(
              'flex sm:flex-col gap-3 sm:gap-2 p-3 rounded-xl border cursor-pointer transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-cyan-400',
              kind === k ? 'border-cyan-400/60 bg-cyan-400/10' : 'border-white/10 bg-white/5 hover:border-white/30',
            )}
          >
            <input
              type="radio"
              name={name}
              value={k}
              checked={kind === k}
              onChange={() => setKind(k)}
              className="sr-only"
            />
            <Icon className={cn('w-5 h-5 flex-shrink-0', kind === k ? 'text-cyan-300' : 'text-white/60')} aria-hidden="true" />
            <span className="space-y-0.5">
              <span className="block text-sm font-semibold text-white">{t(`upload.kind_${k}`)}</span>
              <span className="block text-xs text-white/65">{t(`upload.kind_${k}_help`)}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
