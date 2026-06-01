'use client'

import { useTranslation } from './I18nProvider'
import { LOCALES, type LocaleCode } from './config'

/**
 * LanguageSelector — UI for choosing the active locale.
 *
 * Render shape: a compact pill-style segmented control showing every
 * supported locale's NATIVE label (so "עברית" stays "עברית" even when
 * the current UI is English — the picker must always be legible to the
 * speaker of the language it offers, otherwise it's a dead-end).
 *
 * Variants:
 *   - `compact` (default): just the language codes / short labels, sits
 *     inside the navbar or footer without taking space.
 *   - `full`: full native labels, intended for a Settings panel.
 *
 * Accessibility:
 *   - The whole control is a `role="group"` with `aria-label="Language"`
 *     (translated). Each option is a real `<button>` so keyboard Tab
 *     and Enter Just Work without any custom handlers.
 *   - The currently-active locale gets `aria-pressed="true"` (we're
 *     using buttons as a toggle group rather than radio buttons — both
 *     are valid ARIA patterns; the toggle group reads more naturally
 *     for "pick one of these labels right now").
 *   - During a locale change the buttons are `disabled` to prevent
 *     double-clicks while the Server Action and refresh are in flight.
 *
 * Styling:
 *   - Matches the project's glassmorphic dark palette (`var(--surface)`,
 *     `var(--border)`, `var(--cyan)` for the active state). No new
 *     design tokens introduced.
 */
interface LanguageSelectorProps {
  /** Layout density. */
  variant?: 'compact' | 'full'
  /** Optional className passthrough for placement tweaks at call sites. */
  className?: string
}

export function LanguageSelector({
  variant = 'compact',
  className = '',
}: LanguageSelectorProps) {
  const { locale, setLocale, isChangingLocale, t } = useTranslation()

  return (
    <div
      role="group"
      aria-label={t('language.choose')}
      className={`inline-flex items-center gap-0.5 p-0.5 rounded-lg ${className}`}
      style={{
        background: 'var(--surface)',
        border: '1px solid var(--border)',
      }}
    >
      {LOCALES.map((l) => {
        const isActive = l.code === locale
        return (
          <button
            key={l.code}
            type="button"
            onClick={() => setLocale(l.code as LocaleCode)}
            disabled={isChangingLocale}
            aria-pressed={isActive}
            aria-label={
              isActive
                ? // already-active: still need a useful name for SR users
                  `${l.nativeLabel} — ${t('language.label')}`
                : // not active: announce that clicking switches
                  t(`language.switch_to_${l.code}`)
            }
            // Force-LTR/RTL inside each button — the native label is in
            // that language's natural script, so it should render with
            // that language's direction regardless of the current page
            // direction. Otherwise "English" inside an RTL page can
            // look subtly off (punctuation, neighbouring digits).
            dir={l.dir}
            className="px-2.5 py-1 rounded-md text-xs font-semibold transition-all duration-150 disabled:opacity-50 disabled:cursor-wait"
            style={
              isActive
                ? {
                    background: 'var(--cyan-dim)',
                    color: 'var(--cyan)',
                    boxShadow: '0 0 0 1px rgba(0,229,255,0.35)',
                  }
                : {
                    background: 'transparent',
                    color: 'var(--text-secondary)',
                  }
            }
          >
            {variant === 'full' ? l.nativeLabel : l.code.toUpperCase()}
          </button>
        )
      })}
    </div>
  )
}
