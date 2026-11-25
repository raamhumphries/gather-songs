'use client'

import { useSyncExternalStore } from 'react'
import Link from 'next/link'
import { BookOpenText, X } from 'lucide-react'
import { useTranslation } from '@/i18n/I18nProvider'
import type { OwnerLines } from '@/lib/songBehind'

/**
 * src/c/sng/behind/BehindPrompt.tsx  (v0.11.142 — BH-1 follow-up)
 *
 * The owner's nudge under the player while "Behind the song" is empty —
 * right after publishing, the tab alone is easy to miss. "Not now" hides
 * it for this song in this browser (localStorage: a per-viewer
 * convenience, nothing to keep). Hidden on the server and until the
 * browser's answer is read, so a dismissed card never flashes.
 */

const KEY = 'gs.behindPrompt.dismissed.v1'
const listeners = new Set<() => void>()

function readDismissed(): string[] {
  try {
    const raw = window.localStorage.getItem(KEY)
    const list: unknown = raw ? JSON.parse(raw) : []
    return Array.isArray(list) ? list.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

function dismiss(songId: string) {
  try {
    const list = readDismissed().filter((x) => x !== songId)
    // Keep the list short: the newest 200 songs.
    window.localStorage.setItem(KEY, JSON.stringify([songId, ...list].slice(0, 200)))
  } catch {
    // Storage blocked: hide for this page view only.
    hiddenNow.add(songId)
  }
  listeners.forEach((l) => l())
}

const hiddenNow = new Set<string>()
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } }

export function BehindPrompt({ songId, href, lines }: { songId: string; href: string; lines: OwnerLines }) {
  const { t } = useTranslation()
  const hidden = useSyncExternalStore(
    subscribe,
    () => hiddenNow.has(songId) || readDismissed().includes(songId),
    () => true,
  )
  if (hidden) return null

  return (
    <section aria-labelledby={`behind-prompt-${songId}`} className="relative rounded-2xl p-4 pe-12 space-y-2 bg-cyan-400/[0.05] border border-dashed border-cyan-300/35">
      <h2 id={`behind-prompt-${songId}`} className="font-semibold text-white flex items-center gap-2 text-sm">
        <BookOpenText className="w-4 h-4 text-cyan-300" aria-hidden="true" />
        {t('behind.prompt_title')}
      </h2>
      <p className="text-sm text-white/70 leading-relaxed">
        {lines === 'ok' ? t('behind.prompt_body') : t('behind.prompt_body_story')}
      </p>
      <Link href={href} className="btn-ghost inline-flex text-sm min-h-[40px]">{t('behind.prompt_cta')}</Link>
      <button
        type="button"
        onClick={() => dismiss(songId)}
        aria-label={t('behind.prompt_dismiss')}
        title={t('behind.prompt_dismiss')}
        className="absolute top-2 end-2 w-10 h-10 inline-flex items-center justify-center rounded-xl text-white/60 hover:text-white hover:bg-white/10"
      >
        <X className="w-4 h-4" aria-hidden="true" />
      </button>
    </section>
  )
}
