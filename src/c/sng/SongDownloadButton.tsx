'use client'

/**
 * SongDownloadButton — Download the primary audio file of a song.
 *
 * Listening (streaming via SongPlayer) is open to everyone, including guests.
 * Downloading the file is a registered-user privilege: it gives them a copy
 * they can keep, share, or import elsewhere. Guests see a banner that
 * explains the restriction and offers a one-click path to registration.
 *
 * v0.11.56 — strings routed through the i18n dictionary. The GuestPrompt
 * `action` prop now uses the canonical key (`guest.action.download_file`)
 * instead of an inline Hebrew literal; GuestPrompt resolves it via t().
 *
 * Implementation notes:
 *  - We always go through createSignedUrl on the client. For public songs the
 *    storage policy allows the anon role to obtain a signed URL too, BUT we
 *    never call it for unauthenticated users — the policy is defence in depth.
 *  - We avoid `<a download>` with the signed URL directly because some
 *    browsers ignore the attribute for cross-origin URLs. Instead we fetch
 *    the file and create a Blob URL with a clean filename.
 */

import { useState } from 'react'
import { Download, Loader2 } from 'lucide-react'
import { createClient } from '@/lib/sb/client'
import { GuestPrompt } from '@/c/ui/GuestPrompt'
import { useTranslation } from '@/i18n/I18nProvider'

interface SongDownloadButtonProps {
  filePath: string
  fileName: string
  isAuthenticated: boolean
}

export function SongDownloadButton({
  filePath,
  fileName,
  isAuthenticated,
}: SongDownloadButtonProps) {
  const { t } = useTranslation()
  const [isDownloading, setIsDownloading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // ── Guest view: banner explaining the restriction ───────────────────
  if (!isAuthenticated) {
    return (
      <GuestPrompt
        action="guest.action.download_file"
        variant="banner"
        icon={<Download className="w-4 h-4 text-cyan-300" aria-hidden="true" />}
        reason="download"
      />
    )
  }

  async function handleDownload() {
    setError(null)
    setIsDownloading(true)
    try {
      const supabase = createClient()
      const { data, error: signErr } = await supabase.storage
        .from('song-files')
        .createSignedUrl(filePath, 300) // 5 minutes is enough for a download

      if (signErr || !data?.signedUrl) {
        setError(t('download.error_sign_failed'))
        return
      }

      // Fetch the bytes and trigger a save via Blob URL so the filename is
      // controllable and cross-origin "download" attribute quirks are avoided.
      const res = await fetch(data.signedUrl)
      if (!res.ok) throw new Error('Network error while downloading')
      const blob = await res.blob()
      const blobUrl = URL.createObjectURL(blob)

      const a = document.createElement('a')
      a.href = blobUrl
      a.download = fileName
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(blobUrl)
    } catch {
      setError(t('download.error_unexpected'))
    } finally {
      setIsDownloading(false)
    }
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={handleDownload}
        disabled={isDownloading}
        className="btn-ghost inline-flex items-center gap-2 text-sm disabled:opacity-60 disabled:cursor-wait"
        aria-label={t('download.btn_label')}
      >
        {isDownloading ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            <span>{t('download.btn_downloading')}</span>
          </>
        ) : (
          <>
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>{t('download.btn')}</span>
          </>
        )}
      </button>
      {error && <p className="text-xs text-red-400">{error}</p>}
    </div>
  )
}
