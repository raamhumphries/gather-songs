'use client'

import { useState } from 'react'
import { Download } from 'lucide-react'
import { createClient } from '@/lib/sb/client'
import { useTranslation } from '@/i18n/I18nProvider'
import { getRecordRows } from '@/lib/rightsRecord'
import { buildRecordFile, recordFileName, type RecordScope } from '@/lib/recordExport'

/**
 * src/c/deals/RecordDownload.tsx  (v0.11.130 — the rights record, R-2)
 *
 * "Download the record" — the owner's own rows as a JSON file with the
 * instructions to check them without the site (src/lib/recordExport.ts).
 * Shown only to the owner: on their profile (their whole record) and in
 * a song's edit form (that song's record). RLS returns only rows the
 * viewer may read, so the button can't leak anyone else's notes.
 */

export function RecordDownload({ scope }: { scope: RecordScope }) {
  const { t } = useTranslation()
  const [state, setState] = useState<'idle' | 'busy' | 'empty'>('idle')

  async function download() {
    setState('busy')
    const rows = await getRecordRows(createClient() as never, scope)
    if (rows.length === 0) {
      setState('empty')
      return
    }
    const now = new Date()
    const blob = new Blob([JSON.stringify(buildRecordFile(rows, scope, now), null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = recordFileName(scope, now)
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    setState('idle')
  }

  return (
    <div className="space-y-1">
      <button
        type="button"
        onClick={download}
        disabled={state === 'busy'}
        className="inline-flex items-center gap-1.5 text-sm text-cyan-300 hover:text-cyan-100 disabled:opacity-60"
      >
        <Download className="w-4 h-4" aria-hidden="true" />
        {state === 'busy' ? t('rights.download_busy') : t('rights.download')}
      </button>
      <p className="text-xs text-white/55">{t('rights.download_help')}</p>
      {state === 'empty' && <p role="status" className="text-xs text-amber-300">{t('rights.download_empty')}</p>}
    </div>
  )
}
