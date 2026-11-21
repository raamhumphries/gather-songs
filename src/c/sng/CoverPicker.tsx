'use client'

import { useId } from 'react'
import { Check } from 'lucide-react'
import { useTranslation } from '@/i18n/I18nProvider'
import { cn } from '@/lib/utils'
import { AUTO_COVER, COVER_STYLE_KEYS, coverAutoStyle, type CoverChoice, type CoverStyle } from '@/lib/covers'
import { SongCover } from '@/c/ui/SongCover'

/**
 * src/c/sng/CoverPicker.tsx  (v0.11.133 — CV-2)
 *
 * The song owner picks the generated cover's style and can ask for
 * another variation of it. Lives ONLY in the owner's song forms — the
 * upload form (media step) and the edit-song page, which redirects anyone
 * but the owner; the database lets only the owner update `songs` (RLS).
 * Shown only after m031 (OT-18) — the forms decide.
 *
 * - The colour always follows the genre chosen in the form — there is no
 *   colour control, on purpose (operator's rule).
 * - Until the owner chooses, the song's automatic style is marked.
 * - "Another variation" = variant + 1 (fixing the automatic style first
 *   when nothing was chosen yet); "back to automatic" = null / 0.
 * - An uploaded image still wins; the picker says so.
 */

interface CoverPickerProps {
  /** The song id (for a new song: the id it will be inserted with). */
  songId: string
  genre: string | null | undefined
  value: CoverChoice
  onChange: (next: CoverChoice) => void
  /** The song already has / is getting an uploaded image. */
  hasImage?: boolean
  /** Upload form: the image field is right above. */
  uploadContext?: boolean
}

export function CoverPicker({ songId, genre, value, onChange, hasImage = false, uploadContext = false }: CoverPickerProps) {
  const { t } = useTranslation()
  const baseId = useId()
  const auto = coverAutoStyle(songId)
  const active: CoverStyle = value.style ?? auto
  const name = (s: CoverStyle) => t(`cover.style.${s}`)

  const status = !value.style
    ? t('cover.status_auto').replace('{style}', name(auto))
    : value.variant > 0
      ? t('cover.status_variant').replace('{style}', name(value.style)).replace('{n}', String(value.variant))
      : t('cover.status_chosen').replace('{style}', name(value.style))

  return (
    <fieldset className="space-y-3" aria-describedby={`${baseId}-hint`}>
      <legend className="block text-sm text-white/65 mb-1">{t('cover.picker_title')}</legend>
      <p id={`${baseId}-hint`} className="text-xs text-white/55">{t('cover.picker_hint')}</p>

      <div className={cn('rounded-xl overflow-hidden border border-white/10 h-32', hasImage && 'opacity-60')}>
        <SongCover songId={songId} genre={genre} style={value.style} variant={value.variant} eager className="w-full h-full" />
      </div>
      <p className="text-xs text-white/70" aria-live="polite">{status}</p>
      {hasImage && <p className="text-xs text-amber-100/90">{t('cover.uploaded_note')}</p>}
      {!hasImage && uploadContext && <p className="text-xs text-white/55">{t('cover.upload_note')}</p>}

      <div role="radiogroup" aria-label={t('cover.picker_styles_aria')} className="grid grid-cols-3 sm:grid-cols-5 gap-2">
        {COVER_STYLE_KEYS.map((s) => {
          const on = s === active
          return (
            <button
              key={s}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onChange({ style: s, variant: s === value.style ? value.variant : 0 })}
              className={cn(
                'group rounded-xl p-1 text-center border-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300',
                on ? 'border-cyan-400 bg-cyan-400/10' : 'border-transparent hover:border-white/20',
              )}
            >
              <span className="relative block h-12 rounded-lg overflow-hidden">
                <SongCover songId={songId} genre={genre} style={s} variant={s === value.style ? value.variant : 0} className="w-full h-full" />
                {on && (
                  <span className="absolute top-1 end-1 w-4 h-4 rounded-full bg-cyan-400 text-black flex items-center justify-center" aria-hidden="true">
                    <Check className="w-3 h-3" />
                  </span>
                )}
              </span>
              <span className={cn('block text-[11px] leading-tight mt-1', on ? 'text-cyan-200' : 'text-white/70')}>{name(s)}</span>
              {s === auto && !value.style && (
                <span className="block text-[10px] text-lime-200/90">{t('cover.auto_tag')}</span>
              )}
            </button>
          )
        })}
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => onChange({ style: active, variant: (value.style ? value.variant : 0) + 1 })}
          aria-label={t('cover.shuffle_aria')}
          className="px-3 py-1.5 rounded-lg text-sm border border-cyan-400/40 bg-cyan-400/10 text-cyan-100 hover:bg-cyan-400/20"
        >
          {t('cover.shuffle')}
        </button>
        <button
          type="button"
          onClick={() => onChange(AUTO_COVER)}
          disabled={!value.style}
          className="px-3 py-1.5 rounded-lg text-sm border border-white/15 text-white/80 hover:bg-white/5 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {t('cover.reset')}
        </button>
      </div>
    </fieldset>
  )
}
