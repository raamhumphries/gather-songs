'use client'

import { useTranslation } from '@/i18n/I18nProvider'
import { ImageUploadField } from './ImageUploadField'

/**
 * src/c/pro/ProfileImageFields.tsx  (v0.11.149 — split out of ProfileEditForm)
 *
 * The profile form's two images: the banner (only once m019 added
 * `cover_url`) and the photo, each with its description field once m037
 * added the columns (A11Y-1). The state stays in ProfileEditForm, which
 * saves everything in one update; this file only lays the fields out.
 */

export type ProfileImage = 'cover' | 'avatar'

interface ProfileImageFieldsProps {
  coverSupported: boolean
  altSupported: boolean
  disabled: boolean
  /** The photo placeholder's letter. */
  initial?: string
  previews: Record<ProfileImage, string | null>
  alts: Record<ProfileImage, string>
  onPick: (which: ProfileImage, file: File) => void
  onRemove: (which: ProfileImage) => void
  onAlt: (which: ProfileImage, value: string) => void
}

export function ProfileImageFields({
  coverSupported, altSupported, disabled, initial, previews, alts, onPick, onRemove, onAlt,
}: ProfileImageFieldsProps) {
  const { t } = useTranslation()
  // Each description names its image: both fields would otherwise be read
  // as the same "image description" (WCAG 2.4.6).
  const alt = (which: ProfileImage) => altSupported
    ? { value: alts[which], onChange: (v: string) => onAlt(which, v), label: t(which === 'cover' ? 'image_alt.label_banner' : 'image_alt.label_avatar') }
    : undefined

  return (
    <div className="space-y-5">
      {coverSupported ? (
        <ImageUploadField
          label={t('profile_edit.field_cover')}
          hint={t('profile_edit.cover_hint')}
          previewUrl={previews.cover}
          shape="wide"
          onSelect={(file) => onPick('cover', file)}
          onRemove={() => onRemove('cover')}
          disabled={disabled}
          alt={alt('cover')}
        />
      ) : (
        <div>
          <p className="text-sm text-white mb-1">{t('profile_edit.field_cover')}</p>
          <p className="text-xs text-white/60">{t('profile_edit.cover_unavailable')}</p>
        </div>
      )}
      <ImageUploadField
        label={t('profile_edit.field_avatar')}
        hint={t('profile_edit.avatar_hint')}
        previewUrl={previews.avatar}
        shape="square"
        fallbackLetter={initial}
        onSelect={(file) => onPick('avatar', file)}
        onRemove={() => onRemove('avatar')}
        disabled={disabled}
        alt={alt('avatar')}
      />
    </div>
  )
}
