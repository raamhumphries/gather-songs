import { canonicalTag, EXPERTISE_TAGS } from '@/lib/constants'

/**
 * src/lib/profileRoles.ts  (v0.11.123 — role-based profiles, stage 1)
 *
 * The design the operator approved ("פרופיל אחד, שתי משפחות"): every
 * profile belongs to one of two families, decided by its roles —
 *   - artists (singers, writers, composers, players, DJs): their own songs
 *     first, then songs of others they're credited on;
 *   - service providers (studio, visual, business): the work they did on
 *     other people's songs first, then what people say about them, and
 *     their own songs last.
 * The role also picks the wording of the contact button ("בקשת הצעה"
 * instead of "send message"). Only the ORDER and the button change — the
 * layout is the same for everyone.
 *
 * Stage 1 has no "main role" column yet (stage 2, a migration), and the
 * expertise tags are saved in one batch with no order, so the family is
 * the one with more of the person's tags (a tie → artist), and the kind
 * is that family's first tag in EXPERTISE_TAGS order. Pure — no I/O.
 */

export type RoleKind =
  | 'singer' | 'writer' | 'composer' | 'player' | 'dj'
  | 'producer' | 'mix' | 'engineer' | 'coach' | 'visual' | 'business'

export type RoleFamily = 'artist' | 'service'

export const ROLE_KIND: Readonly<Record<(typeof EXPERTISE_TAGS)[number], RoleKind>> = {
  'זמר/זמרת': 'singer',
  'זמר/ת בק-וקאל': 'singer',
  'כותב/ת מילים': 'writer',
  'מחבר/ת שירים': 'writer',
  'מלחין/ית': 'composer',
  'מלחין/ית לסרטים': 'composer',
  'גיטריסט/ית': 'player',
  'פסנתרן/ית': 'player',
  'מתופף/ת': 'player',
  'בסיסט/ית': 'player',
  'כנר/ית': 'player',
  'נגן/ית קלידים': 'player',
  'מנגן/ת מתווים': 'player',
  'נגן/ית ססיון': 'player',
  'מנצח/ת': 'player',
  'DJ': 'dj',
  'רמיקסר/ת': 'dj',
  // A beatmaker sells beats and production — the design's "producer who
  // also releases songs" example.
  'אמן/ית ביטים': 'producer',
  'מפיק/ה מוזיקלי/ת': 'producer',
  'מעבד/ת': 'producer',
  'מיקסר/ת': 'mix',
  'מאסטרינג': 'mix',
  'מהנדס/ת אולפן': 'engineer',
  'ווקאל קואצ\'': 'coach',
  'עורך/ת וידאו': 'visual',
  'במאי/ת קליפ': 'visual',
  'צלם/ת קליפ': 'visual',
  'אנימטור/ית': 'visual',
  'מעצב/ת גרפי/ת': 'visual',
  'מעצב/ת קאבר': 'visual',
  'צלם/ת סטילס': 'visual',
  'מעצב/ת מותג אמן': 'visual',
  'שיווק דיגיטלי': 'business',
  'מנהל/ת קמפיין': 'business',
  'יחסי ציבור': 'business',
  'מנהל/ת רשתות חברתיות': 'business',
  'כותב/ת תוכן שיווקי': 'business',
  'מנהל/ת מכירות ורישוי': 'business',
  'מפיץ/ה דיגיטלי/ת': 'business',
  'מפיק/ה מנהלי/ת': 'business',
  'מנהל/ת אמן': 'business',
  'סוכן/ת הופעות': 'business',
  'יועץ/ת זכויות יוצרים': 'business',
}

const ARTIST_KINDS: ReadonlySet<RoleKind> = new Set(['singer', 'writer', 'composer', 'player', 'dj'])

export function familyOf(kind: RoleKind): RoleFamily {
  return ARTIST_KINDS.has(kind) ? 'artist' : 'service'
}

export function roleKind(tag: string): RoleKind | null {
  return (ROLE_KIND as Record<string, RoleKind>)[canonicalTag(tag)] ?? null
}

export type ProfileSection = 'songs' | 'credits' | 'reviews'

export interface ProfileLayout {
  family: RoleFamily
  /** null → no known role: the generic button. */
  kind: RoleKind | null
  /** The person's known roles, main family first, in EXPERTISE_TAGS order. */
  roles: string[]
  /** Also has roles in the other family (e.g. a singer who coaches). */
  mixed: boolean
  sections: ProfileSection[]
}

const ORDER: Record<RoleFamily, ProfileSection[]> = {
  artist: ['songs', 'credits', 'reviews'],
  service: ['credits', 'reviews', 'songs'],
}

const TAG_INDEX = new Map<string, number>(EXPERTISE_TAGS.map((t, i) => [t, i]))

export function profileLayout(tags: string[]): ProfileLayout {
  const known = [...new Set(tags.map(canonicalTag))]
    .filter((t) => roleKind(t) !== null)
    .sort((a, b) => (TAG_INDEX.get(a) ?? 0) - (TAG_INDEX.get(b) ?? 0))
  const artist = known.filter((t) => familyOf(roleKind(t)!) === 'artist')
  const service = known.filter((t) => familyOf(roleKind(t)!) === 'service')
  const family: RoleFamily = service.length > artist.length ? 'service' : 'artist'
  const main = family === 'artist' ? artist : service
  const other = family === 'artist' ? service : artist
  return {
    family,
    kind: main.length > 0 ? roleKind(main[0]) : null,
    roles: [...main, ...other],
    mixed: main.length > 0 && other.length > 0,
    sections: ORDER[family],
  }
}

/** The contact button's i18n key for a role (`profile.send_message` when none). */
export function ctaKey(kind: RoleKind | null): string {
  return kind ? `role.cta.${kind}` : 'profile.send_message'
}
