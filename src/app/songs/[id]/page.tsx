import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import Link from 'next/link'
import { createClient } from '@/lib/sb/server'
import { SongPlayer } from '@/c/sng/SongPlayer'
import { SongLyrics } from '@/c/sng/SongLyrics'
import { SongSuggestions } from '@/c/sng/SongSuggestions'
import { SongDownloadButton } from '@/c/sng/SongDownloadButton'
import { SongProductionChecklist } from '@/c/sng/SongProductionChecklist'
import { SongHero } from '@/c/sng/page/SongHero'
import { SongVersionsPanel } from '@/c/sng/page/SongVersionsPanel'
import { SongSidePanel } from '@/c/sng/page/SongSidePanel'
import { SongTabs, type SongTab } from '@/c/sng/page/SongTabs'
import { DirectionalIcon } from '@/c/ui/DirectionalIcon'
import { getServerT } from '@/i18n/serverT'
import {
  READINESS_COLORS,
  CONTRACT_COLORS,
  localizeSongType,
  localizeReadiness,
  localizeContractLabel,
  localizeGenre,
} from '@/lib/constants'
import { truncateDescription } from '@/lib/utils'
import { buildPageMetadata, localePath } from '@/lib/seo'
import { buildSongSchema } from '@/lib/seoSchema'
import { buildListenItems, resolveListenSelection, playerPropsFor } from '@/lib/songPage'
import { comparableItems, compareHref, resolveComparePair } from '@/lib/songCompare'
import {
  getSong,
  getPrimaryFileUrl,
  getViewerState,
  getChecklistTeam,
  getChecklistCount,
  getMoreFromCreator,
  getSimilarSongs,
  getSongVersions,
} from '@/lib/songPageData'
import { JsonLd } from '@/c/seo/JsonLd'
import { getLyricsSource, getLyricsVersions } from '@/lib/lyricsSource'
import { LyricsCredit, LyricsVersionsCard } from '@/c/sng/page/LyricsSource'
import { SongOpenCall } from '@/c/sng/page/SongOpenCall'
import { getSongOpenCall } from '@/lib/openCall'
import { getAgreementParty, getSongAgreement } from '@/lib/songAgreement'
import { AgreementView } from '@/c/deals/AgreementView'
import { AgreementApproval } from '@/c/deals/AgreementApproval'
import { SongBehind } from '@/c/sng/behind/SongBehind'
import { BehindPrompt } from '@/c/sng/behind/BehindPrompt'
import { behindIsEmpty, buildBehindView, getSongBehind, ownerLines } from '@/lib/songBehind'
import { getFollowStats, NO_FOLLOW } from '@/lib/follow'

interface PageProps {
  params: Promise<{ id: string }>
  searchParams: Promise<{ v?: string | string[]; s?: string | string[]; view?: string | string[]; tab?: string | string[] }>
}

/**
 * Per-route browser title — v0.11.59.
 *
 * Dynamic: pulls the song's title straight from the DB so each song
 * gets a unique tab title like "My Song Name | Gather Songs".
 *
 * Privacy: respects the same public/owner rule that the page body uses.
 * If a guest (or non-owner) hits a private song's URL, the metadata
 * returns the generic "Page not found" label — never the title — so the
 * URL doesn't leak song titles via tab text or browser history.
 *
 * Cost: one extra small DB roundtrip per render (3 columns, no joins).
 * Cheap. If we ever want to dedupe with the page's own `getSong()`,
 * wrap that helper in React's `cache()` — for now the small query is
 * fine and keeps the metadata function self-contained.
 *
 * v0.11.69 — SEO Foundation Phase 1:
 *   - description: song.description when set; falls back to a
 *     localized template referencing the song title. Truncated to the
 *     160-char SEO window via `truncateDescription()`.
 *   - canonical: `/songs/${id}` (relative, resolved against
 *     metadataBase in the root layout).
 *   - openGraph.type: 'music.song' (proper OG type for music tracks).
 *   - openGraph.images: song.cover_url when set; otherwise inherit
 *     the root default (`/og-default.png`).
 *   - Privacy: a private song (`is_public=false`) viewable only by its
 *     owner gets `noindex` AND a generic description, so a stray
 *     external crawler that somehow reaches the URL won't see the
 *     song's actual content in search results. (The page body itself
 *     also notFound()'s for non-owners.)
 *
 * Metadata query now reads `description`, `cover_url`, `id` too —
 * still one tiny SELECT, no joins.
 */
export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params
  const { t, locale } = await getServerT()
  const supabase = await createClient()

  const { data } = await supabase
    .from('songs')
    .select('id, title, description, cover_url, is_public, owner_id')
    .eq('id', id)
    .maybeSingle()

  const song = data as {
    id: string
    title: string | null
    description: string | null
    cover_url: string | null
    is_public: boolean
    owner_id: string
  } | null

  const brand = t('meta.brand_suffix')

  if (!song) {
    return buildPageMetadata({
      title: t('meta.notfound.title'),
      description: t('meta.notfound.description'),
      brand,
      canonical: null,
      locale,
      noindex: true,
    })
  }

  // Mirror the page's privacy check — don't leak titles of private songs
  // to anyone but the owner.
  const isPrivate = !song.is_public
  if (isPrivate) {
    const { data: { user } } = await supabase.auth.getUser()
    if (song.owner_id !== user?.id) {
      // Generic 404-style metadata for non-owners; also noindex so
      // crawlers don't try to surface the URL.
      return buildPageMetadata({
        title: t('meta.notfound.title'),
        description: t('meta.notfound.description'),
        brand,
        canonical: null,
        locale,
        noindex: true,
      })
    }
  }

  const titleText = song.title?.trim() || t('meta.song_detail.fallback_title')
  const rawDescription = song.description?.trim()
  const description = rawDescription
    ? truncateDescription(rawDescription, 160)
    : isPrivate
      ? t('meta.song_detail.private_description')
      : t('meta.song_detail.description')

  return buildPageMetadata({
    title: titleText,
    description,
    brand,
    canonical: `/songs/${song.id}`,
    locale,
    ogType: 'music.song',
    // v0.11.73 — defer to the `opengraph-image.tsx` File Convention
    // sibling for the actual `og:image` / `twitter:image` URL. Next.js
    // auto-injects `/songs/${id}/opengraph-image` into the rendered
    // metadata; that route generates a 1200×630 brand-styled card with
    // the song title + creator name baked in. The previous behaviour
    // (emit `song.cover_url` as og:image) is preserved as a privacy
    // fallback INSIDE the File Convention itself — private songs and
    // missing rows render the generic brand card, so this branch
    // doesn't need to gate on `isPrivate`. See
    // `src/app/songs/[id]/opengraph-image.tsx` for the gate logic.
    useFileConventionImage: true,
    imageAlt: titleText,
    // A private song the OWNER sees still gets noindex — the owner can
    // see it, but search engines shouldn't surface it. Public songs
    // inherit the root default (index: true, follow: true).
    noindex: isPrivate,
  })
}

/**
 * Song page — v0.11.92 redesign ("combined" layout the operator picked
 * from the design canvas: a hero band, then three columns).
 *
 *   hero (SongHero)        cover · title (h1) · creator · date · plays ·
 *                          badges · Save / Share · rating · Edit (owner)
 *   versions (start side)  "the original" + versions (m021, v0.11.93);
 *                          `?v=` picks the item, `?s=` its source
 *   centre                 the player for the chosen source, download,
 *                          then tabs: lyrics · production · suggestions
 *   side (end side)        creator · team · about · collaborate ·
 *                          keep listening
 *
 * DOM order is hero → player → versions → tabs → side, so phones (one
 * column) get the player, then the ways to listen, then lyrics. From
 * `lg` the grid puts versions in the start column (right in Hebrew),
 * player + tabs in the centre, the side panel at the end; the side
 * columns span both rows and the `1fr` second row takes their extra
 * height, so the tabs sit right under the player.
 *
 * Kept from before: private songs 404 for non-owners; the v0.11.63
 * "lyrics-only hero" (a `lyrics_only` song with no playable media shows
 * its lyrics, prominent, where the player would be); JSON-LD for public
 * songs only.
 */
export default async function SongDetailPage({ params, searchParams }: PageProps) {
  const { id } = await params
  const { v, s, view, tab } = await searchParams
  const one = (value: string | string[] | undefined) => (typeof value === 'string' ? value : null)

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const { t, locale } = await getServerT()
  const song = await getSong(supabase, id)
  if (!song) notFound()

  // Private songs: only the owner can see them
  if (!song.is_public && song.owner_id !== user?.id) {
    notFound()
  }

  const primaryFile = song.song_files?.find((f) => f.is_primary)

  const isOwner = user?.id === song.owner_id
  const isAuthenticated = !!user
  const profile = song.profiles as {
    id: string
    username: string
    display_name: string
    avatar_url?: string
    bio?: string
  }
  const creatorName = profile.display_name || profile.username
  const tags = (song.song_tags ?? []).map((tag) => tag.tag)

  // v0.11.95 (m023) — a version of someone's lyrics shows the writer's
  // lyrics + credit; a song with lyrics lists the versions made from them.
  const lyricsSourceId = (song as { lyrics_source_song_id?: string | null }).lyrics_source_song_id ?? null
  const [viewer, team, checklistCount, more, similar, versions, lyricsSource, lyricsVersions, openCall, agreement, party, behind, followOwner] = await Promise.all([
    getViewerState(supabase, song.id, user?.id),
    getChecklistTeam(supabase, song.id),
    getChecklistCount(supabase, song.id),
    getMoreFromCreator(supabase, song.id, song.owner_id),
    getSimilarSongs(supabase, { id: song.id, owner_id: song.owner_id, genre: song.genre, tags }),
    getSongVersions(supabase, song.id),
    lyricsSourceId ? getLyricsSource(supabase, lyricsSourceId) : Promise.resolve(null),
    song.lyrics?.trim() ? getLyricsVersions(supabase, song.id) : Promise.resolve([]),
    // v0.11.118 (#7, m025) — the open call; supported=false before m025.
    getSongOpenCall(supabase, song.id),
    // v0.11.120 (K-2, m026) — the agreement saved on the song.
    getSongAgreement(supabase, song.id),
    // v0.11.121 (K-3, m027) — the partner and their answer (owner + partner only).
    getAgreementParty(supabase, song.id),
    // v0.11.141 (BH-1, m033) — the story + line notes (the writer's, for a version of their lyrics).
    getSongBehind(supabase, song.id, lyricsSourceId ?? song.id),
    // v0.11.148 (CRS-1, m036) — "do I follow the creator"; not on your own song.
    isOwner ? Promise.resolve(NO_FOLLOW) : getFollowStats(supabase, song.owner_id),
  ])

  // What can be heard: "the original" (the song's own media) and, once
  // m021 runs and the owner adds them, its versions. `?v=` picks the
  // item, `?s=` its source. The uploaded file is a placeholder here and
  // only the file that will actually play gets a signed URL.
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
      team,
    },
    versions.versions,
    versions.credits,
  )
  const { item, source } = resolveListenSelection(items, one(v), one(s))
  const itemFileId = item?.id === 'original' ? primaryFile?.id ?? null : item?.fileId ?? null
  const itemFile = itemFileId ? song.song_files?.find((f) => f.id === itemFileId) ?? null : null
  const audioUrl = source === 'file' && itemFile ? await getPrimaryFileUrl(supabase, itemFile.file_path) : null
  const playerInput = item
    ? { ...item.input, audioUrl }
    : { audioUrl: null, suno_url: null, suno_embed_url: null, youtube_url: null, spotify_url: null }
  const isVersion = !!item && item.id !== 'original'

  // v0.11.99 (S-4) — "Compare versions" only when two items have an
  // uploaded file; side A is the item being played when it can be.
  const comparable = comparableItems(items, primaryFile?.id ?? null, new Set((song.song_files ?? []).map((f) => f.id)))
  const comparePair = resolveComparePair(comparable, item?.id, null)
  const compareLink = comparePair ? compareHref(song.id, comparePair.a.id, comparePair.b.id) : null

  // v0.11.63 — a `lyrics_only` song with nothing to play anywhere: its
  // lyrics ARE the song, so they take the player's place (prominent)
  // and the lyrics tab is skipped.
  const isLyricsOnlyHero = song.song_type === 'lyrics_only' && items.every((i) => i.sources.length === 0)

  const readinessLabel = localizeReadiness(song.readiness, locale)
  const contractLabel = localizeContractLabel(song.contract_type, locale)
  const eyebrow = [localizeSongType(song.song_type, locale), song.genre ? localizeGenre(song.genre, locale) : null]
    .filter(Boolean)
    .join(' · ')
  const badges = [
    {
      label: readinessLabel,
      className: READINESS_COLORS[song.readiness as keyof typeof READINESS_COLORS] ?? 'bg-gray-500/20 text-gray-300',
    },
    {
      label: contractLabel,
      className: CONTRACT_COLORS[song.contract_type as keyof typeof CONTRACT_COLORS] ?? 'bg-gray-500/20 text-gray-300',
    },
  ]

  // Tabs under the player. Lyrics only when there are any (and they're
  // not already the hero); the checklist tab for the owner always (it's
  // where they add tasks) and for others when it has rows; suggestions
  // always (anyone can suggest).
  const tabs: SongTab[] = []
  if (!isLyricsOnlyHero && song.lyrics?.trim()) {
    tabs.push({ id: 'lyrics', label: t('songpage.tab_lyrics'), content: <SongLyrics lyrics={song.lyrics} lang={song.lyrics_lang} /> })
  } else if (lyricsSource) {
    tabs.push({
      id: 'lyrics',
      label: t('songpage.tab_lyrics'),
      content: (
        <div className="space-y-3">
          <LyricsCredit source={lyricsSource} locale={locale} t={t} />
          <SongLyrics lyrics={lyricsSource.lyrics} lang={lyricsSource.lyrics_lang} />
        </div>
      ),
    })
  }
  // v0.11.141 (BH-1) — "Behind the song": visitors see it when there is something to read.
  const behindView = buildBehindView(lyricsSource?.lyrics ?? song.lyrics, behind)
  const behindHref = localePath(`/songs/${song.id}/behind`, locale)
  const lines = ownerLines(song.lyrics, lyricsSourceId)
  if (behind.supported && (isOwner || behindView.story || behindView.notes.length > 0)) {
    const writer = lyricsSource?.writer ? lyricsSource.writer.display_name || lyricsSource.writer.username : null
    tabs.push({
      id: 'behind',
      label: t('behind.tab'),
      content: <SongBehind view={behindView} authorName={creatorName} notesAuthorName={writer} lang={lyricsSource?.lyrics_lang ?? song.lyrics_lang} isOwner={isOwner} manageHref={behindHref} lines={lines} editHref={localePath(`/songs/${song.id}/edit`, locale)} />,
    })
  }
  if (isOwner || checklistCount > 0) {
    tabs.push({
      id: 'production',
      label: t('songpage.tab_production'),
      content: <SongProductionChecklist songId={song.id} ownerId={song.owner_id} currentUserId={user?.id} />,
    })
  }
  // v0.11.120 (K-2) — the agreement saved on the song, read-only.
  // v0.11.121 (K-3) — the two sides also see (and the partner gives) the approval.
  if (agreement.agreement) {
    const side = isOwner ? 'owner' : user && party.partner?.id === user.id ? 'partner' : null
    tabs.push({
      id: 'agreement',
      label: t('songpage.tab_agreement'),
      content: (
        <div className="space-y-4">
          <AgreementView draft={agreement.agreement} updatedAt={agreement.updatedAt} songId={song.id} isOwner={isOwner} locale={locale} t={t} />
          {party.supported && side && user && agreement.updatedAt && (
            <AgreementApproval
              songId={song.id}
              agreementAt={agreement.updatedAt}
              partner={party.partner}
              response={party.response}
              viewer={side}
              viewerId={user.id}
            />
          )}
        </div>
      ),
    })
  }
  tabs.push({
    id: 'suggestions',
    label: t('songpage.tab_suggestions'),
    content: (
      <div className="glass rounded-2xl p-5">
        <SongSuggestions songId={song.id} currentUserId={user?.id} isAuthenticated={isAuthenticated} />
      </div>
    ),
  })

  // ── JSON-LD structured data (v0.11.71, SEO Phase 3) ─────────────────
  // `null` for private songs — even the owner's draft isn't eligible
  // for rich results. Built from rows already in scope.
  const songSchema = buildSongSchema({
    id: song.id,
    title: song.title,
    description: song.description,
    cover_url: song.cover_url,
    duration_seconds: song.duration_seconds,
    genre: song.genre,
    lyrics_lang: song.lyrics_lang,
    created_at: song.created_at,
    is_public: song.is_public,
    average_rating: song.average_rating,
    rating_count: song.rating_count,
    owner: {
      username: profile.username,
      display_name: profile.display_name,
    },
  }, locale)

  return (
    <div className="pb-12">
      {songSchema && <JsonLd data={songSchema} />}

      <div className="container mx-auto max-w-7xl px-4 pt-6">
        <Link
          href={localePath('/songs', locale)}
          className="inline-flex items-center gap-2 text-white/60 hover:text-white transition-colors text-sm"
        >
          <DirectionalIcon intent="back" className="w-4 h-4" />
          {t('songs.back_to_songs')}
        </Link>
      </div>

      <SongHero
        song={song}
        creator={{ username: profile.username, displayName: creatorName }}
        eyebrow={eyebrow}
        badges={badges}
        isOwner={isOwner}
        userId={user?.id ?? null}
        userRating={viewer.userRating}
        saved={viewer.saved}
        locale={locale}
        t={t}
      />

      <div className="container mx-auto max-w-7xl px-4 grid grid-cols-1 lg:grid-cols-[minmax(0,17rem)_minmax(0,1fr)_minmax(0,20rem)] lg:grid-rows-[auto_1fr] gap-6 lg:gap-x-8 items-start">
        {/* Player — first in the DOM so phones get it first. */}
        <section aria-label={t('songpage.listen_aria')} className="space-y-5 min-w-0 lg:col-start-2 lg:row-start-1">
          {isLyricsOnlyHero ? (
            <SongLyrics lyrics={song.lyrics} lang={song.lyrics_lang} variant="prominent" />
          ) : (
            <SongPlayer {...playerPropsFor(source, playerInput)} title={song.title} songId={song.id} dock />
          )}

          {lyricsSource && <LyricsCredit source={lyricsSource} locale={locale} t={t} />}

          {/* Download the chosen item's file — registered users only; guests
              see how to unlock it. */}
          {itemFile && (
            <SongDownloadButton
              filePath={itemFile.file_path}
              fileName={itemFile.file_name ?? `${song.title}.audio`}
              isAuthenticated={isAuthenticated}
            />
          )}

          {/* v0.11.118 (#7) — who the owner is looking for on this song. */}
          {openCall.supported && (
            <SongOpenCall
              songId={song.id}
              ownerId={song.owner_id}
              call={openCall.call}
              isOwner={isOwner}
              isAuthenticated={isAuthenticated}
            />
          )}

          {/* v0.11.142 — the owner's nudge while "Behind the song" is empty. */}
          {isOwner && behind.supported && behindIsEmpty(behind) && <BehindPrompt songId={song.id} href={behindHref} lines={lines} />}
        </section>

        {/* Ways to listen — right under the player on phones; the start
            column (both rows) from lg. */}
        <div className="min-w-0 lg:col-start-1 lg:row-start-1 lg:row-span-2">
          <SongVersionsPanel
            songId={song.id}
            items={items}
            selectedItemId={item?.id ?? null}
            selectedSource={source}
            isOwner={isOwner}
            view={one(view) === 'journey' ? 'journey' : 'list'}
            originalDate={song.created_at}
            locale={locale}
            t={t}
            compareHref={compareLink}
          />
        </div>

        {/* Tabs — under the player in the centre column. */}
        <div className="min-w-0 lg:col-start-2 lg:row-start-2 space-y-6">
          <SongTabs tabs={tabs} ariaLabel={t('songpage.tabs_aria')} initialTab={one(tab)} />
          <LyricsVersionsCard items={lyricsVersions} locale={locale} t={t} />
        </div>

        <div className="min-w-0 lg:col-start-3 lg:row-start-1 lg:row-span-2">
          <SongSidePanel
            creator={{
              id: profile.id ?? song.owner_id,
              username: profile.username,
              displayName: creatorName,
              avatarUrl: profile.avatar_url ?? null,
              bio: profile.bio ?? null,
            }}
            team={item?.team ?? team}
            versionTitle={isVersion ? item?.title ?? null : null}
            versionAbout={isVersion ? item?.about ?? null : null}
            description={song.description}
            tags={tags}
            contractLabel={contractLabel}
            contractType={song.contract_type}
            songId={song.id}
            agreementSupported={agreement.supported}
            hasAgreement={!!agreement.agreement}
            genre={song.genre}
            readinessLabel={readinessLabel}
            more={more}
            similar={similar}
            isOwner={isOwner}
            isAuthenticated={isAuthenticated}
            follow={followOwner}
            viewerId={user?.id ?? null}
            locale={locale}
            t={t}
          />
        </div>
      </div>
    </div>
  )
}
