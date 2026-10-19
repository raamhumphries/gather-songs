'use client'

import { AlertTriangle } from 'lucide-react'
import { useTranslation } from '@/i18n/I18nProvider'

/**
 * The "this link won't play — here's what to do" line under a link
 * field (v0.11.95; upload, edit song, versions). Pair the input with
 * `aria-invalid` + `aria-describedby={id}`.
 */
export function MediaLinkProblem({ id, messageKey }: { id: string; messageKey: string | null }) {
  const { t } = useTranslation()
  if (!messageKey) return null
  return (
    <p id={id} role="status" className="mt-1 flex gap-1.5 text-xs text-amber-200">
      <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" aria-hidden="true" />
      <span>{t(messageKey)}</span>
    </p>
  )
}
