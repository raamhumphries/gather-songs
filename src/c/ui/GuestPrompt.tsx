'use client'

/**
 * GuestPrompt — Unified messaging for actions that require authentication.
 *
 * Goal: Every place in the app that blocks a guest (unregistered) user from
 * performing an action should explain WHY it's blocked and how to unblock it
 * (by signing in / registering). This component centralises that messaging so
 * the tone and styling stay consistent across the app.
 *
 * Two variants:
 *  - "inline"  → a small badge / hint that sits next to or replaces a blocked button.
 *  - "banner"  → a larger callout for a whole section (e.g. above a comments
 *                composer or download zone).
 */

import { Lock, LogIn, UserPlus } from 'lucide-react'
import Link from 'next/link'

interface GuestPromptProps {
  /** What the user is trying to do, in Hebrew (e.g. "לדרג שיר") */
  action: string
  /** Visual variant */
  variant?: 'inline' | 'banner'
  /** Optional className override */
  className?: string
  /** Optional icon override */
  icon?: React.ReactNode
}

export function GuestPrompt({
  action,
  variant = 'inline',
  className = '',
  icon,
}: GuestPromptProps) {
  if (variant === 'banner') {
    return (
      <div
        className={`glass rounded-2xl p-4 border border-cyan-400/20 ${className}`}
        role="status"
        aria-live="polite"
      >
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-cyan-400/15 flex items-center justify-center flex-shrink-0">
            {icon ?? <Lock className="w-4 h-4 text-cyan-300" aria-hidden="true" />}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm text-white/80 leading-relaxed">
              כדי {action} צריך להיות מחובר. ההרשמה חינמית ולוקחת פחות מדקה —
              אחרי שתירשם/י, החסימה תוסר אוטומטית.
            </p>
            <div className="flex flex-wrap gap-2 mt-3">
              <Link
                href="/?auth=login"
                className="btn-cyan inline-flex items-center gap-1.5 text-sm py-2 px-3"
              >
                <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                התחברות
              </Link>
              <Link
                href="/?auth=register"
                className="btn-ghost inline-flex items-center gap-1.5 text-sm py-2 px-3"
              >
                <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                הרשמה חדשה
              </Link>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // inline variant
  return (
    <Link
      href="/?auth=login"
      className={`inline-flex items-center gap-1.5 text-xs text-white/50 hover:text-cyan-300 transition-colors ${className}`}
      title={`התחבר/י כדי ${action}. ההרשמה חינמית ומסירה את החסימה.`}
      aria-label={`התחבר/י כדי ${action}`}
    >
      {icon ?? <Lock className="w-3 h-3" aria-hidden="true" />}
      <span>התחבר/י כדי {action}</span>
    </Link>
  )
}
