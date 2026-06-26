'use client'

/**
 * App Router GLOBAL error boundary (v0.11.80).
 *
 * Catches errors that escape the root layout itself — i.e. errors
 * that occur during the layout's render. Because the layout is gone
 * when this triggers, the entire HTML document (including <html>,
 * <body>) must be rendered by this component.
 *
 * Constraints:
 *   - No `useTranslation` — the I18nProvider is mounted inside the
 *     root layout that JUST failed. We can't trust the i18n context.
 *     Copy is hardcoded in Hebrew + a short English line for
 *     defence-in-depth.
 *   - No `next/link` — App Router's link component depends on the
 *     router context, which may also be unavailable here.
 *   - Inline styles only — globals.css may not have loaded if the
 *     failure happens early enough in the render pipeline.
 *   - Self-contained <html dir="rtl" lang="he"> — matches the
 *     project's RTL-primary default. The English fallback line works
 *     fine inside an RTL doc (Latin text is reordered automatically
 *     by the browser).
 *
 * Sentry capture: same pattern as `error.tsx`. Tagged with
 * `boundary: 'global'` so the operator can filter root failures
 * separately in the Sentry UI.
 */
import { useEffect } from 'react'
import * as Sentry from '@sentry/nextjs'

interface GlobalErrorProps {
  error: Error & { digest?: string }
  reset: () => void
}

export default function GlobalError({ error, reset }: GlobalErrorProps) {
  useEffect(() => {
    Sentry.captureException(error, {
      tags: { digest: error.digest ?? 'no-digest', boundary: 'global' },
    })
  }, [error])

  return (
    <html dir="rtl" lang="he">
      <body
        style={{
          backgroundColor: '#0a0a0a',
          color: '#fff',
          fontFamily: 'system-ui, sans-serif',
          margin: 0,
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '2rem',
          textAlign: 'center',
        }}
      >
        <div style={{ maxWidth: '32rem' }}>
          <div style={{ fontSize: '4rem', marginBottom: '1.5rem' }} aria-hidden="true">
            ⚠️
          </div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '0.75rem' }}>
            תקלה לא צפויה
          </h1>
          <p style={{ color: 'rgba(255,255,255,0.6)', marginBottom: '0.5rem' }}>
            משהו השתבש בטעינת האתר. הצוות קיבל התראה אוטומטית.
          </p>
          <p
            style={{
              color: 'rgba(255,255,255,0.4)',
              fontSize: '0.875rem',
              marginBottom: '2rem',
              direction: 'ltr',
            }}
          >
            Something went wrong. Our team has been notified.
          </p>
          <button
            onClick={reset}
            style={{
              backgroundColor: '#06b6d4',
              color: '#000',
              border: 'none',
              padding: '0.625rem 1.5rem',
              borderRadius: '0.5rem',
              fontSize: '1rem',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            נסה שוב / Try again
          </button>
        </div>
      </body>
    </html>
  )
}
