import { redirect, notFound } from 'next/navigation'
import type { Metadata } from 'next'
import Link from 'next/link'
import { createClient } from '@/lib/sb/server'
import { getServerT } from '@/i18n/serverT'
import { buildAuthRedirectUrl } from '@/lib/constants'
import { buildPageMetadata, localePath } from '@/lib/seo'
import { getSongBehind } from '@/lib/songBehind'
import { getLyricsSource } from '@/lib/lyricsSource'
import { DirectionalIcon } from '@/c/ui/DirectionalIcon'
import { BehindStoryForm } from '@/c/sng/behind/BehindStoryForm'
import { BehindNotesEditor } from '@/c/sng/behind/BehindNotesEditor'

/**
 * /songs/[id]/behind — the owner's "Behind the song" page (v0.11.141,
 * BH-1). Owner-only, like /songs/[id]/versions: guests go to sign in
 * (back here afterwards), other users go to /mine.
 *
 * Two parts: the story (three optional texts) and explanations of lines.
 * The second needs the song's own lyrics: a song without lyrics points to
 * the edit page, and a version of someone else's lyrics (m023) explains
 * that the line notes belong to the lyrics' writer.
 *
 * Until the operator runs m033 (OT-22) the tables don't exist; the page
 * then explains that instead of showing the editors.
 */

interface PageProps {
  params: Promise<{ id: string }>
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params
  const { t, locale } = await getServerT()
  return buildPageMetadata({
    title: t('behind.page_title'),
    description: t('behind.page_description'),
    brand: t('meta.brand_suffix'),
    canonical: `/songs/${id}/behind`,
    locale,
    noindex: true,
  })
}

interface SongRow {
  id: string
  title: string
  owner_id: string
  lyrics: string | null
  lyrics_source_song_id?: string | null
  youtube_url?: string | null
  suno_url?: string | null
  spotify_url?: string | null
}

export default async function SongBehindPage({ params }: PageProps) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  const { t, locale } = await getServerT()

  if (!user) redirect(buildAuthRedirectUrl('edit-song', `/songs/${id}/behind`, locale))

  // `*` so the page also works before m023 added lyrics_source_song_id.
  const { data: song } = await supabase.from('songs').select('*').eq('id', id).maybeSingle() as { data: SongRow | null }
  if (!song) notFound()
  if (song.owner_id !== user.id) redirect(localePath('/mine', locale))

  const sourceId = song.lyrics_source_song_id ?? null
  const [behind, source] = await Promise.all([
    getSongBehind(supabase, song.id),
    sourceId ? getLyricsSource(supabase, sourceId) : Promise.resolve(null),
  ])
  const writer = source?.writer ? source.writer.display_name || source.writer.username : null

  return (
    <div className="container mx-auto px-4 py-8 max-w-3xl space-y-6">
      <Link
        href={localePath(`/songs/${id}`, locale)}
        className="inline-flex items-center gap-2 text-white/60 hover:text-white transition-colors text-sm"
      >
        <DirectionalIcon intent="back" className="w-4 h-4" />
        {t('behind.back_to_song')}
      </Link>

      <div className="space-y-2">
        <h1 className="text-3xl font-bold text-white">{t('behind.page_title')}</h1>
        <p className="text-white/70">
          <span className="font-semibold text-white">{song.title}</span> · {t('behind.intro')}
        </p>
      </div>

      {!behind.supported ? (
        <div role="status" className="glass rounded-2xl p-5 space-y-2 border border-amber-400/30">
          <h2 className="font-bold text-amber-200">{t('behind.not_ready_title')}</h2>
          <p className="text-white/75 leading-relaxed">{t('behind.not_ready_body')}</p>
        </div>
      ) : (
        <>
          <BehindStoryForm songId={song.id} ownerId={user.id} story={behind.story} />

          {sourceId ? (
            <section className="glass rounded-2xl p-5 space-y-2">
              <h2 className="text-xl font-bold text-white">{t('behind.lines_heading')}</h2>
              <p className="text-white/70 leading-relaxed">
                {t('behind.lines_from_writer').replace('{name}', writer ?? t('behind.the_writer'))}
              </p>
            </section>
          ) : song.lyrics?.trim() ? (
            <BehindNotesEditor songId={song.id} ownerId={user.id} lyrics={song.lyrics} notes={behind.notes} />
          ) : (
            <section className="glass rounded-2xl p-5 space-y-3">
              <h2 className="text-xl font-bold text-white">{t('behind.lines_heading')}</h2>
              <p className="text-white/70 leading-relaxed">{t('behind.lines_need_lyrics')}</p>
              {/* v0.11.142 — a song that plays from a link: the site doesn't fetch lyrics from there. */}
              {(song.youtube_url || song.suno_url || song.spotify_url) && (
                <p className="text-sm text-white/60 leading-relaxed">{t('behind.lines_need_lyrics_links')}</p>
              )}
              <Link href={localePath(`/songs/${id}/edit`, locale)} className="btn-ghost inline-flex text-sm min-h-[44px]">
                {t('behind.add_lyrics')}
              </Link>
            </section>
          )}
        </>
      )}
    </div>
  )
}
