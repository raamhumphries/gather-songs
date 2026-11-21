/**
 * src/lib/profileCredits.ts  (v0.11.112)
 *
 * "Songs I worked on" for a profile: other people's public songs where
 * this person is named — as an assignee in the production checklist
 * (m014) or in a version's credits (m021). Their own songs are already
 * listed above on the profile, so they are left out here.
 *
 * Pure (unit-tested in src/test/profile-credits.test.ts); the profile
 * page fetches the rows.
 */
import { canonicalTag } from '@/lib/constants'

export interface CreditSongRow {
  id: string
  title: string
  cover_url: string | null
  /** v0.11.132 — for the generated cover when there is no `cover_url`. */
  genre?: string | null
  /** v0.11.133 — the owner's cover choice (m031); absent before it. */
  cover_style?: string | null
  cover_variant?: number | null
  is_public: boolean
  owner_id: string
  created_at: string
  profiles: { username: string; display_name: string | null } | null
}

/** One checklist or version-credit row naming the person, with its song. */
export interface CreditSourceRow {
  role: string | null
  song: CreditSongRow | null
}

export interface ProfileCredit {
  songId: string
  title: string
  coverUrl: string | null
  genre?: string | null
  coverStyle?: string | null
  coverVariant?: number | null
  ownerName: string | null
  ownerUsername: string | null
  roles: string[]
  createdAt: string
}

export const CREDITS_LIMIT = 24

/**
 * Merges the rows per song (roles de-duplicated, in the order met),
 * drops the person's own songs and non-public ones, newest song first.
 */
export function profileCredits(profileId: string, ...sources: CreditSourceRow[][]): ProfileCredit[] {
  const bySong = new Map<string, ProfileCredit>()
  for (const rows of sources) {
    for (const row of rows) {
      const s = row.song
      if (!s || !s.is_public || s.owner_id === profileId) continue
      let credit = bySong.get(s.id)
      if (!credit) {
        credit = {
          songId: s.id,
          title: s.title,
          coverUrl: s.cover_url,
          genre: s.genre,
          ...(s.cover_style !== undefined ? { coverStyle: s.cover_style, coverVariant: s.cover_variant ?? 0 } : {}),
          ownerName: s.profiles ? s.profiles.display_name?.trim() || s.profiles.username : null,
          ownerUsername: s.profiles?.username ?? null,
          roles: [],
          createdAt: s.created_at,
        }
        bySong.set(s.id, credit)
      }
      const role = row.role?.trim() ? canonicalTag(row.role.trim()) : ''
      if (role && !credit.roles.includes(role)) credit.roles.push(role)
    }
  }
  return [...bySong.values()]
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0))
    .slice(0, CREDITS_LIMIT)
}
