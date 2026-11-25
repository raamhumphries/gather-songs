import { redirect, notFound } from 'next/navigation'
import type { Metadata } from 'next'
import Link from 'next/link'
import { BookOpenText } from 'lucide-react'
import { createClient } from '@/lib/sb/server'
import { EditSongForm } from '@/c/sng/EditSongForm'
import { getServerT } from '@/i18n/serverT'
import { buildAuthRedirectUrl } from '@/lib/constants'
import { buildPageMetadata, localePath } from '@/lib/seo'
import type { Song } from '@/t/database'
import { getContractDefault, getSongContractHistory } from '@/lib/rightsRecord'
import { readCoverChoice } from '@/lib/covers'

interface PageProps {
  params: Promise<{ id: string }>
}

type SongEditData = Song & {
  song_tags: { tag: string }[]
}

// Per-route browser title — v0.11.59. Static "Edit song" label, not the
// song's own title; the song title is shown in the H1 inside the page.
//
// v0.11.69 — SEO Foundation Phase 1. Canonical here is the dynamic
// `/songs/${id}/edit`. The page is owner-only and robots.txt disallows
// it, so this URL won't be indexed, but the canonical is still correct
// (the URL identity is stable, just gated).
export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params
  const { t, locale } = await getServerT()
  return buildPageMetadata({
    title: t('meta.songs_edit.title'),
    description: t('meta.songs_edit.description'),
    brand: t('meta.brand_suffix'),
    canonical: `/songs/${id}/edit`,
    locale,
  })
}

export default async function EditSongPage({ params }: PageProps) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  const { t, locale } = await getServerT()

  // v0.11.67 — guest redirect now carries a reason + returnTo so
  // the auth modal shows the edit-song explanation and lands the
  // user back on this exact song's edit page after sign-in.
  // v0.11.75 — `locale` threaded so post-sign-in lands on the
  // same-language URL.
  if (!user) redirect(buildAuthRedirectUrl('edit-song', `/songs/${id}/edit`, locale))

  const { data: song } = await supabase
    .from('songs')
    .select('*, song_tags(tag)')
    .eq('id', id)
    .single() as { data: SongEditData | null }

  if (!song) notFound()
  // v0.11.75 — locale-aware `/mine` redirect for non-owner case.
  if (song.owner_id !== user.id) redirect(localePath('/mine', locale))

  // v0.11.125 — the rights record (m029 / OT-16): the song's history and
  // the owner's default. Before m029 both are unavailable → saved as before.
  const [contractDefault, history] = await Promise.all([
    getContractDefault(supabase, user.id),
    getSongContractHistory(supabase, song.id),
  ])
  const rights = contractDefault.supported && history !== null
    ? { defaultType: contractDefault.value, history }
    : undefined

  // v0.11.133 (CV-2) — the cover picker, only once m031 (OT-18) added the
  // columns (`select('*')` returns them then). Owner-only: see the redirect above.
  const cover = 'cover_style' in song
    ? { choice: readCoverChoice(song), hasImage: !!song.cover_url }
    : undefined

  // Normalize null to undefined for component compatibility
  const normalizedSong = {
    id: song.id,
    title: song.title,
    description: song.description ?? undefined,
    lyrics: song.lyrics ?? undefined,
    // v0.11.63 — lyrics_lang is null on legacy rows; the form
    // treats undefined as "not specified" and renders the empty-
    // value option ("(לא צוין)"). Same NULL-vs-empty coercion the
    // form does on save.
    lyrics_lang: song.lyrics_lang ?? undefined,
    song_type: song.song_type,
    genre: song.genre ?? undefined,
    readiness: song.readiness,
    contract_type: song.contract_type,
    youtube_url: song.youtube_url ?? undefined,
    spotify_url: song.spotify_url ?? undefined,
    suno_url: song.suno_url ?? undefined,
    suno_embed_url: song.suno_embed_url ?? undefined,
    is_public: song.is_public,
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-2xl">
      <h1 className="text-3xl font-bold text-white mb-6">{t('songs_edit.title')}</h1>
      {/* v0.11.141 (BH-1) — the story and line explanations have their own page. */}
      <Link
        href={localePath(`/songs/${song.id}/behind`, locale)}
        className="glass rounded-2xl p-4 mb-8 flex items-center gap-3 hover:bg-white/[0.07] transition-colors"
      >
        <BookOpenText className="w-5 h-5 text-cyan-300 shrink-0" aria-hidden="true" />
        <span className="min-w-0">
          <span className="block font-semibold text-white">{t('behind.page_title')}</span>
          <span className="block text-sm text-white/65">{t('behind.edit_link_hint')}</span>
        </span>
      </Link>
      <EditSongForm
        song={normalizedSong}
        tags={song.song_tags?.map((t: { tag: string }) => t.tag) ?? []}
        rights={rights}
        cover={cover}
      />
    </div>
  )
}
