import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import Link from 'next/link'
import Image from 'next/image'
import { Edit, Music2, Calendar, Tag, Headphones } from 'lucide-react'
import { createClient } from '@/lib/sb/server'
import { SongPlayer } from '@/c/sng/SongPlayer'
import { SongLyrics } from '@/c/sng/SongLyrics'
import { SongSuggestions } from '@/c/sng/SongSuggestions'
import { SongRatingControl } from '@/c/sng/SongRatingControl'
import { SongDownloadButton } from '@/c/sng/SongDownloadButton'
import { SongProductionChecklist } from '@/c/sng/SongProductionChecklist'
import { DirectionalIcon } from '@/c/ui/DirectionalIcon'
import { getServerT } from '@/i18n/serverT'
import {
  SONG_TYPE_LABELS,
  READINESS_COLORS,
  READINESS_LABELS,
  CONTRACT_LABELS,
  CONTRACT_COLORS,
  localizeSongType,
  localizeReadiness,
  localizeContractLabel,
  localizeGenre,
} from '@/lib/constants'
import { formatRelativeDate, formatAbsoluteDateIL, formatAbsoluteDateTimeIL, truncateDescription } from '@/lib/utils'
import { buildPageMetadata, buildSongSchema, localePath } from '@/lib/seo'
import { JsonLd } from '@/c/seo/JsonLd'
import type { SongWithDetails } from '@/t/database'

interface PageProps {
  params: Promise<{ id: string }>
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

async function getSong(id: string): Promise<SongWithDetails | null> {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('songs')
    .select('*')
    .eq('id', id)
    .maybeSingle()

  if (error || !data) return null

  // Type assertion to access properties (Supabase strict typing)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const songData = data as any

  const [profileRes, tagsRes, filesRes] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, username, display_name, avatar_url, bio')
      .eq('id', songData.owner_id)
      .single(),
    supabase.from('song_tags').select('id, tag').eq('song_id', id),
    supabase
      .from('song_files')
      .select('*')
      .eq('song_id', id),
  ])

  return {
    ...songData,
    profiles: profileRes.data,
    song_tags: tagsRes.data || [],
    song_files: filesRes.data || [],
    song_suggestions: [],
  } as SongWithDetails
}

async function getPrimaryFileUrl(storagePath: string) {
  const supabase = await createClient()
  const { data, error } = await supabase.storage
    .from('song-files')
    .createSignedUrl(storagePath, 3600) // valid for 1 hour

  if (error) {
    // Don't leak the storage error to the client; just return null so the
    // player shows the empty state.
    return null
  }
  return data?.signedUrl ?? null
}

export default async function SongDetailPage({ params }: PageProps) {
  const { id } = await params

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const { t, locale } = await getServerT()
  const song = await getSong(id)
  if (!song) notFound()

  // Private songs: only the owner can see them
  if (!song.is_public && song.owner_id !== user?.id) {
    notFound()
  }

  const primaryFile = song.song_files?.find((f) => f.is_primary)
  const audioUrl = primaryFile ? await getPrimaryFileUrl(primaryFile.file_path) : null

  const isOwner = user?.id === song.owner_id
  const isAuthenticated = !!user
  const profile = song.profiles as {
    username: string
    display_name: string
    avatar_url?: string
    bio?: string
  }

  // v0.11.63 — "lyrics-only hero" decision.
  //
  // A `lyrics_only` song with NO playable media of any kind
  // (no signed audio URL, no YouTube, no Spotify, no Suno
  // page URL, no Suno embed URL) is a song whose lyrics ARE
  // its content. For those, we promote SongLyrics to the
  // primary slot under the cover and suppress the empty
  // player. Any non-empty media URL means we keep the
  // normal layout (the user attached SOMETHING and expects
  // it to render).
  //
  // The lyric text itself does NOT have to be non-empty for
  // `isLyricsOnlyHero` to fire: an owner editing a half-finished
  // `lyrics_only` song still gets the no-empty-player layout
  // even before they paste lyrics in. SongLyrics returns null
  // for empty lyrics, so on a half-finished song the slot is
  // simply empty (which is correct — there's nothing to play
  // AND nothing to read yet; we don't lie about either).
  const hasPlayableMedia =
    !!audioUrl ||
    !!song.youtube_url ||
    !!song.spotify_url ||
    !!song.suno_url ||
    !!song.suno_embed_url
  const isLyricsOnlyHero =
    song.song_type === 'lyrics_only' && !hasPlayableMedia

  // Fetch the current user's existing rating (if any) so the rating
  // control can render in its "already rated" state.
  let userRating: number | null = null
  if (user) {
    const { data: existingRating } = await supabase
      .from('song_ratings')
      .select('rating')
      .eq('song_id', song.id)
      .eq('rater_id', user.id)
      .maybeSingle()
    userRating = (existingRating as { rating: number } | null)?.rating ?? null
  }

  const readinessColor =
    READINESS_COLORS[song.readiness as keyof typeof READINESS_COLORS] ??
    'bg-gray-500/20 text-gray-300'
  const contractColor =
    CONTRACT_COLORS[song.contract_type as keyof typeof CONTRACT_COLORS] ??
    'bg-gray-500/20 text-gray-300'

  // ── JSON-LD structured data (v0.11.71, SEO Phase 3) ─────────────────
  //
  // Build a schema.org `MusicRecording` payload for this song. The
  // builder returns `null` for private songs — even when the OWNER is
  // viewing their own draft, we don't emit structured data, because
  // structured data is a rich-results eligibility signal and a draft
  // shouldn't be eligible. Public songs always get a payload.
  //
  // We construct the input shape directly from the joined `song` and
  // `profile` rows already in scope; no extra DB roundtrip.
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
    <div className="container mx-auto px-4 py-8 max-w-5xl">
      {/* JSON-LD MusicRecording — only for public songs (builder
          returns null for `is_public=false`, so a private song viewed
          by its owner emits no structured data). Rendered first in the
          body so crawlers see it early; placement inside <body> is
          fine — crawlers parse JSON-LD wherever it lands. */}
      {songSchema && <JsonLd data={songSchema} />}

      {/* Back */}
      <Link
        href={localePath('/songs', locale)}
        className="inline-flex items-center gap-2 text-white/50 hover:text-white mb-6 transition-colors text-sm"
      >
        {/* v0.11.57 — was hardcoded `ArrowRight` (correct in RTL where
            "back" points right because reading flows right-to-left). In
            LTR, "back" points left, so the icon now flips automatically. */}
        <DirectionalIcon intent="back" className="w-4 h-4" />
        {t('songs.back_to_songs')}
      </Link>

      {/*
        Layout reordering for lyrics-only songs (v0.11.63).

        A `lyrics_only` song is one whose lyrics ARE the song —
        there is no audio file, and any YouTube/Spotify/Suno URLs
        are typically empty too. In v0.11.62 and earlier the page
        showed: Cover → empty Player ("no audio available") →
        About → Lyrics. That ordering buried the actual content
        of the song below an apologetic empty state.

        Now: when `song_type === 'lyrics_only'` AND the page has
        no playable media of any kind (`!hasPlayableMedia`), we
        promote the SongLyrics block to position-1 in the left
        column (right under the cover, where the player would be)
        and pass `variant="prominent"` so the lyric body is set
        in `text-lg` with looser line-height — readable like a
        poem rather than skimmed like a metadata block. The empty
        Player slot is suppressed entirely; the section's "no
        audio available" copy was misleading for a song whose
        identity is "this IS lyrics".

        If a `lyrics_only` song DOES have an external URL (rare
        but possible — a recitation or chant uploaded as YouTube
        with the actual text in `lyrics`), we keep the normal
        ordering: the user-attached media renders in the player
        slot, lyrics stay in the secondary slot.
      */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/*
          Info column (h1 song title, badges, rating, uploaded
          date, creator). v0.11.66 moved this FIRST in DOM order
          so the h1 is encountered before any h2 — fixes the
          mobile UX (title was buried below the entire content
          column previously) AND fixes the document-outline order
          (h2s used to appear before the h1 in source). On desktop
          `lg:order-2` plus `lg:col-span-2` on the content column
          keep the visual layout identical to pre-0.11.66.
        */}
        <div className="space-y-4 lg:order-2">
          {/* Title + edit */}
          <div className="glass rounded-2xl p-5 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <h1 className="text-xl font-bold text-white leading-tight">
                {song.title}
              </h1>
              {isOwner && (
                <Link
                  href={localePath(`/songs/${song.id}/edit`, locale)}
                  className="btn-ghost p-2 flex-shrink-0"
                  aria-label={t('songs.edit_song')}
                >
                  <Edit className="w-4 h-4" />
                </Link>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <span className={`badge ${readinessColor}`}>
                {localizeReadiness(song.readiness, locale)}
              </span>
              <span className={`badge ${contractColor}`}>
                {localizeContractLabel(song.contract_type, locale)}
              </span>
              {song.genre && <span className="badge">{localizeGenre(song.genre, locale)}</span>}
              <span className="badge">
                {localizeSongType(song.song_type, locale)}
              </span>
            </div>

            {/* Rating — interactive for authenticated non-owners,
                read-only display + sign-in prompt for guests. */}
            <SongRatingControl
              songId={song.id}
              averageRating={song.average_rating ?? 0}
              ratingCount={song.rating_count ?? 0}
              userRating={userRating}
              isAuthenticated={isAuthenticated}
              isOwner={isOwner}
            />

            {/*
              Upload date — visible on every song page.

              Product requirement: the upload date must be displayed,
              system-generated, and NEVER editable by any user. The
              absolute date is the primary form (so the user always sees
              the actual date the song was uploaded — part of the
              copyright-proof record); the relative "לפני N ימים" form is
              shown as supporting context. The full timestamp is in the
              `title` tooltip for users who hover/long-press.

              Immutability is enforced at the DB level by the
              `trg_songs_lock_immutable` trigger (see
              db/m009_lock_song_immutable_fields.sql). The trigger
              silently reverts any UPDATE that tries to change
              `created_at`, so neither the typed write path, the
              `as never`-cast write path, nor a direct PostgREST PATCH
              can rewrite this date.
            */}
            <div
              className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-white/60 pt-1"
              title={`${t('songs.uploaded_tooltip')} — ${formatAbsoluteDateTimeIL(song.created_at, locale)}`}
            >
              <Calendar className="w-3.5 h-3.5 text-cyan-400/70" />
              <span className="text-white/60">
                {t('songs.uploaded_on')}{' '}
                <span className="font-semibold text-white/85">
                  {formatAbsoluteDateIL(song.created_at, locale)}
                </span>
              </span>
              <span className="text-white/55">·</span>
              <span className="text-white/60">{formatRelativeDate(song.created_at, locale)}</span>
              {/* v0.11.91 — plays on the site's own players (m020). Hidden
                  while 0, which is every song until OT-7 runs. */}
              {song.play_count > 0 && (
                <>
                  <span className="text-white/55">·</span>
                  <span className="inline-flex items-center gap-1 text-white/60" data-testid="song-play-count">
                    <Headphones className="w-3.5 h-3.5 text-cyan-400/70" aria-hidden="true" />
                    {t(song.play_count === 1 ? 'songs.plays_one' : 'songs.plays_many').replace('{n}', song.play_count.toLocaleString(locale === 'he' ? 'he-IL' : 'en-US'))}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Creator */}
          <div className="glass rounded-2xl p-5">
            {/* v0.11.66 — h3 → h2. Creator is a top-level page section. */}
            <h2 className="text-sm text-white/50 mb-3">{t('songs.creator_section')}</h2>
            <Link
              href={localePath(`/pro/${profile.username}`, locale)}
              className="flex items-center gap-3 hover:opacity-80 transition-opacity"
            >
              {profile.avatar_url ? (
                <Image
                  src={profile.avatar_url}
                  alt={profile.display_name}
                  width={40}
                  height={40}
                  className="rounded-full object-cover"
                />
              ) : (
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-cyan-400 to-violet-500 flex items-center justify-center text-sm font-bold text-white">
                  {(profile.display_name || profile.username)?.[0]?.toUpperCase()}
                </div>
              )}
              <div>
                <p className="font-medium text-white text-sm">
                  {profile.display_name || profile.username}
                </p>
                <p className="text-white/60 text-xs">@{profile.username}</p>
              </div>
            </Link>
            {profile.bio && (
              <p className="text-white/50 text-xs mt-3 leading-relaxed">
                {profile.bio}
              </p>
            )}
          </div>

          {/* Tags */}
          {song.song_tags && song.song_tags.length > 0 && (
            <div className="glass rounded-2xl p-4">
              <div className="flex items-center gap-1 text-xs text-white/60 mb-2">
                <Tag className="w-3 h-3" />
                {t('songs.tags_section')}
              </div>
              <div className="flex flex-wrap gap-2">
                {song.song_tags.map((tag) => (
                  <span key={tag.id} className="badge text-xs">
                    {tag.tag}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/*
          Content column (cover, player, lyrics-hero, description,
          checklist, lyrics, suggestions). Source-order SECOND but
          `lg:order-1` keeps it on the visual-start side on desktop.
        */}
        <div className="lg:col-span-2 space-y-6 lg:order-1">
          {/* Cover */}
          {song.cover_url ? (
            <div className="relative aspect-[16/9] rounded-2xl overflow-hidden">
              <Image
                src={song.cover_url}
                alt={song.title}
                fill
                className="object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
            </div>
          ) : (
            <div className="aspect-[16/9] rounded-2xl bg-gradient-to-br from-cyan-500/10 to-violet-500/10 border border-white/5 flex items-center justify-center">
              <Music2 className="w-16 h-16 text-white/55" />
            </div>
          )}

          {/*
            Prominent lyrics promotion — v0.11.63.

            A `lyrics_only` song with no playable media renders
            lyrics here (where the player would have been) at the
            prominent size. The empty player and the secondary
            lyrics block are both suppressed below so the user
            sees exactly one lyric surface, in the most prominent
            slot the page has.
          */}
          {isLyricsOnlyHero && (
            <SongLyrics
              lyrics={song.lyrics}
              lang={song.lyrics_lang}
              variant="prominent"
            />
          )}

          {/* Player — accessible to everyone, including guests.
              v0.11.63 — suppressed for `lyrics_only` songs with no
              playable media (the lyric block above is the song). */}
          {!isLyricsOnlyHero && (
            <SongPlayer
              audioUrl={audioUrl}
              youtubeUrl={song.youtube_url}
              spotifyUrl={song.spotify_url}
              sunoUrl={song.suno_url}
              sunoEmbedUrl={song.suno_embed_url}
              title={song.title}
              songId={song.id}
            />
          )}

          {/* Download button — owners and registered users only.
              Guests see a prompt explaining how to unlock it. */}
          {primaryFile && (
            <SongDownloadButton
              filePath={primaryFile.file_path}
              fileName={primaryFile.file_name ?? `${song.title}.audio`}
              isAuthenticated={isAuthenticated}
            />
          )}

          {/* Description */}
          {song.description && (
            <div className="glass rounded-2xl p-5">
              {/* v0.11.66 — h3 → h2. About is a top-level page section. */}
              <h2 className="font-semibold text-white mb-2">{t('songs.about_section')}</h2>
              <p className="text-white/60 leading-relaxed">{song.description}</p>
            </div>
          )}

          {/*
            Lyrics — extracted in v0.11.62 into the SongLyrics component
            to give the block proper semantics (`<section>` landmark with
            `aria-labelledby`, `<pre>` for the lyric body, `dir="auto"`
            so an English song on the Hebrew UI reads LTR and vice versa,
            stable `#song-lyrics` id for deep links). v0.11.63 adds
            `lang` (drives `<pre lang>` so SR voices pronounce the lyric
            in its actual language) and skips the secondary render when
            the prominent version was already shown above.
          */}
          {!isLyricsOnlyHero && (
            <SongLyrics lyrics={song.lyrics} lang={song.lyrics_lang} />
          )}

          {/*
            Production Checklist (0.11.43) — owner-managed list of
            professionals + production steps needed to finish the song.
            The component itself decides visibility:
              - Owner sees it always (with empty-state CTA).
              - Non-owner sees it only if the song has ≥1 checklist
                row, in read-only mode.
              - Guests follow the non-owner path (no auth-gated
                actions live here, so no GuestPrompt is needed).
            Permissions are enforced at the DB layer via RLS on
            song_production_checklist — the UI controls just hide
            buttons; the API also rejects unauthorized writes.
          */}
          <SongProductionChecklist
            songId={song.id}
            ownerId={song.owner_id}
            currentUserId={user?.id}
          />

          {/* Suggestions */}
          <div className="glass rounded-2xl p-5">
            <SongSuggestions
              songId={song.id}
              currentUserId={user?.id}
              isAuthenticated={isAuthenticated}
            />
          </div>
        </div>

      </div>
    </div>
  )
}
