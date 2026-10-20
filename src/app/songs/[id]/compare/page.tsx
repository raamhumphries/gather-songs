import { notFound, redirect } from 'next/navigation'
import type { Metadata } from 'next'
import Link from 'next/link'
import { createClient } from '@/lib/sb/server'
import { getServerT } from '@/i18n/serverT'
import { buildPageMetadata, localePath } from '@/lib/seo'
import { formatAbsoluteDateIL } from '@/lib/utils'
import { buildListenItems, type ListenItem } from '@/lib/songPage'
import { comparableItems, itemFileId, resolveComparePair } from '@/lib/songCompare'
import { getSong, getPrimaryFileUrl, getSongVersions } from '@/lib/songPageData'
import { DirectionalIcon } from '@/c/ui/DirectionalIcon'
import { VersionCompare } from '@/c/sng/compare/VersionCompare'

/**
 * /songs/[id]/compare — compare two versions (v0.11.99, song page S-4,
 * design ב׳): one player with an A/B switch that carries on from the
 * same second. `?a=` / `?b=` name the two listen items.
 *
 * Same privacy as the song page (private → owner only). Only items with
 * an uploaded file can be compared; with fewer than two the page sends
 * the visitor back to the song (the song page hides the entry then).
 */

interface PageProps {
  params: Promise<{ id: string }>
  searchParams: Promise<{ a?: string | string[]; b?: string | string[] }>
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params
  const { t, locale } = await getServerT()
  return buildPageMetadata({
    title: t('compare.page_title'),
    description: t('compare.page_description'),
    brand: t('meta.brand_suffix'),
    canonical: `/songs/${id}/compare`,
    locale,
    noindex: true,
  })
}

export default async function SongComparePage({ params, searchParams }: PageProps) {
  const { id } = await params
  const { a, b } = await searchParams
  const one = (value: string | string[] | undefined) => (typeof value === 'string' ? value : null)

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  const { t, locale } = await getServerT()

  const song = await getSong(supabase, id)
  if (!song) notFound()
  if (!song.is_public && song.owner_id !== user?.id) notFound()

  const files = song.song_files ?? []
  const primaryFile = files.find((f) => f.is_primary)
  const versions = await getSongVersions(supabase, song.id)
  const items = buildListenItems(
    {
      input: {
        audioUrl: primaryFile ? `file:${primaryFile.id}` : null,
        suno_url: song.suno_url,
        suno_embed_url: song.suno_embed_url,
        youtube_url: song.youtube_url,
        spotify_url: song.spotify_url,
      },
      about: song.description,
      team: [],
    },
    versions.versions,
    versions.credits,
  )
  const comparable = comparableItems(items, primaryFile?.id ?? null, new Set(files.map((f) => f.id)))
  const pair = resolveComparePair(comparable, one(a), one(b))
  if (!pair) redirect(localePath(`/songs/${song.id}`, locale))

  const titleOf = (item: ListenItem) => item.title ?? t('songpage.original_title')
  const sideOf = async (item: ListenItem) => {
    const fileId = itemFileId(item, primaryFile?.id ?? null)
    const file = files.find((f) => f.id === fileId)
    const title = titleOf(item)
    const kind = t(`songpage.kind_${item.kind}`)
    return {
      id: item.id,
      title,
      // The kind only when it adds something ("אקוסטית" named "אקוסטית").
      meta: [kind !== title ? kind : null, item.recordedOn ? formatAbsoluteDateIL(item.recordedOn, locale) : null]
        .filter(Boolean)
        .join(' · '),
      url: file ? await getPrimaryFileUrl(supabase, file.file_path) : null,
    }
  }
  const [sideA, sideB] = await Promise.all([sideOf(pair.a), sideOf(pair.b)])

  return (
    <div className="container mx-auto px-4 py-8 max-w-xl space-y-6">
      <Link
        href={localePath(`/songs/${song.id}?v=${encodeURIComponent(pair.a.id)}`, locale)}
        className="inline-flex items-center gap-2 text-white/60 hover:text-white transition-colors text-sm"
      >
        <DirectionalIcon intent="back" className="w-4 h-4" />
        {t('versions.back_to_song')}
      </Link>

      <div className="space-y-1">
        <p className="text-sm font-semibold text-cyan-300">{t('compare.page_title')}</p>
        <h1 className="text-3xl font-bold text-white">{song.title}</h1>
        <p className="text-white/70 leading-relaxed">{t('compare.intro')}</p>
      </div>

      <VersionCompare
        key={`${sideA.id}|${sideB.id}`}
        basePath={localePath(`/songs/${song.id}/compare`, locale)}
        options={comparable.map((item) => ({ id: item.id, title: titleOf(item) }))}
        a={sideA}
        b={sideB}
      />
    </div>
  )
}
