'use client'

import { useEffect, useRef } from 'react'

/**
 * src/c/auth/TurnstileWidget.tsx — Cloudflare Turnstile ("am I a human?")
 * check for the sign-in / sign-up / forgot-password dialog.
 *
 * Why: without it, anyone can script password guesses against the login.
 * Supabase Auth only rate-limits per IP, so many IPs = unlimited guesses.
 * With "CAPTCHA protection" turned on in Supabase (provider: Turnstile),
 * Supabase itself rejects every password sign-in, sign-up, reset and
 * resend that lacks a fresh token from this widget.
 *
 * Host-independent: the widget is a script from challenges.cloudflare.com
 * and the token is verified by Supabase (which holds the secret key) —
 * not by our server. It works the same wherever the site is hosted, and
 * the site does not need to be on Cloudflare at all.
 *
 * Off by default: rendered only when NEXT_PUBLIC_TURNSTILE_SITE_KEY is set
 * (see `turnstileSiteKey()`), so the dialog behaves exactly as before
 * until the operator configures it.
 *
 * Tokens are single-use: the parent bumps `resetSignal` after each auth
 * request so a new token is produced for the next attempt.
 */

interface TurnstileApi {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string
  reset: (id: string) => void
  remove: (id: string) => void
}

declare global {
  interface Window { turnstile?: TurnstileApi }
}

const SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'

/** The public site key, or '' when Turnstile is not configured. */
export function turnstileSiteKey(): string {
  return (process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? '').trim()
}

let scriptPromise: Promise<TurnstileApi> | null = null

function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile)
  if (scriptPromise) return scriptPromise
  scriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = SCRIPT_SRC
    script.async = true
    script.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error('turnstile missing')))
    script.onerror = () => { scriptPromise = null; script.remove(); reject(new Error('turnstile load failed')) }
    document.head.appendChild(script)
  })
  return scriptPromise
}

interface TurnstileWidgetProps {
  siteKey: string
  /** Called with a fresh token, or null when it expires / fails / resets. */
  onToken: (token: string | null) => void
  /** Bump to discard the current token and get a new one. */
  resetSignal: number
  locale: string
}

export function TurnstileWidget({ siteKey, onToken, resetSignal, locale }: TurnstileWidgetProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const widgetIdRef = useRef<string | null>(null)
  const onTokenRef = useRef(onToken)
  onTokenRef.current = onToken

  useEffect(() => {
    let cancelled = false
    loadTurnstile().then((api) => {
      if (cancelled || !containerRef.current) return
      widgetIdRef.current = api.render(containerRef.current, {
        sitekey: siteKey,
        theme: 'dark',
        size: 'flexible',
        language: locale === 'he' ? 'he' : 'en',
        callback: (token: string) => onTokenRef.current(token),
        'expired-callback': () => onTokenRef.current(null),
        'error-callback': () => { onTokenRef.current(null) },
      })
    }).catch(() => onTokenRef.current(null))
    return () => {
      cancelled = true
      if (widgetIdRef.current && window.turnstile) window.turnstile.remove(widgetIdRef.current)
      widgetIdRef.current = null
    }
  }, [siteKey, locale])

  useEffect(() => {
    if (resetSignal === 0) return
    onTokenRef.current(null)
    if (widgetIdRef.current && window.turnstile) window.turnstile.reset(widgetIdRef.current)
  }, [resetSignal])

  return <div ref={containerRef} className="flex justify-center min-h-[65px]" data-testid="turnstile" />
}
