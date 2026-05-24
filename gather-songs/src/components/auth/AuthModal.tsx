'use client'

import { useState, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { X, MicVocal, Mail, Lock, User, Eye, EyeOff, Loader2 } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { cn } from '@/lib/utils'

interface AuthModalProps {
  onClose: () => void
  initialMode?: 'login' | 'register'
}

export function AuthModal({ onClose, initialMode = 'login' }: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>(initialMode)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const router = useRouter()
  const supabase = createClient()

  // Close on Escape
  useEffect(() => {
    const handler = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onClose])

  // Prevent background scroll
  useEffect(() => {
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = '' }
  }, [])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setSuccess(null)
    setLoading(true)

    try {
      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error
        router.refresh()
        onClose()

      } else if (mode === 'register') {
        if (!displayName.trim()) {
          throw new Error('שם תצוגה הוא שדה חובה')
        }
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { display_name: displayName },
            emailRedirectTo: `${window.location.origin}/auth/callback`,
          },
        })
        if (error) throw error
        setSuccess('שלחנו לך אימייל לאישור. בדוק את תיבת הדואר שלך ולחץ על הקישור.')

      } else if (mode === 'forgot') {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/auth/callback?next=/dash`,
        })
        if (error) throw error
        setSuccess('שלחנו לך קישור לאיפוס סיסמה. בדוק את האימייל שלך.')
      }
    } catch (err: any) {
      const msg = err.message || 'שגיאה לא צפויה. אנא נסה שוב.'
      if (msg.includes('Invalid login credentials')) setError('כתובת אימייל או סיסמה שגויים')
      else if (msg.includes('User already registered')) setError('כתובת אימייל זו כבר רשומה במערכת')
      else if (msg.includes('Password should be at least')) setError('הסיסמה חייבת להכיל לפחות 6 תווים')
      else setError(msg)
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Modal */}
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div
          className="w-full max-w-md animate-fade-in"
          style={{
            background: 'rgba(10, 10, 18, 0.97)',
            border: '1px solid rgba(255,255,255,0.1)',
            borderRadius: '20px',
            boxShadow: '0 24px 80px rgba(0,0,0,0.7), inset 0 1px 0 rgba(255,255,255,0.07)',
          }}
          onClick={e => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between p-6 pb-0">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center"
                style={{ background: 'var(--cyan-dim)', border: '1px solid rgba(0,229,255,0.25)' }}>
                <MicVocal className="w-4 h-4" style={{ color: 'var(--cyan)' }} />
              </div>
              <div>
                <h2 className="font-bold text-lg" style={{ color: 'var(--text-primary)' }}>
                  {mode === 'login' ? 'ברוך הבא חזרה' :
                   mode === 'register' ? 'הצטרפות חינם' :
                   'שחזור סיסמה'}
                </h2>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Gather Songs</p>
              </div>
            </div>
            <button onClick={onClose} className="p-2 rounded-lg transition-colors hover:bg-white/5"
              style={{ color: 'var(--text-muted)' }}>
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="p-6 space-y-4">

            {/* Mode tabs */}
            {mode !== 'forgot' && (
              <div className="flex rounded-xl p-1" style={{ background: 'rgba(255,255,255,0.04)' }}>
                <button
                  type="button"
                  onClick={() => { setMode('login'); setError(null); setSuccess(null) }}
                  className="flex-1 py-2 rounded-lg text-sm font-semibold transition-all"
                  style={{
                    background: mode === 'login' ? 'rgba(0,229,255,0.1)' : 'transparent',
                    color: mode === 'login' ? 'var(--cyan)' : 'var(--text-muted)',
                    border: mode === 'login' ? '1px solid rgba(0,229,255,0.2)' : '1px solid transparent',
                  }}
                >
                  כניסה
                </button>
                <button
                  type="button"
                  onClick={() => { setMode('register'); setError(null); setSuccess(null) }}
                  className="flex-1 py-2 rounded-lg text-sm font-semibold transition-all"
                  style={{
                    background: mode === 'register' ? 'rgba(168,85,247,0.1)' : 'transparent',
                    color: mode === 'register' ? 'var(--violet)' : 'var(--text-muted)',
                    border: mode === 'register' ? '1px solid rgba(168,85,247,0.2)' : '1px solid transparent',
                  }}
                >
                  הרשמה
                </button>
              </div>
            )}

            {/* Display name (register only) */}
            {mode === 'register' && (
              <div>
                <label className="block text-sm font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                  שם תצוגה
                </label>
                <div className="relative">
                  <User className="absolute top-1/2 -translate-y-1/2 w-4 h-4" style={{ right: '12px', color: 'var(--text-muted)' }} />
                  <input
                    type="text"
                    value={displayName}
                    onChange={e => setDisplayName(e.target.value)}
                    placeholder="השם שיוצג לאחרים"
                    required
                    className="input-glass pr-10 text-right"
                    style={{ paddingRight: '38px' }}
                  />
                </div>
              </div>
            )}

            {/* Email */}
            <div>
              <label className="block text-sm font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                כתובת אימייל
              </label>
              <div className="relative">
                <Mail className="absolute top-1/2 -translate-y-1/2 w-4 h-4" style={{ right: '12px', color: 'var(--text-muted)' }} />
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                  className="input-glass pr-10 text-right"
                  dir="ltr"
                  style={{ paddingRight: '38px', textAlign: 'left', direction: 'ltr' }}
                />
              </div>
            </div>

            {/* Password */}
            {mode !== 'forgot' && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>
                    סיסמה
                  </label>
                  {mode === 'login' && (
                    <button type="button" onClick={() => { setMode('forgot'); setError(null) }}
                      className="text-xs" style={{ color: 'var(--cyan)' }}>
                      שכחת סיסמה?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock className="absolute top-1/2 -translate-y-1/2 w-4 h-4" style={{ right: '12px', color: 'var(--text-muted)' }} />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder={mode === 'register' ? 'לפחות 6 תווים' : '••••••••'}
                    required
                    minLength={6}
                    className="input-glass pr-10"
                    dir="ltr"
                    style={{ paddingRight: '38px', paddingLeft: '38px', direction: 'ltr' }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute top-1/2 -translate-y-1/2"
                    style={{ left: '12px', color: 'var(--text-muted)' }}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            {/* Error / Success messages */}
            {error && (
              <div className="rounded-xl px-4 py-3 text-sm text-right" style={{ background: 'rgba(255,80,80,0.1)', border: '1px solid rgba(255,80,80,0.25)', color: '#FF6B6B' }}>
                {error}
              </div>
            )}
            {success && (
              <div className="rounded-xl px-4 py-3 text-sm text-right" style={{ background: 'var(--lime-dim)', border: '1px solid rgba(170,255,0,0.25)', color: 'var(--lime)' }}>
                {success}
              </div>
            )}

            {/* Submit */}
            {!success && (
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-xl font-semibold text-sm transition-all duration-200 flex items-center justify-center gap-2"
                style={{
                  background: mode === 'register'
                    ? 'linear-gradient(135deg, rgba(168,85,247,0.2), rgba(168,85,247,0.1))'
                    : 'linear-gradient(135deg, rgba(0,229,255,0.2), rgba(0,229,255,0.1))',
                  border: `1px solid ${mode === 'register' ? 'rgba(168,85,247,0.35)' : 'rgba(0,229,255,0.35)'}`,
                  color: mode === 'register' ? 'var(--violet)' : 'var(--cyan)',
                  opacity: loading ? 0.7 : 1,
                }}
              >
                {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                {mode === 'login' ? 'כניסה' :
                 mode === 'register' ? 'הצטרפות' :
                 'שלח קישור איפוס'}
              </button>
            )}

            {/* Back to login from forgot */}
            {mode === 'forgot' && (
              <button
                type="button"
                onClick={() => { setMode('login'); setSuccess(null) }}
                className="w-full text-center text-sm"
                style={{ color: 'var(--text-muted)' }}
              >
                חזרה לכניסה
              </button>
            )}

            {/* Register terms */}
            {mode === 'register' && !success && (
              <p className="text-xs text-center" style={{ color: 'var(--text-muted)' }}>
                בהרשמה אתה מסכים ל
                <a href="/tos" target="_blank" className="mx-1" style={{ color: 'var(--cyan)' }}>תנאי השימוש</a>
                של הפלטפורמה
              </p>
            )}
          </form>
        </div>
      </div>
    </>
  )
}
