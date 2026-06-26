'use client'

/**
 * App Router route-level error boundary (v0.11.80).
 *
 * Triggered when a render error escapes any deeper boundary inside a
 * route under `src/app/`. Next.js automatically wraps every route
 * segment in this boundary's parent — we just provide the UI + the
 * monitoring side effect.
 *
 * Why two error files? Next.js's App Router has TWO error boundary
 * conventions:
 *   - `error.tsx`        (this file) — catches errors INSIDE the
 *                                       layout tree. The root layout
 *                                       still renders, so RTL `dir`
 *                                       and i18n are available.
 *   - `global-error.tsx` (sibling)   — catches errors IN the root
 *                                       layout itself. Replaces the
 *                                       entire HTML document, so it
 *                                       must be self-contained
 *                                       (its own <html>, <body>,
 *                                       hardcoded copy).
 *
 * The Sentry capture happens inside `useEffect` so that during
 * server-side rendering (which DOES execute the function body up to
 * the first hook gate), the SDK isn't invoked from a non-browser
 * environment. The browser-only Sentry instance is initialised in
 * `instrumentation-client.ts`; `captureException` here is safe in
 * the SSR path too — Sentry's hub is a no-op outside the browser.
 */
import { useEffect } from 'react'
import * as Sentry from '@sentry/nextjs'
import { useTranslation } from '@/i18n/I18nProvider'

interface RouteErrorProps {
  error: Error & { digest?: string }
  reset: () => void
}

export default function RouteError({ error, reset }: RouteErrorProps) {
  const { t } = useTranslation()

  useEffect(() => {
    // The `digest` field is the Next.js-assigned hash for the error
    // group; pass it as a tag so the same digest groups together
    // across sessions.
    Sentry.captureException(error, {
      tags: { digest: error.digest ?? 'no-digest', boundary: 'route' },
    })
  }, [error])

  return (
    <div className="container mx-auto px-4 py-20 text-center">
      <h1 className="text-6xl mb-6" aria-hidden="true">
        ⚠️
      </h1>
      <h2 className="text-2xl font-bold text-white mb-3">
        {t('error.title')}
      </h2>
      <p className="text-white/60 mb-2">{t('error.description')}</p>
      <p className="text-white/40 text-sm mb-8">{t('error.reported_note')}</p>
      <button
        onClick={reset}
        className="btn-cyan"
        aria-label={t('error.retry_aria')}
      >
        {t('error.retry')}
      </button>
    </div>
  )
}
