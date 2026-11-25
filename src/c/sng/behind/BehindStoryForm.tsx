'use client'

import { useId, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/sb/client'
import { useTranslation } from '@/i18n/I18nProvider'
import { reportSaveError } from '@/lib/saveError'
import { STORY_IMAGES_MAX, STORY_TEXT_MAX, storyRow, type SongStory } from '@/lib/songBehind'

/**
 * src/c/sng/behind/BehindStoryForm.tsx  (v0.11.141 — BH-1)
 *
 * The story of the song: three optional parts. A part left empty isn't
 * shown; all three empty removes the row. Writes go straight to
 * Supabase (RLS: only the song's owner, m033).
 */

type Part = keyof SongStory

const PARTS: { key: Part; max: number; rows: number }[] = [
  { key: 'origin', max: STORY_TEXT_MAX, rows: 5 },
  { key: 'meaning', max: STORY_TEXT_MAX, rows: 5 },
  { key: 'images', max: STORY_IMAGES_MAX, rows: 4 },
]

const toDraft = (story: SongStory | null): Record<Part, string> => ({
  origin: story?.origin ?? '',
  meaning: story?.meaning ?? '',
  images: story?.images ?? '',
})

export function BehindStoryForm({ songId, ownerId, story }: { songId: string; ownerId: string; story: SongStory | null }) {
  const { t } = useTranslation()
  const router = useRouter()
  const id = useId()
  const [draft, setDraft] = useState(toDraft(story))
  const [state, setState] = useState<'idle' | 'saving' | 'saved'>('idle')
  const [error, setError] = useState('')

  // Resync after router.refresh() hands in the saved story (adjusting
  // state during render — no effect; Convention #3 / #28).
  const [shown, setShown] = useState(story)
  if (story !== shown) { setShown(story); setDraft(toDraft(story)) }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setState('saving')
    setError('')
    const supabase = createClient()
    const row = storyRow({ origin: draft.origin, meaning: draft.meaning, images: draft.images })
    const { error: err } = row
      ? await supabase.from('song_story').upsert({ song_id: songId, ...row } as never, { onConflict: 'song_id' })
      : await supabase.from('song_story').delete().eq('song_id', songId)
    if (err) {
      setError(reportSaveError(t('behind.err_save'), err, { route: 'behind_story', userId: ownerId }))
      setState('idle')
      return
    }
    setState('saved')
    router.refresh()
  }

  return (
    <form onSubmit={onSubmit} aria-labelledby={`${id}-h`} className="glass rounded-2xl p-5 space-y-4">
      <div className="space-y-1">
        <h2 id={`${id}-h`} className="text-xl font-bold text-white">{t('behind.story_heading')}</h2>
        <p className="text-sm text-white/65">{t('behind.story_help')}</p>
      </div>

      {PARTS.map(({ key, max, rows }) => (
        <div key={key} className="space-y-1.5">
          <label htmlFor={`${id}-${key}`} className="block text-sm font-medium text-white/90">{t(`behind.story_${key}`)}</label>
          <textarea
            id={`${id}-${key}`}
            dir="auto"
            rows={rows}
            maxLength={max}
            value={draft[key]}
            placeholder={t(`behind.story_${key}_placeholder`)}
            onChange={(e) => { setDraft((d) => ({ ...d, [key]: e.target.value })); setState('idle') }}
            className="w-full rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2 text-white placeholder-white/40 leading-relaxed focus:outline-none focus-visible:border-cyan-300/60"
          />
        </div>
      ))}

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={state === 'saving'} className="btn-cyan text-sm min-h-[44px]">
          {state === 'saving' ? t('behind.saving') : t('behind.save_story')}
        </button>
        <p role="status" className="text-sm text-lime-200 min-h-[1em]">{state === 'saved' ? t('behind.saved') : ''}</p>
      </div>
      {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
    </form>
  )
}
