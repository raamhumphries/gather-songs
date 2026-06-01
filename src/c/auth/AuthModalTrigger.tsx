'use client'

import { useState, useEffect } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { AuthModal } from './AuthModal'
import { useTranslation } from '@/i18n/I18nProvider'

interface AuthModalTriggerProps {
  children?: React.ReactNode
  defaultTab?: 'login' | 'register'
  mode?: 'login' | 'register'
  className?: string
}

// Maps the machine error codes set by /auth/callback into localized messages.
// v0.11.56 — routed through the i18n dictionary (`auth.error_*`). The `t`
// function is captured at call time; if a key falls through to its raw form
// the user still sees a syntactically valid string, never an empty span.
function mapAuthError(
  code: string | null,
  reason: string | null,
  t: (key: string) => string,
): string | null {
  if (!code) return null

  // "Database error saving new user" is the classic failing-trigger signal.
  // We special-case this because it's diagnostic and operators recognize it
  // in logs — but the visible message is still localized.
  if (reason && /database error saving new user/i.test(reason)) {
    return t('auth.error_db_save_user')
  }

  switch (code) {
    case 'provider':
      return reason
        ? t('auth.error_provider_with_reason').replace('{reason}', reason)
        : t('auth.error_provider_generic')
    case 'exchange':
      return t('auth.error_exchange')
    case 'missing_code':
      return t('auth.error_missing_code')
    default:
      return reason
        ? t('auth.error_generic_with_reason').replace('{reason}', reason)
        : t('auth.error_generic_default')
  }
}

// Maps a non-error `reason` query string into a friendly localized explanation
// of why the modal opened. These are *informational*, not errors — they tell
// the guest exactly which action they were trying to take, and reassure them
// that registration is free and removes the block.
//
// Add new reasons here whenever a new guarded action sends users to
// /?auth=login&reason=… so the UX stays unified. To add new copy: add a
// `auth.reason.<NAME>` row to translations.csv, then a `case '<NAME>'`
// returning `t('auth.reason.<NAME>')` here.
function mapAuthReason(
  reason: string | null,
  t: (key: string) => string,
): string | null {
  if (!reason) return null
  switch (reason) {
    case 'contact':         return t('auth.reason.contact')
    case 'message':         return t('auth.reason.message')
    case 'map':             return t('auth.reason.map')
    case 'rate':            return t('auth.reason.rate')
    case 'save':            return t('auth.reason.save')
    case 'suggest':         return t('auth.reason.suggest')
    case 'upload':          return t('auth.reason.upload')
    case 'download':        return t('auth.reason.download')
    case 'team':            return t('auth.reason.team')
    case 'listen_personal': return t('auth.reason.listen_personal')
    default:                return null
  }
}

export function AuthModalTrigger({ children, defaultTab, mode, className }: AuthModalTriggerProps) {
  const resolvedTab = mode ?? defaultTab ?? 'login'
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState<'login' | 'register'>(resolvedTab)
  const [initialError, setInitialError] = useState<string | null>(null)
  const [initialInfo, setInitialInfo] = useState<string | null>(null)
  const searchParams = useSearchParams()
  const router = useRouter()
  const { t } = useTranslation()

  useEffect(() => {
    const auth = searchParams.get('auth')
    const errCode = searchParams.get('error')
    const reason = searchParams.get('reason')

    if (auth === 'login' || auth === 'register') {
      setTab(auth)
      setOpen(true)
      // A `reason` without an `error` is informational context (e.g. "you
      // clicked Send-Message as a guest"). Show it as a cyan info banner
      // rather than a red error banner.
      if (!errCode) {
        setInitialInfo(mapAuthReason(reason, t))
      }
    }

    if (errCode) {
      setInitialError(mapAuthError(errCode, reason, t))
      setTab('login')
      setOpen(true)
    }
    // `t` is stable per locale (it's a useCallback in I18nProvider), so
    // including it in deps doesn't cause an effect storm. If the user
    // switches locale while the modal is open, the rendered text will
    // refresh on the next navigation/search-params change — acceptable
    // tradeoff vs. forcing a recompute on every locale toggle.
  }, [searchParams, t])

  const handleClose = () => {
    setOpen(false)
    setInitialError(null)
    setInitialInfo(null)
    const params = new URLSearchParams(searchParams.toString())
    params.delete('auth')
    params.delete('error')
    params.delete('reason')
    const newUrl = params.toString() ? `?${params.toString()}` : window.location.pathname
    router.replace(newUrl, { scroll: false })
  }

  if (!children) {
    return open ? (
      <AuthModal
        onClose={handleClose}
        initialMode={tab}
        initialError={initialError}
        initialInfo={initialInfo}
      />
    ) : null
  }

  return (
    <>
      <button onClick={() => setOpen(true)} className={className}>
        {children}
      </button>
      {open && (
        <AuthModal
          onClose={handleClose}
          initialMode={tab}
          initialError={initialError}
          initialInfo={initialInfo}
        />
      )}
    </>
  )
}
