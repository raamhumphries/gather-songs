'use client'

import { useId, useRef, useState } from 'react'
import { ImagePlus, Trash2 } from 'lucide-react'
import { useTranslation } from '@/i18n/I18nProvider'
import { ImageAltInput } from '@/c/ui/ImageAltInput'

/**
 * src/c/pro/ImageUploadField.tsx  (v0.11.89 — status-board U-2 / U-4)
 *
 * One image picker for the profile editor — used for the profile
 * picture (square) and the banner (wide). Replaces the v0.11.58
 * "click the tiny avatar to change it" control, which the operator
 * couldn't find ("אין אפשרות להעלות תמונה").
 *
 * - A visible button ("Upload image" / "Change image") opens the file
 *   picker; the preview updates immediately.
 * - Validates before anything is uploaded: must be an image, at most
 *   MAX_IMAGE_MB. The error shows right under the field.
 * - Optional "Remove" (the parent decides what removing means).
 *
 * The upload itself happens when the form is saved (parent owns it).
 */

export const MAX_IMAGE_MB = 5

interface ImageUploadFieldProps {
  label: string
  hint: string
  /** Current image (saved URL or a fresh object URL). */
  previewUrl: string | null
  shape: 'square' | 'wide'
  /** Shown in the square placeholder when there is no image. */
  fallbackLetter?: string
  onSelect: (file: File) => void
  onRemove?: () => void
  disabled?: boolean
  /** v0.11.149 (A11Y-1, m037) — the image's description; shown once there is an image. */
  alt?: { value: string; onChange: (value: string) => void; label?: string }
}

export function ImageUploadField({
  label, hint, previewUrl, shape, fallbackLetter, onSelect, onRemove, disabled, alt,
}: ImageUploadFieldProps) {
  const { t } = useTranslation()
  const inputId = useId()
  const hintId = `${inputId}-hint`
  const errorId = `${inputId}-error`
  const inputRef = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = '' // let the same file be picked again after an error
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setError(t('profile_edit.image_not_image'))
      return
    }
    if (file.size > MAX_IMAGE_MB * 1024 * 1024) {
      setError(t('profile_edit.image_too_large').replace('{max}', String(MAX_IMAGE_MB)))
      return
    }
    setError(null)
    onSelect(file)
  }

  const frame = shape === 'wide'
    ? 'w-full h-28 sm:h-36 rounded-xl'
    : 'w-20 h-20 rounded-2xl flex-shrink-0'

  return (
    <div>
      <p className="text-sm text-white mb-2">{label}</p>
      <div className={shape === 'wide' ? 'space-y-3' : 'flex items-center gap-4'}>
        <div className={`${frame} overflow-hidden bg-gradient-to-br from-cyan-500/30 via-violet-500/25 to-lime-400/15 flex items-center justify-center`}>
          {previewUrl ? (
            <img src={previewUrl} alt={alt?.value.trim() ?? ''} className="w-full h-full object-cover" />
          ) : shape === 'square' && fallbackLetter ? (
            <span className="text-2xl font-bold text-white" aria-hidden="true">{fallbackLetter}</span>
          ) : (
            <ImagePlus className="w-6 h-6 text-white/50" aria-hidden="true" />
          )}
        </div>
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={disabled}
              aria-describedby={error ? `${hintId} ${errorId}` : hintId}
              className="btn-ghost text-sm inline-flex items-center gap-2"
            >
              <ImagePlus className="w-4 h-4" aria-hidden="true" />
              {previewUrl ? t('profile_edit.field_avatar_change') : t('profile_edit.field_avatar_select')}
            </button>
            {previewUrl && onRemove && (
              <button
                type="button"
                onClick={() => { setError(null); onRemove() }}
                disabled={disabled}
                className="btn-ghost text-sm inline-flex items-center gap-2 text-white/60 hover:text-red-300"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
                {t('profile_edit.image_remove')}
              </button>
            )}
          </div>
          <p id={hintId} className="text-xs text-white/60">{hint}</p>
          {error && <p id={errorId} role="alert" className="text-xs text-red-400">{error}</p>}
        </div>
      </div>
      {/* Under the whole row, full width — beside a square photo it was too narrow on a phone. */}
      {previewUrl && alt && (
        <div className="mt-3"><ImageAltInput value={alt.value} onChange={alt.onChange} disabled={disabled} label={alt.label} /></div>
      )}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        onChange={handleChange}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
      />
    </div>
  )
}
