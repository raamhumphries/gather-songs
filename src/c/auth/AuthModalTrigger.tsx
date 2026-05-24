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

export function AuthModalTrigger({ children, defaultTab, mode, className }: AuthModalTriggerProps) {
  const resolvedTab = mode ?? defaultTab ?? 'login'
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState<'login' | 'register'>(resolvedTab)
  const searchParams = useSearchParams()
  const router = useRouter()

  useEffect(() => {
    const auth = searchParams.get('auth')
    if (auth === 'login' || auth === 'register') {
      setTab(auth)
      setOpen(true)
    }
  }, [searchParams])

  const handleClose = () => {
    setOpen(false)
    const params = new URLSearchParams(searchParams.toString())
    params.delete('auth')
    const newUrl = params.toString() ? `?${params.toString()}` : window.location.pathname
    router.replace(newUrl, { scroll: false })
  }

  if (!children) {
    return <AuthModal isOpen={open} onClose={handleClose} defaultTab={tab} />
  }

  return (
    <>
      <button onClick={() => setOpen(true)} className={className}>
        {children}
      </button>
      <AuthModal isOpen={open} onClose={handleClose} defaultTab={tab} />
    </>
  )
}
