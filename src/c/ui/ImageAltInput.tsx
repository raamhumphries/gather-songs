'use client'

import { useId } from 'react'
import { useTranslation } from '@/i18n/I18nProvider'
import { IMAGE_ALT_MAX } from '@/lib/imageAlt'

/**
 * src/c/ui/ImageAltInput.tsx  (v0.11.149 — A11Y-1, m037 / OT-28)
 *
 * "תיאור התמונה (לא חובה)" — one line of text under an image the member
 * picked, read by screen readers instead of just the title or the name.
 * Optional on purpose: a mandatory field gets "תמונה" typed into it.
 * Callers render it only when there is an image and m037 has run.
 */

interface ImageAltInputProps {
  value: string
  onChange: (value: string) => void
  disabled?: boolean
  /** Says which image, where it is not shown beside the field (the edit-song form). */
  label?: string
}

export function ImageAltInput({ value, onChange, disabled, label }: ImageAltInputProps) {
  const { t } = useTranslation()
  const id = useId()
  const hintId = `${id}-hint`
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-xs text-white/70">{label ?? t('image_alt.label')}</label>
      <input
        id={id}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        maxLength={IMAGE_ALT_MAX}
        disabled={disabled}
        dir="auto"
        aria-describedby={hintId}
        placeholder={t('image_alt.placeholder')}
        className="input-glass w-full text-sm"
      />
      <p id={hintId} className="text-xs text-white/50">{t('image_alt.hint')}</p>
    </div>
  )
}
