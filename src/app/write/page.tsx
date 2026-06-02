import type { Metadata } from 'next'
import { getServerT } from '@/i18n/serverT'
import { SongwritingClient } from '@/c/wrt/SongwritingClient'

/**
 * /write — Songwriting page.
 *
 * v0.11.59 — Split into a server-component wrapper (this file, which
 * exports `generateMetadata` for the browser tab title) and a client
 * component (`SongwritingClient` under `src/c/wrt/`). The previous
 * v0.11.58 implementation was a single `'use client'` page, which
 * cannot export `generateMetadata`.
 *
 * The wrapper does nothing else — no DB calls, no auth check, no
 * server-rendered shell. The page is fully client-driven (drafts live
 * in localStorage), so it ships zero server work besides the title.
 */
export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getServerT()
  return { title: t('meta.write.title') }
}

export default function SongwritingPage() {
  return <SongwritingClient />
}
