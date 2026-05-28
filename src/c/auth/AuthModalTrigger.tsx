'use client'

import { useState, useEffect } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { AuthModal } from './AuthModal'

interface AuthModalTriggerProps {
  children?: React.ReactNode
  defaultTab?: 'login' | 'register'
  mode?: 'login' | 'register'
  className?: string
}

// Maps the machine error codes set by /auth/callback into Hebrew messages.
function mapAuthError(code: string | null, reason: string | null): string | null {
  if (!code) return null

  // "Database error saving new user" is the classic failing-trigger signal.
  if (reason && /database error saving new user/i.test(reason)) {
    return 'אירעה שגיאה ביצירת החשבון בצד השרת. צוות האתר עודכן — נסה שוב בעוד מספר דקות.'
  }

  switch (code) {
    case 'provider':
      return reason
        ? `ההתחברות נכשלה: ${reason}`
        : 'ההתחברות עם הספק החיצוני נכשלה. נסה שוב.'
    case 'exchange':
      return 'לא הצלחנו להשלים את ההתחברות (ייתכן שהקישור פג תוקף). נסה להתחבר שוב.'
    case 'missing_code':
      return 'ההתחברות לא הושלמה. נסה שוב.'
    default:
      return reason || 'אירעה שגיאה בהתחברות. נסה שוב.'
  }
}

export function AuthModalTrigger({ children, defaultTab, mode, className }: AuthModalTriggerProps) {
  const resolvedTab = mode ?? defaultTab ?? 'login'
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState<'login' | 'register'>(resolvedTab)
  const [initialError, setInitialError] = useState<string | null>(null)
  const searchParams = useSearchParams()
  const router = useRouter()

  useEffect(() => {
    const auth = searchParams.get('auth')
    const errCode = searchParams.get('error')
    const reason = searchParams.get('reason')

    if (auth === 'login' || auth === 'register') {
      setTab(auth)
      setOpen(true)
    }

    if (errCode) {
      setInitialError(mapAuthError(errCode, reason))
      setTab('login')
      setOpen(true)
    }
  }, [searchParams])

  const handleClose = () => {
    setOpen(false)
    setInitialError(null)
    const params = new URLSearchParams(searchParams.toString())
    params.delete('auth')
    params.delete('error')
    params.delete('reason')
    const newUrl = params.toString() ? `?${params.toString()}` : window.location.pathname
    router.replace(newUrl, { scroll: false })
  }

  if (!children) {
    return open ? (
      <AuthModal onClose={handleClose} initialMode={tab} initialError={initialError} />
    ) : null
  }

  return (
    <>
      <button onClick={() => setOpen(true)} className={className}>
        {children}
      </button>
      {open && (
        <AuthModal onClose={handleClose} initialMode={tab} initialError={initialError} />
      )}
    </>
  )
}
