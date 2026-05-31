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

// Maps a non-error `reason` query string into a friendly Hebrew explanation of
// why the modal opened. These are *informational*, not errors — they tell the
// guest exactly which action they were trying to take, and reassure them that
// registration is free and removes the block.
//
// Add new reasons here whenever a new guarded action sends users to
// /?auth=login&reason=… so the UX stays unified.
function mapAuthReason(reason: string | null): string | null {
  if (!reason) return null
  switch (reason) {
    case 'contact':
      return 'כדי לשלוח הודעה ליוצר עליך להתחבר. ההרשמה חינמית, לוקחת פחות מדקה — ומיד אחרי הרישום תוכל/י להתחיל שיחה.'
    case 'message':
      return 'שליחת הודעות פתוחה רק למשתמשים רשומים. ההרשמה חינמית ומסירה את החסימה מיד.'
    case 'map':
      return 'כדי להופיע על המפה וליצור קשר עם יוצרים אחרים צריך להירשם. ההרשמה חינמית ולוקחת פחות מדקה.'
    case 'rate':
      return 'כדי לדרג שירים עליך להתחבר. ההרשמה חינמית — בלחיצה אחת תחזור/י לשיר ותוכל/י לדרג.'
    case 'save':
      return 'כדי לשמור שירים למועדפים עליך להתחבר. ההרשמה חינמית.'
    case 'suggest':
      return 'כדי לכתוב הצעה או תגובה על שיר עליך להתחבר. ההרשמה חינמית.'
    case 'upload':
      return 'כדי להעלות שיר עליך להתחבר. ההרשמה חינמית — והשיר יישמר עם חותמת זמן ובעלות ברורה.'
    case 'download':
      return 'הורדת קבצים פתוחה רק למשתמשים רשומים. ההרשמה חינמית.'
    case 'team':
      return 'בניית צוותים שמורה רק למשתמשים רשומים. אחרי הרשמה (חינמית, פחות מדקה) תוכל/י להוסיף יוצרים מהמפה לכרטיסי צוות פרטיים — שיישמרו רק אצלך.'
    case 'listen_personal':
      return 'מצב האזנה כללי פתוח לכולם, אבל מקורות אישיים כמו "השמורים שלי" או "מומלץ עבורי" דורשים חשבון — אחרת אין לפלטפורמה דרך לדעת אילו שירים אהבת. ההרשמה חינמית, לוקחת פחות מדקה — ומיד אחר כך תוכל/י לשמור שירים ולבנות מצב האזנה אישי משלך.'
    default:
      return null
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
        setInitialInfo(mapAuthReason(reason))
      }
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
