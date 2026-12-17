/**
 * src/lib/sentSuggestions.ts  (v0.11.145 — §0.11.145-A)
 *
 * "ההצעות ששלחתי" — the suggestions and comments this member wrote on
 * songs (`song_suggestions.author_id` = me), newest first.
 *
 * Why it exists: the dashboard has always counted them ("הצעות שנשלחו"),
 * but its card linked to `/mine` — the member's OWN songs, which never
 * shows a suggestion they sent (§0.11.145-A). The count had no page
 * behind it; this is that page's data.
 *
 * What comes back is decided by RLS (db/schema.sql →
 * `song_suggestions_select`): a suggestion is readable while its song is
 * public or mine, and never once it is soft-deleted. So this list holds
 * exactly what the dashboard card counts — when a song's owner makes it
 * private, the suggestion leaves the count and the page together.
 *
 * Paging in the database, per the lists rule (SRV-1, v0.11.138):
 * `range` + `count: 'exact'`, and the song arrives as an embed, so one
 * round trip carries the cover, the title and the owner. Never "read
 * ids, then `.in('id', ids)`".
 *
 * `!inner` on the song embed: a row whose song is gone (or hidden from
 * me) must drop out of BOTH the rows and the count, so the pager can't
 * promise a page that renders empty.
 */
import type { createClient } from '@/lib/sb/server'
import type { SuggestionType } from '@/t/database'
import { withCoverColumns } from '@/lib/covers/choice'
import { pageRange } from '@/lib/listQuery'

type Client = Pick<Awaited<ReturnType<typeof createClient>>, 'from'>

/** Suggestions per page on /sugg. */
export const SENT_SUGGESTIONS_PAGE_SIZE = 20

/** The song a suggestion was written on, as the list needs it. */
export interface SentSuggestionSong {
  id: string
  title: string
  coverUrl: string | null
  genre: string | null
  /** Undefined before m031 (CV-2) — the cover falls back to automatic. */
  coverStyle?: string | null
  coverVariant?: number
  isPublic: boolean
  /** The owner's display name or @handle; '' when the profile has neither. */
  ownerName: string
  ownerUsername: string | null
}

export interface SentSuggestion {
  id: string
  type: SuggestionType
  content: string | null
  fileName: string | null
  createdAt: string
  song: SentSuggestionSong
}

export interface SentSuggestionsPage {
  items: SentSuggestion[]
  /** All suggestions of mine that are readable — not just this page. */
  total: number
}

const EMPTY: SentSuggestionsPage = { items: [], total: 0 }

interface Row {
  id: string
  suggestion_type: SuggestionType
  content: string | null
  file_name: string | null
  created_at: string
  songs: {
    id: string
    title: string
    cover_url: string | null
    genre: string | null
    is_public: boolean
    cover_style?: string | null
    cover_variant?: number | null
    profiles: { username: string | null; display_name: string | null } | null
  } | null
}

/** One page of the suggestions `userId` sent, newest first. */
export async function getSentSuggestions(
  supabase: Client,
  userId: string,
  page = 1,
): Promise<SentSuggestionsPage> {
  const [from, to] = pageRange(page, SENT_SUGGESTIONS_PAGE_SIZE)
  try {
    const { data, count, error } = await withCoverColumns((extra) => supabase
      .from('song_suggestions')
      .select(
        `id, suggestion_type, content, file_name, created_at,
         songs!inner (id, title, cover_url, genre, is_public${extra}, profiles:owner_id (username, display_name))`,
        { count: 'exact' },
      )
      .eq('author_id', userId)
      // `id` breaks ties so a page never repeats or skips a suggestion.
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .range(from, to))
    if (error) return EMPTY
    const items = ((data ?? []) as unknown as Row[]).flatMap((row) => {
      const song = row.songs
      if (!song) return []
      return [{
        id: row.id,
        type: row.suggestion_type,
        content: row.content,
        fileName: row.file_name,
        createdAt: row.created_at,
        song: {
          id: song.id,
          title: song.title,
          coverUrl: song.cover_url,
          genre: song.genre,
          ...(song.cover_style !== undefined
            ? { coverStyle: song.cover_style, coverVariant: song.cover_variant ?? 0 }
            : {}),
          isPublic: song.is_public,
          ownerName: song.profiles?.display_name || song.profiles?.username || '',
          ownerUsername: song.profiles?.username ?? null,
        },
      }]
    })
    return { items, total: count ?? items.length }
  } catch {
    return EMPTY
  }
}

/**
 * The one line a suggestion shows under the song's name: its text, the
 * link it carries, or the attached file's name. Empty when the row holds
 * none of the three (a file row whose name never arrived).
 */
export function sentSuggestionSummary(s: Pick<SentSuggestion, 'type' | 'content' | 'fileName'>): string {
  const text = (s.content ?? '').trim()
  if (s.type === 'text' || s.type === 'link') return text
  return text || (s.fileName ?? '').trim()
}
